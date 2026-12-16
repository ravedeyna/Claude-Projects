#!/bin/bash
# Double-click this file. It builds "Mortgage Rate Tracker.pkg" (a standard Mac installer) on your
# Desktop and opens it. Needs Xcode (free, App Store) on this Mac. Takes about a minute.
cd "$(dirname "$0")"
clear
cat <<'EOF'
  Mortgage Rate Tracker: building your installer package
  ------------------------------------------------------
  No questions to answer. When it finishes, "Mortgage Rate Tracker.pkg" will be on your
  Desktop and the macOS Installer will open. Setup happens in Safari afterwards.

EOF
exec bash support/build-installer.command
