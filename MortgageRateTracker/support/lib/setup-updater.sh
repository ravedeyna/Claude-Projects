#!/bin/bash
# Installs the auto-updater for this Mac.
#   setup-updater.sh <updater.sh> <version> [channel]
# Copies the updater into Application Support, records the installed version and update channel,
# and loads a LaunchAgent that runs it at login and every 6 hours.

set -euo pipefail
UPDATER_SRC="$1"; VERSION="$2"; CHANNEL="${3:-}"
SUPPORT="$HOME/Library/Application Support/MortgageRateTracker"
LABEL="com.local.mortgageratetracker.updater"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"

mkdir -p "$SUPPORT" "$HOME/Library/LaunchAgents"
cp "$UPDATER_SRC" "$SUPPORT/updater.sh"
chmod +x "$SUPPORT/updater.sh"
echo "$VERSION" > "$SUPPORT/installed-version"
[ -n "$CHANNEL" ] && printf '%s\n' "$CHANNEL" > "$SUPPORT/channel"

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$SUPPORT/updater.sh</string></array>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>21600</integer>
  <key>ProcessType</key><string>Background</string>
</dict>
</plist>
EOF

launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$(id -u)" "$PLIST" >/dev/null 2>&1 || launchctl load "$PLIST" >/dev/null 2>&1 || true
echo "Auto-update on (every 6 hours)${CHANNEL:+, channel: $CHANNEL}"
