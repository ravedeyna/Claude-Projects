#!/bin/bash
# Makes the generated Xcode project use matching bundle identifiers:
#   app        = <BUNDLE_ID>
#   extension  = <BUNDLE_ID>.Extension
# Xcode refuses to embed an extension whose identifier isn't prefixed by the app's.
# Usage: fix-bundle-ids.sh <project-dir> <bundle-id>

set -euo pipefail
PROJECT_DIR="$1"
export BUNDLE_ID="$2"
export EXT_ID="$2.Extension"

PBX="$(find "$PROJECT_DIR" \( -name project.pbxproj -o -name project.xcproj \) -not -path '*/xcuserdata/*' | head -n 1)"
[ -n "$PBX" ] || { echo "no project file found (project.pbxproj / project.xcproj)" >&2; exit 1; }

# 1. Project file: both targets. Handles the classic pbxproj and the newer
#    JSON-style project.xcproj that recent Xcode versions generate.
perl -pi -e '
  if (/PRODUCT_BUNDLE_IDENTIFIER = /) {
    my $id = /Extension/i ? $ENV{EXT_ID} : $ENV{BUNDLE_ID};
    s/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/PRODUCT_BUNDLE_IDENTIFIER = "$id";/;
  } elsif (/"PRODUCT_BUNDLE_IDENTIFIER"\s*:/) {
    my $id = /Extension/i ? $ENV{EXT_ID} : $ENV{BUNDLE_ID};
    s/("PRODUCT_BUNDLE_IDENTIFIER"\s*:\s*)"[^"]*"/$1"$id"/;
  }
' "$PBX"

# 2. The app looks its extension up by identifier (ViewController.swift / .m).
grep -rlE 'extensionBundleIdentifier' "$PROJECT_DIR" --include='*.swift' --include='*.m' --include='*.h' 2>/dev/null |
while read -r f; do
  perl -pi -e 's/(extensionBundleIdentifier\s*=\s*(?:@)?)"[^"]*"/$1"$ENV{EXT_ID}"/' "$f"
done

# 3. Verify: correct prefixes on every entry.
case "$PBX" in
  *.xcproj) want=1; pat='"PRODUCT_BUNDLE_IDENTIFIER": ' ; q='"' ;;
  *)        want=2; pat='PRODUCT_BUNDLE_IDENTIFIER = ' ; q='"' ;;
esac
if [ "$want" = 1 ]; then
  app_n=$(grep -c "\"PRODUCT_BUNDLE_IDENTIFIER\": \"$BUNDLE_ID\"" "$PBX" || true)
  ext_n=$(grep -c "\"PRODUCT_BUNDLE_IDENTIFIER\": \"$EXT_ID\"" "$PBX" || true)
  total=$(grep -c "\"PRODUCT_BUNDLE_IDENTIFIER\"" "$PBX" || true)
else
  app_n=$(grep -c "PRODUCT_BUNDLE_IDENTIFIER = \"$BUNDLE_ID\";" "$PBX" || true)
  ext_n=$(grep -c "PRODUCT_BUNDLE_IDENTIFIER = \"$EXT_ID\";" "$PBX" || true)
  total=$(grep -c "PRODUCT_BUNDLE_IDENTIFIER = " "$PBX" || true)
fi
if [ "$app_n" -ne "$want" ] || [ "$ext_n" -ne "$want" ] || [ "$total" -ne $((want*2)) ]; then
  echo "Unexpected bundle identifier layout (app=$app_n ext=$ext_n total=$total)." >&2
  exit 1
fi
echo "Bundle IDs: app=$BUNDLE_ID  extension=$EXT_ID"
