# Phase 4 — execution provider evaluation (Judge0 vs Piston)

**Date:** 2026-12-23 · **Evidence:** [`docs/17_EVIDENCE/phase4/`](../17_EVIDENCE/phase4/) · **No provider has been selected or deployed for production.**

## Environment

| Item | Value |
|---|---|
| Host | Linux 6.18 container with 4 vCPU and 15 GB RAM; Docker 29.9 |
| cgroups | **cgroup v1** |
| Network | GitHub-hosted container layers blocked by the network allowlist |

**Consequence:**
- **Judge0 1.13.1 was evaluated live.** It needs cgroup v1.
- **Piston could not be run here.**
  - Its own start-up check, run unmodified in a privileged container on this host, exits with `Cgroup v2 not found` (evidence `00`).
  - Its image could not be downloaded, because `pkg-containers.githubusercontent.com` is blocked.
  - Its Dockerfile is based on archived Debian buster, so it can't be rebuilt here either.

## Results

| Check | Judge0 1.13.1 (measured, live) | Piston (latest) |
|---|---|---|
| Runs C++ / Java | ✅ GCC 9.2.0 / OpenJDK 13.0.1 | ⏳ not run (GCC 10.2.0 / Java 15.0.2 per its package repo) |
| Conformance suite through VLP's API (13 cases × 2 languages: stdin/stdout, empty output, compile and runtime errors, CPU and wall timeouts, memory, output flood, fork bomb, network, filesystem isolation, Unicode) | ✅ **26/26** (`01`) | ⏳ |
| 39 C++ + 39 Java lesson listings, output compared byte-for-byte with local g++/javac | ✅ **78/78 identical** (`02`) | ⏳ |
| CPU limit (2 s) | ✅ stops at 2.0–2.06 s | ⏳ |
| Wall limit (5 s) | ✅ 5 s (+1.4 s engine overhead) | ⏳ |
| Memory limit (256 MiB) | ✅ killed at 262,144 KB, reported as `memory_limit` | ⏳ (default is **unlimited**; set in `deploy/piston/`) |
| Output limit | ✅ C++ killed by SIGXFSZ; Java hits the CPU limit first; VLP clips to 64 K either way | ⏳ |
| Fork bomb (64 processes) | ✅ contained (C++: CPU limit at 2.2 s; Java: error) | ⏳ |
| Network inside the sandbox | ✅ blocked (C++ and Java) | ⏳ (`PISTON_DISABLE_NETWORKING=true`) |
| Filesystem | ✅ private `/box` and `/tmp` per run; a second run can't see the first run's file; `/usr` read-only; `/etc/shadow`, `/judge0.conf`, Docker socket and cgroups absent or unreadable; only the sandbox's 2 processes visible (`04`) | ⏳ |
| Engine secrets visible to student code | ✅ none (4 secrets checked) (`04`) | ⏳ (Piston has no secrets) |
| Engine reachable only from Flask (SA-6) | ✅ published on 127.0.0.1 only; not from the host's other address or another container; database and Redis unpublished; worker has no outbound route (`03`) | ⏳ (no authentication: must be firewalled) |
| Authentication | ✅ 401 without token; listing submissions needs the admin token (403) | ❌ none built in |
| Stop: what the student sees | VLP answers "Stopped" 0.35 s after Stop (UI cancellation) | same design |
| Stop: the program itself | ⚠️ **keeps running on the engine until its time limit (≤ 5 s CPU / wall)**: Judge0 has no API to kill a submission. It holds the student's run slot until then | ⚠️ no cancel API either (unverified) |
| Retention | ✅ every result is read and deleted in one call. Stopped runs were initially left behind (measured), so a clean-up now deletes finished leftovers older than 2 min; Judge0 then held **0** submissions | ⏳ (keeps no history by design, per its docs) |
| Engine failure handling | ✅ engine stopped: immediate 503 + `Retry-After`; breaker opens after 3 failures; progress saving unaffected; automatic recovery (`05`) | n/a |
| Latency / throughput (4 concurrent students) | 1.4 s per run (p50; Java p95 2.4 s); 1.8–2.1 runs/s on 4 vCPU (`02`) | ⏳ |
| Hosting | 14.2 GB image plus Postgres and Redis; about 1 GB RAM idle (worker 763 MiB); privileged worker; **cgroup v1 host only** | Small image; privileged; **pure cgroup v2 host only** |
| Maintenance | Last release April 2024; old toolchains. Unmodified, it prints its own secrets in its logs (each secret 4×); fixed in `deploy/judge0/` by filtering its start scripts' environment dump (0 after the fix, `08`); secrets can be rotated with `rotate_secrets.py` (old token refused at once, `08`) | Maintained (commits 2026) |

**Compatibility found and handled in the adapters:**
- **Java on Judge0:** Judge0 always compiles `Main.java`, and none of the 39 Java listings is called `Main`, so all would fail to compile. The adapter makes the public class non-public and appends a `Main` launcher at the end, so line numbers are unchanged.
- **Java on Piston:** Piston runs Java in source mode, so any class name works. Compile errors arrive on stderr and are mapped to `compile_error`.
- **Judge0 compile limit:** Judge0 compiles under its `MAX_*` run caps, so they are set to VLP's compile limit (10 s CPU, 15 s wall). VLP still sends 2 s / 5 s for each run.
- **Memory unit:** Judge0 rejected 256 MiB because its cap was 256,000 KB; the deployment now uses 262,144 KB.

## Windows

| Set-up | Status |
|---|---|
| VLP development on Windows **without** an engine (C++/Java "not available") | Supported. Verified on Linux; the Windows CI job runs after a push you approve |
| VLP on Windows **using** an engine on another machine (VM or server) | The adapters use only HTTP from the Python standard library: nothing Windows-specific. Not run on Windows |
| Judge0 1.13.1 on Docker Desktop / WSL2 | Not supported: both use cgroup v2 (public reports; not tested here) |
| Piston on Docker Desktop / WSL2 | Unverified. They are cgroup v2, which Piston needs, but privileged isolate inside WSL2 is untested |
| Recommended for real C++/Java on a Windows PC | A Linux VM. Ubuntu 24.04 (cgroup v2) for Piston; for Judge0, a VM booted with cgroup v1. Unverified |

## Recommendation

**For a controlled pilot: Judge0 1.13.1**, deployed with `deploy/judge0/` on a dedicated Linux VM that uses cgroup v1. It is the only engine with evidence: every conformance case, all 78 listings, isolation, access control, retention and failure handling were measured here.

**Before choosing a long-term production engine, run the Piston gate.** Judge0 1.13.1 depends on cgroup v1, which current distributions, WSL2 and GitHub runners no longer use by default and Docker plans to drop. It is also unmaintained since 2024 and logs its secrets. The prepared gate runs on a cgroup v2 host: the manual CI job `provider-gate-piston` (needs a push), or `scripts/provider_gate.py` plus the conformance suite on your Ubuntu 24.04 VM. If Piston passes, it is the better long-term choice. Switching needs no code change: set `VLP_EXEC_PROVIDER`.

This is a recommendation, not a selection. Production deployment and Phase 5 wait for your approval.

## Not verified (no evidence; not claimed)

- Anything about Piston beyond its start-up refusal on cgroup v1.
- Windows: Docker Desktop, WSL2 and VM routes.
- Behaviour under sustained load or more than 4 concurrent runs.
- Security against kernel or isolate exploits; no penetration testing was done.
- A TLS link between Flask and an engine on another host; this evaluation used one host and 127.0.0.1.
