"""Mock provider — tests and explicit development only (refused when VLP_ENV=production).

It EXECUTES NOTHING. It recognises the conformance fixtures by their marker comment
(``vlp-conformance:<case>``) and returns what a correctly sandboxed engine would return, so
the platform's plumbing (normalisation, limits, quotas, errors, cancel) can be tested without
an engine. Passing the conformance suite with this provider proves nothing about isolation:
that is checked live against a real engine in Phase 4 (SA-7).

Test-only markers: ``vlp-mock:sleep=<ms>`` (a slow program that honours Stop and the
deadline) and ``vlp-mock:fail=<reason>`` (the engine fails with ProviderError).
"""
import re
import time

from ..contract import MAX_TEXT
from .base import ExecutionProvider, LanguageInfo, ProviderError

MARKER = re.compile(r"vlp-conformance:([a-z-]+)")
SLEEP = re.compile(r"vlp-mock:sleep=(\d{1,6})")
FAIL = re.compile(r"vlp-mock:fail=(unreachable|timeout|bad_response|busy)")

_COMPILE_ERROR = {
    "cpp": "main.cpp: In function 'int main()':\nmain.cpp:4:5: error: 'undeclared' was not declared in this scope",
    "java": "Main.java:3: error: cannot find symbol\n        undeclared();\n        ^",
}


class MockProvider(ExecutionProvider):
    name = "mock"
    terminates_on_cancel = True   # the slow mock program checks Stop and returns
    RUNTIME = "mock (no code is executed)"

    def languages(self):
        return [LanguageInfo("cpp", "C++", self.RUNTIME), LanguageInfo("java", "Java", self.RUNTIME)]

    def run(self, request, limits, ctx):
        src = request.source
        fail = FAIL.search(src)
        if fail:
            raise ProviderError(fail.group(1), "mock failure requested")
        ctx.on_ref(f"mock-{int(time.time() * 1000)}")
        sleep = SLEEP.search(src)
        if sleep:
            end = min(time.monotonic() + int(sleep.group(1)) / 1000, ctx.deadline)
            while time.monotonic() < end:
                if ctx.cancelled():
                    return {"status": "cancelled", "message": "Stopped.", "runtime": self.RUNTIME}
                time.sleep(0.02)
            if time.monotonic() >= ctx.deadline:
                return {"status": "timeout", "message": "Time limit reached.", "runtime": self.RUNTIME}
            return {"status": "ok", "stdout": "slept\n", "exitCode": 0, "timeMs": int(sleep.group(1)), "runtime": self.RUNTIME}
        marker = MARKER.search(src)
        if not marker:
            return {"status": "rejected", "runtime": self.RUNTIME,
                    "message": "The mock provider runs only the conformance fixtures; no real engine is configured."}
        return {**self._case(marker.group(1), request, limits), "runtime": self.RUNTIME}

    def _case(self, case, request, limits):
        ok = {"status": "ok", "exitCode": 0, "stderr": "", "timeMs": 3, "memoryKb": 3000}
        if case == "hello":
            return {**ok, "stdout": "Hello, VLP!\n"}
        if case in ("stdin-echo", "unicode"):
            return {**ok, "stdout": request.stdin}
        if case == "empty":
            return {**ok, "stdout": ""}
        if case == "compile-error":
            return {"status": "compile_error", "compileOutput": _COMPILE_ERROR.get(request.language, "error"), "exitCode": None}
        if case == "runtime-error":
            return {"status": "runtime_error", "exitCode": 1, "stderr": "terminate called after throwing an instance of 'std::runtime_error'\n"}
        if case in ("cpu-timeout", "wall-timeout"):
            return {"status": "timeout", "timeMs": (limits.cpu_s if case == "cpu-timeout" else limits.wall_s) * 1000}
        if case == "memory":
            return {"status": "memory_limit", "memoryKb": limits.memory_mb * 1024}
        if case == "output-flood":
            # A real engine stops the program; the platform still clips what comes back.
            return {"status": "output_limit", "stdout": "x" * (MAX_TEXT * 3)}
        if case == "processes":
            return {"status": "runtime_error", "exitCode": 1, "stderr": "fork: Resource temporarily unavailable\n"}
        if case == "network":
            return {**ok, "stdout": "NETWORK BLOCKED\n"}
        if case == "filesystem":
            return {**ok, "stdout": "ISOLATED\n"}
        return {"status": "rejected", "message": f"Unknown conformance case {case!r}."}
