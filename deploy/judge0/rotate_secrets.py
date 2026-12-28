#!/usr/bin/env python3
"""Rotates every Judge0 secret in a running deployment (stdlib only). Run in this folder:

    python3 rotate_secrets.py

1. Generates new values for the API token, admin token, Redis password, Postgres password and
   SECRET_KEY_BASE.
2. Changes the Postgres password inside the running database first (Postgres keeps its own copy).
3. Writes judge0.conf and recreates the containers, so the old values stop working at once.
Then update VLP_EXEC_PROVIDER_TOKEN / VLP_EXEC_PROVIDER_ADMIN_TOKEN on the Flask host and restart it.
"""
import secrets
import subprocess
from pathlib import Path

here = Path(__file__).resolve().parent
conf = here / "judge0.conf"
lines = conf.read_text().splitlines()
values = dict(line.split("=", 1) for line in lines if "=" in line and not line.startswith("#"))
new = {key: secrets.token_hex(64 if key == "SECRET_KEY_BASE" else 24)
       for key in ("AUTHN_TOKEN", "AUTHZ_TOKEN", "REDIS_PASSWORD", "POSTGRES_PASSWORD", "SECRET_KEY_BASE")}
user = values.get("POSTGRES_USER", "judge0")
sql = f"ALTER USER \"{user}\" WITH PASSWORD '{new['POSTGRES_PASSWORD']}';"
# Sent on stdin, not the command line, so the new password does not appear in the process list.
subprocess.run(["docker", "compose", "exec", "-T", "db", "psql", "-q", "-U", user, "-d", values.get("POSTGRES_DB", "judge0")],
               input=sql, text=True, check=True, cwd=here)
conf.write_text("\n".join(f"{line.split('=', 1)[0]}={new[line.split('=', 1)[0]]}" if line.split("=", 1)[0] in new else line
                          for line in lines) + "\n")
subprocess.run(["docker", "compose", "up", "-d", "--force-recreate", "server", "worker", "redis"], check=True, cwd=here)
print("Rotated. New values for VLP's Flask process:")
print(f"  VLP_EXEC_PROVIDER_TOKEN={new['AUTHN_TOKEN']}")
print(f"  VLP_EXEC_PROVIDER_ADMIN_TOKEN={new['AUTHZ_TOKEN']}")
