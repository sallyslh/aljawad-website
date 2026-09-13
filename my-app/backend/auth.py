import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import Staff

ACCESS_TOKEN_HOURS = 14


def hash_pin(pin: str) -> str:
    return bcrypt.hashpw(pin.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_pin(pin: str, pin_hash: str) -> bool:
    return bcrypt.checkpw(pin.encode("utf-8"), pin_hash.encode("utf-8"))


def _jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET")
    if not secret:
        raise RuntimeError("JWT_SECRET is not set — staff login can't issue or verify sessions without it.")
    return secret


def create_access_token(staff: Staff) -> str:
    """One token = one shift-long staff session. Carries just enough to
    identify who's signed in without a DB round trip on every request."""
    payload = {
        "sub": str(staff.id),
        "role": staff.role,
        "name": staff.name,
        "exp": datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_HOURS),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm="HS256")


def get_staff_from_token(token: str, db: Session) -> Staff:
    """Shared by the header-based REST dependency and the websocket's query-param
    auth, so the same checks (signature, expiry, still-active) apply to both."""
    if not token:
        raise HTTPException(status_code=401, detail="Missing staff session")
    try:
        payload = jwt.decode(token, _jwt_secret(), algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired staff session")

    staff = db.query(Staff).filter(Staff.id == int(payload["sub"])).first()
    if staff is None or not staff.active:
        raise HTTPException(status_code=401, detail="Staff account not found or deactivated")
    return staff


def get_current_staff(authorization: str = Header(default=""), db: Session = Depends(get_db)) -> Staff:
    """Guards staff-only routes. Placing an order or a request stays open —
    customers need that without signing in."""
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Missing or malformed Authorization header")
    return get_staff_from_token(token, db)


def require_role(*roles: str):
    """Narrows a route to specific roles on top of get_current_staff, e.g.
    Depends(require_role("admin", "waiter")). 403s anyone signed in but not
    in one of the given roles."""

    def check(staff: Staff = Depends(get_current_staff)) -> Staff:
        if staff.role not in roles:
            raise HTTPException(status_code=403, detail="Your role doesn't have access to this")
        return staff

    return check
