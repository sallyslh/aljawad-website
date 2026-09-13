def test_create_request_happy_path(client, test_table):
    res = client.post("/requests", json={"table_label": test_table.label, "type": "call_waiter"})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["type"] == "call_waiter"
    assert body["status"] == "pending"


def test_create_request_rejects_bad_type(client, test_table):
    res = client.post("/requests", json={"table_label": test_table.label, "type": "summon_a_genie"})
    assert res.status_code == 400


def test_create_request_rejects_unknown_table(client):
    res = client.post("/requests", json={"table_label": "nope", "type": "call_waiter"})
    assert res.status_code == 404


def test_waiter_sees_only_non_shisha_requests(client, test_table, make_staff, auth_headers):
    client.post("/requests", json={"table_label": test_table.label, "type": "call_waiter"})
    client.post("/requests", json={"table_label": test_table.label, "type": "call_shisha"})

    staff, pin = make_staff("waiter")
    res = client.get("/requests", headers=auth_headers(staff, pin))
    assert res.status_code == 200
    types = {r["type"] for r in res.json()}
    assert types == {"call_waiter"}


def test_shisha_sees_only_shisha_requests(client, test_table, make_staff, auth_headers):
    client.post("/requests", json={"table_label": test_table.label, "type": "call_waiter"})
    client.post("/requests", json={"table_label": test_table.label, "type": "call_shisha"})

    staff, pin = make_staff("shisha")
    res = client.get("/requests", headers=auth_headers(staff, pin))
    assert res.status_code == 200
    types = {r["type"] for r in res.json()}
    assert types == {"call_shisha"}


def test_admin_sees_all_request_types(client, test_table, make_staff, auth_headers):
    client.post("/requests", json={"table_label": test_table.label, "type": "call_waiter"})
    client.post("/requests", json={"table_label": test_table.label, "type": "call_shisha"})

    staff, pin = make_staff("admin")
    res = client.get("/requests", headers=auth_headers(staff, pin))
    assert res.status_code == 200
    types = {r["type"] for r in res.json()}
    assert types == {"call_waiter", "call_shisha"}


def test_waiter_cannot_update_a_shisha_request(client, test_table, make_staff, auth_headers):
    created = client.post("/requests", json={"table_label": test_table.label, "type": "call_shisha"}).json()
    staff, pin = make_staff("waiter")

    res = client.patch(
        f"/requests/{created['id']}/status",
        json={"status": "acknowledged"},
        headers=auth_headers(staff, pin),
    )
    assert res.status_code == 403


def test_shisha_cannot_update_a_waiter_request(client, test_table, make_staff, auth_headers):
    created = client.post("/requests", json={"table_label": test_table.label, "type": "call_waiter"}).json()
    staff, pin = make_staff("shisha")

    res = client.patch(
        f"/requests/{created['id']}/status",
        json={"status": "acknowledged"},
        headers=auth_headers(staff, pin),
    )
    assert res.status_code == 403


def test_update_request_status_happy_path(client, test_table, make_staff, auth_headers):
    created = client.post("/requests", json={"table_label": test_table.label, "type": "call_waiter"}).json()
    staff, pin = make_staff("waiter")

    res = client.patch(
        f"/requests/{created['id']}/status",
        json={"status": "acknowledged"},
        headers=auth_headers(staff, pin),
    )
    assert res.status_code == 200
    assert res.json()["status"] == "acknowledged"
