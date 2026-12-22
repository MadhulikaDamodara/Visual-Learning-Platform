"""Phase 2 (browser Python): production headers for the sandboxed runner and the
self-hosted Pyodide files when Flask serves the built frontend (VLP_FRONTEND_DIST)."""
import gzip

import pytest

from app import create_app
from app.security import PYODIDE_VERSION, runner_csp

VERSION_DIR = f"pyodide/{PYODIDE_VERSION}"


@pytest.fixture
def dist_client(tmp_path):
    dist = tmp_path / "dist"
    (dist / VERSION_DIR).mkdir(parents=True)
    (dist / "runner").mkdir()
    (dist / "index.html").write_text("<!doctype html><title>app</title>")
    (dist / "runner" / "python.html").write_text("<!doctype html><script src='/runner/python-runner.js'></script>")
    (dist / "runner" / "python-runner.js").write_text("/* runner */")
    wasm = b"\0asm" + b"\x01" * 4000
    (dist / VERSION_DIR / "pyodide.asm.wasm").write_bytes(wasm)
    (dist / VERSION_DIR / "pyodide.asm.wasm.gz").write_bytes(gzip.compress(wasm))
    (dist / VERSION_DIR / "pyodide.asm.wasm.br").write_bytes(b"brotli-bytes")
    (dist / VERSION_DIR / "pyodide.mjs").write_text("export const loadPyodide = 1;")
    (dist / VERSION_DIR / "python_stdlib.zip").write_bytes(b"PK\x03\x04")
    (dist / "secret.txt").write_text("not a pyodide file")
    app = create_app({"TESTING": True, "DATABASE": str(tmp_path / "t.sqlite3"), "SECRET_KEY": "x", "FRONTEND_DIST": str(dist)})
    return app.test_client()


def test_runner_page_gets_its_own_sandbox_csp_and_may_be_framed_by_the_app_only(dist_client):
    r = dist_client.get("/runner/python.html", base_url="http://vlp.test")
    assert r.status_code == 200
    csp = r.headers["Content-Security-Policy"]
    assert csp == runner_csp("http://vlp.test")
    assert "sandbox allow-scripts" in csp and "frame-ancestors http://vlp.test" in csp
    assert "connect-src http://vlp.test/pyodide/314.0.8/;" in csp and "default-src 'none'" in csp
    assert "allow-same-origin" not in csp and "unsafe-eval'" not in csp.replace("wasm-unsafe-eval", "")
    assert r.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert r.headers["Referrer-Policy"] == "no-referrer"
    assert dist_client.get("/runner/python-runner.js", base_url="http://vlp.test").headers["Content-Security-Policy"] == runner_csp("http://vlp.test")


def test_the_rest_of_the_app_keeps_deny_framing_and_the_spa_csp(dist_client):
    r = dist_client.get("/")
    assert r.headers["X-Frame-Options"] == "DENY"
    assert "frame-ancestors 'none'" in r.headers["Content-Security-Policy"]
    assert "sandbox" not in r.headers["Content-Security-Policy"]
    api = dist_client.get("/api/health")
    assert api.headers["X-Frame-Options"] == "DENY" and "Access-Control-Allow-Origin" not in api.headers


def test_pyodide_assets_have_cors_immutable_caching_and_wasm_type(dist_client):
    r = dist_client.get(f"/{VERSION_DIR}/pyodide.asm.wasm", headers={"Accept-Encoding": "identity"})
    assert r.status_code == 200
    assert r.mimetype == "application/wasm"
    assert r.headers["Access-Control-Allow-Origin"] == "*"
    assert r.headers["Cross-Origin-Resource-Policy"] == "cross-origin"
    assert r.headers["Cache-Control"] == "public, max-age=31536000, immutable"
    assert "Content-Encoding" not in r.headers and r.data.startswith(b"\0asm")
    assert dist_client.get(f"/{VERSION_DIR}/pyodide.mjs").mimetype == "text/javascript"


def test_precompressed_copies_are_served_to_browsers_that_accept_them(dist_client):
    br = dist_client.get(f"/{VERSION_DIR}/pyodide.asm.wasm", headers={"Accept-Encoding": "gzip, deflate, br, zstd"})
    assert br.headers["Content-Encoding"] == "br" and br.mimetype == "application/wasm" and br.data == b"brotli-bytes"
    gz = dist_client.get(f"/{VERSION_DIR}/pyodide.asm.wasm", headers={"Accept-Encoding": "gzip"})
    assert gz.headers["Content-Encoding"] == "gzip" and gzip.decompress(gz.data).startswith(b"\0asm")
    assert "Accept-Encoding" in gz.headers["Vary"]
    # "abr" is not "br": tokens are compared whole
    assert "Content-Encoding" not in dist_client.get(f"/{VERSION_DIR}/pyodide.asm.wasm", headers={"Accept-Encoding": "abr"}).headers
    # No compressed copy (already-compressed zip): served as is
    z = dist_client.get(f"/{VERSION_DIR}/python_stdlib.zip", headers={"Accept-Encoding": "br, gzip"})
    assert z.status_code == 200 and "Content-Encoding" not in z.headers and z.mimetype == "application/zip"


def test_only_pyodide_file_types_are_served_from_the_pyodide_path(dist_client):
    assert dist_client.get(f"/{VERSION_DIR}/missing.wasm").status_code == 404
    assert dist_client.get(f"/{VERSION_DIR}/../../secret.txt").status_code == 404
    assert dist_client.get("/pyodide/../secret.txt").status_code in (404, 200) and \
        b"not a pyodide file" not in dist_client.get(f"/{VERSION_DIR}/../../secret.txt").data
    r = dist_client.get(f"/{VERSION_DIR}/missing.wasm")
    assert "Access-Control-Allow-Origin" not in r.headers
