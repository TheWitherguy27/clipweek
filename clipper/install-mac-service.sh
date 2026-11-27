#!/usr/bin/env bash
# Installs the Clipweek auto-editor as an always-on macOS background service (LaunchAgent).
#   bash clipper/install-mac-service.sh              install / update
#   bash clipper/install-mac-service.sh --uninstall  remove
# Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, read from clipper/.env (or the environment).
set -euo pipefail

LABEL="com.clipweek.worker"
DEST="$HOME/Library/Application Support/Clipweek"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
SRC="$(cd "$(dirname "$0")" && pwd)"

if [[ "${1:-}" == "--uninstall" ]]; then
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "Clipweek auto-editor service removed (files kept in $DEST)."
  exit 0
fi

command -v ffmpeg >/dev/null || { echo "ffmpeg is missing: brew install ffmpeg"; exit 1; }
PY="$(command -v python3)"

# Keys: clipper/.env first, then the current environment.
if [[ -f "$SRC/.env" ]]; then set -a; source "$SRC/.env"; set +a; fi
: "${SUPABASE_URL:?Set SUPABASE_URL (in clipper/.env)}"
: "${SUPABASE_SERVICE_ROLE_KEY:?Set SUPABASE_SERVICE_ROLE_KEY (in clipper/.env)}"

echo "→ Installing to $DEST"
mkdir -p "$DEST/fonts"
cp "$SRC/clipweek_clipper.py" "$SRC/requirements.txt" "$DEST/"
cp "$SRC/fonts/"* "$DEST/fonts/"
umask 077
{
  echo "SUPABASE_URL=$SUPABASE_URL"
  echo "SUPABASE_SERVICE_ROLE_KEY=$SUPABASE_SERVICE_ROLE_KEY"
  [[ -n "${ANTHROPIC_API_KEY:-}" ]] && echo "ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY"
  true
} > "$DEST/.env"
chmod 600 "$DEST/.env"
umask 022

if [[ ! -x "$DEST/.venv/bin/python" ]]; then
  echo "→ Creating Python environment (one-time, ~1 min)"
  "$PY" -m venv "$DEST/.venv"
fi
"$DEST/.venv/bin/pip" install -q --upgrade pip >/dev/null
"$DEST/.venv/bin/pip" install -q -r "$DEST/requirements.txt"

echo "→ Registering background service"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PLISTEOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$DEST/.venv/bin/python</string>
    <string>$DEST/clipweek_clipper.py</string>
    <string>worker</string>
    <string>--poll</string><string>10</string>
  </array>
  <key>WorkingDirectory</key><string>$DEST</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
    <key>PYTHONUNBUFFERED</key><string>1</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>ProcessType</key><string>Interactive</string>
  <key>StandardOutPath</key><string>$DEST/worker.log</string>
  <key>StandardErrorPath</key><string>$DEST/worker.log</string>
</dict>
</plist>
PLISTEOF

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
for _ in $(seq 1 20); do   # wait until the old instance is fully unloaded
  launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || break
  sleep 0.5
done
launchctl enable "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST" 2>/dev/null || { sleep 2; launchctl bootstrap "gui/$(id -u)" "$PLIST"; }
sleep 3
if launchctl print "gui/$(id -u)/$LABEL" 2>/dev/null | grep -q "state = running"; then
  echo "✓ Clipweek auto-editor is running. Logs: $DEST/worker.log"
else
  echo "Service registered but not running yet — check $DEST/worker.log"
fi
