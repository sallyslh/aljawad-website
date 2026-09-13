from sqlalchemy import Boolean, Column, Integer, String

from database import Base


class Staff(Base):
    __tablename__ = "staff"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    role = Column(String, nullable=False)  # "waiter" | "shisha" | "admin"
    pin_hash = Column(String, nullable=False)
    active = Column(Boolean, nullable=False, default=True)
