#!/usr/bin/env bash
# Runs every automated check: content validation, hub tests, app engine tests, type check.
set -e
cd "$(dirname "$0")/.."
python3 content/build_kb.py
(cd server && VAZHI_NO_LLM=1 .venv/bin/python -m pytest -q tests)
(cd app && npx tsc --noEmit && npm test --silent)
echo "All checks passed."
