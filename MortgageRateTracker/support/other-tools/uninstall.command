#!/bin/bash
# Removes Mortgage Rate Tracker, its auto-updater and its build files.
APP="$HOME/Applications/Mortgage Rate Tracker.app"
SUPPORT="$HOME/Library/Application Support/MortgageRateTracker"
LABEL="com.local.mortgageratetracker.updater"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"

launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || launchctl unload "$PLIST" >/dev/null 2>&1 || true
rm -f "$PLIST"
osascript -e 'tell application "Mortgage Rate Tracker" to quit' >/dev/null 2>&1 || true
rm -rf "$APP" "$SUPPORT"
echo "Removed (including auto-update). Restart Safari to clear it from the Extensions list."
printf "\nPress Return to close."
read -r _ || true
