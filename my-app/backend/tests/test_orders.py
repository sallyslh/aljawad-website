from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from database import engine
from models import Order


def _order_payload(table_label, menu_item_slug, idempotency_key=None):
    return {
        "order_type": "dine_in",
        "table_label": table_label,
        "items": [{"menu_item_slug": menu_item_slug, "quantity": 1}],
        "idempotency_key": idempotency_key,
    }


def test_create_order_happy_path(client, test_table, test_menu_item):
    res = client.post("/orders", json=_order_payload(test_table.label, test_menu_item.slug))
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["status"] == "new"
    assert body["table_label"] == test_table.label
    assert body["items"][0]["menu_item_slug"] == test_menu_item.slug


def test_create_order_rejects_bad_order_type(client, test_table, test_menu_item):
    payload = _order_payload(test_table.label, test_menu_item.slug)
    payload["order_type"] = "teleport"
    res = client.post("/orders", json=payload)
    assert res.status_code == 400


def test_create_order_requires_table_for_dine_in(client, test_menu_item):
    payload = _order_payload(None, test_menu_item.slug)
    res = client.post("/orders", json=payload)
    assert res.status_code == 400


def test_create_order_rejects_unknown_table(client, test_menu_item):
    res = client.post("/orders", json=_order_payload("does-not-exist", test_menu_item.slug))
    assert res.status_code == 404


def test_create_order_rejects_unknown_menu_item(client, test_table):
    res = client.post("/orders", json=_order_payload(test_table.label, "not-a-real-dish"))
    assert res.status_code == 404


def test_pickup_order_requires_customer_details(client, test_menu_item):
    res = client.post(
        "/orders",
        json={
            "order_type": "pickup",
            "items": [{"menu_item_slug": test_menu_item.slug, "quantity": 1}],
        },
    )
    assert res.status_code == 400


def test_idempotency_key_returns_same_order_on_replay(client, test_table, test_menu_item):
    payload = _order_payload(test_table.label, test_menu_item.slug, idempotency_key="fixed-key-123")
    first = client.post("/orders", json=payload)
    second = client.post("/orders", json=payload)
    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["id"] == second.json()["id"]


def test_list_orders_requires_allowed_role(client, make_staff, auth_headers):
    waiter, waiter_pin = make_staff("waiter")
    shisha, shisha_pin = make_staff("shisha")

    ok = client.get("/orders", headers=auth_headers(waiter, waiter_pin))
    forbidden = client.get("/orders", headers=auth_headers(shisha, shisha_pin))

    assert ok.status_code == 200
    assert forbidden.status_code == 403


def test_update_order_status_happy_path(client, test_table, test_menu_item, make_staff, auth_headers):
    order = client.post("/orders", json=_order_payload(test_table.label, test_menu_item.slug)).json()
    staff, pin = make_staff("waiter")

    res = client.patch(
        f"/orders/{order['id']}/status",
        json={"status": "in_progress"},
        headers=auth_headers(staff, pin),
    )
    assert res.status_code == 200
    assert res.json()["status"] == "in_progress"


def test_update_order_status_rejects_bad_status(client, test_table, test_menu_item, make_staff, auth_headers):
    order = client.post("/orders", json=_order_payload(test_table.label, test_menu_item.slug)).json()
    staff, pin = make_staff("waiter")

    res = client.patch(
        f"/orders/{order['id']}/status",
        json={"status": "teleported"},
        headers=auth_headers(staff, pin),
    )
    assert res.status_code == 400


def test_update_order_status_404_on_missing_order(client, make_staff, auth_headers):
    staff, pin = make_staff("waiter")
    res = client.patch(
        "/orders/999999/status",
        json={"status": "in_progress"},
        headers=auth_headers(staff, pin),
    )
    assert res.status_code == 404


def test_concurrent_status_update_conflict_raises_stale_data_error():
    """The automated version of the manual optimistic-locking test from the
    Data Integrity step: two independent sessions load the same order, one
    commits a real change, and the other's commit must be rejected rather
    than silently overwriting it.

    Deliberately bypasses the client/db_session fixtures and commits for
    real: this needs two genuinely independent connections racing on the
    same row (the same thing that happens when two staff devices hit the API
    at once), and db_session's per-test transaction wrapper — by design —
    keeps everything it creates invisible to other connections until it
    rolls back, which would make this race impossible to observe. Cleans up
    its own row afterward since nothing else will."""
    setup_session = Session(bind=engine)
    try:
        order = Order(order_type="dine_in", status="new")
        setup_session.add(order)
        setup_session.commit()
        order_id = order.id
    finally:
        setup_session.close()

    session_a = Session(bind=engine)
    session_b = Session(bind=engine)
    try:
        order_a = session_a.query(Order).filter(Order.id == order_id).first()
        order_b = session_b.query(Order).filter(Order.id == order_id).first()

        order_a.status = "in_progress"
        session_a.commit()

        order_b.status = "done"
        try:
            session_b.commit()
            assert False, "session_b's stale write should have raised StaleDataError"
        except StaleDataError:
            session_b.rollback()
    finally:
        session_a.close()
        session_b.close()
        cleanup_session = Session(bind=engine)
        cleanup_session.query(Order).filter(Order.id == order_id).delete()
        cleanup_session.commit()
        cleanup_session.close()
