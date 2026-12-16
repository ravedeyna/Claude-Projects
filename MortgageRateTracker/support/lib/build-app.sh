#!/bin/bash
# Builds the Safari wrapper app from an extension folder.
#   build-app.sh <extension-dir> <AppIcon.appiconset-dir> <work-dir>
# Progress goes to stderr; the last line on stdout is the path of the built .app.
# Env: MRT_UNIVERSAL=1  build every standard architecture (for apps you will share)
#      MRT_MIN_MACOS    minimum macOS version (default 14.0)

set -euo pipefail
EXT_SRC="$1"; ICONSET_SRC="$2"; WORK="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"

APP_NAME="Mortgage Rate Tracker"
BUNDLE_ID="com.local.mortgageratetracker"
MIN_MACOS="${MRT_MIN_MACOS:-14.0}"
PROJECT_DIR="$WORK/project"
DERIVED="$WORK/derived"
LOG="$WORK/build.log"

say() { printf "\n\033[1m%s\033[0m\n" "$*" >&2; }

rm -rf "$PROJECT_DIR" "$DERIVED"
mkdir -p "$PROJECT_DIR"
: > "$LOG"

say "Generating the Safari app project"
xcrun safari-web-extension-converter "$EXT_SRC" \
  --project-location "$PROJECT_DIR" \
  --app-name "$APP_NAME" \
  --bundle-identifier "$BUNDLE_ID" \
  --macos-only --swift --copy-resources --no-open --no-prompt --force >>"$LOG" 2>&1 \
  || { echo "The Safari converter failed (see $LOG)." >&2; exit 1; }

XCODEPROJ="$(find "$PROJECT_DIR" -maxdepth 3 -name '*.xcodeproj' | head -n 1)"
[ -n "$XCODEPROJ" ] || { echo "No Xcode project was generated." >&2; exit 1; }

# Matching bundle IDs (app = X, extension = X.Extension)
bash "$HERE/fix-bundle-ids.sh" "$PROJECT_DIR" "$BUNDLE_ID" >&2 \
  || { echo "Couldn't normalize the bundle identifiers." >&2; exit 1; }

# Lower the deployment target so the app also runs on older Macs (default: macOS 14)
PBX="$(find "$PROJECT_DIR" \( -name project.pbxproj -o -name project.xcproj \) -not -path '*/xcuserdata/*' | head -n 1)"
perl -pi -e "s/MACOSX_DEPLOYMENT_TARGET = [0-9.]+;/MACOSX_DEPLOYMENT_TARGET = $MIN_MACOS;/; s/(\"MACOSX_DEPLOYMENT_TARGET\"\s*:\s*)\"[0-9.]+\"/\$1\"$MIN_MACOS\"/" "$PBX"

# MT app icon
ICONSET="$(find "$PROJECT_DIR" -type d -name 'AppIcon.appiconset' | head -n 1)"
if [ -n "$ICONSET" ] && [ -d "$ICONSET_SRC" ]; then
  rm -rf "$ICONSET"
  cp -R "$ICONSET_SRC" "$ICONSET"
fi

say "Building (this takes a minute)"
EXTRA=()
[ "${MRT_UNIVERSAL:-}" = "1" ] && EXTRA+=(ONLY_ACTIVE_ARCH=NO)
if ! xcodebuild -project "$XCODEPROJ" -scheme "$APP_NAME" -configuration Release \
      -derivedDataPath "$DERIVED" \
      CODE_SIGN_IDENTITY="-" CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM="" \
      ${EXTRA[@]+"${EXTRA[@]}"} build >>"$LOG" 2>&1; then
  tail -n 25 "$LOG" >&2
  echo "The build failed (log: $LOG)." >&2
  exit 2
fi

APP="$(find "$DERIVED/Build/Products/Release" -maxdepth 1 -name '*.app' | head -n 1)"
[ -n "$APP" ] || { echo "Build finished but the app wasn't found." >&2; exit 1; }
echo "$APP"
