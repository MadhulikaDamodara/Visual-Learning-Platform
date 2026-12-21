import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app  # noqa: E402
from app.security import limiter  # noqa: E402

H = {"X-Requested-With": "VLP"}


class Api:
    """Small wrapper so tests read like the frontend's API client."""

    def __init__(self, client):
        self.c = client

    def get(self, path):
        return self.c.get(f"/api{path}")

    def post(self, path, json=None, headers=H):
        return self.c.post(f"/api{path}", json=json if json is not None else {}, headers=headers)

    def put(self, path, json=None):
        return self.c.put(f"/api{path}", json=json if json is not None else {}, headers=H)

    def patch(self, path, json=None):
        return self.c.patch(f"/api{path}", json=json if json is not None else {}, headers=H)

    def delete(self, path, json=None):
        if json is None:
            return self.c.delete(f"/api{path}", headers=H)
        return self.c.delete(f"/api{path}", json=json, headers=H)

    def register(self, email="ada@example.com", password="secret123", name="Ada"):
        return self.post("/auth/register", {"display_name": name, "email": email, "password": password})

    def login(self, email="ada@example.com", password="secret123"):
        return self.post("/auth/login", {"email": email, "password": password})


@pytest.fixture
def app(tmp_path):
    limiter.clear()
    application = create_app({"TESTING": True, "DATABASE": str(tmp_path / "test.sqlite3"), "SECRET_KEY": "test-secret"})
    yield application
    limiter.clear()


@pytest.fixture
def api(app):
    return Api(app.test_client())


@pytest.fixture
def make_api(app):
    return lambda: Api(app.test_client())


@pytest.fixture
def user(api):
    r = api.register()
    assert r.status_code == 201
    return r.get_json()["user"]
