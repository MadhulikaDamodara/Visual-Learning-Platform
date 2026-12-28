# PythonAnywhere WSGI file for the VLP API (Flask). See docs/12_DEPLOYMENT_AND_OPERATIONS/PYTHONANYWHERE.md.
#
# Copy this whole file over the WSGI configuration file linked from PythonAnywhere's Web tab
# (/var/www/<username>_pythonanywhere_com_wsgi.py), then press Reload. It contains no secrets: the two secrets are
# read from ~/.vlp-secrets, a file only your account can read (the guide shows how to create it).
#
# Three settings below are changed by hand, in this order, as the guide's checks pass. Reload after each change.
#   VLP_REQUIRE_PROXY_SIGNATURE  "0" until https://<site>/api/health shows "signed": true, then "1"
#   VLP_REGISTRATION             "closed" until the storage check has passed on this account, then "open"
import os
import stat
import sys
from pathlib import Path

HOME = Path.home()
REPO = HOME / "visual-learning-platform"      # where the repository was cloned
SECRETS = HOME / ".vlp-secrets"
SECRET_NAMES = ("VLP_SECRET_KEY", "VLP_PROXY_SIGNATURE_SECRET")

SETTINGS = {
    "VLP_ENV": "production",
    "VLP_DATABASE": str(HOME / "vlp-data" / "vlp.sqlite3"),   # outside the repository, so updates never touch it
    "VLP_SQLITE_JOURNAL_MODE": "delete",       # rollback journal: PythonAnywhere's storage may be a network file system
    "VLP_REQUIRE_PROXY_SIGNATURE": "0",
    "VLP_REGISTRATION": "closed",
}


def load_secrets(path=SECRETS):
    """Reads NAME=value lines for the two secrets; refuses a file other accounts could read."""
    if not path.is_file():
        raise RuntimeError(f"{path} is missing: create it as described in the deployment guide.")
    if path.stat().st_mode & (stat.S_IRWXG | stat.S_IRWXO):
        raise RuntimeError(f"{path} must be readable only by you: run  chmod 600 {path}")
    found = {}
    for number, line in enumerate(path.read_text().splitlines(), start=1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, sep, value = line.partition("=")
        name, value = name.strip(), value.strip()
        if not sep or name not in SECRET_NAMES:
            raise RuntimeError(f"{path} line {number}: expected one of {', '.join(SECRET_NAMES)} as NAME=value")
        if len(value) < 32:
            raise RuntimeError(f"{path}: {name} is too short; generate it as the guide shows")
        found[name] = value
    missing = [n for n in SECRET_NAMES if n not in found]
    if missing:
        raise RuntimeError(f"{path} is missing {', '.join(missing)}")
    return found


os.environ.update(load_secrets())
os.environ.update(SETTINGS)
sys.path.insert(0, str(REPO / "backend"))

from app import create_app  # noqa: E402

application = create_app()
