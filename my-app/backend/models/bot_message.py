from sqlalchemy import Column, DateTime, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import relationship

from database import Base


class BotMessage(Base):
    __tablename__ = "bot_messages"

    id = Column(Integer, primary_key=True)
    conversation_id = Column(Integer, ForeignKey("bot_conversations.id"), nullable=False)
    role = Column(String, nullable=False)  # "user" | "assistant"
    content = Column(Text, nullable=True)
    proposed_order = Column(JSON, nullable=True)  # the propose_order tool output on this message, if any
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    conversation = relationship("BotConversation", back_populates="messages")
