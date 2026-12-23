"""Judge0 adapter (Phase 4 candidate) — Judge0 CE 1.13.1, self-hosted (deploy/judge0/).

Flow per run: POST /submissions (wait=false) → poll the status only → DELETE /submissions/<token>,
which returns the result AND removes it from Judge0 (retention, SA-12). Every limit VLP enforces is
sent with the submission; the deployment's MAX_* settings make them hard caps.

Measured caveats (docs/reports/PHASE4_PROVIDER_EVALUATION.md):
  * Judge0 1.13.1 needs cgroup v1 hosts; it has no way to stop a running submission, so Stop
    ends at the run's time limit (the student gets "Stopped" as soon as the engine returns).
  * Judge0 always compiles Java as Main.java. A program whose public class has another name
    (all 39 lesson listings) would not compile, so java_launcher() makes that class non-public
    and appends a tiny `Main` that calls it — at the END, so compiler line numbers are unchanged.
"""
import base64
import math
import re
import time
from datetime import datetime, timedelta, timezone

from .base import ExecutionProvider, LanguageInfo, ProviderError, http_json

LANGUAGES = {"cpp": (54, "C++", "GCC 9.2.0"), "java": (62, "Java", "OpenJDK 13.0.1")}
FIELDS = "status_id,stdout,stderr,compile_output,exit_code,exit_signal,time,memory"
DONE = 3   # status ids 1 (queued) and 2 (processing) are still running


_PUBLIC_CLASS = re.compile(r"\bpublic\s+((?:final\s+|abstract\s+)*)class\s+([A-Za-z_$][\w$]*)")


def java_launcher(source):
    """Lets a program whose public class is not `Main` run on Judge0 (which compiles Main.java)."""
    m = _PUBLIC_CLASS.search(source)
    if not m or m.group(2) == "Main" or re.search(r"\bclass\s+Main\b", source):
        return source
    name = m.group(2)
    patched = source[:m.start()] + f"{m.group(1)}class {name}" + source[m.end():]
    return patched.rstrip("\n") + f"\nclass Main {{ public static void main(String[] args) throws Exception {{ {name}.main(args); }} }}\n"


def _b64(text):
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def _unb64(value):
    return base64.b64decode(value).decode("utf-8", errors="replace") if value else ""


