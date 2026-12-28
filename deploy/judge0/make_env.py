#!/usr/bin/env python3
"""Writes judge0.conf from judge0.conf.template with fresh random secrets (stdlib only).
Prints the two values VLP needs; keep them out of git and out of shared logs."""
import secrets
from pathlib import Path

here = Path(__file__).resolve().parent
target = here / "judge0.conf"
if target.exists():
    raise SystemExit("judge0.conf already exists; delete it first to rotate every secret.")
text = (here / "judge0.conf.template").read_text()
values = {}
lines = []
for line in text.splitlines():
    if line.endswith("=CHANGE_ME"):
        key = line.split("=", 1)[0]
        values[key] = secrets.token_hex(64 if key == "SECRET_KEY_BASE" else 24)
        line = f"{key}={values[key]}"
    lines.append(line)
target.write_text("\n".join(lines) + "\n")
# The Judge0 containers read this file as a non-root user, so the file itself must be readable;
# protect it by making this folder accessible to its owner only (measured: mode 600 broke start-up).
target.chmod(0o644)
here.chmod(0o700)
print("Wrote judge0.conf; this folder is now mode 700. Set these for VLP's Flask process:")
print(f"  VLP_EXEC_PROVIDER_TOKEN={values['AUTHN_TOKEN']}")
print(f"  VLP_EXEC_PROVIDER_ADMIN_TOKEN={values['AUTHZ_TOKEN']}")
