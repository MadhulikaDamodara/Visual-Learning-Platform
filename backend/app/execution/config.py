"""Execution configuration (Phase 3, D5): every limit and quota comes from the environment,
with safe defaults. Invalid values stop startup — they are never silently replaced."""
import os
from dataclasses import dataclass, fields, replace


@dataclass(frozen=True)
class Limits:
    """Limits every server provider must enforce (checked by the conformance suite)."""
    source_bytes: int = 65_536
    stdin_bytes: int = 65_536
    compile_s: int = 10
    cpu_s: int = 2
    wall_s: int = 5
    memory_mb: int = 256
    processes: int = 64
    output_chars: int = 65_536
    network: bool = False


@dataclass(frozen=True)
class ExecConfig:
    provider: str = "none"            # none | mock (tests/development only) | judge0 | piston (Phase 4 candidates)
    provider_url: str = ""            # server-side only, never sent to the browser
    provider_token: str = ""          # server-side only, never sent to the browser or logged
    provider_admin_token: str = ""    # Judge0 authorisation token (deletes each submission after reading it)
    user_inflight: int = 1
    user_per_min: int = 20
    global_concurrency: int = 4
    queue_max: int = 20
    queue_wait_s: float = 3.0
    ip_per_min: int = 300
    breaker_failures: int = 5
    breaker_cooldown_s: float = 30.0
    limits: Limits = Limits()

    @property
    def stale_after_s(self):
        """A queued/running row older than this belongs to a crashed request and is expired."""
        return self.limits.compile_s + self.limits.wall_s + self.queue_wait_s + 30


# env var → (field, minimum, maximum)
_INTS = {
    "VLP_EXEC_USER_INFLIGHT": ("user_inflight", 1, 20),
    "VLP_EXEC_USER_PER_MIN": ("user_per_min", 1, 10_000),
    "VLP_EXEC_GLOBAL_CONCURRENCY": ("global_concurrency", 1, 1_000),
    "VLP_EXEC_QUEUE_MAX": ("queue_max", 0, 10_000),
    "VLP_EXEC_IP_PER_MIN": ("ip_per_min", 1, 1_000_000),
    "VLP_EXEC_BREAKER_FAILURES": ("breaker_failures", 1, 1_000),
}
_FLOATS = {
    "VLP_EXEC_QUEUE_WAIT_S": ("queue_wait_s", 0, 60),
    "VLP_EXEC_BREAKER_COOLDOWN_S": ("breaker_cooldown_s", 1, 3_600),
}
_LIMIT_INTS = {
    "VLP_EXEC_SOURCE_BYTES": ("source_bytes", 1, 1_048_576),
    "VLP_EXEC_STDIN_BYTES": ("stdin_bytes", 0, 1_048_576),
    "VLP_EXEC_COMPILE_S": ("compile_s", 1, 120),
    "VLP_EXEC_CPU_S": ("cpu_s", 1, 60),
    "VLP_EXEC_WALL_S": ("wall_s", 1, 120),
    "VLP_EXEC_MEMORY_MB": ("memory_mb", 16, 8_192),
    "VLP_EXEC_PROCESSES": ("processes", 1, 4_096),
    "VLP_EXEC_OUTPUT_CHARS": ("output_chars", 1, 65_536),
}
KNOWN_PROVIDERS = ("none", "mock", "judge0", "piston")


def _number(name, raw, low, high, kind):
    try:
        value = kind(raw)
    except ValueError as e:
        raise RuntimeError(f"{name} must be a number, got {raw!r}") from e
    if not low <= value <= high:
        raise RuntimeError(f"{name} must be between {low} and {high}, got {raw!r}")
    return value


def load_config(env=None, overrides=None):
    """Reads VLP_EXEC_* variables. ``overrides`` (tests) is a dict of ExecConfig/Limits field names."""
    env = os.environ if env is None else env
    values, limit_values = {}, {}
    provider = env.get("VLP_EXEC_PROVIDER", "none").strip().lower() or "none"
    values["provider"] = provider
    values["provider_url"] = env.get("VLP_EXEC_PROVIDER_URL", "")
    values["provider_token"] = env.get("VLP_EXEC_PROVIDER_TOKEN", "")
    values["provider_admin_token"] = env.get("VLP_EXEC_PROVIDER_ADMIN_TOKEN", "")
    for name, (field, low, high) in _INTS.items():
        if name in env:
            values[field] = _number(name, env[name], low, high, int)
    for name, (field, low, high) in _FLOATS.items():
        if name in env:
            values[field] = _number(name, env[name], low, high, float)
    for name, (field, low, high) in _LIMIT_INTS.items():
        if name in env:
            limit_values[field] = _number(name, env[name], low, high, int)
    limit_fields = {f.name for f in fields(Limits)}
    for key, value in (overrides or {}).items():
        (limit_values if key in limit_fields else values)[key] = value
    cfg = ExecConfig(**values)
    cfg = replace(cfg, limits=replace(cfg.limits, **limit_values))
    if cfg.provider not in KNOWN_PROVIDERS:
        raise RuntimeError(f"VLP_EXEC_PROVIDER must be one of {', '.join(KNOWN_PROVIDERS)}, got {cfg.provider!r}")
    return cfg
