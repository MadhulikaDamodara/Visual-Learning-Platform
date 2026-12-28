"""Phase 6 — the six coding exercises (src/exercises/exercises.json).

Runs every reference solution (Python, and C++/Java when g++/javac exist) against every test, and
checks every starter compiles/runs but does NOT already pass (so the exercise is real). Runs locally,
outside Flask — this is test tooling, not the product's execution path.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SOLUTIONS = Path(__file__).resolve().parent / "exercise_solutions"
DATA = json.loads((ROOT / "src/exercises/exercises.json").read_text())
EXERCISES = DATA["exercises"]
LANGS = ("python", "cpp", "java")
EXT = {"python": "py", "cpp": "cpp", "java": "java"}


def tokens(text):
    return text.split()


def check(strategy, actual, expected):
    """Mirror of src/exercises/checker.js (a test there keeps the two in step)."""
    if strategy == "io-exact":
        return actual.rstrip("\n") == expected.rstrip("\n")
    return tokens(actual) == tokens(expected)


def build(language, source, workdir):
    """Returns the command that runs the program, or None if the toolchain is missing."""
    workdir = Path(workdir)
    if language == "python":
        (workdir / "main.py").write_text(source)
        return [sys.executable, str(workdir / "main.py")]
    if language == "cpp":
        if not shutil.which("g++"):
            return None
        (workdir / "main.cpp").write_text(source)
        subprocess.run(["g++", "-std=c++17", "-O1", "-o", str(workdir / "main"), str(workdir / "main.cpp")], check=True, capture_output=True, timeout=120)
        return [str(workdir / "main")]
    if not shutil.which("javac"):
        return None
    (workdir / "Main.java").write_text(source)
    subprocess.run(["javac", "-d", str(workdir), str(workdir / "Main.java")], check=True, capture_output=True, timeout=120)
    return ["java", "-cp", str(workdir), "Main"]


def run_all(cmd, exercise):
    results = []
    for test in exercise["tests"]:
        p = subprocess.run(cmd, input=test["stdin"], capture_output=True, text=True, timeout=30)
        results.append(p.returncode == 0 and check(exercise["check"]["strategy"], p.stdout, test["expected"]))
    return results


def test_schema():
    assert DATA["schemaVersion"] == 1 and len(EXERCISES) == 6
    ids = [e["id"] for e in EXERCISES]
    assert len(set(ids)) == 6
    for e in EXERCISES:
        assert set(e) >= {"id", "version", "title", "prompt", "difficulty", "lessonKey", "languages", "tests", "check", "hints", "explanation"}
        assert set(e["languages"]) == set(LANGS) and e["check"]["strategy"] in ("io-exact", "io-tokens")
        vis = [t["visibility"] for t in e["tests"]]
        assert vis.count("sample") >= 1 and vis.count("after-submit") >= 2 and set(vis) <= {"sample", "after-submit"}
        assert len({t["id"] for t in e["tests"]}) == len(e["tests"])


@pytest.mark.parametrize("language", LANGS)
@pytest.mark.parametrize("exercise", EXERCISES, ids=[e["id"] for e in EXERCISES])
def test_reference_solution_passes_every_test(exercise, language, tmp_path):
    cmd = build(language, (SOLUTIONS / f"{exercise['id']}.{EXT[language]}").read_text(), tmp_path)
    if cmd is None:
        pytest.skip(f"no local toolchain for {language}")
    assert run_all(cmd, exercise) == [True] * len(exercise["tests"])


@pytest.mark.parametrize("language", LANGS)
@pytest.mark.parametrize("exercise", EXERCISES, ids=[e["id"] for e in EXERCISES])
def test_starter_runs_but_does_not_already_pass(exercise, language, tmp_path):
    cmd = build(language, exercise["languages"][language]["starter"], tmp_path)
    if cmd is None:
        pytest.skip(f"no local toolchain for {language}")
    assert not all(run_all(cmd, exercise))


def test_solutions_are_not_shipped():
    bundle_sources = list((ROOT / "src").rglob("*.js")) + list((ROOT / "src").rglob("*.jsx")) + [ROOT / "src/exercises/exercises.json"]
    marker = "a, b = b, a + b"   # a line from the Fibonacci reference solution
    assert not any(marker in p.read_text() for p in bundle_sources)


def test_migration_v5_accepts_write_code_and_rolls_back(tmp_path):
    import sqlite3
    from app import db
    path = str(tmp_path / "v5.sqlite3")
    assert db.migrate(path) == 5
    conn = sqlite3.connect(path)
    conn.execute("INSERT INTO users (email, display_name, password_hash, created_at) VALUES ('a@b.co', 'A', 'h', 'now')")
    for qt in ("mcq", "write-code"):
        conn.execute("INSERT INTO attempts (user_id, lesson_key, question_id, question_type, correct, created_at) VALUES (1, 'a/b', ?, ?, 1, 'now')", (qt, qt))
    conn.commit()
    conn.executescript(db.ROLLBACK_V5)
    assert conn.execute("PRAGMA user_version").fetchone()[0] == 4
    assert [r[0] for r in conn.execute("SELECT question_type FROM attempts")] == ["mcq"]
    conn.close()
    assert db.migrate(path) == 5


def test_api_accepts_write_code_attempts(api, user):
    r = api.post("/me/attempts", {"lesson_key": "dp/fibonacci", "question_id": "exercise/fibonacci-dp", "question_type": "write-code",
                                  "correct": True, "hint_used": False, "client_id": "exercise-fib-0001"})
    assert r.status_code == 201
    stats = api.get("/me/state").get_json()["stats"]
    assert stats["latest"]["dp/fibonacci"] == {"exercise/fibonacci-dp": True}
