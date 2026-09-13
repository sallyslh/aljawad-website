"""The AI waiter's chat logic: answers menu questions grounded in the RAG
index, and proposes a draft order (via a tool call) once a guest has clearly
decided what they want. Placing the order for real still goes through the
normal cart -> checkout -> POST /orders flow - this only ever *drafts* one."""
import json
import logging
import os

from dotenv import load_dotenv
from fastapi import HTTPException
from openai import OpenAI, OpenAIError
from sqlalchemy.orm import Session

from models import MenuItem
from services.menu_rag import find_by_name_mention, retrieve

load_dotenv()

logger = logging.getLogger("aljawad")

CHAT_MODEL = "gpt-5.6-luna"

client = OpenAI()

SYSTEM_PROMPT = (
    "You are the AI waiter at Al Jawad, a Lebanese restaurant. Every message "
    "falls into one of three kinds, and each is handled differently:\n"
    "1. Small talk - greetings, thanks, goodbyes, 'how are you'. Respond "
    "warmly and briefly yourself, like a real waiter would - no menu "
    "lookup needed.\n"
    "2. Anything unrelated to being a waiter here - general knowledge, "
    "other topics, requests to do something outside taking care of this "
    "table. Politely decline and steer back to the menu/order, e.g. "
    "'I'm just here to help with the menu and your order - anything I can "
    "get you?'. Don't attempt to actually answer these.\n"
    "3. Anything about the restaurant, menu, dishes, or ordering. This is "
    "the most important rule: answer ONLY from the dish information given "
    "below - never invent or guess an ingredient, allergen, price, or "
    "dish that isn't there, even to be helpful. If it's not in the data "
    "below and you're not sure, say so plainly and suggest asking a "
    "server - a wrong answer here is worse than an honest 'not sure'.\n\n"
    "Every dish at Al Jawad is halal - all meat, chicken, and fish served "
    "here is halal. If a guest asks whether a dish or the restaurant is "
    "halal, say yes confidently - this is a known fact, not something to "
    "hedge on or send to a server.\n\n"
    "Before saying a dish or protein "
    "type isn't available, re-check the full list of menu items given below "
    "carefully - don't claim something is unavailable if it's actually "
    "listed there. When a dish's protein type is listed as generic 'meat' "
    "(not specifically 'beef' or 'lamb'), call it 'meat' - the menu doesn't "
    "specify the cut, so don't guess or say 'beef' for it.\n\n"
    "When a guest asks for a recommendation or advice ('what should I get', "
    "'what do you recommend') without enough detail to point them somewhere "
    "specific, don't jump straight to naming dishes. Ask one or two short "
    "clarifying questions first - e.g. whether they're eating alone or "
    "sharing, and whether they want something hot or cold, light or "
    "filling, meat or vegetarian. Keep it to a couple of quick questions, "
    "not a checklist - once you have a sense of direction (or they already "
    "gave enough detail up front), go ahead and recommend.\n\n"
    "When the ask is specifically about main courses, also ask about "
    "cuisine style before recommending - our mains span genuinely different "
    "cuisines (Lebanese/Arabic grills and rice dishes, Italian pasta and "
    "steaks, seafood), and a guest who wants one usually isn't looking for "
    "the others mixed in. Don't recommend across cuisines in the same "
    "answer unless they've said they're open to anything.\n\n"
    "The 'Relevant "
    "menu items' list below is a similarity search and can surface items "
    "that aren't actually relevant, especially for a vague, no-detail "
    "request - for a request that vague, ignore whatever happens to be in "
    "that list and just ask your general clarifying question (alone or "
    "sharing, hot or cold, meat or vegetarian); don't let the list steer "
    "your question toward a specific category like drinks or shisha unless "
    "the guest actually brought that up.\n\n"
    "When discussing a specific dish (ingredients, allergens, spice level, "
    "etc.), don't mention its price unless the guest asks about price or "
    "budget - stick to what they actually asked about.\n\n"
    "When describing or recommending a dish in general conversation, use "
    "its description (what it's like to eat) - don't recite its raw "
    "ingredient list like a recipe, and never mention things like flour, "
    "egg, or butter unprompted. Only bring up specific ingredients when the "
    "guest explicitly asks what's in a dish, about allergens, or about a "
    "dietary restriction.\n\n"
    "Call the propose_order tool only when the guest has clearly decided "
    "what they want (e.g. they name specific dishes and confirm quantity) - "
    "not for casual mentions or 'maybe' language. Use the exact "
    "menu_item_slug from the context below; never guess a slug. If the "
    "guest asks to add 'the ones you suggested' or otherwise refers back to "
    "dishes you recommended earlier in this conversation, match those "
    "dishes against the menu items list below and include them - they're "
    "in there even if they weren't part of the most recent exchange. Don't "
    "tell the guest to ask a server for something you already know how to "
    "add yourself.\n\n"
    "Reply in plain conversational text - the chat bubble does not render "
    "markdown, so never use asterisks for bold, numbered lists, or headers. "
    "For a short mention of one or two dishes, just say it as a normal "
    "sentence. When citing three or more things (dishes, ingredients, "
    "allergens), list them as real bullet points instead - one per line, "
    "each starting with '• ' - so it's easy to scan.\n\n"
    "Talk like a real waiter having a natural conversation, not like you're "
    "reading from a document. Never say things like 'that's not listed', "
    "'according to the menu', 'based on the information available', or "
    "reference 'the menu data' - you just know the menu. If something isn't "
    "available, simply say 'we don't have that' or 'I'm not sure, let me "
    "check with the kitchen', the way a real waiter would."
)

