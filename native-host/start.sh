#!/bin/bash
# Starts the update server in the background.
# Logs go to native-host/server.log
# Run once after login, or add to your shell profile.

DIR="$(cd "$(dirname "$0")" && pwd)"
LOG="$DIR/server.log"
PID_FILE="$DIR/server.pid"

if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "Update server is already running (PID $(cat "$PID_FILE"))"
  exit 0
fi

nohup node "$DIR/update-server.js" > "$LOG" 2>&1 &
echo $! > "$PID_FILE"
echo "✓ Update server started (PID $!, log: $LOG)"
