"""Interactive: create or update one staff login at a time. PINs are only
ever typed via getpass (never echoed, never written to a seed file) so real
PINs don't end up committed anywhere.

Run `alembic upgrade head` first — this no longer creates tables itself."""

from getpass import getpass

from auth import hash_pin
from database import SessionLocal
from models import Staff

VALID_ROLES = {"waiter", "shisha", "admin"}


def run():
    name = input("Staff name: ").strip()
    role = input(f"Role {sorted(VALID_ROLES)}: ").strip().lower()
    if role not in VALID_ROLES:
        print(f"Role must be one of {sorted(VALID_ROLES)}")
        return

    pin = getpass("PIN (4-6 digits, hidden): ").strip()
    if not pin.isdigit() or not (4 <= len(pin) <= 6):
        print("PIN must be 4-6 digits.")
        return
    confirm = getpass("Confirm PIN: ").strip()
    if pin != confirm:
        print("PINs didn't match.")
        return

    db = SessionLocal()
    try:
        staff = db.query(Staff).filter(Staff.name == name).first()
        if staff is None:
            staff = Staff(name=name)
            db.add(staff)
        staff.role = role
        staff.pin_hash = hash_pin(pin)
        staff.active = True
        db.commit()
        print(f"Saved staff login for {name!r} ({role}).")
    finally:
        db.close()


if __name__ == "__main__":
    run()
