#!/usr/bin/env bash
# One-time setup: installs the hub (Python) and the app (Node). Run from anywhere: ./scripts/setup.sh
set -e
cd "$(dirname "$0")/.."
command -v python3 >/dev/null || { echo "Python 3.11+ is required: https://www.python.org/downloads/"; exit 1; }
command -v node >/dev/null || { echo "Node 18+ is required: https://nodejs.org/"; exit 1; }
PY_BIN="$(command -v python3.12 || command -v python3.11 || command -v python3)"
echo "==> Hub: creating Python environment with $($PY_BIN --version)"
"$PY_BIN" -m venv server/.venv
server/.venv/bin/pip install -q --upgrade pip
server/.venv/bin/pip install -r server/requirements.txt
echo "==> App: installing packages"
(cd app && npm install --no-audit --no-fund)
echo
echo "Done. Next:  ./scripts/start-hub.sh   (terminal 1)    ./scripts/start-app.sh   (terminal 2)"
