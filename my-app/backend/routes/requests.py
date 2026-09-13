from fastapi import APIRouter, Depends, HTTPException
from fastapi import Request as FastAPIRequest
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from auth import get_current_staff
from database import get_db
from models import Request, Staff, Table
from rate_limit import limiter
from schemas.request import RequestCreate, RequestOut, RequestStatusUpdate
from websocket.manager import manager

router = APIRouter(prefix="/requests", tags=["requests"])

# What the AssistancePanel's five buttons actually send.
VALID_TYPES = {"call_waiter", "request_bill", "more_water", "extra_utensils", "call_shisha"}
VALID_STATUSES = {"pending", "acknowledged", "done"}

# The shisha role only ever deals with call_shisha; the waiter role handles
# everything else. Admin isn't listed here — it's allowed to touch any type.
SHISHA_TYPES = {"call_shisha"}
WAITER_TYPES = VALID_TYPES - SHISHA_TYPES


def _visible_types(role: str) -> set[str] | None:
    """Which request types this role is allowed to see/touch. None means
    'no restriction' (admin)."""
    if role == "shisha":
        return SHISHA_TYPES
    if role == "waiter":
        return WAITER_TYPES
    return None


def _to_request_out(request: Request) -> RequestOut:
    return RequestOut(
        id=request.id,
        table_label=request.table.label,
        type=request.type,
        status=request.status,
        created_at=request.created_at,
    )


@router.post("", response_model=RequestOut)
@limiter.limit("20/minute")
# slowapi looks up its parameter by the literal name "request", which would
# collide with the Request *model* used below — so the new row is named
# new_request instead, keeping "request" free for FastAPI's Request object.
async def create_request(request: FastAPIRequest, payload: RequestCreate, db: Session = Depends(get_db)):
    """Someone tapped 'Call waiter' / 'More water' / etc. — this is the piece
    that turns that tap into a real row staff can see."""

    if payload.type not in VALID_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"type must be one of {sorted(VALID_TYPES)}, got {payload.type!r}",
        )

    table = db.query(Table).filter(Table.label == payload.table_label).first()
    if table is None:
        raise HTTPException(status_code=404, detail=f"Table {payload.table_label!r} not found")

    new_request = Request(table_id=table.id, type=payload.type)
    db.add(new_request)
    db.commit()
    db.refresh(new_request)
    await manager.broadcast({"type": "requests_changed"})
    return _to_request_out(new_request)


@router.get("", response_model=list[RequestOut])
def list_requests(db: Session = Depends(get_db), staff: Staff = Depends(get_current_staff)):
    query = db.query(Request)
    types = _visible_types(staff.role)
    if types is not None:
        query = query.filter(Request.type.in_(types))
    requests = query.order_by(Request.created_at.desc()).all()
    return [_to_request_out(r) for r in requests]


@router.patch("/{request_id}/status", response_model=RequestOut)
async def update_request_status(
    request_id: int,
    payload: RequestStatusUpdate,
    db: Session = Depends(get_db),
    staff: Staff = Depends(get_current_staff),
):
    if payload.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"status must be one of {sorted(VALID_STATUSES)}, got {payload.status!r}",
        )

    request = db.query(Request).filter(Request.id == request_id).first()
    if request is None:
        raise HTTPException(status_code=404, detail=f"Request {request_id} not found")

    types = _visible_types(staff.role)
    if types is not None and request.type not in types:
        raise HTTPException(status_code=403, detail="Your role doesn't have access to this request")

    request.status = payload.status
    try:
        db.commit()
    except StaleDataError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This request was just updated by someone else — refresh and try again.",
        )
    db.refresh(request)
    await manager.broadcast({"type": "requests_changed"})
    return _to_request_out(request)
