from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from auth import create_access_token, verify_pin
from database import get_db
from models import Staff
from rate_limit import limiter
from schemas.auth import LoginRequest, LoginResponse, StaffOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/staff", response_model=list[StaffOut])
def list_staff(db: Session = Depends(get_db)):
    """Names for the 'tap your name to sign in' screen. Public — it's just
    names and roles, never PINs, so a guest glancing at a staff tablet learns
    nothing useful."""
    staff = db.query(Staff).filter(Staff.active.is_(True)).order_by(Staff.name).all()
    return staff


@router.post("/login", response_model=LoginResponse)
@limiter.limit("10/minute")
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)):
    staff = db.query(Staff).filter(Staff.id == payload.staff_id, Staff.active.is_(True)).first()
    if staff is None or not verify_pin(payload.pin, staff.pin_hash):
        raise HTTPException(status_code=401, detail="Incorrect PIN")

    return LoginResponse(access_token=create_access_token(staff), staff=staff)
