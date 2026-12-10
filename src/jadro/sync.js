// Synchronizace mezi iPhonem a Macem přes soukromé GitHub repo.
// Data se dělí do souborů: data/RRRR-MM.json (dny a rozhovory toho měsíce)
// a data/zaklad.json (projekty, odměny, nastavení…). U každého klíče vyhrává
// novější verze (_t). Bez internetu se nic neděje, změny počkají.

import { ziskej, uloz, zaznam, prevezmi, vsechnyKlice, priZmene } from './uloziste.js';

const API = 'https://api.github.com';
const STAV = 'mistni:sync';
const TAJNE = 'mistni:tajne';

// Klíče „hlidac:*“ zapisuje jen zkratka na iPhonu, aplikace je pouze čte.
const JEN_CIST = (k) => k.startsWith('hlidac:');

export function soubor(klic) {
  if (JEN_CIST(klic)) return 'hlidac.json';
  const m = klic.match(/^(den|chat):(\d{4}-\d{2})/);
  return m ? `${m[2]}.json` : 'zaklad.json';
}

function stav() {
  return ziskej(STAV, { sha: {}, spinave: [], posledni: 0, chyba: '' });
}

function nastavStav(zmena) {
  uloz(STAV, { ...stav(), ...zmena });
}

export function nastaveno() {
  const t = ziskej(TAJNE, {});
  return Boolean(t.ghToken && t.ghRepo);
}

function hlavicky(extra = {}) {
  const t = ziskej(TAJNE, {});
  return {
    Authorization: `Bearer ${t.ghToken}`,
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  };
}

function cesta(nazev) {
  const t = ziskej(TAJNE, {});
  return `${API}/repos/${t.ghRepo}/contents/data${nazev ? '/' + nazev : ''}`;
}

async function gh(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: hlavicky(opts.headers), cache: 'no-store' });
  if (r.status === 404) return { status: 404 };
  if (!r.ok) {
    let zprava = `GitHub odpověděl ${r.status}`;
    if (r.status === 401) zprava = 'Token pro GitHub neplatí nebo vypršel.';
    if (r.status === 403) zprava = 'Token nemá právo zapisovat do repa (Contents: Read and write).';
    const e = new Error(zprava);
    e.status = r.status;
    throw e;
  }
  return r;
}

function base64(text) {
  const bajty = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bajty.length; i += 0x8000) s += String.fromCharCode(...bajty.subarray(i, i + 0x8000));
  return btoa(s);
}

function klicePro(nazev) {
  return vsechnyKlice().filter((k) => !k.startsWith('mistni:') && !JEN_CIST(k) && soubor(k) === nazev);
}

function obsahSouboru(nazev) {
  const out = {};
  for (const k of klicePro(nazev).sort()) out[k] = zaznam(k);
  return JSON.stringify(out, null, 1) + '\n';
}

async function nahraj(nazev, sha) {
  const r = await gh(cesta(nazev), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `Kubis Productive: ${nazev}`,
      content: base64(obsahSouboru(nazev)),
      ...(sha ? { sha } : {}),
    }),
  });
  const j = await r.json();
  return j.content.sha;
}

let bezi = null;
// Soubory změněné během běžící synchronizace: ta pracuje s kopií seznamu, tak ať se neztratí.
const zmenenoBehem = new Set();

export function synchronizuj() {
  if (!bezi) bezi = provedSync().finally(() => (bezi = null));
  return bezi;
}

async function provedSync() {
  if (!nastaveno() || !navigator.onLine) return { ok: false, duvod: 'offline' };
  const s = stav();
  zmenenoBehem.clear();
  const spinave = new Set(s.spinave);
  const shaMapa = { ...s.sha };
  try {
    const seznam = await gh(cesta(''));
    const vzdalene = {};
    if (seznam.status !== 404) {
      for (const f of await seznam.json()) if (f.name.endsWith('.json')) vzdalene[f.name] = f.sha;
    }
    const nazvy = new Set([...Object.keys(vzdalene), ...spinave]);
    let prevzato = 0;
    for (const nazev of nazvy) {
      const vzdSha = vzdalene[nazev];
      let nahrat = spinave.has(nazev);
      if (vzdSha && vzdSha !== shaMapa[nazev]) {
        const r = await gh(cesta(nazev), { headers: { Accept: 'application/vnd.github.raw+json' } });
        let data;
        try {
          data = r.status === 404 ? {} : await r.json();
        } catch {
          // Poškozený soubor (třeba ze Zkratek) nesmí zastavit synchronizaci ostatních.
          // Bere se jako prázdný: má-li ho toto zařízení, nahraje ho znovu celý.
          console.warn('Kubis Productive: soubor se nedá přečíst', nazev);
          data = {};
        }
        if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
        const vKlice = new Set(Object.keys(data));
        for (const [k, z] of Object.entries(data)) {
          if (!z || typeof z !== 'object' || typeof z._t !== 'number') continue;
          const mam = zaznam(k);
          if (JEN_CIST(k)) {
            prevezmi(k, z);
            prevzato++;
          } else if (!mam || z._t > mam._t) {
            prevezmi(k, z);
            prevzato++;
          } else if (mam._t > z._t) nahrat = true;
        }
        if (klicePro(nazev).some((k) => !vKlice.has(k))) nahrat = true;
      }
      if (nahrat && klicePro(nazev).length === 0 && vzdSha) {
        // Nic k nahrání (třeba hlidac.json, který píše jen iPhone): soubor nepřepisovat prázdným.
        shaMapa[nazev] = vzdSha;
      } else if (nahrat) {
        try {
          shaMapa[nazev] = await nahraj(nazev, vzdSha);
        } catch (e) {
          if (e.status === 409 || e.status === 422) {
            // Mezitím zapsalo druhé zařízení – příště se soubor načte znovu.
            delete shaMapa[nazev];
            continue;
          }
          throw e;
        }
      } else if (vzdSha) shaMapa[nazev] = vzdSha;
      spinave.delete(nazev);
    }
    nastavStav({ sha: shaMapa, spinave: [...new Set([...spinave, ...zmenenoBehem])], posledni: Date.now(), chyba: '' });
    return { ok: true, prevzato };
  } catch (e) {
    nastavStav({ sha: shaMapa, spinave: [...new Set([...spinave, ...zmenenoBehem])], chyba: e.message || String(e) });
    return { ok: false, duvod: e.message };
  } finally {
    if (zmenenoBehem.size) setTimeout(synchronizuj, 3000);
  }
}

let casovac = null;

export function spustSync() {
  priZmene((klic) => {
    if (JEN_CIST(klic)) return; // data hlídačů se jen čtou, nenahrávají
    const s = stav();
    const nazev = soubor(klic);
    if (bezi) zmenenoBehem.add(nazev);
    if (!s.spinave.includes(nazev)) nastavStav({ spinave: [...s.spinave, nazev] });
    clearTimeout(casovac);
    casovac = setTimeout(synchronizuj, 8000);
  });
  window.addEventListener('online', () => synchronizuj());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') synchronizuj();
  });
  setInterval(synchronizuj, 5 * 60 * 1000);
  synchronizuj();
}

export function useStavSync() {
  return stav();
}
