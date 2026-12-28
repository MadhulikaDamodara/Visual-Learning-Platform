"""Netlify + Render deployment: signed site proxy, client address behind proxies, and the proxy guard."""
import base64
import hashlib
import hmac
import json
import time

import pytest

from app import create_app
from app.security import limiter, verify_proxy_signature

SECRET = "proxy-test-secret"
H = {"X-Requested-With": "VLP"}


def b64(obj):
    raw = json.dumps(obj, separators=(",", ":")).encode() if not isinstance(obj, bytes) else obj
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


NO_EXP = object()


def token(secret=SECRET, alg="HS256", iss="netlify", exp=None):
    """A Netlify-style X-Nf-Sign token. exp defaults to five minutes from now; exp=NO_EXP leaves the claim out."""
    payload = {"iss": iss, "site_url": "https://vlp.example"}
    if exp is not NO_EXP:
        payload["exp"] = int(time.time()) + 300 if exp is None else exp
    head, body = b64({"alg": alg, "typ": "JWT"}), b64(payload)
    sig = hmac.new(secret.encode(), f"{head}.{body}".encode(), hashlib.sha256).digest()
    return f"{head}.{body}.{b64(sig)}"


@pytest.fixture
def make(tmp_path):
    def build(**cfg):
        limiter.clear()
        base = {"TESTING": True, "DATABASE": str(tmp_path / "d.sqlite3"), "SECRET_KEY": "k", "PROXY_SIGNATURE_SECRET": SECRET}
        return create_app({**base, **cfg})
    yield build
    limiter.clear()


def test_signature_verification():
    assert verify_proxy_signature(token(), SECRET)
    assert verify_proxy_signature(token(exp=time.time() + 60), SECRET)
    assert not verify_proxy_signature(token(exp=NO_EXP), SECRET)                      # expiry is required
    assert not verify_proxy_signature(token(exp=time.time() - 1), SECRET)            # expired
    assert not verify_proxy_signature(token(secret="other"), SECRET)                  # wrong key
    assert not verify_proxy_signature(token(iss="someone"), SECRET)                   # wrong issuer
    assert not verify_proxy_signature(token(alg="none"), SECRET)                      # algorithm downgrade
    t = token().split(".")
    assert not verify_proxy_signature(f"{t[0]}.{b64({'iss': 'netlify', 'admin': True})}.{t[2]}", SECRET)  # tampered
    assert not verify_proxy_signature("garbage", SECRET)
    assert not verify_proxy_signature(token(), None)                                  # no secret configured


def register(client, email, ip, signed=True):
    headers = {**H, "X-Nf-Client-Connection-Ip": ip}
    if signed:
        headers["X-Nf-Sign"] = token()
    return client.post("/api/auth/register", json={"display_name": "Ada", "email": email, "password": "secret123"}, headers=headers)


def test_signed_requests_are_rate_limited_per_real_client(make):
    app = make(REGISTER_PER_IP_PER_HOUR=2)
    c = app.test_client()
    # Two different students behind the same proxy each get their own allowance.
    for ip in ("203.0.113.1", "203.0.113.2"):
        assert register(c, f"a{ip}@x.org", ip).status_code == 201
        assert register(c, f"b{ip}@x.org", ip).status_code == 201
        assert register(c, f"c{ip}@x.org", ip).status_code == 429


def test_unsigned_client_ip_header_is_ignored(make):
    app = make(REGISTER_PER_IP_PER_HOUR=2)
    c = app.test_client()
    # Without a valid signature, a forged header cannot buy a fresh allowance.
    assert register(c, "a@x.org", "198.51.100.1", signed=False).status_code == 201
    assert register(c, "b@x.org", "198.51.100.2", signed=False).status_code == 201
    assert register(c, "c@x.org", "198.51.100.3", signed=False).status_code == 429


def test_forwarded_for_fallback_when_netlify_header_missing(make):
    app = make()
    with app.test_request_context("/api/health", headers={"X-Nf-Sign": token(), "X-Forwarded-For": "203.0.113.9, 10.1.2.3"}):
        from app.security import client_ip, proxied_client_ip
        assert proxied_client_ip() == ("203.0.113.9", "x-forwarded-for")
        assert client_ip() == "203.0.113.9"


def test_guard_requires_signature_except_health(make):
    app = make(REQUIRE_PROXY_SIGNATURE=True)
    c = app.test_client()
    assert c.get("/api/health").status_code == 200                               # host health check
    r = c.get("/api/auth/me")
    assert r.status_code == 403 and "through the website" in r.get_json()["error"]["message"]
    assert c.get("/api/auth/me", headers={"X-Nf-Sign": token(secret="nope")}).status_code == 403
    assert c.get("/api/auth/me", headers={"X-Nf-Sign": token()}).status_code == 200


def test_health_reports_proxy_status_without_addresses(make):
    c = make().test_client()
    assert c.get("/api/health").get_json()["proxy"] == {"signed": False, "client_ip_source": "remote"}
    body = c.get("/api/health", headers={"X-Nf-Sign": token(), "X-Nf-Client-Connection-Ip": "203.0.113.7"}).get_json()
    assert body["proxy"] == {"signed": True, "client_ip_source": "x-nf-client-connection-ip"}
    assert "203.0.113.7" not in json.dumps(body)


def test_require_without_secret_fails_fast(tmp_path):
    with pytest.raises(RuntimeError, match="VLP_PROXY_SIGNATURE_SECRET"):
        create_app({"TESTING": True, "DATABASE": str(tmp_path / "e.sqlite3"), "SECRET_KEY": "k", "REQUIRE_PROXY_SIGNATURE": True, "PROXY_SIGNATURE_SECRET": None})


def test_session_cookie_is_first_party_secure_in_production(tmp_path, monkeypatch):
    monkeypatch.setenv("VLP_ENV", "production")
    monkeypatch.setenv("VLP_SECRET_KEY", "prod-secret")
    monkeypatch.setenv("VLP_DATABASE", str(tmp_path / "p.sqlite3"))
    limiter.clear()
    app = create_app()
    assert app.config["SESSION_COOKIE_SECURE"] is True
    assert app.config["SESSION_COOKIE_SAMESITE"] == "Lax"
    assert app.config["SESSION_COOKIE_HTTPONLY"] is True
    assert app.config["RATE_LIMIT_BACKEND"] == "sqlite"
