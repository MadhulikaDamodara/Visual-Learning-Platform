import os
import sqlite3


def test_health(api):
    r = api.get("/health")
    assert r.status_code == 200
    assert r.get_json() == {"status": "ok", "database": "ok", "registration": "open",   # defaults
                            "journal_mode": (os.environ.get("VLP_SQLITE_JOURNAL_MODE") or "wal").strip().lower(),
                            "execution": "not_configured",   # Phase 3: no provider by default
                            "proxy": {"signed": False, "client_ip_source": "remote"}}   # deployment: not behind the signed proxy


def test_register_logs_in_and_hashes_password(api, app):
    r = api.register()
    assert r.status_code == 201
    user = r.get_json()["user"]
    assert user["email"] == "ada@example.com" and user["display_name"] == "Ada"
    assert "password_hash" not in user
    assert api.get("/auth/me").get_json()["user"]["id"] == user["id"]
    conn = sqlite3.connect(app.config["DATABASE"])
    stored = conn.execute("SELECT password_hash FROM users").fetchone()[0]
    assert stored != "secret123" and stored.startswith(("scrypt:", "pbkdf2:"))


def test_session_cookie_flags(api):
    r = api.register()
    cookie = r.headers["Set-Cookie"]
    assert "HttpOnly" in cookie and "SameSite=Lax" in cookie


def test_register_validation_reports_every_field(api):
    r = api.post("/auth/register", {"display_name": "A", "email": "nope", "password": "short"})
    assert r.status_code == 400
    assert set(r.get_json()["error"]["fields"]) == {"display_name", "email", "password"}


def test_password_needs_letter_and_digit(api):
    r = api.register(password="onlyletters")
    assert r.status_code == 400
    assert "letter and one number" in r.get_json()["error"]["fields"]["password"]


def test_duplicate_email_is_case_insensitive(api, make_api):
    assert api.register().status_code == 201
    r = make_api().register(email="ADA@Example.com")
    assert r.status_code == 409


def test_login_success_and_generic_failure(api, make_api):
    api.register()
    other = make_api()
    assert other.login().status_code == 200
    wrong_pw = make_api().login(password="wrongpass1")
    unknown = make_api().login(email="nobody@example.com")
    assert wrong_pw.status_code == unknown.status_code == 401
    assert wrong_pw.get_json() == unknown.get_json()  # no user enumeration


def test_login_rate_limited(api):
    api.register()
    codes = [api.login(password="wrongpass1").status_code for _ in range(11)]
    assert codes[:10] == [401] * 10
    assert codes[10] == 429


def test_logout_clears_session(api, user):
    assert api.post("/auth/logout").status_code == 200
    assert api.get("/auth/me").get_json() == {"user": None}


def test_me_without_session(api):
    assert api.get("/auth/me").get_json() == {"user": None}


def test_csrf_header_required(api):
    r = api.post("/auth/register", {"display_name": "Ada", "email": "a@b.co", "password": "secret123"}, headers={})
    assert r.status_code == 403


def test_non_json_body_rejected(api):
    r = api.c.post("/api/auth/login", data="email=a&password=b", headers={"X-Requested-With": "VLP", "Content-Type": "application/x-www-form-urlencoded"})
    assert r.status_code == 415


def test_profile_update(api, user):
    r = api.patch("/auth/profile", {"display_name": "Ada Lovelace"})
    assert r.status_code == 200 and r.get_json()["user"]["display_name"] == "Ada Lovelace"
    assert api.patch("/auth/profile", {"display_name": "x" * 41}).status_code == 400


def test_password_change_invalidates_other_sessions(api, make_api, user):
    other = make_api()
    assert other.login().status_code == 200
    assert api.post("/auth/password", {"current_password": "wrong", "new_password": "newpass123"}).status_code == 400
    assert api.post("/auth/password", {"current_password": "secret123", "new_password": "newpass123"}).status_code == 200
    assert api.get("/auth/me").get_json()["user"] is not None       # this session survives
    assert other.get("/auth/me").get_json()["user"] is None          # the other one is logged out
    assert make_api().login(password="newpass123").status_code == 200
    assert make_api().login(password="secret123").status_code == 401


def test_delete_account_cascades(api, app, user):
    api.put("/me/progress/sorting/bubble-sort", {"status": "completed"})
    api.put("/me/bookmarks/sorting/bubble-sort")
    api.post("/me/attempts", {"lesson_key": "sorting/bubble-sort", "question_id": "q1", "question_type": "mcq", "correct": True})
    assert api.delete("/auth/account", {"password": "nope"}).status_code == 400
    assert api.delete("/auth/account", {"password": "secret123"}).status_code == 200
    assert api.get("/auth/me").get_json()["user"] is None
    conn = sqlite3.connect(app.config["DATABASE"])
    for table in ("users", "progress", "bookmarks", "attempts", "activity"):
        assert conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] == 0, table


def test_tampered_session_cookie_is_ignored(api, user):
    api.c.set_cookie("vlp_session", "forged.value.signature", domain="localhost")
    assert api.get("/auth/me").get_json()["user"] is None
