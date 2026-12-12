#!/bin/bash
# Sestaví Kubis Productive pro iPhone (aplikace + widget) a nainstaluje ji do telefonu.
#
#   ./sestav.sh               sestaví a nainstaluje do připojeného iPhonu (kabel nebo Wi-Fi)
#   ./sestav.sh --jen-sestavit  jen sestaví (xtool/KubisProductive.app), bez instalace
#   ./sestav.sh --simulator   sestaví pro iOS Simulator (podepsané ad-hoc)
#
# Předem jednou: `xtool setup` (přihlášení Apple ID, dělá uživatel sám).
# S bezplatným Apple ID aplikace po 7 dnech přestane fungovat; obnovu zařídí ./obnova.sh zapnout.
#
# xtool neumí vyrobit popis nastavení widgetu (Metadata.appintents), bez kterého
# by nešel widgetu zadat GitHub token. Ten se proto vyrobí nástrojem z Xcode
# (appintentsmetadataprocessor) a vloží do widgetu před podepsáním.
set -euo pipefail
cd "$(dirname "$0")"

REZIM="${1:-}"
TRIPLE="arm64-apple-ios17.0"
SDK_NAZEV="iphoneos"
if [ "$REZIM" = "--simulator" ]; then
  TRIPLE="arm64-apple-ios17.0-simulator"
  SDK_NAZEV="iphonesimulator"
fi

xtool dev build --triple "$TRIPLE" >/dev/null
APP="xtool/KubisProductive.app"
WIDGET="$APP/PlugIns/KubisProductiveWidget.appex"
[ -d "$WIDGET" ] || { echo "chybí widget v $APP" >&2; exit 1; }

# --- popis nastavení widgetu (App Intents) ---
PRACE="$(mktemp -d)"
trap 'rm -rf "$PRACE"' EXIT
SDK="$(xcrun --sdk "$SDK_NAZEV" --show-sdk-path)"
TC="$(dirname "$(dirname "$(dirname "$(xcrun --find swiftc)")")")"
ZDROJE=(Sources/KubisProductiveWidget/*.swift)
printf '%s\n' '["AppIntent","WidgetConfigurationIntent","EntityQuery","AppEntity","TransientEntity","AppEnum","AppShortcutsProvider","AppIntentsPackage","DynamicOptionsProvider"]' > "$PRACE/protokoly.json"
: > "$PRACE/konst.txt"
: > "$PRACE/zdroje.txt"
for f in "${ZDROJE[@]}"; do
  n="$(basename "$f" .swift)"
  echo "$PWD/$f" >> "$PRACE/zdroje.txt"
  echo "$PRACE/$n.swiftconstvalues" >> "$PRACE/konst.txt"
done
# Překlad jen kvůli konstantám (objektový soubor se zahodí).
xcrun swiftc -c "${ZDROJE[@]}" -target "$TRIPLE" -sdk "$SDK" -module-name KubisProductiveWidget \
  -swift-version 5 -parse-as-library -wmo -emit-const-values-path "$PRACE/Widget.swiftconstvalues" \
  -Xfrontend -const-gather-protocols-file -Xfrontend "$PRACE/protokoly.json" -o "$PRACE/widget.o"
: > "$PRACE/meta.txt"
rm -rf "$WIDGET/Metadata.appintents"
xcrun appintentsmetadataprocessor --output "$WIDGET" --toolchain-dir "$TC" \
  --module-name KubisProductiveWidget --sdk-root "$SDK" \
  --xcode-version "$(xcodebuild -version | awk '/Build version/{print $3}')" \
  --platform-family iOS --deployment-target 17.0 --target-triple "$TRIPLE" \
  --source-file-list "$PRACE/zdroje.txt" --swift-const-vals-list "$PRACE/konst.txt" \
  --metadata-file-list "$PRACE/meta.txt" --static-metadata-file-list "$PRACE/meta.txt" \
  --binary-file "$WIDGET/KubisProductiveWidget" --force --compile-time-extraction \
  --deployment-aware-processing --no-app-shortcuts-localization 2>/dev/null
[ -f "$WIDGET/Metadata.appintents/extract.actionsdata" ] || { echo "nepodařilo se vyrobit Metadata.appintents" >&2; exit 1; }

# Plocha je v iCloudu a soubory dostávají rozšířené atributy, které podpis odmítne.
xattr -cr "$APP"

case "$REZIM" in
  --simulator)
    codesign --force -s - "$WIDGET"
    codesign --force -s - "$APP"
    echo "hotovo: $PWD/$APP (pro Simulator)"
    ;;
  --jen-sestavit)
    echo "hotovo: $PWD/$APP"
    ;;
  *)
    echo "Instaluji do iPhonu (musí být odemčený a připojený kabelem nebo přes Wi-Fi)…"
    xtool install "$APP"
    echo "Hotovo. Aplikace Kubis Productive je v iPhonu."
    # Je-li zapnutá automatická obnova (obnova.sh), aktualizuje její kopii aplikace.
    OBNOVA="$HOME/Library/Application Support/KubisProductive"
    if [ -d "$OBNOVA" ]; then
      rm -rf "$OBNOVA/KubisProductive.app" && cp -R "$APP" "$OBNOVA/KubisProductive.app"
      cp obnova.sh "$OBNOVA/obnova.sh"
      date +%s > "$OBNOVA/posledni-instalace"
    fi
    ;;
esac
