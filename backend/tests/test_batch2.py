"""Batch 2 regression tests (Stage 1 audit): AU-06 rate-limiter memory."""
import pytest

from app.errors import ApiError
from app.security import RateLimiter


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


def test_expired_keys_are_released_by_the_sweep():
    clock = FakeClock()
    rl = RateLimiter(sweep_every=60, clock=clock)
    for i in range(50_000):
        rl.hit(f"login:10.0.0.1:user{i}@example.com", limit=10, window_seconds=900)
    assert len(rl) == 50_000  # all still inside their 15-minute window

    clock.now += 901  # every window has expired
    rl.hit("login:new", limit=10, window_seconds=900)  # triggers the sweep
    assert len(rl) == 1


def test_sweep_keeps_keys_that_are_still_limited():
    clock = FakeClock()
    rl = RateLimiter(sweep_every=60, clock=clock)
    for _ in range(10):
        rl.hit("login:busy", limit=10, window_seconds=900)
    rl.hit("register:short", limit=20, window_seconds=30)
    clock.now += 61
    rl.hit("other", limit=5, window_seconds=900)  # sweep: short window expired, long one did not
    assert len(rl) == 2
    with pytest.raises(ApiError) as err:
        rl.hit("login:busy", limit=10, window_seconds=900)
    assert err.value.status == 429


def test_key_count_is_capped_lru():
    clock = FakeClock()
    rl = RateLimiter(max_keys=100, sweep_every=10_000, clock=clock)
    for i in range(10):
        rl.hit("hot", limit=1000, window_seconds=900)
        for j in range(30):
            rl.hit(f"cold-{i}-{j}", limit=10, window_seconds=900)
    assert len(rl) == 100
    for _ in range(990):  # "hot" was used recently, so it was never evicted: its 10 earlier hits still count
        rl.hit("hot", limit=1000, window_seconds=900)
    with pytest.raises(ApiError):
        rl.hit("hot", limit=1000, window_seconds=900)


def test_limits_still_enforced_and_window_slides():
    clock = FakeClock()
    rl = RateLimiter(clock=clock)
    for _ in range(3):
        rl.hit("k", limit=3, window_seconds=10)
    with pytest.raises(ApiError) as err:
        rl.hit("k", limit=3, window_seconds=10)
    assert "Try again in 11 seconds" in err.value.message
    clock.now += 11
    rl.hit("k", limit=3, window_seconds=10)  # oldest hits left the window


def test_reset_and_clear():
    rl = RateLimiter()
    rl.hit("a", limit=1, window_seconds=60)
    rl.reset("a")
    rl.hit("a", limit=1, window_seconds=60)
    rl.clear()
    assert len(rl) == 0
