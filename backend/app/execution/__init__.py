"""Server code execution (Phase 3): API, provider wiring, quotas and graceful degradation.

  GET  /api/execution/languages          public — which server languages are available, and why not
  POST /api/execution/runs               signed in — run one program, synchronously (≤ compile + wall + 5 s)
  GET  /api/execution/runs/<id>          owner only — status of a run (never source or output)
  POST /api/execution/runs/<id>/cancel   owner only — stop a run

Flask never executes student code (SA-5): it validates, applies quotas, and hands the program
to the configured provider. With no provider (the default, and the supported Windows set-up)
C++ and Java are reported as not available and everything else keeps working.
"""
import logging
import re
import secrets
import threading
import time

from flask import Blueprint, current_app, g, jsonify, request

from .. import validation as v
from ..auth import login_required
from ..errors import ApiError
from ..security import client_ip, limiter
from .admission import Admission, RunCancelled
from .breaker import CircuitBreaker
from .config import load_config
from .contract import failure, make_result
from .providers import ExecutionRequest, ProviderError, RunContext, load_provider

log = logging.getLogger("vlp.execution")
bp = Blueprint("execution", __name__, url_prefix="/api/execution")

# Languages the platform offers through a server provider (labels shown when unavailable).
SERVER_LANGUAGES = {"cpp": "C++", "java": "Java"}
RUN_ID_RE = re.compile(r"^[A-Za-z0-9_-]{22,64}$")
STOPPED = "Stopped."
STOPPED_NOT_KILLED = ("Stopped waiting for this run. The execution server cannot interrupt a program, so it may keep "
                      "running there until its time limit; it cannot affect your account.")


class ExecutionService:
    def __init__(self, cfg, provider, db_path):
        self.cfg = cfg
        self.provider = provider
        self.breaker = CircuitBreaker(cfg.breaker_failures, cfg.breaker_cooldown_s)
        self.admission = Admission(db_path, cfg)
        self._purge_lock = threading.Lock()
        self._next_purge = 0.0

    def provided(self):
        return {lang.id: lang for lang in self.provider.languages()} if self.provider else {}

    def health_label(self):
        if not self.provider:
            return "not_configured"
        return "ok" if self.breaker.allow() else "unavailable"

    def maybe_purge(self):
        now = time.monotonic()
        if now < self._next_purge or not self._purge_lock.acquire(blocking=False):
            return
        try:
            self._next_purge = now + 60
            self.admission.purge()
            if self.provider:
                self.provider.cleanup()
        except Exception as e:  # retention clean-up must never break a run (no details: may involve the engine)
            log.warning("execution purge failed: %s", type(e).__name__)
        finally:
            self._purge_lock.release()


def service():
    return current_app.extensions["vlp_execution"]


def _text_field(data, name, limit, required):
    value = data.get(name, "" if not required else None)
    if not isinstance(value, str) or (required and not value.strip()):
        raise ApiError(400, "Invalid input.", {name: "Enter some code to run." if name == "source" else "Must be text."})
    if "\x00" in value:
        raise ApiError(400, "Invalid input.", {name: "Must not contain NUL characters."})
    try:
        size = len(value.encode("utf-8"))
    except UnicodeEncodeError:
        raise ApiError(400, "Invalid input.", {name: "Must be valid Unicode text."}) from None
    if size > limit:
        raise ApiError(400, "Invalid input.", {name: f"Must be at most {limit:,} bytes."})
    return value


@bp.get("/languages")
def languages():
    svc = service()
    provided = svc.provided()
    out = []
    for lang_id in dict.fromkeys([*SERVER_LANGUAGES, *provided]):
        info = provided.get(lang_id)
        if info is None:
            reason = "not_configured"
        elif not svc.breaker.allow():
            reason = "provider_unavailable"
        elif g.get("user") is None:
            reason = "sign_in_required"
        else:
            reason = None
        out.append({
            "id": lang_id,
            "label": info.label if info else SERVER_LANGUAGES.get(lang_id, lang_id),
            "where": "server",
            "available": reason is None,
            "reason": reason,
            "runtime": info.runtime if info else "",
        })
    lim = svc.cfg.limits
    return jsonify({"languages": out, "limits": {
        "sourceBytes": lim.source_bytes, "stdinBytes": lim.stdin_bytes, "compileS": lim.compile_s,
        "cpuS": lim.cpu_s, "wallS": lim.wall_s, "memoryMb": lim.memory_mb, "outputChars": lim.output_chars,
    }})


