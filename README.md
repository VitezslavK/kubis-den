# Kubis Productive

Osobní aplikace proti flákání pro iPhone a Mac: plán dne, měření času, jídlo, deník, projekty, gym, čas ve vlaku, Claude Akademie, body a odměny a večerní plánování s Claudem.

Je to webová aplikace (PWA), kterou si přidáš na plochu. Funguje offline a data má v zařízení. Synchronizace mezi zařízeními jde přes soukromé GitHub repo a Claude přes vlastní API klíč, obojí jen když jsi online.

## Fáze

1. **Hlavní aplikace (hotovo):** Dnes, Plán s Claudem, Projekty, Přehled a odměny, Gym, Vlak, Akademie, Nastavení, offline režim, synchronizace přes GitHub.
2. **Hlídač na iPhonu přes Zkratky (hotovo, čeká na vyzkoušení na iPhonu):** YouTube po limitu pryč, Instagram se zeptá „Reelsky, nebo zprávy?“, budíček ve 22:30 pošle čas z telefonu do aplikace. Návod je v aplikaci pod Více → Hlídač.
3. **Pomocník na Macu v horní liště (hotovo):** měří aplikace a weby v Safari (sám, databáze Času u obrazovky je bez Plného přístupu k disku zamčená), po limitu přesměruje YouTube a Instagram, reelsky na zprávy, budíček ve 22:30, data posílá do `data/mac.json`. Sestavení: `mac/sestav.sh`.
4. **Statistiky a ladění (hotovo):** obrazovka Statistiky (7 a 30 dní, porovnání s minulým obdobím, zrcadlový graf produktivního a ztraceného času, kategorie, projekty, postřehy), týdenní rozbor s Claudem, body i za dny jen s daty z hlídačů, Claude SDK se načítá až při použití (hlavní balík 123 kB místo 500+).

## Vývoj

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # sestaví dist/ včetně service workeru pro offline
```

Náhled z kořene `kubis studio` jde i přes `.claude/launch.json` (`kubis-den-dev`, `kubis-den-preview`).

## Jak to je postavené

- Vite + Preact, ikony Lucide, písma Manrope a Caveat přibalená (bez internetu).
- `src/jadro/uloziste.js`: IndexedDB a paměť. Každý klíč má podobu `{ _t, v }`, klíče `mistni:*` se nikdy nesynchronizují (API klíč, GitHub token).
- `src/jadro/sync.js`: soubory `data/RRRR-MM.json` a `data/zaklad.json` v datovém repu, u každého klíče vyhrává novější `_t`.
- `src/jadro/claude.js`: večerní rozhovor (streaming) a převod na plán (strukturovaný výstup), model `claude-opus-5-5` se záložním modelem při odmítnutí.
- `src/jadro/statistiky.js`: souhrny za období a text pro týdenní rozbor.
- `src/jadro/model.js`: kategorie, struktura dne a body. Body se počítají z dat, takže sedí na všech zařízeních.
- `public/sw.js` + `scripts/po-sestaveni.mjs`: offline režim.
- `zkratky/generuj.py`: vyrobí a podepíše (`shortcuts sign`) zkratky Kubis Hlidac a Kubis Vecer do `public/zkratky/`. Hlídač si drží stav v iCloud Drive/Shortcuts/KubisDen/hlidac.json, Večer ho pošle do `data/hlidac.json` v datovém repu. Aplikace tenhle soubor jen čte (`hlidac:*`).
- `mac/Pomocnik.swift`: pomocník v liště (Swift, AppKit, bez Xcode projektu). `mac/sestav.sh` ho přeloží `swiftc`, přidá ikonu a podepíše ad-hoc do `mac/build/`. Stav dne v ~/Library/Application Support/KubisDen/stav.json, GitHub token v Klíčence. `--test` vyrobí testovací verze do `zkratky/test/`.
