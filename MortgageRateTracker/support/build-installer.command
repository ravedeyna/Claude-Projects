#!/bin/bash
# Builds a standard macOS installer package (.pkg) of Mortgage Rate Tracker. No questions asked.
# Run once per release on a Mac with Xcode (use the START HERE file in the parent folder).
# Anyone you give the .pkg to just double-clicks it; setup then happens inside Safari.
# Output on your Desktop:
#   Mortgage Rate Tracker.pkg             the installer
#   MortgageRateTracker-Installer-Mac.zip both packages zipped (for email / cloud drives)
#   Mortgage Rate Tracker Updates/        the auto-update channel (latest.json + app zip)

set -euo pipefail
cd "$(dirname "$0")"

SUPPORT="$HOME/Library/Application Support/MortgageRateTracker"
DESKTOP="${MRT_OUT:-$HOME/Desktop}"   # MRT_OUT redirects the output folder (used for hands-free builds)
UPDATES="$DESKTOP/Mortgage Rate Tracker Updates"
ICLOUD_ROOT="$HOME/Library/Mobile Documents/com~apple~CloudDocs"
ICLOUD="$ICLOUD_ROOT/MortgageRateTracker-Updates"
ICLOUD_CHANNEL='~/Library/Mobile Documents/com~apple~CloudDocs/MortgageRateTracker-Updates'
PKG_OUT="$DESKTOP/Mortgage Rate Tracker.pkg"
ZIP_OUT="$DESKTOP/MortgageRateTracker-Installer-Mac.zip"

say()  { printf "\n\033[1m%s\033[0m\n" "$*"; }
fail() { printf "\n\033[31mError:\033[0m %s\n" "$*" >&2; [ -n "${MRT_NONINTERACTIVE:-}" ] || { printf "\nPress Return to close."; read -r _ || true; }; exit 1; }

[ "$(uname)" = "Darwin" ] || fail "This only runs on macOS."
xcodebuild -version >/dev/null 2>&1 || fail "Full Xcode is required on THIS Mac to build the installer (Macs that install it won't need it)."
xcrun --find safari-web-extension-converter >/dev/null 2>&1 || fail "Xcode's Safari converter wasn't found."
command -v pkgbuild >/dev/null && command -v productbuild >/dev/null || fail "pkgbuild/productbuild not found (they ship with Xcode's command line tools)."

VERSION="$(plutil -extract version raw -o - extension/manifest.json)"
[ -n "$VERSION" ] || fail "Couldn't read the version from extension/manifest.json."

mkdir -p "$SUPPORT" "$DESKTOP"
set +e
APP="$(MRT_UNIVERSAL=1 bash lib/build-app.sh "$PWD/extension" "$PWD/app-icon/AppIcon.appiconset" "$SUPPORT/share-build")"
status=$?
set -e
[ $status -eq 0 ] || fail "The build failed (log: $SUPPORT/share-build/build.log). Try other-tools/install.command; if that works, send me the last lines of the log."

say "Packaging version $VERSION"
rm -rf "$UPDATES" "$PKG_OUT" "$ZIP_OUT"
mkdir -p "$UPDATES"

# App zip: used by the installer AND as the auto-update payload.
UPZIP="MortgageRateTracker-$VERSION.zip"
ditto -c -k --keepParent "$APP" "$UPDATES/$UPZIP"
SHA="$(shasum -a 256 "$UPDATES/$UPZIP" | awk '{print $1}')"
cat > "$UPDATES/latest.json" <<EOF
{"version": "$VERSION", "zip": "$UPZIP", "sha256": "$SHA"}
EOF

