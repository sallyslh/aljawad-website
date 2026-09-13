from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship

from database import Base


class Table(Base):
    __tablename__ = "tables"

    id = Column(Integer, primary_key=True)
    label = Column(String, nullable=False)  # e.g. "8" or "Patio 3"

    orders = relationship("Order", back_populates="table")
    requests = relationship("Request", back_populates="table")
