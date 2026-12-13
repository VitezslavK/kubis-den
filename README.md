# Kubis Productive

Osobní aplikace proti flákání pro iPhone a Mac. Všechno je na obrazovce Dnes:

- **Plány:** dlouhodobé projekty jako stálá připomínka.
- **Můj den:** den rozdělený na bloky (ráno se snídaní, ranní vlak, škola, odpolední vlak, odpoledne) s úkoly, které si každý den napíšeš. Časy bloků jsou v šabloně pro každý den v týdnu a jdou upravit jen pro jeden den.
- **Každý den:** stálé aktivity k odškrtnutí, rozkliknutím se otevřou zápisy (u kategorie Gym trénink, u Akademie úlohy z Claude Akademie).
- **Jídlo:** 3 velká jídla a svačina, kalorické tabulky a databáze Open Food Facts.
- **YouTube a Instagram** z hlídačů na iPhonu a Macu.

Přehled ukazuje grafy všeho za 7, 30 nebo 90 dní.

Je to webová aplikace (PWA), kterou si přidáš na plochu. Funguje offline a data má v zařízení. Synchronizace mezi zařízeními jde přes soukromé GitHub repo a Claude přes vlastní API klíč, obojí jen když jsi online.

## Fáze

1. **Hlavní aplikace (hotovo):** Dnes, Plán s Claudem, Projekty, Přehled a odměny, Gym, Vlak, Akademie, Nastavení, offline režim, synchronizace přes GitHub.
2. **Hlídač na iPhonu přes Zkratky (hotovo, čeká na vyzkoušení na iPhonu):** YouTube po limitu pryč, Instagram se zeptá „Reelsky, nebo zprávy?“, budíček ve 22:30 pošle čas z telefonu do aplikace. Návod je v aplikaci pod Více → Hlídač.
3. **Aplikace pro Mac (hotovo):** jedna aplikace `Kubis Productive.app`: okno s webovou aplikací (WKWebView) a hlídač v horní liště. Hlídač měří aplikace a weby v Safari (sám, databáze Času u obrazovky je bez Plného přístupu k disku zamčená), po limitu zavře panel s YouTube/Instagramem, reelsky na zprávy, budíček ve 22:30, připomínky každodenních aktivit. Data z Macu zapisuje rovnou do aplikace (`hlidac:mac`) a pro iPhone je posílá do `data/mac.json`. Sestavení: `mac/sestav.sh`.
4. **Statistiky a ladění (hotovo):** obrazovka Statistiky (7 a 30 dní, porovnání s minulým obdobím, zrcadlový graf produktivního a ztraceného času, kategorie, projekty, postřehy), týdenní rozbor s Claudem, body i za dny jen s daty z hlídačů, Claude SDK se načítá až při použití (hlavní balík 123 kB místo 500+).

## Vývoj

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # sestaví dist/ včetně service workeru pro offline
```

Náhled z kořene `kubis studio` jde i přes `.claude/launch.json` (`kubis-den-dev`, `kubis-den-preview`).

## Jak to je postavené

- Vite + Preact, ikony Lucide, písma Manrope a Unbounded přibalená (bez internetu).
- `src/jadro/uloziste.js`: IndexedDB a paměť. Každý klíč má podobu `{ _t, v }`, klíče `mistni:*` se nikdy nesynchronizují (API klíč, GitHub token).
- `src/jadro/sync.js`: soubory `data/RRRR-MM.json` a `data/zaklad.json` v datovém repu, u každého klíče vyhrává novější `_t`.
- `src/jadro/claude.js`: večerní rozhovor (streaming) a převod na plán (strukturovaný výstup), model `claude-opus-5-5` se záložním modelem při odmítnutí.
- `src/jadro/prehled.js`: data pro Přehled po dnech a souhrny za období.
- `src/jadro/rozvrh.js`: bloky dne, šablona pro dny v týdnu (klíč `rozvrh`) a úprava jen pro jeden den (`den.bloky`).
- `src/jadro/model.js`: kategorie, struktura dne, každodenní aktivity a data z hlídačů.
- `src/jadro/jidlo.js`: kalorické tabulky, základní potraviny a hledání v Open Food Facts.
- `public/sw.js` + `scripts/po-sestaveni.mjs`: offline režim.
- `ios/`: aplikace pro iPhone s widgetem (Swift, SwiftPM, sestavuje a instaluje [xtool](https://github.com/xtool-org/xtool), bez Xcode projektu). `App.swift` = webová aplikace ve WKWebView, `Widget.swift` = widget s každodenními aktivitami (data si stahuje sám z datového repa, token má ve vlastním nastavení, protože bezplatný Apple účet nedovolí App Groups). `ios/sestav.sh` sestaví, vyrobí Metadata.appintents (xtool to neumí) a nainstaluje přes `xtool install`; `--simulator` pro iOS Simulator. Předem jednou `xtool setup`. S bezplatným Apple ID platí instalace 7 dní; `ios/obnova.sh zapnout` nastaví v Macu launchd úlohu, která ji od 5. dne sama obnovuje přes Wi-Fi (iPhone musí mít ve Finderu zapnuté „Zobrazovat, když je na Wi-Fi“) a jinak upozorní.
- `zkratky/generuj.py`: vyrobí a podepíše (`shortcuts sign`) zkratky Kubis Hlidac a Kubis Vecer do `public/zkratky/`. Hlídač si drží stav v iCloud Drive/Shortcuts/KubisDen/hlidac.json, Večer ho pošle do `data/hlidac.json` v datovém repu. Aplikace tenhle soubor jen čte (`hlidac:*`).
- `mac/`: aplikace pro Mac (Swift, AppKit, bez Xcode projektu). `Pomocnik.swift` = hlídač v liště a menu, `Okno.swift` = okno s webovou aplikací a most do jejích dat (čte každodenní aktivity a GitHub token z IndexedDB, zapisuje `hlidac:mac`), `Aktivity.swift` = převod aktivit na dnešek. `mac/sestav.sh` je přeloží `swiftc`, přidá ikonu a podepíše ad-hoc do `mac/build/`. Stav dne v ~/Library/Application Support/KubisDen/stav.json, data okna v ~/Library/WebKit/cz.kubis.den.pomocnik. `--test` vyrobí testovací verze do `zkratky/test/`.
