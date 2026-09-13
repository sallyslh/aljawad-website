from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import relationship

from database import Base


class Request(Base):
    __tablename__ = "requests"

    id = Column(Integer, primary_key=True)
    table_id = Column(Integer, ForeignKey("tables.id"), nullable=False)
    type = Column(String, nullable=False)  # "call_waiter" | "call_shisha" | "request_bill" | "more_water" | "extra_utensils"
    status = Column(String, nullable=False, default="pending")  # pending | acknowledged | done
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    # Same race as Order.version — two staff acknowledging/closing the same
    # request at once shouldn't silently let one overwrite the other.
    version = Column(Integer, nullable=False, default=1)

    table = relationship("Table", back_populates="requests")

    __mapper_args__ = {"version_id_col": version}
