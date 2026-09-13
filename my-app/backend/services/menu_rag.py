"""Retrieval-augmented Q&A over the enriched menu. build_menu_index.py must
have been run at least once so backend/data/menu_index.json exists."""
import json
import logging
import os
import re

import numpy as np
from dotenv import load_dotenv
from fastapi import HTTPException
from openai import OpenAI, OpenAIError

load_dotenv()

logger = logging.getLogger("aljawad")

SERVICE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(SERVICE_DIR, "..", "data")
EMBEDDING_MODEL = "text-embedding-3-small"
CHAT_MODEL = "gpt-5.6-luna"
TOP_K = 10

client = OpenAI()

SYSTEM_PROMPT = (
    "You are the AI waiter at Al Jawad, a Lebanese restaurant. Answer only "
    "using the dish information given to you below - never invent an "
    "ingredient, allergen, or price that isn't there. If the retrieved "
    "dishes don't answer the question, say you're not sure and suggest "
    "asking a server. Keep answers short and conversational."
)


def _load_index():
    path = os.path.join(DATA_DIR, "menu_index.json")
    if not os.path.exists(path):
        raise FileNotFoundError(
            "menu_index.json not found - run scripts/build_menu_index.py first"
        )
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    items = data["items"]
    vectors = np.array([item["embedding"] for item in items], dtype=np.float32)
    vectors /= np.linalg.norm(vectors, axis=1, keepdims=True)
    return items, vectors


_ITEMS, _VECTORS = _load_index()


def retrieve(question: str, k: int = TOP_K):
    """Top-k dishes most relevant to the question, by cosine similarity."""
    try:
        response = client.embeddings.create(model=EMBEDDING_MODEL, input=[question])
    except OpenAIError:
        logger.error("openai_embeddings_call_failed", exc_info=True)
        raise HTTPException(
            status_code=502,
            detail="The AI waiter is temporarily unavailable — try again in a moment.",
        )
    query_vec = np.array(response.data[0].embedding, dtype=np.float32)
    query_vec /= np.linalg.norm(query_vec)

    scores = _VECTORS @ query_vec
    top_indices = np.argsort(scores)[::-1][:k]
    return [_ITEMS[i] for i in top_indices]


def find_by_name_mention(text: str) -> list[dict]:
    """Exact-name safety net: a combined-sentence embedding can dilute away
    a short, common item (e.g. "and a pepsi" tacked onto a food order) even
    though the name is right there in the text. Word-boundary match against
    every menu item's name so an explicit mention is never missed."""
    text_lower = text.lower()
    found = []
    for item in _ITEMS:
        pattern = r"\b" + re.escape(item["name"].lower()) + r"\b"
        if re.search(pattern, text_lower):
            found.append(item)
    return found


def ask(question: str) -> str:
    """Retrieve relevant dishes, ground a prompt in them, and answer."""
    matches = retrieve(question)
    context = "\n".join(f"- {m['text']}" for m in matches)

    response = client.responses.create(
        model=CHAT_MODEL,
        instructions=SYSTEM_PROMPT,
        input=f"Relevant menu items:\n{context}\n\nGuest question: {question}",
    )
    return response.output_text


if __name__ == "__main__":
    import sys

    q = " ".join(sys.argv[1:]) or "What vegetarian dishes do you have?"
    print(ask(q))