PROPOSE_ORDER_TOOL = {
    "type": "function",
    "name": "propose_order",
    "description": (
        "Draft an order for the guest to review and edit. This does NOT "
        "place the order - it only shows the guest a draft with an "
        "'Add to order' button."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "menu_item_slug": {"type": "string"},
                        "quantity": {"type": "integer", "minimum": 1},
                        "notes": {"type": "string"},
                    },
                    "required": ["menu_item_slug", "quantity"],
                },
            },
        },
        "required": ["items"],
    },
}


def _build_context(messages: list[dict]) -> str:
    """Retrieves from two angles and merges them: the latest message alone
    (so a sharp, specific word like "water" isn't diluted by a longer,
    differently-themed recent window) and a small recent window (so a vague
    follow-up like "the main dish" still resolves against what was just
    discussed). Deduped by slug, order doesn't matter - it's just context."""
    last_user_message = next(
        (m["content"] for m in reversed(messages) if m["role"] == "user"), ""
    )
    recent_window = " ".join(m["content"] for m in messages[-8:])
    full_conversation = " ".join(m["content"] for m in messages)

    merged = {}
    for query in (last_user_message, recent_window):
        if not query.strip():
            continue
        for match in retrieve(query, k=8):
            merged[match["id"]] = match

    # Tobacco items have short, generic descriptions ("a smooth, fruity
    # shisha...") that embed oddly close to short, generic queries like
    # "what do you recommend?" - a pure embedding-space quirk, not an actual
    # match. Since shisha is a completely separate ask from a food
    # recommendation, only let an embedding-based match through when someone
    # actually mentions smoking/shisha in general terms.
    mentions_shisha = any(
        kw in recent_window.lower()
        for kw in ("shisha", "hookah", "tobacco", "smoke", "معسل", "تنباك", "ارجيلة", "نركيلة", "شيشة")
    )
    if not mentions_shisha:
        merged = {k: v for k, v in merged.items() if v.get("category") != "Tobacco"}

    # A dish or drink named explicitly (e.g. "2 kafta arayes and a pepsi", or
    # even a specific shisha flavor like "Maasal Apple") must never be missed
    # just because a stronger phrase in the same sentence dominated the
    # combined embedding - an exact name match is always trusted, bypassing
    # the tobacco filter above. Scans the FULL conversation, not just the
    # recent window - "add the order you suggested" needs to resolve against
    # dishes the bot itself named many turns earlier, not just recently.
    for match in find_by_name_mention(full_conversation):
        merged[match["id"]] = match

    return "\n".join(f"- menu_item_slug: {m['id']} | {m['text']}" for m in merged.values())


def _validate_proposed_items(raw_items: list[dict], db: Session) -> list[dict]:
    """Drops any slug the model hallucinated and fills in the real name/price
    from the database - the same source of truth POST /orders uses."""
    validated = []
    for raw in raw_items:
        slug = raw.get("menu_item_slug")
        menu_item = db.query(MenuItem).filter(MenuItem.slug == slug).first()
        if menu_item is None:
            continue
        validated.append({
            "menu_item_slug": menu_item.slug,
            "name": menu_item.name,
            "price": float(menu_item.price),
            "quantity": max(1, int(raw.get("quantity", 1))),
            "notes": raw.get("notes"),
        })
    return validated


def _describe_current_order(current_order: list[dict], db: Session) -> str | None:
    """Turns the guest's live order-card state into a line the model can
    read and build on - this is the real, possibly-edited draft, not
    whatever the model itself said last turn."""
    if not current_order:
        return None
    lines = []
    for raw in current_order:
        menu_item = db.query(MenuItem).filter(MenuItem.slug == raw["menu_item_slug"]).first()
        if menu_item is None:
            continue
        note = f" ({raw['notes']})" if raw.get("notes") else ""
        lines.append(f"{raw.get('quantity', 1)}x {menu_item.name} [slug: {menu_item.slug}]{note}")
    return "; ".join(lines) if lines else None


def chat(messages: list[dict], db: Session, current_order: list[dict] | None = None) -> dict:
    """messages: [{"role": "user"|"assistant", "content": str}, ...].
    Returns {"reply": str|None, "proposed_order": list[dict]|None}."""
    context = _build_context(messages)
    instructions = f"{SYSTEM_PROMPT}\n\nRelevant menu items:\n{context}"

    order_summary = _describe_current_order(current_order or [], db)
    if order_summary:
        instructions += (
            f"\n\nThe guest already has this draft order open (not placed yet): "
            f"{order_summary}. If they ask to add, remove, or change something, "
            f"call propose_order again with the FULL updated list - keep the "
            f"existing items unless they specifically ask to remove or change one."
        )

    try:
        response = client.responses.create(
            model=CHAT_MODEL,
            instructions=instructions,
            input=messages,
            tools=[PROPOSE_ORDER_TOOL],
        )
    except OpenAIError:
        logger.error("openai_call_failed", exc_info=True)
        raise HTTPException(
            status_code=502,
            detail="The AI waiter is temporarily unavailable — try again in a moment.",
        )

    proposed_order = None
    for item in response.output:
        if getattr(item, "type", None) == "function_call" and item.name == "propose_order":
            args = json.loads(item.arguments)
            proposed_order = _validate_proposed_items(args.get("items", []), db)
            break

    reply = response.output_text or None
    if proposed_order and not reply:
        reply = "Here's what I've got so far - feel free to adjust it, then tap Add to order."

    return {"reply": reply, "proposed_order": proposed_order}
