"""Server copy of the language-neutral execution contract (src/execution/contract.js).

Every provider's output is normalised here, so the browser only ever receives this shape.
backend/tests/test_execution.py fails if STATUSES, MAX_TEXT or the field names drift from
the JavaScript copy.
"""
import math

STATUSES = (
    "ok", "compile_error", "runtime_error", "timeout", "memory_limit", "output_limit",
    "cancelled", "unavailable", "rejected", "internal_error",
)
MAX_TEXT = 65536
FIELDS = (
    "status", "stdout", "stderr", "compileOutput", "exitCode", "timeMs", "memoryKb",
    "truncated", "provider", "runtime", "message",
)


def _text(value):
    """Text from str or bytes (invalid UTF-8 replaced), clipped to MAX_TEXT. Returns (text, clipped)."""
    if isinstance(value, (bytes, bytearray)):
        value = bytes(value).decode("utf-8", errors="replace")
    if not isinstance(value, str):
        return "", False
    return (value[:MAX_TEXT], True) if len(value) > MAX_TEXT else (value, False)


def _number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return value if math.isfinite(value) else None


def make_result(partial=None, **extra):
    """A complete, well-typed ExecutionResult. Unknown statuses become internal_error;
    over-long output is clipped and marked truncated."""
    p = {**(partial or {}), **extra}
    status = p.get("status") if p.get("status") in STATUSES else "internal_error"
    stdout, c1 = _text(p.get("stdout"))
    stderr, c2 = _text(p.get("stderr"))
    compile_output, c3 = _text(p.get("compileOutput"))
    exit_code = p.get("exitCode")
    message, _ = _text(p.get("message"))
    runtime, _ = _text(p.get("runtime"))
    provider, _ = _text(p.get("provider"))
    return {
        "status": status,
        "stdout": stdout,
        "stderr": stderr,
        "compileOutput": compile_output,
        "exitCode": exit_code if isinstance(exit_code, int) and not isinstance(exit_code, bool) else None,
        "timeMs": _number(p.get("timeMs")),
        "memoryKb": _number(p.get("memoryKb")),
        "truncated": p.get("truncated") is True or c1 or c2 or c3,
        "provider": provider[:100],
        "runtime": runtime[:200],
        "message": message[:2000],
    }


def failure(status, message, **extra):
    return make_result({"status": status, "message": message, **extra})
