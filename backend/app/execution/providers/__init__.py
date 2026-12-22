"""Provider selection. Phase 3 knows only "none" (default) and "mock" (tests/development).
Real engines (Piston, Judge0) are Phase 4 candidates and are deliberately not registered."""
from .base import ExecutionProvider, ExecutionRequest, LanguageInfo, ProviderError, RunContext, http_json  # noqa: F401


def load_provider(cfg, env_name):
    if cfg.provider == "none":
        return None
    if cfg.provider == "mock":
        if env_name == "production":
            raise RuntimeError("VLP_EXEC_PROVIDER=mock is for tests and development only; it is refused in production.")
        from .mock import MockProvider
        return MockProvider()
    raise RuntimeError(f"Unknown execution provider {cfg.provider!r}")
