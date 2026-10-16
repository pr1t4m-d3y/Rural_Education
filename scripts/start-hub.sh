#!/usr/bin/env bash
# Starts the Vazhi Hub on port 8000. API docs: /docs  ·  Web portal: /portal
# First start downloads about 2 GB of open models (speech + AI). After that it works offline.
cd "$(dirname "$0")/../server"
[ -x .venv/bin/uvicorn ] || { echo "Run ./scripts/setup.sh first"; exit 1; }
echo "Hub:    http://localhost:8000      Portal: http://localhost:8000/portal      Docs: http://localhost:8000/docs"
VAZHI_PROBE=1 exec .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
