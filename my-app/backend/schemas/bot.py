from datetime import datetime

from pydantic import BaseModel


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class CurrentOrderItem(BaseModel):
    """One line of the guest's not-yet-confirmed draft order, as currently
    shown in their order card (after any edits they've made to it)."""

    menu_item_slug: str
    quantity: int = 1
    notes: str | None = None


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    # The active draft order card, if the guest has one open - lets the bot
    # add/remove/change items relative to what's actually still there,
    # instead of only remembering its own past reply text.
    current_order: list[CurrentOrderItem] | None = None
    # Identifies this browser session so the conversation can be logged and
    # continued across messages - see the frontend's existing "aj-session-id".
    session_id: str
    table_label: str | None = None


class ProposedOrderItem(BaseModel):
    """One line the bot wants to add to the order. Price/name are looked up
    from the real menu on the server — never trust the model's own numbers."""

    menu_item_slug: str
    name: str
    price: float
    quantity: int
    notes: str | None = None


class ChatResponse(BaseModel):
    reply: str | None = None
    proposed_order: list[ProposedOrderItem] | None = None


class BotMessageOut(BaseModel):
    """One logged message, for the staff conversation viewer."""

    role: str
    content: str | None
    proposed_order: list[dict] | None
    created_at: datetime


class BotConversationOut(BaseModel):
    """One conversation's metadata plus a preview - what the staff list view shows."""

    id: int
    session_id: str
    table_label: str | None
    created_at: datetime
    updated_at: datetime
    message_count: int
    last_message: str | None


class BotConversationDetailOut(BaseModel):
    """A single conversation's full transcript."""

    id: int
    session_id: str
    table_label: str | None
    created_at: datetime
    messages: list[BotMessageOut]
