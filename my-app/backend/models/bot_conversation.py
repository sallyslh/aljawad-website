from sqlalchemy import Column, DateTime, Integer, String, func
from sqlalchemy.orm import relationship

from database import Base


class BotConversation(Base):
    __tablename__ = "bot_conversations"

    id = Column(Integer, primary_key=True)
    session_id = Column(String, nullable=False, index=True)  # anonymous per-browser id (see frontend api.js)
    table_label = Column(String, nullable=True)  # which table this chat came from, if known
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    messages = relationship(
        "BotMessage", back_populates="conversation", cascade="all, delete-orphan", order_by="BotMessage.created_at"
    )
