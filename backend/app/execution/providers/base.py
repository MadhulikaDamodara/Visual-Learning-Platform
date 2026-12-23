"""The provider-neutral execution interface (Phase 3, D1).

A provider runs untrusted code somewhere else — never in the Flask process (SA-5) — and
returns a partial ExecutionResult dict that contract.make_result normalises. Adding an
engine later (Phase 4: Piston, Judge0, …) = one subclass that passes the conformance suite
in backend/tests/conformance/. The rest of VLP only ever sees ExecutionResult.
"""
import json
import socket
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass(frozen=True)
class LanguageInfo:
    id: str            # registry id shared with the frontend, e.g. "cpp"
    label: str         # e.g. "C++"
    runtime: str = ""  # e.g. "GCC 13" — shown to students; never a URL or host


@dataclass(frozen=True)
class ExecutionRequest:
    language: str
    source: str
    stdin: str = ""


@dataclass
class RunContext:
    """What a provider gets besides the request."""
    deadline: float                                  # time.monotonic() by which run() must return
    on_ref: callable = field(default=lambda ref: None)   # record the engine's own id (for cancel)
    cancelled: callable = field(default=lambda: False)   # True once the student pressed Stop


class ProviderError(Exception):
    """The engine could not be used. ``reason``: unreachable | timeout | bad_response | busy.
    ``detail`` is for the server log only and must never contain secrets, source or input."""

    def __init__(self, reason, detail=""):
        super().__init__(f"{reason}: {detail}" if detail else reason)
        self.reason = reason
        self.detail = detail


class ExecutionProvider(ABC):
    name = "server"
    # True only if Stop really ends the program. Judge0 and Piston have no way to kill a running
    # submission (measured in Phase 4), so the student is told it may run on until its time limit.
    terminates_on_cancel = False

    @abstractmethod
    def languages(self):
        """list[LanguageInfo] this provider can run."""

    @abstractmethod
    def run(self, request, limits, ctx):
        """Run one program under ``limits`` (config.Limits); return a partial ExecutionResult dict.
        Raise ProviderError if the engine cannot be used. Must honour ctx.deadline."""

    def cancel(self, provider_ref):
        """Best-effort stop of a running program. Returns True if the engine accepted it."""
        return False

    def health(self):
        return True

    def cleanup(self):
        """Retention hook, called about once a minute: delete anything the engine still stores
        (e.g. runs the student stopped). Returns how many items were removed."""
        return 0


def http_json(method, url, *, body=None, headers=None, timeout=5.0):
    """Small stdlib JSON-over-HTTP helper for provider adapters. Every failure becomes a
    ProviderError whose detail holds no URL, headers (tokens) or bodies."""
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={"Content-Type": "application/json", "Accept": "application/json", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:  # noqa: S310 - URL comes from server config
            raw = res.read()
    except urllib.error.HTTPError as e:
        reason = "busy" if e.code in (429, 503) else "bad_response"
        raise ProviderError(reason, f"HTTP {e.code}") from None
    except (TimeoutError, socket.timeout):
        raise ProviderError("timeout", f"no answer within {timeout:.0f} s") from None
    except (urllib.error.URLError, ConnectionError, OSError) as e:
        cause = getattr(e, "reason", e)
        raise ProviderError("unreachable", type(cause).__name__) from None
    try:
        return json.loads(raw.decode("utf-8")) if raw else None
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise ProviderError("bad_response", "invalid JSON") from None
