from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from auth import require_role
from database import get_db
from models import MenuItem, Order, OrderItem, Table
from rate_limit import limiter
from schemas.order import OrderCreate, OrderItemOut, OrderOut, OrderStatusUpdate
from websocket.manager import manager

router = APIRouter(prefix="/orders", tags=["orders"])

# Matches the comment on the Order model's status column — the only values
# an order is allowed to be in.
VALID_STATUSES = {"new", "in_progress", "done", "paid"}
VALID_ORDER_TYPES = {"dine_in", "pickup", "delivery"}


def _to_order_out(order: Order) -> OrderOut:
    """Turn a database Order (with its items) into the shape the API returns."""
    return OrderOut(
        id=order.id,
        order_type=order.order_type,
        table_label=order.table.label if order.table else None,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        delivery_address=order.delivery_address,
        status=order.status,
        note=order.note,
        created_at=order.created_at,
        items=[
            OrderItemOut(
                menu_item_slug=item.menu_item.slug,
                name=item.menu_item.name,
                quantity=item.quantity,
                notes=item.notes,
                price_at_order=float(item.price_at_order),
            )
            for item in order.items
        ],
    )


@router.post("", response_model=OrderOut)
@limiter.limit("10/minute")
async def create_order(request: Request, payload: OrderCreate, db: Session = Depends(get_db)):
    """Place an order for a table. This is the piece that turns 'someone at
    table 12 wants these dishes' into a real row in the database."""

    if payload.order_type not in VALID_ORDER_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"order_type must be one of {sorted(VALID_ORDER_TYPES)}, got {payload.order_type!r}",
        )

    if not payload.items:
        raise HTTPException(status_code=400, detail="An order needs at least one item")

    if payload.idempotency_key:
        existing = db.query(Order).filter(Order.idempotency_key == payload.idempotency_key).first()
        if existing is not None:
            # Same checkout attempt retried (e.g. the first response never
            # reached the client) — hand back the order that already exists
            # instead of placing a duplicate.
            return _to_order_out(existing)

    table = None
    if payload.order_type == "dine_in":
        if not payload.table_label:
            raise HTTPException(status_code=400, detail="table_label is required for a dine-in order")
        table = db.query(Table).filter(Table.label == payload.table_label).first()
        if table is None:
            raise HTTPException(status_code=404, detail=f"Table {payload.table_label!r} not found")
    else:
        if not payload.customer_name or not payload.customer_phone:
            raise HTTPException(
                status_code=400,
                detail="customer_name and customer_phone are required for pickup and delivery orders",
            )
        if payload.order_type == "delivery" and not payload.delivery_address:
            raise HTTPException(status_code=400, detail="delivery_address is required for a delivery order")

    order = Order(
        order_type=payload.order_type,
        table_id=table.id if table else None,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        delivery_address=payload.delivery_address,
        note=payload.note,
        idempotency_key=payload.idempotency_key,
    )
    db.add(order)
    db.flush()  # assigns order.id without fully committing yet

    for line in payload.items:
        menu_item = db.query(MenuItem).filter(MenuItem.slug == line.menu_item_slug).first()
        if menu_item is None:
            db.rollback()
            raise HTTPException(status_code=404, detail=f"Menu item {line.menu_item_slug!r} not found")

        db.add(
            OrderItem(
                order_id=order.id,
                menu_item_id=menu_item.id,
                quantity=line.quantity,
                notes=line.notes,
                price_at_order=menu_item.price,
            )
        )

    try:
        db.commit()
    except IntegrityError:
        # Two requests with the same idempotency_key raced past the lookup
        # above at nearly the same time — the unique constraint caught what
        # the lookup couldn't. Whichever lost hands back the winner's order.
        db.rollback()
        if payload.idempotency_key:
            existing = db.query(Order).filter(Order.idempotency_key == payload.idempotency_key).first()
            if existing is not None:
                return _to_order_out(existing)
        raise

    db.refresh(order)
    await manager.broadcast({"type": "orders_changed"})
    return _to_order_out(order)


@router.get("", response_model=list[OrderOut], dependencies=[Depends(require_role("admin", "waiter"))])
def list_orders(db: Session = Depends(get_db)):
    """All orders, most recent first — this is what answers 'which table
    ordered what', without needing to open pgAdmin. Staff-only."""
    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    return [_to_order_out(order) for order in orders]


@router.get("/{order_id}", response_model=OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if order is None:
        raise HTTPException(status_code=404, detail=f"Order {order_id} not found")
    return _to_order_out(order)


@router.patch("/{order_id}/status", response_model=OrderOut, dependencies=[Depends(require_role("admin", "waiter"))])
async def update_order_status(order_id: int, payload: OrderStatusUpdate, db: Session = Depends(get_db)):
    """What the staff dashboard calls when someone taps 'mark in progress' /
    'mark done' / 'mark paid' on an order. Staff-only."""
    if payload.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"status must be one of {sorted(VALID_STATUSES)}, got {payload.status!r}",
        )

    order = db.query(Order).filter(Order.id == order_id).first()
    if order is None:
        raise HTTPException(status_code=404, detail=f"Order {order_id} not found")

    order.status = payload.status
    try:
        db.commit()
    except StaleDataError:
        # Someone else updated this order between our read and our write
        # (SQLAlchemy's version_id_col catches this) — don't silently
        # overwrite their change.
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This order was just updated by someone else — refresh and try again.",
        )
    db.refresh(order)
    await manager.broadcast({"type": "orders_changed"})
    return _to_order_out(order)
