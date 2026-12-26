"""deploy/pythonanywhere/wsgi.py: the PythonAnywhere WSGI file loads secrets safely and starts the app with the
settings that host needs (rollback journal, sign-ups closed, signature not yet enforced)."""
import importlib.util
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = ROOT / "deploy" / "pythonanywhere" / "wsgi.py"
GOOD = "VLP_SECRET_KEY=" + "k" * 48 + "\nVLP_PROXY_SIGNATURE_SECRET=" + "p" * 48 + "\n"
KEYS = ("VLP_SECRET_KEY", "VLP_PROXY_SIGNATURE_SECRET", "VLP_ENV", "VLP_DATABASE", "VLP_SQLITE_JOURNAL_MODE",
        "VLP_REQUIRE_PROXY_SIGNATURE", "VLP_REGISTRATION")


@pytest.fixture
def home(tmp_path, monkeypatch):
    (tmp_path / "visual-learning-platform").symlink_to(ROOT)
    monkeypatch.setenv("HOME", str(tmp_path))
    for k in KEYS:
        monkeypatch.delenv(k, raising=False)
    yield tmp_path
    for k in KEYS:   # the template sets os.environ directly; never leak it into other tests
        os.environ.pop(k, None)


def load(home, secrets=GOOD, mode=0o600):
    if secrets is not None:
        f = home / ".vlp-secrets"
        f.write_text(secrets)
        f.chmod(mode)
    spec = importlib.util.spec_from_file_location(f"pa_wsgi_{id(home)}", TEMPLATE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_starts_the_app_with_the_pythonanywhere_settings(home):
    from app.security import limiter
    limiter.clear()
    app = load(home).application
    assert app.config["DATABASE"] == str(home / "vlp-data" / "vlp.sqlite3")
    assert app.config["SQLITE_JOURNAL_MODE"] == "delete"
    assert app.config["REGISTRATION_OPEN"] is False
    assert app.config["REQUIRE_PROXY_SIGNATURE"] is False
    assert app.config["SESSION_COOKIE_SECURE"] is True             # production
    assert app.config["SECRET_KEY"] == "k" * 48
    assert app.config["PROXY_SIGNATURE_SECRET"] == "p" * 48
    health = app.test_client().get("/api/health").get_json()
    assert (health["journal_mode"], health["registration"]) == ("delete", "closed")
    assert sys.path[0] == str(home / "visual-learning-platform" / "backend")
    limiter.clear()


@pytest.mark.parametrize("mode", [0o640, 0o604, 0o644, 0o660])
def test_refuses_a_secrets_file_others_can_read(home, mode):
    with pytest.raises(RuntimeError, match="chmod 600"):
        load(home, mode=mode)


@pytest.mark.parametrize("text, message", [
    (None, "is missing"),
    ("VLP_SECRET_KEY=" + "k" * 48 + "\n", "missing VLP_PROXY_SIGNATURE_SECRET"),
    (GOOD + "VLP_DATABASE=/tmp/x\n", "expected one of"),
    (GOOD + "just text\n", "expected one of"),
    ("VLP_SECRET_KEY=short\nVLP_PROXY_SIGNATURE_SECRET=" + "p" * 48, "too short"),
])
def test_refuses_missing_or_unexpected_secrets(home, text, message):
    with pytest.raises(RuntimeError, match=message):
        load(home, secrets=text)


def test_comments_and_blank_lines_are_allowed(home):
    module = load(home, secrets="# VLP secrets\n\n" + GOOD)
    assert module.application.config["SECRET_KEY"] == "k" * 48