# Auto-update channel: iCloud Drive when this Mac has it (reaches your other Macs automatically).
CHANNEL=""
CHANNEL_NOTE="iCloud Drive isn't available here, so installed copies won't auto-update."
if [ -d "$ICLOUD_ROOT" ]; then
  mkdir -p "$ICLOUD"
  find "$ICLOUD" -maxdepth 1 -name 'MortgageRateTracker-*.zip' -delete 2>/dev/null || true
  cp "$UPDATES/$UPZIP" "$ICLOUD/"
  cp "$UPDATES/latest.json" "$ICLOUD/"   # last, so a half-synced folder never advertises a missing zip
  CHANNEL="$ICLOUD_CHANNEL"
  CHANNEL_NOTE="Updates are published to iCloud Drive (MortgageRateTracker-Updates)."
fi

# Over-the-air channel: if support/update-channel.url holds an https:// address (the folder that serves
# latest.json and the zip, e.g. a public repo's raw-content folder), installed copies update from there.
if [ -f update-channel.url ] || [ -f "$PWD/update-channel.url" ]; then
  URL="$(head -n 1 update-channel.url 2>/dev/null | tr -d '\r' | sed 's:/*$::')"
  case "$URL" in
    https://*) CHANNEL="$URL"; CHANNEL_NOTE="Installed copies will update from $URL - publish the files in \"Mortgage Rate Tracker Updates\" there." ;;
  esac
fi

# ---- installer package ----
WORKPKG="$SUPPORT/pkg-work"
rm -rf "$WORKPKG"
mkdir -p "$WORKPKG/scripts" "$WORKPKG/resources"
cp "$UPDATES/$UPZIP" "$WORKPKG/scripts/app.zip"
cp lib/updater.sh lib/setup-updater.sh "$WORKPKG/scripts/"
cp lib/pkg/postinstall "$WORKPKG/scripts/postinstall"
cp lib/pkg/preinstall "$WORKPKG/scripts/preinstall"
echo "$VERSION" > "$WORKPKG/scripts/VERSION"
[ -z "$CHANNEL" ] || echo "$CHANNEL" > "$WORKPKG/scripts/update-channel.txt"
chmod +x "$WORKPKG/scripts/"*
cp lib/pkg/resources/*.html "$WORKPKG/resources/"
sed "s/@VERSION@/$VERSION/g" lib/pkg/distribution.xml.in > "$WORKPKG/distribution.xml"

# Optional: sign with a Developer ID Installer certificate if one is installed.
SIGN=()
IDENT="$(security find-identity -v 2>/dev/null | sed -n 's/.*"\(Developer ID Installer:[^"]*\)".*/\1/p' | head -n 1)"
if [ -n "$IDENT" ]; then SIGN=(--sign "$IDENT"); echo "Signing with: $IDENT"; fi

pkgbuild --nopayload --scripts "$WORKPKG/scripts" \
  --identifier com.local.mortgageratetracker.pkg --version "$VERSION" \
  "$WORKPKG/component.pkg" >/dev/null
productbuild --distribution "$WORKPKG/distribution.xml" --resources "$WORKPKG/resources" \
  --package-path "$WORKPKG" ${SIGN[@]+"${SIGN[@]}"} "$PKG_OUT" >/dev/null

PKGTMP="$(mktemp -d)"
cp "$PKG_OUT" "$PKGTMP/"
ditto -c -k "$PKGTMP" "$ZIP_OUT"
rm -rf "$PKGTMP"

say "Done (version $VERSION)"
echo "On your Desktop:"
echo "  Mortgage Rate Tracker.pkg  (double-click to install; give this to other Macs)"
echo "  MortgageRateTracker-Installer-Mac.zip  (the same installer, zipped)"
echo "$CHANNEL_NOTE"
if [ -z "$IDENT" ]; then
  echo
  echo "The installer isn't signed, so on another Mac macOS will say it can't verify it:"
  echo "right-click the .pkg > Open > Open (once)."
fi
echo
echo "To release an update later: raise \"version\" in support/extension/manifest.json and double-click START HERE again."
if [ -z "${MRT_NONINTERACTIVE:-}" ]; then
  echo
  echo "Opening the installer now..."
  open "$PKG_OUT" 2>/dev/null || true
  printf "\nPress Return to close."
  read -r _ || true
fi
