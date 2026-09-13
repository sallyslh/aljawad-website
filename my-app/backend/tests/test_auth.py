def test_staff_list_is_public_and_hides_pins(client, make_staff):
    make_staff("waiter", name="Jawad")
    res = client.get("/auth/staff")
    assert res.status_code == 200
    names = {s["name"] for s in res.json()}
    assert "Jawad" in names
    assert all("pin" not in s and "pin_hash" not in s for s in res.json())


def test_login_with_correct_pin_succeeds(client, make_staff):
    staff, pin = make_staff("waiter", pin="4321")
    res = client.post("/auth/login", json={"staff_id": staff.id, "pin": pin})
    assert res.status_code == 200
    body = res.json()
    assert body["staff"]["id"] == staff.id
    assert body["staff"]["role"] == "waiter"
    assert "access_token" in body


def test_login_with_wrong_pin_fails(client, make_staff):
    staff, _ = make_staff("waiter", pin="4321")
    res = client.post("/auth/login", json={"staff_id": staff.id, "pin": "0000"})
    assert res.status_code == 401


def test_login_with_unknown_staff_id_fails(client):
    res = client.post("/auth/login", json={"staff_id": 999999, "pin": "1234"})
    assert res.status_code == 401


def test_protected_route_without_token_is_rejected(client):
    res = client.get("/orders")
    assert res.status_code == 401


def test_protected_route_with_garbage_token_is_rejected(client):
    res = client.get("/orders", headers={"Authorization": "Bearer not-a-real-token"})
    assert res.status_code == 401


def test_role_mismatch_is_rejected(client, make_staff, auth_headers):
    # Bot conversations are admin-only — a waiter should be turned away.
    staff, pin = make_staff("waiter")
    headers = auth_headers(staff, pin)
    res = client.get("/bot/conversations", headers=headers)
    assert res.status_code == 403


def test_admin_can_reach_admin_only_route(client, make_staff, auth_headers):
    staff, pin = make_staff("admin")
    headers = auth_headers(staff, pin)
    res = client.get("/bot/conversations", headers=headers)
    assert res.status_code == 200
