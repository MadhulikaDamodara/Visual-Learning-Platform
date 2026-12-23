"""Piston adapter (Phase 4 candidate) — Piston API v2, self-hosted.

POST /api/v2/execute runs one program synchronously. Piston has no authentication of its own, so it
must only be reachable from Flask. Runtimes are discovered from GET /api/v2/runtimes.

Measured caveat: Piston's container refuses to start unless the host uses pure cgroup v2, so it
could not be run live in the Phase 4 environment (cgroup v1). This adapter is tested against a
fake server that reproduces Piston's documented responses; it is NOT verified against real Piston.
"""
import time

from .base import ExecutionProvider, LanguageInfo, ProviderError, http_json

NAMES = {"cpp": ("c++", "C++", "main.cpp"), "java": ("java", "Java", "Main.java")}


def _version_key(v):
    return tuple(int(p) if p.isdigit() else 0 for p in str(v).split("."))


class PistonProvider(ExecutionProvider):
    name = "piston"

    def __init__(self, url, http=http_json):
        self._url = url.rstrip("/")
        self._http = http
        self._versions = None
        self._versions_at = 0.0

    def _runtimes(self):
        if self._versions is None or time.monotonic() - self._versions_at > 300:
            found = {}
            for rt in self._http("GET", f"{self._url}/api/v2/runtimes", timeout=3) or []:
                for lang_id, (piston_name, _, _) in NAMES.items():
                    if rt.get("language") == piston_name or piston_name in (rt.get("aliases") or []):
                        if lang_id not in found or _version_key(rt["version"]) > _version_key(found[lang_id]):
                            found[lang_id] = rt["version"]
            self._versions, self._versions_at = found, time.monotonic()
        return self._versions

    def languages(self):
        try:
            versions = self._runtimes()
        except ProviderError:
            versions = {}
        return [LanguageInfo(k, NAMES[k][1], f"{NAMES[k][1]} {v}") for k, v in versions.items()]

    def health(self):
        try:
            self._runtimes()
            return True
        except ProviderError:
            return False

    def run(self, request, limits, ctx):
        version = self._runtimes().get(request.language)
        if not version:
            raise ProviderError("bad_response", f"no {request.language} runtime installed")
        piston_name, label, file_name = NAMES[request.language]
        body = {
            "language": piston_name, "version": version,
            "files": [{"name": file_name, "content": request.source}], "stdin": request.stdin,
            "compile_timeout": limits.compile_s * 1000, "run_timeout": limits.wall_s * 1000,
            "compile_cpu_time": limits.compile_s * 1000, "run_cpu_time": limits.cpu_s * 1000,
            "compile_memory_limit": limits.memory_mb * 1024 * 1024, "run_memory_limit": limits.memory_mb * 1024 * 1024,
        }
        ctx.on_ref("")   # Piston has no job id and no cancel: Stop ends at the time limit
        timeout = max(1.0, ctx.deadline - time.monotonic())
        r = self._http("POST", f"{self._url}/api/v2/execute", body=body, timeout=timeout) or {}
        runtime = f"{label} {version}"
        compile_stage, run_stage = r.get("compile") or {}, r.get("run") or {}
        if compile_stage and (compile_stage.get("code") not in (0, None) or compile_stage.get("status")):
            if compile_stage.get("status") == "TO":
                return {"status": "timeout", "message": "Compilation took too long.", "runtime": runtime}
            return {"status": "compile_error", "compileOutput": compile_stage.get("output") or compile_stage.get("stderr") or "",
                    "message": "The program did not compile.", "runtime": runtime}
        if request.language == "java" and "error: compilation failed" in (run_stage.get("stderr") or ""):
            # Piston runs Java in single-file source mode (no compile stage): javac errors arrive on stderr.
            return {"status": "compile_error", "compileOutput": run_stage.get("stderr", ""), "exitCode": run_stage.get("code"),
                    "message": "The program did not compile.", "runtime": runtime}
        return self._map(run_stage, limits, runtime)

    @staticmethod
    def _map(run, limits, runtime):
        out = {"stdout": run.get("stdout") or "", "stderr": run.get("stderr") or "", "exitCode": run.get("code"),
               "runtime": runtime,
               "timeMs": run.get("wall_time") if isinstance(run.get("wall_time"), (int, float)) else None,
               "memoryKb": round(run["memory"] / 1024) if isinstance(run.get("memory"), (int, float)) else None}
        status = run.get("status")
        near_memory = isinstance(run.get("memory"), (int, float)) and run["memory"] >= limits.memory_mb * 1024 * 1024 * 0.9
        if status is None and run.get("code") == 0:
            out["status"] = "ok"
        elif status == "TO":
            out.update(status="timeout", message="Time limit reached.")
        elif status in ("OL", "EL"):
            out.update(status="output_limit", message="Output limit reached.", truncated=True)
        elif status == "XX":
            out.update(status="internal_error", message="The execution engine could not run this program.")
        else:   # RE, SG or a non-zero exit
            oom = "OutOfMemoryError" in out["stderr"] or "std::bad_alloc" in out["stderr"] or near_memory
            out.update(status="memory_limit" if oom else "runtime_error",
                       message="Memory limit reached." if oom else "The program stopped with an error.")
        return out
