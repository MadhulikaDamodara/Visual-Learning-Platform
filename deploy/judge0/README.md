# Judge0 1.13.1 for VLP (Phase 4 evaluation deployment)

Measured results and the recommendation are in [PHASE4_PROVIDER_EVALUATION.md](../../docs/reports/PHASE4_PROVIDER_EVALUATION.md). This is **not** a production selection.

**Host:**
- Dedicated Linux VM with **cgroup v1**: Judge0 1.13.1 does not work on cgroup v2, Docker Desktop or WSL2.
- Docker with privileged containers.
- About 16 GB disk, 2 GB RAM, 2–4 vCPU.

```bash
python3 make_env.py        # writes judge0.conf with random secrets (git-ignored) and prints the two tokens for VLP
docker compose up -d
```

Then set these on the VLP (Flask) host:
- `VLP_EXEC_PROVIDER=judge0`
- `VLP_EXEC_PROVIDER_URL=http://127.0.0.1:2358`
- `VLP_EXEC_PROVIDER_TOKEN` and `VLP_EXEC_PROVIDER_ADMIN_TOKEN`

Hardening in these files, measured in Phase 4:
- **Access:** the API is published on 127.0.0.1 only, and a token is required. The database and Redis are on an internal network with no route out, and the worker can't reach the internet.
- **Engine settings:**
  - telemetry, callbacks, batches, compiler options and command-line arguments are off;
  - network is off and can't be enabled per submission;
  - VLP's limits are hard caps.
- **Images:** pinned by digest.
- **Secrets file:** `judge0.conf` must be readable inside the containers, so `make_env.py` makes this folder mode 700. Mode 600 broke start-up (measured).

Operational warnings:
- **Logs:** Judge0 prints its tokens and passwords in its own logs (measured). Restrict access to `docker logs`.
- **Retention:** VLP deletes every result after reading it, and removes stopped runs within about 2 minutes (`flask --app wsgi purge-execution` does the same from cron).
- **Stop:** Judge0 cannot stop a running program; it ends at its time limit.
