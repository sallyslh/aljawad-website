"""Before running these tests: create a Postgres database for them and apply
migrations to it — `alembic upgrade head` against DATABASE_URL. Tests assume
that schema already exists; they don't create it themselves (see the plan's
reasoning: migrations are the only source of schema truth in this project,
and running them here doubles as a check that they're actually correct).

Env vars below must be set BEFORE any app module is imported, since
database.py / rate_limit.py read them (via os.getenv) at import time.
"""

import os

os.environ.setdefault(
    "DATABASE_URL", "postgresql://postgres:postgres123@localhost:5432/aljawad_restaurant_test"
)
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/1")
os.environ.setdefault("JWT_SECRET", "test-secret-not-for-production-use-only")
os.environ.setdefault("OPENAI_API_KEY", "sk-test-dummy-not-used")

# Guardrail: this suite commits/rolls back real rows against whatever
# DATABASE_URL points at. Refuse to run against anything that doesn't look
# like a test database, so a misconfigured shell env can't point it at dev.
if "test" not in os.environ["DATABASE_URL"]:
    raise RuntimeError(
        "DATABASE_URL doesn't look like a test database (must contain 'test') — "
        "refusing to run tests against it."
    )

import redis as sync_redis
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.orm import Session

from auth import hash_pin
from database import engine, get_db
from main import app
from models import MenuItem, Staff, Table


@pytest.fixture()
def db_session():
    """Each test runs inside a real transaction that's rolled back at the
    end. Route code calls db.commit() freely (that's real app behavior we
    want to exercise) — a SAVEPOINT that auto-restarts after each commit is
    what lets that happen without the outer transaction ever actually
    landing. Standard SQLAlchemy test-isolation recipe."""
    connection = engine.connect()
    outer_transaction = connection.begin()
    session = Session(bind=connection)

    nested = connection.begin_nested()

    @event.listens_for(session, "after_transaction_end")
    def _restart_savepoint(sess, trans):
        nonlocal nested
        if not nested.is_active:
            nested = connection.begin_nested()

    yield session

    session.close()
    outer_transaction.rollback()
    connection.close()


@pytest.fixture()
def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def _flush_rate_limit_state():
    """Every test-client request looks like it comes from the same IP
    (get_remote_address sees TestClient's fake address), so without this,
    unrelated tests would start tripping each other's 429s. Safe to flush —
    this is db index 1, kept separate from whatever dev uses (db 0)."""
    r = sync_redis.Redis.from_url(os.environ["REDIS_URL"])
    r.flushdb()
    yield


@pytest.fixture()
def make_staff(db_session):
    """Factory: make_staff("waiter") -> (Staff row, plaintext pin)."""

    def _make(role: str, name: str | None = None, pin: str = "1234"):
        staff = Staff(
            name=name or f"Test {role.title()}",
            role=role,
            pin_hash=hash_pin(pin),
            active=True,
        )
        db_session.add(staff)
        db_session.commit()
        db_session.refresh(staff)
        return staff, pin

    return _make


@pytest.fixture()
def auth_headers(client):
    """Logs in for real through POST /auth/login (not a shortcut) and
    returns the bearer header a route would expect from a signed-in staff
    member."""

    def _headers(staff: Staff, pin: str):
        res = client.post("/auth/login", json={"staff_id": staff.id, "pin": pin})
        assert res.status_code == 200, res.text
        token = res.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _headers


@pytest.fixture()
def test_table(db_session):
    table = Table(label="T1")
    db_session.add(table)
    db_session.commit()
    db_session.refresh(table)
    return table


@pytest.fixture()
def test_menu_item(db_session):
    item = MenuItem(slug="test-dish", name="Test Dish", category="Test", price=10)
    db_session.add(item)
    db_session.commit()
    db_session.refresh(item)
    return item
