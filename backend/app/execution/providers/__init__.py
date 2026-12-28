"""Provider selection: "none" (default), "mock" (tests/development only), and the Phase 4
candidates "judge0" and "piston". No candidate is selected for production: an operator opts in by
setting VLP_EXEC_PROVIDER (see docs/reports/PHASE4_PROVIDER_EVALUATION.md)."""
from .base import ExecutionProvider, ExecutionRequest, LanguageInfo, ProviderError, RunContext, http_json  # noqa: F401


def load_provider(cfg, env_name):
    if cfg.provider == "none":
        return None
    if cfg.provider == "mock":
        if env_name == "production":
            raise RuntimeError("VLP_EXEC_PROVIDER=mock is for tests and development only; it is refused in production.")
        from .mock import MockProvider
        return MockProvider()
    if not cfg.provider_url.startswith(("http://", "https://")):
        raise RuntimeError(f"VLP_EXEC_PROVIDER={cfg.provider} needs VLP_EXEC_PROVIDER_URL (http:// or https://).")
    if cfg.provider == "judge0":
        if not cfg.provider_token:
            raise RuntimeError("VLP_EXEC_PROVIDER=judge0 needs VLP_EXEC_PROVIDER_TOKEN (Judge0's AUTHN_TOKEN).")
        from .judge0 import Judge0Provider
        return Judge0Provider(cfg.provider_url, cfg.provider_token, cfg.provider_admin_token)
    if cfg.provider == "piston":
        from .piston import PistonProvider
        return PistonProvider(cfg.provider_url)
    raise RuntimeError(f"Unknown execution provider {cfg.provider!r}")
