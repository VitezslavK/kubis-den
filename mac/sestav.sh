#!/bin/bash
# Sestaví „Kubis Productive.app“ (okno s aplikací + hlídač v liště) do mac/build/ (podpis ad-hoc, bez placeného Apple účtu).
set -euo pipefail
cd "$(dirname "$0")"
APP="build/Kubis Productive.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -swift-version 5 -target arm64-apple-macos14 Aktivity.swift Okno.swift Pomocnik.swift -o "$APP/Contents/MacOS/KubisProductive"
cp Info.plist "$APP/Contents/Info.plist"

# Ikona z ikony webové aplikace
SADA="build/ikona.iconset"
rm -rf "$SADA" && mkdir -p "$SADA"
for s in 16 32 128 256 512; do
  sips -z $s $s ../public/ikona-512.png --out "$SADA/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2)); [ $d -le 512 ] && sips -z $d $d ../public/ikona-512.png --out "$SADA/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$SADA" -o "$APP/Contents/Resources/ikona.icns"
rm -rf "$SADA"

xattr -cr "$APP"
codesign --force --sign - "$APP"
echo "hotovo: mac/$APP"
