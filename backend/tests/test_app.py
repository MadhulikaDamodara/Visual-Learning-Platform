import pytest

from app import create_app, db


def test_security_headers_on_api(api):
    r = api.get("/health")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "DENY"
    assert r.headers["Content-Security-Policy"].startswith("default-src 'none'")
    assert r.headers["Cache-Control"] == "no-store"


def test_unknown_api_route_is_json_404(api):
    r = api.get("/does-not-exist")
    assert r.status_code == 404
    assert r.get_json()["error"]["message"]


def test_wrong_method_is_json_405(api):
    r = api.c.get("/api/auth/login")
    assert r.status_code == 405 and "error" in r.get_json()


def test_large_body_rejected(api):
    r = api.post("/auth/login", {"email": "a" * 600_000, "password": "x"})
    assert r.status_code == 413


def test_internal_errors_do_not_leak_details(app, monkeypatch):
    def boom():
        raise RuntimeError("secret internal detail")
    app.add_url_rule("/api/boom-test", "boom", boom)
    r = app.test_client().get("/api/boom-test")
    assert r.status_code == 500
    assert "secret" not in r.get_data(as_text=True)


def test_migrations_are_idempotent(tmp_path):
    path = str(tmp_path / "m.sqlite3")
    assert db.migrate(path) == len(db.MIGRATIONS)
    assert db.migrate(path) == len(db.MIGRATIONS)  # second run is a no-op


def test_production_requires_secret(tmp_path, monkeypatch):
    monkeypatch.setenv("VLP_ENV", "production")
    monkeypatch.delenv("VLP_SECRET_KEY", raising=False)
    monkeypatch.setenv("VLP_DATABASE", str(tmp_path / "p.sqlite3"))
    with pytest.raises(RuntimeError):
        create_app()


def test_production_cookie_is_secure(tmp_path, monkeypatch):
    monkeypatch.setenv("VLP_ENV", "production")
    monkeypatch.setenv("VLP_SECRET_KEY", "x" * 64)
    monkeypatch.setenv("VLP_DATABASE", str(tmp_path / "p.sqlite3"))
    assert create_app().config["SESSION_COOKIE_SECURE"] is True


def test_serves_spa_when_dist_configured(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><div id=root></div>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    app = create_app({"TESTING": True, "DATABASE": str(tmp_path / "s.sqlite3"), "FRONTEND_DIST": str(dist)})
    c = app.test_client()
    assert "id=root" in c.get("/dsa/sorting/bubble-sort").get_data(as_text=True)  # client-side route → index.html
    assert c.get("/assets/app.js").get_data(as_text=True) == "console.log(1)"
    assert c.get("/api/nope").status_code == 404                                 # API stays JSON
    assert "script-src 'self'" in c.get("/").headers["Content-Security-Policy"]
