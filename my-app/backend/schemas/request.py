from datetime import datetime

from pydantic import BaseModel


class RequestCreate(BaseModel):
    """Body for 'someone at this table needs something' — call waiter, more
    water, etc."""

    table_label: str
    type: str


class RequestOut(BaseModel):
    id: int
    table_label: str
    type: str
    status: str
    created_at: datetime


class RequestStatusUpdate(BaseModel):
    status: str
