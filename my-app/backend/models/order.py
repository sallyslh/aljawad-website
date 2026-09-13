from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import relationship

from database import Base


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True)
    order_type = Column(String, nullable=False, default="dine_in")  # dine_in | pickup | delivery
    table_id = Column(Integer, ForeignKey("tables.id"), nullable=True)  # only set when order_type == dine_in
    customer_name = Column(String, nullable=True)      # pickup / delivery
    customer_phone = Column(String, nullable=True)      # pickup / delivery
    delivery_address = Column(String, nullable=True)    # delivery only
    status = Column(String, nullable=False, default="new")  # new | in_progress | done | paid
    note = Column(String, nullable=True)  # free-text note for the whole order, e.g. "no ice please"
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    # Lets two staff members tap a status button on the same order at nearly
    # the same time without one silently clobbering the other — see
    # version_id_col below.
    version = Column(Integer, nullable=False, default=1)
    # Set by the client on order creation; a retried "place order" (response
    # lost, customer taps again) sends the same key and gets the original
    # order back instead of creating a duplicate. NULL for orders that don't
    # send one — Postgres allows multiple NULLs in a unique column.
    idempotency_key = Column(String, nullable=True, unique=True)

    table = relationship("Table", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")

    __mapper_args__ = {"version_id_col": version}
