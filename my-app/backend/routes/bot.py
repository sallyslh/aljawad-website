from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from auth import require_role
from database import get_db
from models import BotConversation, BotMessage
from rate_limit import limiter
from schemas.bot import (
    BotConversationDetailOut,
    BotConversationOut,
    BotMessageOut,
    ChatRequest,
    ChatResponse,
)
from services.bot import chat
from websocket.manager import manager

router = APIRouter(prefix="/bot", tags=["bot"])


def _get_or_create_conversation(db: Session, session_id: str, table_label: str | None) -> BotConversation:
    """One conversation per browser session - the same session_id the
    frontend already uses to track 'my orders' (see api.js)."""
    convo = db.query(BotConversation).filter(BotConversation.session_id == session_id).first()
    if convo is None:
        convo = BotConversation(session_id=session_id, table_label=table_label)
        db.add(convo)
        db.flush()  # assigns convo.id
    elif table_label and not convo.table_label:
        convo.table_label = table_label
    return convo


@router.post("/chat", response_model=ChatResponse)
@limiter.limit("15/minute")
async def bot_chat(request: Request, payload: ChatRequest, db: Session = Depends(get_db)):
    """Answers the guest's message, then logs both sides of the exchange so
    staff can review it later in the staff dashboard's Bot Chats tab."""
    messages = [m.model_dump() for m in payload.messages]
    current_order = [i.model_dump() for i in payload.current_order] if payload.current_order else None
    result = chat(messages, db, current_order=current_order)

    convo = _get_or_create_conversation(db, payload.session_id, payload.table_label)
    # Only the newest user message needs logging - everything earlier in
    # `messages` was already saved on a prior call to this endpoint.
    last_user = next((m for m in reversed(messages) if m["role"] == "user"), None)
    if last_user:
        db.add(BotMessage(conversation_id=convo.id, role="user", content=last_user["content"]))
    db.add(BotMessage(
        conversation_id=convo.id,
        role="assistant",
        content=result.get("reply"),
        proposed_order=result.get("proposed_order"),
    ))
    db.commit()
    await manager.broadcast({"type": "bot_conversations_changed"})

    return ChatResponse(**result)


@router.get(
    "/conversations",
    response_model=list[BotConversationOut],
    dependencies=[Depends(require_role("admin"))],
)
def list_conversations(db: Session = Depends(get_db)):
    """Every guest-bot conversation, most recently active first - staff-only."""
    conversations = (
        db.query(BotConversation).order_by(BotConversation.updated_at.desc()).all()
    )
    out = []
    for convo in conversations:
        last = convo.messages[-1] if convo.messages else None
        out.append(
            BotConversationOut(
                id=convo.id,
                session_id=convo.session_id,
                table_label=convo.table_label,
                created_at=convo.created_at,
                updated_at=convo.updated_at,
                message_count=len(convo.messages),
                last_message=last.content if last else None,
            )
        )
    return out


@router.get(
    "/conversations/{conversation_id}",
    response_model=BotConversationDetailOut,
    dependencies=[Depends(require_role("admin"))],
)
def get_conversation(conversation_id: int, db: Session = Depends(get_db)):
    """The full transcript of one conversation - staff-only."""
    convo = db.query(BotConversation).filter(BotConversation.id == conversation_id).first()
    if convo is None:
        raise HTTPException(status_code=404, detail=f"Conversation {conversation_id} not found")
    return BotConversationDetailOut(
        id=convo.id,
        session_id=convo.session_id,
        table_label=convo.table_label,
        created_at=convo.created_at,
        messages=[
            BotMessageOut(
                role=m.role,
                content=m.content,
                proposed_order=m.proposed_order,
                created_at=m.created_at,
            )
            for m in convo.messages
        ],
    )
