# Kubis Den

Osobní aplikace proti flákání pro iPhone a Mac: plán dne, měření času, jídlo, deník, projekty, gym, čas ve vlaku, Claude Akademie, body a odměny a večerní plánování s Claudem.

Je to webová aplikace (PWA), kterou si přidáš na plochu. Funguje offline a data má v zařízení. Synchronizace mezi zařízeními jde přes soukromé GitHub repo a Claude přes vlastní API klíč, obojí jen když jsi online.

## Fáze

1. **Hlavní aplikace (hotovo):** Dnes, Plán s Claudem, Projekty, Přehled a odměny, Gym, Vlak, Akademie, Nastavení, offline režim, synchronizace přes GitHub.
2. Hlídač na iPhonu přes Zkratky (YouTube po limitu pryč, Instagram se zeptá „Reelsky, nebo zprávy?“) a budíček ve 22:30.
3. Pomocník na Macu v horní liště: čte Čas u obrazovky a hlídá Safari.
4. Statistiky a ladění.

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
- `src/jadro/model.js`: kategorie, struktura dne a body. Body se počítají z dat, takže sedí na všech zařízeních.
- `public/sw.js` + `scripts/po-sestaveni.mjs`: offline režim.
