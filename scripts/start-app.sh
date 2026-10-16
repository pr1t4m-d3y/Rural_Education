#!/usr/bin/env bash
# Starts the app. With an Android emulator running (or a phone plugged in) it installs Expo Go and opens the app.
# Use  ./scripts/start-app.sh --tunnel  if your phone and laptop are on different networks.
cd "$(dirname "$0")/../app"
[ -d node_modules ] || { echo "Run ./scripts/setup.sh first"; exit 1; }
exec npx expo start --android "$@"
