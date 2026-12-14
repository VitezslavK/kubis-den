#!/bin/bash
# Sestaví „Kubis Productive.app“ (okno s aplikací + hlídač v liště + widget na plochu) do ~/Library/Caches/KubisProductive-sestaveni/ (bez placeného Apple účtu).
# Použití: ./sestav.sh            → jen sestavit
#          ./sestav.sh instaluj   → sestavit a nainstalovat do /Applications
set -euo pipefail
cd "$(dirname "$0")"
# Sestavuje se mimo plochu: plocha je v iCloudu a ten souborům přidává atributy, které rozbijí podpis.
APP="$HOME/Library/Caches/KubisProductive-sestaveni/Kubis Productive.app"
rm -rf "$APP"
mkdir -p build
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

# Widget na plochu (WidgetKit), data čte z ~/Library/Application Support/KubisDen/widget.json
WID="$APP/Contents/PlugIns/KubisProductiveWidget.appex"
mkdir -p "$WID/Contents/MacOS"
swiftc -O -swift-version 5 -target arm64-apple-macos14 -parse-as-library -module-name KubisProductiveWidget \
  Widget/Widget.swift -o "$WID/Contents/MacOS/KubisProductiveWidget"
cp Widget/Info.plist "$WID/Contents/Info.plist"

# Podpis ad-hoc. Ne certifikátem „Apple Development“: takovou aplikaci Gatekeeper odmítne
# spustit s hláškou, že nejde ověřit, jestli neobsahuje malware.
IDENTITA=-

podepis() { # $1 = cesta k aplikaci
  xattr -cr "$1"
  codesign --force --sign "$IDENTITA" --timestamp=none --entitlements Widget/Widget.entitlements "$1/Contents/PlugIns/KubisProductiveWidget.appex"
  codesign --force --sign "$IDENTITA" --timestamp=none "$1"
}

podepis "$APP"
echo "hotovo: $APP"

# ./sestav.sh instaluj → zkopíruje do /Applications a zaregistruje widget.
# Podepisuje se znovu až v /Applications: plocha je synchronizovaná přes iCloud a při kopírování
# přidává skryté atributy (com.apple.FinderInfo), které rozbijí podpis a systém pak widget vyřadí.
if [ "${1:-}" = "instaluj" ]; then
  CIL="/Applications/Kubis Productive.app"
  rm -rf "$CIL"
  ditto --noextattr --noqtn "$APP" "$CIL"
  podepis "$CIL"
  codesign --verify --deep --strict "$CIL"
  /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$CIL"
  pluginkit -a "$CIL/Contents/PlugIns/KubisProductiveWidget.appex"
  pluginkit -m -i cz.kubis.den.pomocnik.widget >/dev/null && echo "nainstalováno: $CIL (widget zaregistrovaný)"
fi
