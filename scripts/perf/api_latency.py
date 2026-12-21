#!/usr/bin/env python3
"""Measures API latency against a RUNNING server (default http://127.0.0.1:5000).

Usage: python3 scripts/perf/api_latency.py [base_url] [requests_per_endpoint]
Creates a throw-away account, fills it with realistic data, then times requests.
"""
import http.cookiejar
import json
import statistics
import sys
import time
import urllib.request
import uuid

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5000"
N = int(sys.argv[2]) if len(sys.argv) > 2 else 200
jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + "/api" + path, data=data, method=method,
                                 headers={"X-Requested-With": "VLP", **({"Content-Type": "application/json"} if data else {})})
    with opener.open(req) as r:
        return r.status, r.read()


def timed(label, method, path, body_fn=lambda i: None):
    samples = []
    for i in range(N):
        t0 = time.perf_counter()
        call(method, path(i) if callable(path) else path, body_fn(i))
        samples.append((time.perf_counter() - t0) * 1000)
    samples.sort()
    p = lambda q: samples[min(len(samples) - 1, int(q * len(samples)))]
    print(f"| {label} | {N} | {statistics.median(samples):.2f} | {p(0.95):.2f} | {samples[-1]:.2f} |")


email = f"perf-{uuid.uuid4().hex[:8]}@example.com"
call("POST", "/auth/register", {"display_name": "Perf", "email": email, "password": "perfpass123"})
keys = ["sorting/bubble-sort", "sorting/merge-sort", "graphs/bfs", "dp/knapsack", "trees/bst"]
for i in range(300):
    call("POST", "/me/attempts", {"lesson_key": keys[i % 5], "question_id": f"q{i}", "question_type": "mcq", "correct": i % 3 != 0})
print("| Endpoint | Requests | Median (ms) | p95 (ms) | Max (ms) |")
print("|---|---:|---:|---:|---:|")
timed("GET /api/health", "GET", "/health")
timed("GET /api/auth/me", "GET", "/auth/me")
timed("GET /api/me/state (300 attempts stored)", "GET", "/me/state")
timed("PUT /api/me/progress/<key>", "PUT", lambda i: f"/me/progress/{keys[i % 5]}", lambda i: {"status": "completed"})
timed("POST /api/me/attempts", "POST", "/me/attempts", lambda i: {"lesson_key": "graphs/bfs", "question_id": f"p{i}", "question_type": "trace", "correct": True})
t0 = time.perf_counter()
call("POST", "/auth/login", {"email": email, "password": "perfpass123"})
print(f"| POST /api/auth/login (password hash check, single request) | 1 | {(time.perf_counter() - t0) * 1000:.2f} | – | – |")
call("DELETE", "/auth/account", {"password": "perfpass123"})
