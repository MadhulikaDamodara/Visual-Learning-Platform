"""Hardened verification of Netlify's signed-proxy token (X-Nf-Sign: an HS256 JWS in compact form).

Every malformed input must give False (never an exception: the header is attacker-controlled), and only a token
with a JSON-object header and payload, a correct HS256 signature, "iss": "netlify" and a finite future "exp" passes.
"""
import base64
import hashlib
import hmac
import json
import random
import string
import time

import pytest

from app import create_app, security
from app.security import MAX_PROXY_TOKEN_LENGTH, limiter, verify_proxy_signature

SECRET = "proxy-test-secret-0123456789abcdef"
NOW = 1_800_000_000
H = {"X-Requested-With": "VLP"}


def b64(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def seg(obj):
    return b64(obj if isinstance(obj, bytes) else json.dumps(obj, separators=(",", ":")).encode())


def sign(head, body, secret=SECRET):
    return b64(hmac.new(secret.encode(), f"{head}.{body}".encode(), hashlib.sha256).digest())


def tok(payload=None, header=None, secret=SECRET):
    """Signs exactly the given header and payload (objects, or raw JSON bytes) with HS256."""
    head = seg({"alg": "HS256", "typ": "JWT"} if header is None else header)
    body = seg({"iss": "netlify", "exp": NOW + 300} if payload is None else payload)
    return f"{head}.{body}.{sign(head, body, secret)}"


def ok(t, now=NOW, secret=SECRET):
    result = verify_proxy_signature(t, secret, now=now)
    assert isinstance(result, bool)
    return result


# ── valid, Netlify-compatible tokens ──────────────────────────────────────────

def test_netlify_emulator_token_format_is_accepted():
    """The exact shape scripts/netlify-emulator.mjs signs (and community reports describe for Netlify)."""
    assert ok(tok({"iss": "netlify", "site_url": "https://vlp.example", "exp": NOW + 60}))


def test_reported_netlify_claims_are_accepted():
    assert ok(tok({"iss": "netlify", "deploy_context": "production", "site_url": "https://vlp.example", "exp": NOW + 300}))


@pytest.mark.parametrize("header", [{"alg": "HS256", "typ": "JWT"}, {"alg": "HS256"}, {"typ": "JWT", "alg": "HS256", "kid": "x"}])
def test_header_variants_with_hs256_are_accepted(header):
    assert ok(tok(header=header))


def test_fractional_exp_and_real_clock():
    assert ok(tok({"iss": "netlify", "exp": NOW + 0.5}))
    assert verify_proxy_signature(tok({"iss": "netlify", "exp": int(time.time()) + 300}), SECRET)   # default clock


def test_signature_is_compared_in_constant_time(monkeypatch):
    calls = []
    real = hmac.compare_digest
    monkeypatch.setattr(security.hmac, "compare_digest", lambda a, b: calls.append(1) or real(a, b))
    assert ok(tok())
    assert calls == [1]


# ── expiration ────────────────────────────────────────────────────────────────

def test_missing_exp_is_rejected():
    assert not ok(tok({"iss": "netlify"}))
    assert not ok(tok({"iss": "netlify", "site_url": "https://vlp.example", "deploy_context": "production"}))


@pytest.mark.parametrize("exp", [NOW - 1, NOW - 0.001, NOW, 0, -1])
def test_expired_or_now_exp_is_rejected(exp):
    assert not ok(tok({"iss": "netlify", "exp": exp}))


def test_now_zero_is_an_explicit_time_not_a_default():
    assert ok(tok({"iss": "netlify", "exp": 10}), now=0)
    assert not ok(tok({"iss": "netlify", "exp": 10}), now=10)


@pytest.mark.parametrize("exp", ["1900000000", "soon", None, True, False, [NOW + 300], {"t": NOW + 300}, ""])
def test_non_numeric_exp_is_rejected(exp):
    assert not ok(tok({"iss": "netlify", "exp": exp}))


@pytest.mark.parametrize("raw", [b'{"iss":"netlify","exp":NaN}', b'{"iss":"netlify","exp":Infinity}',
                                 b'{"iss":"netlify","exp":-Infinity}', b'{"iss":"netlify","exp":1e999}'])
def test_non_finite_exp_is_rejected(raw):
    """Python's json accepts NaN/Infinity (and 1e999 becomes inf): previously NaN and Infinity passed."""
    assert not ok(tok(raw))


@pytest.mark.parametrize("exp,valid", [
    (10**400, True), (2**1024, True), (2**1024 + 1, True), (2**53 + 1, True), (NOW + 1, True),
    (-(10**400), False), (-(2**1024), False), (-(2**1024) - 1, False), (NOW, False),
])
def test_extremely_large_integer_exp_is_handled_exactly(exp, valid):
    """Integers beyond the float range made math.isfinite raise OverflowError. Integers are always finite;
    the policy is unchanged: exp must be strictly greater than now."""
    assert ok(tok({"iss": "netlify", "exp": exp})) is valid


@pytest.mark.parametrize("exp,valid", [(1.7976931348623157e308, True), (-1.7976931348623157e308, False),
                                       (float(NOW) + 0.25, True), (float(NOW), False), (5e-324, False)])
def test_extreme_finite_float_exp(exp, valid):
    assert ok(tok({"iss": "netlify", "exp": exp})) is valid


def test_integer_with_too_many_digits_is_rejected_without_an_exception(monkeypatch):
    """Python refuses to parse integers over 4,300 digits (ValueError). Such a token is over the length limit
    anyway; with the limit raised, the parse error must still give False."""
    raw = b'{"iss":"netlify","exp":' + b"9" * 5000 + b"}"
    assert not ok(tok(raw))
    monkeypatch.setattr(security, "MAX_PROXY_TOKEN_LENGTH", 100_000)
    assert not ok(tok(raw))
    assert ok(tok(b'{"iss":"netlify","exp":' + b"9" * 4000 + b"}"))   # a large but parseable integer


def expected_policy(payload, now=NOW):
    """Independent statement of the payload rule, used as the oracle for signed fuzzing."""
    if not isinstance(payload, dict) or payload.get("iss") != "netlify":
        return False
    exp = payload.get("exp")
    if type(exp) is int:
        return exp > now
    if type(exp) is float:
        return exp == exp and exp not in (float("inf"), float("-inf")) and exp > now
    return False


def test_signed_unusual_payloads_never_raise_and_follow_the_policy():
    rng = random.Random(5_034_935)
    exps = [NOW + 1, NOW, NOW - 1, 0, -1, 10**400, -(10**400), 2**1024, -(2**1024), 2**63, -(2**63), 1e308, -1e308,
            float(NOW) + 0.5, 0.0, -0.0, True, False, None, "", str(NOW + 300), [NOW + 300], {"v": NOW + 300}]
    issuers = ["netlify", "Netlify", "", None, 0, ["netlify"], {"iss": "netlify"}]
    junk = [None, 1, -1.5, "x", [], {}, [[[]]], {"a": {"b": [1, 2, {"c": None}]}}, "\u0000", "é", True]
    for _ in range(4000):
        payload = {}
        if rng.random() < 0.9:
            payload["iss"] = rng.choice(issuers)
        if rng.random() < 0.9:
            payload["exp"] = rng.choice(exps)
        for _ in range(rng.randint(0, 4)):
            payload[rng.choice(["site_url", "deploy_context", "nbf", "iat", "sub", "x" * rng.randint(1, 20)])] = rng.choice(junk)
        if rng.random() < 0.05:
            payload = rng.choice([[payload], "netlify", NOW + 300, None, True])
        t = tok(json.dumps(payload).encode())   # explicit JSON, so None is sent as null (tok(None) means "default")
        assert ok(t) is (expected_policy(payload) and len(t) <= MAX_PROXY_TOKEN_LENGTH), payload


# ── signature ────────────────────────────────────────────────────────────────

def test_wrong_secret_is_rejected():
    assert not ok(tok(secret="another-secret-0123456789abcdef"))


def test_tampered_payload_or_header_is_rejected():
    head, body, sig = tok().split(".")
    forged_body = seg({"iss": "netlify", "exp": NOW + 10**6, "admin": True})
    assert not ok(f"{head}.{forged_body}.{sig}")
    assert not ok(f"{seg({'alg': 'HS256', 'typ': 'JWS'})}.{body}.{sig}")


def test_signature_from_another_token_or_truncated_is_rejected():
    a, b = tok({"iss": "netlify", "exp": NOW + 1}).split("."), tok({"iss": "netlify", "exp": NOW + 2}).split(".")
    assert not ok(f"{a[0]}.{a[1]}.{b[2]}")
    raw = base64.urlsafe_b64decode(a[2] + "=")
    assert not ok(f"{a[0]}.{a[1]}.{b64(raw[:16])}")             # wrong length
    assert not ok(f"{a[0]}.{a[1]}.{b64(raw + b'x')}")
    assert not ok(f"{a[0]}.{a[1]}.")                            # empty signature


@pytest.mark.parametrize("alg", ["none", "None", "HS512", "RS256", "hs256", "", None])
def test_algorithm_other_than_hs256_is_rejected(alg):
    head = seg({"alg": alg, "typ": "JWT"}) if alg is not None else seg({"typ": "JWT"})
    body = seg({"iss": "netlify", "exp": NOW + 300})
    assert not ok(f"{head}.{body}.{sign(head, body)}")
    assert not ok(f"{head}.{body}.")


def test_no_secret_configured_is_rejected():
    assert not ok(tok(), secret=None)
    assert not ok(tok(), secret="")


# ── issuer ───────────────────────────────────────────────────────────────────

@pytest.mark.parametrize("iss", ["Netlify", "netlify.com", "https://netlify.com", " netlify", "", None, 1, ["netlify"]])
def test_wrong_issuer_is_rejected(iss):
    assert not ok(tok({"iss": iss, "exp": NOW + 300}))


def test_missing_issuer_is_rejected():
    assert not ok(tok({"exp": NOW + 300}))


# ── JSON structure ───────────────────────────────────────────────────────────

@pytest.mark.parametrize("raw", [b'["HS256"]', b'"HS256"', b"256", b"null", b"true", b"[]"])
def test_header_that_is_not_a_json_object_is_rejected_without_the_secret(raw):
    """Previously an AttributeError (a 500) for anyone: the header is read before the signature is checked."""
    body = seg({"iss": "netlify", "exp": NOW + 300})
    head = b64(raw)
    assert not ok(f"{head}.{body}.{sign(head, body)}")         # even correctly signed
    assert not ok(f"{head}.{body}.AAAA")                       # and by an outsider without the secret


@pytest.mark.parametrize("raw", [b'["netlify"]', b'"netlify"', b"1900000000", b"null", b"false", b"{}"])
def test_payload_that_is_not_a_json_object_or_lacks_claims_is_rejected(raw):
    assert not ok(tok(raw))


@pytest.mark.parametrize("raw", [b"{not json}", b'{"alg":"HS256"', b"\xff\xfe\x00", b""])
def test_header_that_is_not_json_is_rejected(raw):
    body = seg({"iss": "netlify", "exp": NOW + 300})
    head = b64(raw) if raw else ""
    assert not ok(f"{head}.{body}.{sign(head, body)}")


def test_deeply_nested_json_is_rejected_without_an_exception():
    deep = b"[" * 100_000 + b"]" * 100_000
    head, body = b64(deep), seg({"iss": "netlify", "exp": NOW + 300})
    assert not ok(f"{head}.{body}.AAAA")                       # far over the length limit
    nested = b'{"a":' * 900 + b"1" + b"}" * 900
    head2 = b64(nested)
    assert len(f"{head2}.{body}.") > MAX_PROXY_TOKEN_LENGTH or not ok(f"{head2}.{body}.{sign(head2, body)}")


# ── malformed tokens ─────────────────────────────────────────────────────────

@pytest.mark.parametrize("value", [None, "", b"a.b.c", 123, ["a", "b", "c"], "garbage", "a.b", "a.b.c.d",
                                   "..", ".x.y", "x..y", "x.y.", "....", " . . "])
def test_malformed_tokens_are_rejected(value):
    assert not ok(value)


def test_non_base64url_characters_are_rejected():
    head, body, sig = tok().split(".")
    for bad in (head + "=", head.replace(head[0], "+", 1), "/" + head, head + " ", head + "\n", head + "!"):
        assert not ok(f"{bad}.{body}.{sig}")
    assert not ok(f"{head}.{body}.{sig}==")
    assert not ok(f"{head}.{body.replace(body[-1], '/', 1)}.{sig}")


def test_non_canonical_base64url_signature_is_rejected():
    """The last character of a 32-byte value carries 4 unused bits; a lenient decoder accepts several strings
    for the same signature. Only the canonical encoding (unused bits zero) is accepted."""
    head, body, sig = tok().split(".")
    alphabet = string.ascii_uppercase + string.ascii_lowercase + string.digits + "-_"
    i = alphabet.index(sig[-1])
    variants = [sig[:-1] + alphabet[(i & ~0b1111) | low] for low in range(16)]
    assert sum(ok(f"{head}.{body}.{v}") for v in variants) == 1 and ok(f"{head}.{body}.{sig}")


def test_oversized_token_is_rejected():
    big = tok({"iss": "netlify", "exp": NOW + 300, "pad": "x" * MAX_PROXY_TOKEN_LENGTH})
    assert len(big) > MAX_PROXY_TOKEN_LENGTH and not ok(big)


def test_random_input_never_raises():
    rng = random.Random(20261228)
    alphabet = string.ascii_letters + string.digits + "-_.=+/ {}[]\":,\x00\xff"
    for _ in range(3000):
        n = rng.randint(0, 120)
        assert ok("".join(rng.choice(alphabet) for _ in range(n))) is False
    head, body, sig = tok().split(".")
    for _ in range(1000):   # single-character mutations of a valid token
        t = list(f"{head}.{body}.{sig}")
        i = rng.randrange(len(t))
        t[i] = rng.choice(alphabet)
        result = ok("".join(t))
        assert result is False or "".join(t) == f"{head}.{body}.{sig}"


# ── through the app: no 500s, guard and client address unchanged in spirit ───

@pytest.fixture
def make(tmp_path):
    def build(**cfg):
        limiter.clear()
        base = {"TESTING": True, "DATABASE": str(tmp_path / "d.sqlite3"), "SECRET_KEY": "k", "PROXY_SIGNATURE_SECRET": SECRET}
        return create_app({**base, **cfg})
    yield build
    limiter.clear()


def live(payload=None, header=None):
    p = {"iss": "netlify", "site_url": "https://vlp.example", "exp": int(time.time()) + 300}
    return tok(p if payload is None else payload, header)


def test_crafted_header_gives_a_normal_answer_not_a_500(make):
    c = make().test_client()
    body = seg({"iss": "netlify", "exp": int(time.time()) + 300})
    crafted = f"{b64(b'[1]')}.{body}.AAAA"
    r = c.get("/api/health", headers={"X-Nf-Sign": crafted})
    assert r.status_code == 200 and r.get_json()["proxy"]["signed"] is False
    r = c.post("/api/auth/login", json={"email": "a@example.com", "password": "x" * 10}, headers={**H, "X-Nf-Sign": crafted})
    assert r.status_code == 401


def test_guard_rejects_missing_exp_and_accepts_netlify_token(make):
    c = make(REQUIRE_PROXY_SIGNATURE=True).test_client()
    no_exp = tok({"iss": "netlify", "site_url": "https://vlp.example"})
    assert c.get("/api/auth/me", headers={"X-Nf-Sign": no_exp}).status_code == 403
    assert c.get("/api/auth/me", headers={"X-Nf-Sign": f"{b64(b'[]')}.e30.AAAA"}).status_code == 403
    assert c.get("/api/auth/me", headers={"X-Nf-Sign": live()}).status_code == 200
    assert c.get("/api/health").status_code == 200   # the health check stays exempt


def test_unsigned_or_expired_client_ip_header_is_not_trusted(make):
    app = make()
    expired = tok({"iss": "netlify", "exp": int(time.time()) - 1})
    for sign_header in (expired, tok({"iss": "netlify"}), None):
        headers = {"X-Nf-Client-Connection-Ip": "203.0.113.5"}
        if sign_header:
            headers["X-Nf-Sign"] = sign_header
        with app.test_request_context("/api/health", headers=headers, environ_base={"REMOTE_ADDR": "198.51.100.1"}):
            assert security.client_ip() == "198.51.100.1"
    with app.test_request_context("/api/health", headers={"X-Nf-Sign": live(), "X-Nf-Client-Connection-Ip": "203.0.113.5"},
                                  environ_base={"REMOTE_ADDR": "198.51.100.1"}):
        assert security.client_ip() == "203.0.113.5"
