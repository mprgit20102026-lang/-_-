#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
WEB_DIR="$DIR/web"
[ -d "$WEB_DIR" ] || WEB_DIR="$DIR"
PORT="${1:-4173}"
URL="http://127.0.0.1:$PORT"

echo "Starting Fatoortak Bi Eidak at $URL ..."
(sleep 1 && (open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || true)) &

if command -v python3 >/dev/null 2>&1; then
  cd "$WEB_DIR" && exec python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v npx >/dev/null 2>&1; then
  exec npx --yes serve -s "$WEB_DIR" -l "tcp://127.0.0.1:$PORT"
else
  echo "Please install Python 3 or Node.js to launch the local server."
  exit 1
fi
