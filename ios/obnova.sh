#!/bin/bash
# Automatická obnova Kubis Productive v iPhonu.
#
# S bezplatným Apple ID aplikace po 7 dnech přestane jít otevřít. Mac ji proto
# sám každé 3 hodiny zkontroluje a po 5 dnech od poslední instalace ji znovu
# nainstaluje přes Wi-Fi (nebo kabel, je-li připojený). Když se to nedaří a
# platnost se blíží konci, ukáže upozornění, ať iPhone připojíš k Macu.
#
#   ./obnova.sh zapnout   zapne automatickou obnovu (zkopíruje aplikaci mimo Plochu)
#   ./obnova.sh vypnout   vypne ji
#   ./obnova.sh stav      vypíše, kdy byla poslední instalace a jak dopadla obnova
#   ./obnova.sh ted       obnoví hned, bez ohledu na datum
#
# Plocha je v iCloudu a služby na pozadí do ní nesmí, proto se aplikace i tento
# skript kopírují do ~/Library/Application Support/KubisProductive.
set -uo pipefail

SLOZKA="$HOME/Library/Application Support/KubisProductive"
APP="$SLOZKA/KubisProductive.app"
POSLEDNI="$SLOZKA/posledni-instalace"
UPOZORNENO="$SLOZKA/posledni-upozorneni"
LOG="$HOME/Library/Logs/KubisProductive-obnova.log"
STITEK="cz.kubis.productive.obnova"
PLIST="$HOME/Library/LaunchAgents/$STITEK.plist"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

DEN=86400
OBNOVIT_PO=$((5 * DEN))      # od kdy zkoušet obnovu
UPOZORNIT_PO=$((6 * DEN))    # od kdy upozorňovat, že se to nedaří
LIMIT_INSTALACE=180          # s, jak dlouho čekat, než se iPhone ozve

ted() { date +%s; }
zapis() { mkdir -p "$(dirname "$LOG")"; echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }
oznam() { osascript -e "display notification \"$2\" with title \"Kubis Productive\" subtitle \"$1\"" >/dev/null 2>&1 || true; }
posledni() { cat "$POSLEDNI" 2>/dev/null || echo 0; }
datum() { date -r "$1" '+%-d. %-m. v %-H:%M'; }

# Nainstaluje kopii aplikace; xtool čeká na iPhone donekonečna, proto limit.
instaluj() {
  [ -d "$APP" ] || { zapis "chybí $APP, spusť ./obnova.sh zapnout"; return 1; }
  local pokus
  for pokus in 1 2; do
    [ "$pokus" = 1 ] || sleep 30
    zapis "instaluji (pokus $pokus)"
    # Přímo binárka (ne obal z Homebrew), aby ji limit opravdu ukončil.
    if XTL_CLI=1 perl -e 'alarm shift; exec @ARGV' "$LIMIT_INSTALACE" /Applications/xtool.app/Contents/MacOS/xtool install "$APP" < /dev/null >> "$LOG" 2>&1; then
      ted > "$POSLEDNI"
      rm -f "$UPOZORNENO"
      zapis "hotovo"
      return 0
    fi
  done
  zapis "nepovedlo se (iPhone nebyl na stejné Wi-Fi, byl zamčený, nebo jiná chyba výše)"
  return 1
}

spust() {
  local stari=$(( $(ted) - $(posledni) ))
  [ "$stari" -ge "$OBNOVIT_PO" ] || exit 0
  if instaluj; then
    oznam "Obnoveno" "Aplikace v iPhonu zase platí 7 dní."
    exit 0
  fi
  if [ "$stari" -ge "$UPOZORNIT_PO" ]; then
    local naposledy
    naposledy=$(cat "$UPOZORNENO" 2>/dev/null || echo 0)
    if [ $(( $(ted) - naposledy )) -ge $((12 * 3600)) ]; then
      local konec=$(( $(posledni) + 7 * DEN ))
      oznam "Připoj iPhone k Macu" "Obnova přes Wi-Fi se nedaří, aplikace přestane fungovat $(datum "$konec"). Připoj iPhone kabelem a odemkni ho."
      ted > "$UPOZORNENO"
    fi
  fi
  exit 1
}

zapnout() {
  local zdroj
  zdroj="$(cd "$(dirname "$0")" && pwd)"
  [ -d "$zdroj/xtool/KubisProductive.app" ] || { echo "Nejdřív spusť ./sestav.sh (sestaví a nainstaluje aplikaci)." >&2; exit 1; }
  mkdir -p "$SLOZKA" "$HOME/Library/LaunchAgents"
  rm -rf "$APP"
  cp -R "$zdroj/xtool/KubisProductive.app" "$APP"
  xattr -cr "$APP"
  cp "$zdroj/obnova.sh" "$SLOZKA/obnova.sh"
  chmod +x "$SLOZKA/obnova.sh"
  [ -f "$POSLEDNI" ] || ted > "$POSLEDNI"
  cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$STITEK</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$SLOZKA/obnova.sh</string><string>spustit</string></array>
  <key>StartInterval</key><integer>10800</integer>
  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Background</string>
</dict>
</plist>
EOF
  launchctl bootout "gui/$(id -u)/$STITEK" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$PLIST"
  echo "Automatická obnova zapnutá. Poslední instalace: $(datum "$(posledni)"), další pokus od $(datum $(( $(posledni) + OBNOVIT_PO )))."
}

vypnout() {
  launchctl bootout "gui/$(id -u)/$STITEK" 2>/dev/null || true
  rm -f "$PLIST"
  echo "Automatická obnova vypnutá."
}

stav() {
  if [ -f "$PLIST" ]; then echo "Automatická obnova: zapnutá"; else echo "Automatická obnova: vypnutá"; fi
  local p; p=$(posledni)
  if [ "$p" -gt 0 ]; then
    echo "Poslední instalace: $(datum "$p"), platí do $(datum $(( p + 7 * DEN )))"
  fi
  [ -f "$LOG" ] && { echo "Poslední záznamy:"; tail -5 "$LOG"; }
}

case "${1:-}" in
  zapnout) zapnout ;;
  vypnout) vypnout ;;
  stav) stav ;;
  ted) instaluj && echo "Hotovo, aplikace zase platí 7 dní." || { echo "Nepovedlo se, podrobnosti v $LOG" >&2; exit 1; } ;;
  spustit) spust ;;
  *) sed -n 2,13p "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
