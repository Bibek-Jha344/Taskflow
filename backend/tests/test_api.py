from fastapi.testclient import TestClient
from unittest.mock import patch

from app.db import Base
from app.security import hash_password, verify_password


def register(client: TestClient, email: str, name: str = "Test User") -> dict:
    response = client.post(
        "/api/v1/auth/signup",
        json={"name": name, "email": email, "password": "valid-password-123"},
    )
    assert response.status_code == 201
    return response.json()


def auth_headers(access_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {access_token}"}


def register_admin(client: TestClient) -> dict:
    response = client.post(
        "/api/v1/auth/bootstrap-admin",
        headers={"X-TaskFlow-Bootstrap-Token": "test-bootstrap-token-with-at-least-32-chars"},
        json={
            "name": "Workspace Admin",
            "email": "admin@example.com",
            "password": "valid-password-123",
        },
    )
    assert response.status_code == 201
    return response.json()


def test_signup_issues_access_token_and_httponly_refresh_cookie(client: TestClient) -> None:
    denied = client.post(
        "/api/v1/auth/bootstrap-admin",
        json={
            "name": "Workspace Admin",
            "email": "admin@example.com",
            "password": "valid-password-123",
        },
    )
    assert denied.status_code == 401
    response = client.post(
        "/api/v1/auth/bootstrap-admin",
        headers={"X-TaskFlow-Bootstrap-Token": "test-bootstrap-token-with-at-least-32-chars"},
        json={
            "name": "Workspace Admin",
            "email": "admin@example.com",
            "password": "valid-password-123",
        },
    )

    assert response.status_code == 201
    assert response.json()["user"]["role"] == "admin"
    assert response.json()["expires_in"] == 900
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=strict" in cookie
    assert "secure" not in cookie


def test_regular_signup_cannot_claim_administrator_role(client: TestClient) -> None:
    account = register(client, "admin@example.com")
    assert account["user"]["role"] == "member"


def test_login_rate_limit_is_enforced(client: TestClient) -> None:
    register(client, "member@example.com")
    responses = [
        client.post(
            "/api/v1/auth/login",
            json={"email": "member@example.com", "password": "incorrect-password"},
        )
        for _ in range(6)
    ]

    assert all(response.status_code == 401 for response in responses[:5])
    assert responses[5].status_code == 429
    assert responses[5].json()["error"]["code"] == "rate_limit_exceeded"


def test_task_crud_is_scoped_to_owner_and_validated(client: TestClient) -> None:
    admin = register_admin(client)
    member = register(client, "member@example.com")
    admin_headers = auth_headers(admin["access_token"])
    member_headers = auth_headers(member["access_token"])

    created = client.post(
        "/api/v1/tasks",
        headers=admin_headers,
        json={"title": "Plan launch", "project": "Website", "priority": "High"},
    )
    assert created.status_code == 201
    task_id = created.json()["id"]

    assert client.get("/api/v1/tasks").json()["error"]["code"] == "unauthorized"
    assert client.get("/api/v1/tasks", headers=member_headers).json()["total"] == 0
    assert client.patch(
        f"/api/v1/tasks/{task_id}",
        headers=member_headers,
        json={"status": "Completed"},
    ).status_code == 404

    updated = client.patch(
        f"/api/v1/tasks/{task_id}",
        headers=admin_headers,
        json={"status": "Completed"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "Completed"
    assert client.get(
        "/api/v1/tasks",
        headers=admin_headers,
        params={"q": "launch", "status": "Completed", "page": 1, "page_size": 5},
    ).json()["total"] == 1
    assert client.get(
        "/api/v1/tasks",
        headers=admin_headers,
        params={"priority": "High", "sort_by": "priority", "sort_order": "asc"},
    ).json()["total"] == 1
    assert client.post(
        "/api/v1/tasks",
        headers=admin_headers,
        json={"title": "Bad task", "unexpected": "field"},
    ).json()["error"]["code"] == "validation_error"


def test_admin_routes_enforce_roles_and_protect_last_admin(client: TestClient) -> None:
    admin = register_admin(client)
    member = register(client, "member@example.com", "Regular Member")

    forbidden = client.get("/api/v1/admin/users", headers=auth_headers(member["access_token"]))
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "forbidden"

    result = client.patch(
        "/api/v1/admin/users/1/role",
        headers=auth_headers(admin["access_token"]),
        json={"role": "member"},
    )
    assert result.status_code == 409
    assert result.json()["error"]["code"] == "conflict"


def test_refresh_rotates_cookie_and_logout_revokes_it(client: TestClient) -> None:
    register(client, "member@example.com")
    old_refresh = client.cookies.get("taskflow_refresh")

    refreshed = client.post("/api/v1/auth/refresh")

    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"]
    new_refresh = client.cookies.get("taskflow_refresh")
    assert old_refresh != new_refresh
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_health_checks_database(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.json() == {"status": "ok", "database": "ok"}
    assert response.headers["cache-control"] == "no-store"


def test_dashboard_summary_is_user_scoped_and_aggregated(client: TestClient) -> None:
    admin = register_admin(client)
    member = register(client, "member@example.com")
    admin_headers = auth_headers(admin["access_token"])
    member_headers = auth_headers(member["access_token"])
    client.post(
        "/api/v1/tasks",
        headers=admin_headers,
        json={"title": "Overdue launch", "project": "Launch", "status": "To do", "due_date": "2020-01-01"},
    )
    client.post(
        "/api/v1/tasks",
        headers=admin_headers,
        json={"title": "Finished review", "project": "Launch", "status": "Completed"},
    )

    summary = client.get("/api/v1/dashboard/summary", headers=admin_headers)
    assert summary.status_code == 200
    assert summary.json()["total_tasks"] == 2
    assert summary.json()["completed"] == 1
    assert summary.json()["overdue"] == 1
    assert summary.json()["projects"] == [
        {"name": "Launch", "total": 2, "completed": 1, "percent": 50}
    ]
    assert len(summary.json()["activity"]) == 7
    assert client.get("/api/v1/dashboard/summary", headers=member_headers).json()["total_tasks"] == 0


def test_invitation_is_admin_only_emailled_and_one_time(client: TestClient) -> None:
    admin = register_admin(client)
    headers = auth_headers(admin["access_token"])
    with patch("app.api.routes.admin.send_account_email") as send_email:
        invited = client.post(
            "/api/v1/admin/users/invites",
            headers=headers,
            json={"name": "Invited Teammate", "email": "invitee@example.com"},
        )
    assert invited.status_code == 201
    assert invited.json() == {"email": "invitee@example.com", "status": "invited"}
    assert send_email.call_count == 1
    invite_token = send_email.call_args.args[3]
    listing = client.get("/api/v1/admin/users", headers=headers).json()
    invitee = next(user for user in listing if user["email"] == "invitee@example.com")
    assert invitee["is_active"] is False
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "invitee@example.com", "password": "valid-password-123"},
    ).status_code == 401

    accepted = client.post(
        "/api/v1/auth/accept-invite",
        json={"token": invite_token, "password": "new-valid-password-123"},
    )
    assert accepted.status_code == 200
    assert accepted.json()["user"]["email"] == "invitee@example.com"
    assert client.post(
        "/api/v1/auth/accept-invite",
        json={"token": invite_token, "password": "another-password-123"},
    ).status_code == 400


def test_password_reset_is_single_use_and_revokes_old_refresh_token(client: TestClient) -> None:
    register(client, "member@example.com")
    old_refresh = client.cookies.get("taskflow_refresh")
    with patch("app.api.routes.auth.send_account_email") as send_email:
        requested = client.post(
            "/api/v1/auth/password-reset/request",
            json={"email": "member@example.com"},
        )
    assert requested.status_code == 202
    token = send_email.call_args.args[3]
    reset = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": token, "password": "new-valid-password-123"},
    )
    assert reset.status_code == 200
    client.cookies.set("taskflow_refresh", old_refresh, path="/api/v1/auth")
    assert client.post("/api/v1/auth/refresh").status_code == 401
    assert client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": token, "password": "another-password-123"},
    ).status_code == 400
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "member@example.com", "password": "new-valid-password-123"},
    ).status_code == 200


def test_invitation_requires_admin_and_email_delivery(client: TestClient) -> None:
    member = register(client, "member@example.com")
    response = client.post(
        "/api/v1/admin/users/invites",
        headers=auth_headers(member["access_token"]),
        json={"name": "Teammate", "email": "invitee@example.com"},
    )
    assert response.status_code == 403
    admin = register_admin(client)
    with patch("app.api.routes.admin.send_account_email", side_effect=RuntimeError("SMTP unavailable")):
        unavailable = client.post(
            "/api/v1/admin/users/invites",
            headers=auth_headers(admin["access_token"]),
            json={"name": "Teammate", "email": "invitee@example.com"},
        )
    assert unavailable.status_code == 503
    users = client.get("/api/v1/admin/users", headers=auth_headers(admin["access_token"])).json()
    assert not any(user["email"] == "invitee@example.com" for user in users)


def test_schema_has_only_users_and_tasks_tables() -> None:
    assert set(Base.metadata.tables) == {"users", "tasks"}


def test_password_hash_is_not_reversible_and_verifies() -> None:
    password_hash = hash_password("valid-password-123")
    assert password_hash != "valid-password-123"
    assert verify_password("valid-password-123", password_hash)
    assert not verify_password("wrong-password", password_hash)