class Judge0Provider(ExecutionProvider):
    name = "judge0"

    def __init__(self, url, token, admin_token="", poll_s=0.1, http=http_json, sleep=time.sleep):
        self._url = url.rstrip("/")
        self._auth = {"X-Auth-Token": token} if token else {}
        self._admin = {**self._auth, **({"X-Judge0-User": admin_token} if admin_token else {})}
        self._poll = poll_s
        self._http = http
        self._sleep = sleep

    def languages(self):
        return [LanguageInfo(k, label, runtime) for k, (_, label, runtime) in LANGUAGES.items()]

    def health(self):
        try:
            self._http("GET", f"{self._url}/about", headers=self._auth, timeout=3)
            return True
        except ProviderError:
            return False

    def cleanup(self, older_than_s=120):
        """Deletes finished submissions VLP did not read (the student pressed Stop, or Flask stopped
        mid-run). Needs the admin token. Measured: without this, stopped runs stayed in Judge0."""
        data = self._http("GET", f"{self._url}/submissions?per_page=100&fields=token,status_id,created_at",
                          headers=self._admin, timeout=5) or {}
        cutoff = datetime.now(timezone.utc) - timedelta(seconds=older_than_s)
        removed = 0
        for sub in data.get("submissions", []):
            created = datetime.fromisoformat(str(sub.get("created_at", "")).replace("Z", "+00:00") or "1970-01-01T00:00:00+00:00")
            if sub.get("status_id", 0) >= DONE and created < cutoff:
                self._http("DELETE", f"{self._url}/submissions/{sub['token']}?fields=token", headers=self._admin, timeout=5)
                removed += 1
        return removed

    def _timeout(self, ctx):
        return max(0.5, min(5.0, ctx.deadline - time.monotonic()))

    def run(self, request, limits, ctx):
        language_id = LANGUAGES[request.language][0]
        source = java_launcher(request.source) if request.language == "java" else request.source
        body = {
            "language_id": language_id, "source_code": _b64(source), "stdin": _b64(request.stdin),
            "cpu_time_limit": limits.cpu_s, "wall_time_limit": limits.wall_s,
            "memory_limit": limits.memory_mb * 1024, "max_processes_and_or_threads": limits.processes,
            "max_file_size": max(64, math.ceil(limits.output_chars * 4 / 1024)), "enable_network": bool(limits.network),
            "number_of_runs": 1, "redirect_stderr_to_stdout": False,
        }
        created = self._http("POST", f"{self._url}/submissions?base64_encoded=true&wait=false",
                             body=body, headers=self._auth, timeout=self._timeout(ctx))
        token = (created or {}).get("token")
        if not token:
            raise ProviderError("bad_response", "no submission token")
        ctx.on_ref(token)
        delay = self._poll
        while True:
            if ctx.cancelled():
                # Judge0 cannot stop a running submission; it ends at its time limit and is
                # removed by the purge of finished submissions (see deploy/judge0/README.md).
                return {"status": "cancelled", "message": "Stopped.", "runtime": LANGUAGES[request.language][2]}
            if time.monotonic() >= ctx.deadline:
                raise ProviderError("timeout", "engine did not finish before the deadline")
            state = self._http("GET", f"{self._url}/submissions/{token}?base64_encoded=true&fields=status_id",
                               headers=self._auth, timeout=self._timeout(ctx))
            if (state or {}).get("status_id", 0) >= DONE:
                break
            self._sleep(delay)
            delay = min(delay * 1.5, 0.5)
        try:   # read and delete in one call (needs ENABLE_SUBMISSION_DELETE and the admin token)
            result = self._http("DELETE", f"{self._url}/submissions/{token}?fields={FIELDS}",
                                headers=self._admin, timeout=self._timeout(ctx))
        except ProviderError:
            result = self._http("GET", f"{self._url}/submissions/{token}?base64_encoded=true&fields={FIELDS}",
                                headers=self._auth, timeout=self._timeout(ctx))
            result = {**(result or {}), "_not_deleted": True}
        return self._map(result or {}, request.language, limits)

    def _map(self, r, language, limits):
        status_id = r.get("status_id")
        stdout, stderr, compile_output = _unb64(r.get("stdout")), _unb64(r.get("stderr")), _unb64(r.get("compile_output"))
        memory = r.get("memory")
        out = {
            "stdout": stdout, "stderr": stderr, "compileOutput": compile_output,
            "exitCode": r.get("exit_code"), "memoryKb": memory, "runtime": LANGUAGES[language][2],
            "timeMs": round(float(r["time"]) * 1000) if r.get("time") not in (None, "") else None,
        }
        near_memory_limit = isinstance(memory, (int, float)) and memory >= limits.memory_mb * 1024 * 0.9
        if status_id in (3, 4):
            out["status"] = "ok"
        elif status_id == 5:
            out.update(status="timeout", message="Time limit reached.")
        elif status_id == 6:
            out.update(status="compile_error", message="The program did not compile.")
        elif status_id == 8 or r.get("exit_signal") == 25 or r.get("exit_code") == 153:
            # SIGXFSZ (25): the output file hit max_file_size. Measured: Judge0 1.13.1 often reports
            # this as a generic runtime error with exit code 153 (128 + 25) instead of status 8.
            out.update(status="output_limit", message="Output limit reached.", truncated=True)
        elif 7 <= status_id <= 12:
            oom = "OutOfMemoryError" in stderr or "std::bad_alloc" in stderr or near_memory_limit
            out.update(status="memory_limit" if oom else "runtime_error",
                       message="Memory limit reached." if oom else "The program stopped with an error.")
        else:   # 13 internal error, 14 exec format error, anything unknown
            out.update(status="internal_error", message="The execution engine could not run this program.")
        return out
