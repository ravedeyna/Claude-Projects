#!/bin/bash
# Mortgage Rate Tracker: one-step installer for Safari on THIS Mac (builds from source with Xcode).
# To make something you can give to other Macs (no Xcode needed there), use make-shareable-app.command.

set -euo pipefail
cd "$(dirname "$0")/.."

APP_NAME="Mortgage Rate Tracker"
SUPPORT="$HOME/Library/Application Support/MortgageRateTracker"
DEST="$HOME/Applications"

say()  { printf "\n\033[1m%s\033[0m\n" "$*"; }
fail() { printf "\n\033[31mError:\033[0m %s\n" "$*" >&2; printf "\nPress Return to close."; read -r _ || true; exit 1; }

[ "$(uname)" = "Darwin" ] || fail "This installer only runs on macOS."
[ -f extension/manifest.json ] || fail "Can't find the extension folder next to this script."

say "Checking for Xcode"
if ! xcodebuild -version >/dev/null 2>&1; then
  open "macappstore://apps.apple.com/app/xcode/id497799835" 2>/dev/null || true
  fail "Full Xcode is required (the free one from the App Store; Command Line Tools alone aren't enough).
Install it, open it once to accept the license, then run this installer again."
fi
xcrun --find safari-web-extension-converter >/dev/null 2>&1 \
  || fail "Xcode's Safari converter wasn't found. If Xcode was just installed, run:  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer"

mkdir -p "$SUPPORT"
set +e
APP="$(bash lib/build-app.sh "$PWD/extension" "$PWD/app-icon/AppIcon.appiconset" "$SUPPORT")"
status=$?
set -e
if [ $status -ne 0 ]; then
  XCODEPROJ="$(find "$SUPPORT/project" -maxdepth 3 -name '*.xcodeproj' 2>/dev/null | head -n 1)"
  [ -n "$XCODEPROJ" ] && open "$XCODEPROJ"
  fail "The build failed (log: $SUPPORT/build.log). I opened the project in Xcode: pick your Apple ID under Signing & Capabilities for both targets, then press Run."
fi

say "Installing to ~/Applications"
mkdir -p "$DEST"
rm -rf "$DEST/$APP_NAME.app"
cp -R "$APP" "$DEST/"
open "$DEST/$APP_NAME.app"

cat <<'EOF'

Almost done. Two one-time steps in Safari:

  1. Safari > Develop > Allow Unsigned Extensions
     (no Develop menu? Safari > Settings > Advanced > "Show features for web developers")
     This setting resets whenever Safari quits; repeat it after a restart.
  2. Safari > Settings > Extensions > tick "Mortgage Rate Tracker",
     then click "Always Allow" for fred.stlouisfed.org so rates can load.

Then pin it: right-click the Safari toolbar > Customize Toolbar.
To get automatic updates, or to give the app to other Macs, run make-shareable-app.command.
EOF
printf "\nPress Return to close."
read -r _ || true