@bp.post("/runs")
@login_required
def create_run():
    svc, cfg = service(), service().cfg
    data = v.require_json_object(request.get_json(silent=True))
    language = data.get("language")
    if not isinstance(language, str) or language not in {*SERVER_LANGUAGES, *svc.provided()}:
        raise ApiError(400, "Invalid input.", {"language": "Unknown language."}, code="unsupported_language")
    source = _text_field(data, "source", cfg.limits.source_bytes, required=True)
    stdin = _text_field(data, "stdin", cfg.limits.stdin_bytes, required=False)
    run_id = data.get("run_id")
    if run_id is None:
        run_id = secrets.token_urlsafe(18)
    elif not isinstance(run_id, str) or not RUN_ID_RE.match(run_id):
        raise ApiError(400, "Invalid input.", {"run_id": "Invalid run id."})

    if svc.provider is None:
        raise ApiError(503, "C++ and Java are not available on this server. Python still runs in your browser.",
                       code="execution_not_configured")
    if language not in svc.provided():
        raise ApiError(400, "Invalid input.", {"language": "This language is not available on this server."},
                       code="unsupported_language")
    if not svc.breaker.allow():
        raise ApiError(503, "Code execution is temporarily unavailable. Please try again shortly.",
                       code="provider_unavailable", headers={"Retry-After": svc.breaker.retry_after()})

    user_id = g.user["id"]
    limiter.hit(f"exec-ip:{client_ip()}", cfg.ip_per_min, 60)
    limiter.hit(f"exec-user:{user_id}", cfg.user_per_min, 60)
    svc.maybe_purge()

    provider = svc.provider
    try:
        svc.admission.admit(run_id, user_id, language, provider.name)
    except RunCancelled:
        return jsonify({"run_id": run_id, "result": failure("cancelled", "Stopped.", provider=provider.name)})

    started = time.monotonic()
    last_check = [0.0, False]

    def cancelled():  # polled by the provider; the database is read at most every 200 ms
        now = time.monotonic()
        if not last_check[1] and now - last_check[0] >= 0.2:
            last_check[0] = now
            last_check[1] = svc.admission.is_cancelling(run_id)
        return last_check[1]

    ctx = RunContext(deadline=started + cfg.limits.compile_s + cfg.limits.wall_s + 5,
                     on_ref=lambda ref: svc.admission.set_ref(run_id, ref), cancelled=cancelled)
    final_status, result_status, result = "failed", "internal_error", None
    try:
        partial = provider.run(ExecutionRequest(language, source, stdin), cfg.limits, ctx)
        svc.breaker.success()
        result = make_result(partial, provider=provider.name)
        final_status, result_status = "finished", result["status"]
    except ProviderError as e:
        svc.breaker.failure()
        result_status = "unavailable"
        # Logged without source, input, URL or credentials (SA-13).
        log.warning("execution provider failure run=%s language=%s reason=%s detail=%s", run_id, language, e.reason, e.detail)
        raise ApiError(503, "Code execution is temporarily unavailable. Please try again shortly.",
                       code="provider_unavailable", headers={"Retry-After": max(svc.breaker.retry_after(), 5)}) from None
    finally:
        stopped = svc.admission.finish(run_id, final_status, result_status)
    if stopped:
        result = failure("cancelled", STOPPED if provider.terminates_on_cancel else STOPPED_NOT_KILLED,
                         provider=provider.name, runtime=(result or {}).get("runtime", ""))
    log.info("execution run=%s user=%s language=%s status=%s ms=%d", run_id, user_id, language,
             result["status"], (time.monotonic() - started) * 1000)
    return jsonify({"run_id": run_id, "result": result})


def _owned_run(run_id):
    if not RUN_ID_RE.match(run_id):
        raise ApiError(404, "Run not found.")
    row = service().admission.get(run_id, g.user["id"])
    if row is None:
        raise ApiError(404, "Run not found.")  # also for another user's run: no difference visible
    return row


@bp.get("/runs/<run_id>")
@login_required
def get_run(run_id):
    row = _owned_run(run_id)
    return jsonify({"run_id": row["id"], "language": row["language"], "status": row["status"], "result": row["result"],
                    "created_at": row["created_at"], "finished_at": row["finished_at"]})


@bp.post("/runs/<run_id>/cancel")
@login_required
def cancel_run(run_id):
    svc = service()
    row = _owned_run(run_id)
    status = svc.admission.cancel(run_id, g.user["id"])
    if status is None:
        raise ApiError(404, "Run not found.")
    if status == "cancelling" and svc.provider and row["provider_ref"]:
        try:
            svc.provider.cancel(row["provider_ref"])
        except Exception as e:  # best effort; the run still ends at its time limit
            log.warning("execution cancel failed run=%s error=%s", run_id, type(e).__name__)
    return jsonify({"run_id": run_id, "status": status})


def init_app(app, env_name):
    cfg = load_config(overrides=app.config.get("EXECUTION"))
    provider = load_provider(cfg, env_name)
    app.extensions["vlp_execution"] = ExecutionService(cfg, provider, app.config["DATABASE"])
    app.register_blueprint(bp)

    @app.cli.command("purge-execution")
    def purge_execution():  # pragma: no cover - thin CLI wrapper around Admission.purge
        """Delete execution bookkeeping older than 24 hours (run from cron)."""
        svc = app.extensions["vlp_execution"]
        removed = svc.admission.purge()
        engine = svc.provider.cleanup() if svc.provider else 0
        print(f"Removed {removed} execution records and {engine} engine submissions.")
