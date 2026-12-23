"""Provider conformance suite (Phase 3 plumbing; live at the Phase 4 gate, SA-7).

Runs every fixture × language through the real API (validation, quotas, normalisation) against
the providers named in VLP_CONFORMANCE_PROVIDERS (default: "mock").

IMPORTANT: a pass with the mock provider proves the platform's plumbing only. The mock executes
nothing, so it says NOTHING about sandboxing, limits or isolation. A provider is called
conformant only when this suite passes LIVE against it (Phase 4).
"""
import os
import shutil
import subprocess
import sys

import pytest

from conformance_fixtures import CASES, LANGUAGES
from conftest import Api

PROVIDERS = [p.strip() for p in os.environ.get("VLP_CONFORMANCE_PROVIDERS", "mock").split(",") if p.strip()]


@pytest.fixture(params=PROVIDERS)
def provider_api(request, tmp_path):
    from app import create_app
    from app.security import limiter
    limiter.clear()
    execution = {"provider": request.param, "user_per_min": 10_000}
    if request.param != "mock":   # live engine: VLP_EXEC_PROVIDER_URL / _TOKEN / _ADMIN_TOKEN as in production
        if not os.environ.get("VLP_EXEC_PROVIDER_URL"):
            pytest.skip(f"set VLP_EXEC_PROVIDER_URL to run the live {request.param} conformance suite")
        execution.update(provider_url=os.environ["VLP_EXEC_PROVIDER_URL"],
                         provider_token=os.environ.get("VLP_EXEC_PROVIDER_TOKEN", ""),
                         provider_admin_token=os.environ.get("VLP_EXEC_PROVIDER_ADMIN_TOKEN", ""))
    app = create_app({"TESTING": True, "DATABASE": str(tmp_path / "c.sqlite3"), "SECRET_KEY": "t", "EXECUTION": execution})
    api = Api(app.test_client())
    assert api.register().status_code == 201
    return api


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_conformance(provider_api, case, language):
    for _ in range(case.get("repeat", 1)):
        r = provider_api.post("/execution/runs", {"language": language, "source": case[language], "stdin": case["stdin"]})
        assert r.status_code == 200, r.get_json()
        result = r.get_json()["result"]
        assert case["expect"](result), (case["id"], language, result)
        assert len(result["stdout"]) <= 65536 and len(result["stderr"]) <= 65536


def _compile(language, source, tmp_path):
    if language == "cpp":
        f = tmp_path / "main.cpp"
        f.write_text(source)
        return subprocess.run(["g++", "-std=c++17", "-fsyntax-only", str(f)], capture_output=True, timeout=60)
    d = tmp_path / "j"
    d.mkdir()
    (d / "Main.java").write_text(source)
    return subprocess.run(["javac", "-d", str(d), str(d / "Main.java")], capture_output=True, timeout=120)


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_fixture_programs_are_valid(case, language, tmp_path):
    """Compile only (nothing is run): the fixtures must be real programs, so the live gate tests the engine, not typos."""
    if shutil.which("g++" if language == "cpp" else "javac") is None:
        pytest.skip(f"no local compiler for {language}")
    if language == "cpp" and sys.platform == "win32":
        pytest.skip("the C++ fixtures target Linux engines (POSIX headers such as unistd.h)")
    result = _compile(language, case[language], tmp_path)
    if case.get("compiles", True):
        assert result.returncode == 0, result.stderr.decode()[-2000:]
    else:
        assert result.returncode != 0
