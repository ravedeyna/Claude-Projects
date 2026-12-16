#!/bin/bash
# Mortgage Rate Tracker auto-updater. Runs from a LaunchAgent at login and every 6 hours.
# Reads the update channel (a folder path or an https:// URL) from:
#   ~/Library/Application Support/MortgageRateTracker/channel
# The channel holds latest.json plus the zip it names:
#   {"version": "1.4", "zip": "MortgageRateTracker-1.4.zip", "sha256": "<hex>"}
# No Xcode needed: the zip contains the finished app.

SUPPORT="$HOME/Library/Application Support/MortgageRateTracker"
APP_NAME="Mortgage Rate Tracker"
DEST="$HOME/Applications/$APP_NAME.app"
LOG="$SUPPORT/updater.log"
mkdir -p "$SUPPORT"

log() { printf '%s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >> "$LOG"; }
# keep the log small
[ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 100000 ] && tail -n 200 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"

[ -f "$SUPPORT/channel" ] || exit 0
CH="$(head -n 1 "$SUPPORT/channel" | tr -d '\r')"
[ -n "$CH" ] || exit 0
CH="${CH/#\~/$HOME}"
CH="${CH%/}"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

fetch() {  # fetch <name> <dest>
  case "$CH" in
    http://*) log "Refusing plain-http channel"; return 1 ;;
    https://*) curl -fsSL --max-time 60 "$CH/$1" -o "$2" ;;
    *) cp "$CH/$1" "$2" ;;
  esac
}

fetch latest.json "$TMP/latest.json" 2>>"$LOG" || { log "No update info at $CH (offline or not synced yet)."; exit 0; }
VER="$(plutil -extract version raw -o - "$TMP/latest.json" 2>/dev/null)"
ZIP="$(plutil -extract zip raw -o - "$TMP/latest.json" 2>/dev/null)"
SHA="$(plutil -extract sha256 raw -o - "$TMP/latest.json" 2>/dev/null)"
[ -n "$VER" ] && [ -n "$ZIP" ] && [ -n "$SHA" ] || { log "latest.json is incomplete."; exit 0; }
case "$ZIP" in */*|*..*) log "Bad zip name in latest.json."; exit 0 ;; esac

INSTALLED="$(cat "$SUPPORT/installed-version" 2>/dev/null || echo 0)"
NEWEST="$(printf '%s\n%s\n' "$INSTALLED" "$VER" | sort -V | tail -n 1)"
if [ "$VER" = "$INSTALLED" ] || [ "$NEWEST" != "$VER" ]; then exit 0; fi

log "Updating $INSTALLED -> $VER"
fetch "$ZIP" "$TMP/update.zip" 2>>"$LOG" || { log "Couldn't download $ZIP."; exit 0; }
GOT="$(shasum -a 256 "$TMP/update.zip" | awk '{print $1}')"
[ "$GOT" = "$SHA" ] || { log "Checksum mismatch; update rejected."; exit 0; }

mkdir -p "$TMP/x"
ditto -x -k "$TMP/update.zip" "$TMP/x" 2>>"$LOG" || { log "Couldn't unpack update."; exit 0; }
NEWAPP="$(find "$TMP/x" -maxdepth 2 -name '*.app' | head -n 1)"
[ -d "$NEWAPP" ] || { log "No app inside update."; exit 0; }

osascript -e "tell application \"$APP_NAME\" to quit" >/dev/null 2>&1
mkdir -p "$HOME/Applications"
rm -rf "$DEST"
cp -R "$NEWAPP" "$DEST"
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null
echo "$VER" > "$SUPPORT/installed-version"
log "Updated to $VER."
open -g "$DEST" >/dev/null 2>&1   # registers the new extension build, in the background
osascript -e "display notification \"Updated to version $VER. Quit and reopen Safari to use it.\" with title \"Mortgage Rate Tracker\"" >/dev/null 2>&1
exit 0
