"""Circuit breaker (per process): after N consecutive engine failures, stop calling the engine
for a cool-down period and answer 503 at once, so a dead engine cannot tie up every worker."""
import threading
import time


class CircuitBreaker:
    def __init__(self, failures=5, cooldown_s=30.0, clock=time.monotonic):
        self._threshold = failures
        self._cooldown = cooldown_s
        self._clock = clock
        self._lock = threading.Lock()
        self._failures = 0
        self._open_until = 0.0

    def retry_after(self):
        """Seconds until the engine may be tried again; 0 when calls are allowed."""
        with self._lock:
            remaining = self._open_until - self._clock()
            return int(remaining) + 1 if remaining > 0 else 0

    def allow(self):
        return self.retry_after() == 0

    def success(self):
        with self._lock:
            self._failures = 0
            self._open_until = 0.0

    def failure(self):
        with self._lock:
            self._failures += 1
            if self._failures >= self._threshold:
                self._open_until = self._clock() + self._cooldown
                self._failures = 0
