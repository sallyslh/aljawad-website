from datetime import datetime

from pydantic import BaseModel


class OrderItemIn(BaseModel):
    """One line of an incoming order, as the frontend will send it."""

    menu_item_slug: str
    quantity: int = 1
    notes: str | None = None


class OrderCreate(BaseModel):
    """The full request body for placing an order."""

    order_type: str = "dine_in"  # dine_in | pickup | delivery
    table_label: str | None = None       # required when order_type == "dine_in"
    customer_name: str | None = None     # required when order_type != "dine_in"
    customer_phone: str | None = None    # required when order_type != "dine_in"
    delivery_address: str | None = None  # required when order_type == "delivery"
    items: list[OrderItemIn]
    note: str | None = None
    # A retried "place order" (response lost, customer taps again) sends the
    # same key and gets the original order back instead of a duplicate.
    idempotency_key: str | None = None


class OrderItemOut(BaseModel):
    """One line of an order, as the API returns it."""

    menu_item_slug: str
    name: str
    quantity: int
    notes: str | None
    price_at_order: float


class OrderOut(BaseModel):
    """A full order, as the API returns it."""

    id: int
    order_type: str
    table_label: str | None
    customer_name: str | None
    customer_phone: str | None
    delivery_address: str | None
    status: str
    note: str | None
    created_at: datetime
    items: list[OrderItemOut]


class OrderStatusUpdate(BaseModel):
    """Body for 'change this order's status' — what the staff dashboard sends
    when someone taps 'mark in progress' / 'mark done'."""

    status: str
