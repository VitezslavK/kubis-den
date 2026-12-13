// Kategorie, struktura dne, každodenní aktivity a data z hlídačů.
import { ziskej, uloz, vsechnyKlice, zaznam } from './uloziste.js';
import { posun, dnes } from './datum.js';

export const KATEGORIE = [
  { id: 'prace', nazev: 'Práce', vaha: 1 },
  { id: 'weby', nazev: 'Weby', vaha: 1 },
  { id: 'akademie', nazev: 'Akademie', vaha: 1.5 },
  { id: 'skola', nazev: 'Škola', vaha: 1 },
  { id: 'gym', nazev: 'Gym', vaha: 1.2 },
  { id: 'jidlo', nazev: 'Jídlo', vaha: 0 },
  { id: 'cesta', nazev: 'Cesta', vaha: 0 },
  { id: 'odpocinek', nazev: 'Odpočinek', vaha: 0 },
  { id: 'flakani', nazev: 'Flákání', vaha: -1 },
  { id: 'jine', nazev: 'Jiné', vaha: 0 },
];

export const KAT = Object.fromEntries(KATEGORIE.map((k) => [k.id, k]));
export const PRODUKTIVNI = KATEGORIE.filter((k) => k.vaha > 0).map((k) => k.id);

export function prazdnyDen(datum) {
  return {
    datum,
    plan: [], // úkoly dne: { id, text, blok (id bloku rozvrhu), cas?, kat, hotovo }
    bloky: null, // rozvrh upravený jen pro tenhle den (jinak platí šablona, viz rozvrh.js)
    vlak: {}, // { [id bloku]: 'produktivne' | 'kamaradi' }
    zapisy: {}, // { [id každodenní aktivity]: [{ id, text, kdy: 'HH:MM' }] }
    navyky: {}, // { [id každodenní aktivity]: true } = splněno
    navykyCas: {}, // { [id každodenní aktivity]: 'HH:MM' } = kdy ji ten den udělám (z večerního plánování)
    planHotovVecer: false, // plán vznikl při večerním plánování
    zaznamy: [], // { id, kat, od, do, popis, vlak?, projektId? }
    jidlo: [], // { id, cas, co }
    denik: '',
    nalada: 0,
    trenink: null, // { nazev, cviky: [{ id, nazev, serie: [{ opak, kg }] }], poznamka }
  };
}

export function klicDne(datum) {
  return `den:${datum}`;
}

export function nactiDen(datum) {
  return { ...prazdnyDen(datum), ...ziskej(klicDne(datum), {}) };
}

export function upravDen(datum, fn) {
  const d = nactiDen(datum);
  uloz(klicDne(datum), fn(d) || d);
}

export function delkaMin(z) {
  const m = (z.do - z.od) / 60000;
  return Number.isFinite(m) ? Math.max(0, m) : 0;
}

export function minutyPodleKategorii(den) {
  const out = {};
  for (const z of den.zaznamy || []) out[z.kat] = (out[z.kat] || 0) + delkaMin(z);
  return out;
}

export function produktivniMin(den) {
  const m = minutyPodleKategorii(den);
  return PRODUKTIVNI.reduce((s, k) => s + (m[k] || 0), 0);
}

// Data z hlídačů: zkratka „Kubis Hlídač“ na iPhonu a pomocník v liště Macu.
export const ZDROJE = [
  { klic: 'hlidac:telefon', nazev: 'iPhone' },
  { klic: 'hlidac:mac', nazev: 'Mac' },
];

export function hlidac(klic = 'hlidac:telefon') {
  const z = zaznam(klic);
  return z && z.v ? { ...z.v, odeslano: z.odeslano } : null;
}

const cislo = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

function zdrojDne(klic, datum) {
  const h = hlidac(klic);
  if (!h) return null;
  const spolecne = { limitYT: cislo(h.limit_yt), limitIG: cislo(h.limit_ig), odeslano: h.odeslano };
  if (h.datum === datum) {
    return { ...spolecne, youtube: cislo(h.youtube), instagram: cislo(h.instagram), reelsNe: cislo(h.reels_ne), zpravy: cislo(h.zpravy), aplikace: h.aplikace || null, celkem: cislo(h.celkem) };
  }
  const app = h.aplikace_historie?.[datum];
  for (const radek of String(h.historie || '').split('\n')) {
    const [d, yt, ig, reels, zpr] = radek.split(';');
    if (d === datum) return { ...spolecne, youtube: cislo(yt), instagram: cislo(ig), reelsNe: cislo(reels), zpravy: cislo(zpr), aplikace: app?.aplikace || null, celkem: cislo(app?.celkem) };
  }
  if (app) return { ...spolecne, youtube: 0, instagram: 0, reelsNe: 0, zpravy: 0, aplikace: app.aplikace || null, celkem: cislo(app.celkem) };
  return null;
}

// Součet za všechna zařízení; v „casti“ je rozpis po zařízeních.
export function socialniDne(datum) {
  const casti = ZDROJE.map(({ klic, nazev }) => {
    const s = zdrojDne(klic, datum);
    return s && { ...s, nazev };
  }).filter(Boolean);
  if (!casti.length) return null;
  const soucet = (p) => casti.reduce((a, c) => a + c[p], 0);
  const mac = casti.find((c) => c.nazev === 'Mac');
  return {
    youtube: soucet('youtube'),
    instagram: soucet('instagram'),
    reelsNe: soucet('reelsNe'),
    zpravy: soucet('zpravy'),
    limitYT: Math.max(...casti.map((c) => c.limitYT)),
    limitIG: Math.max(...casti.map((c) => c.limitIG)),
    aplikace: mac?.aplikace || null,
    celkemMac: mac?.celkem || 0,
    casti,
  };
}

// Každodenní aktivity: nadefinují se jednou (klíč „navyky“) a každý den se odškrtávají
// v den.navyky. „od“ a „do“ (datum ukončení) drží historii, i když aktivitu přestaneš plnit.
export function navykyDne(datum) {
  return (ziskej('navyky', []) || []).filter((n) => (n.od || '') <= datum && (!n.do || datum < n.do));
}

export function serieNavyku(navykId, konec = dnes()) {
  let n = 0;
  let d = konec;
  if (!nactiDen(d).navyky?.[navykId]) d = posun(d, -1);
  while (nactiDen(d).navyky?.[navykId]) {
    n++;
    d = posun(d, -1);
  }
  return n;
}

export function vsechnyDny() {
  return vsechnyKlice()
    .filter((k) => k.startsWith('den:'))
    .map((k) => k.slice(4))
    .sort();
}

export const VYCHOZI_VLAK = {
  napady: [
    { id: 'v1', text: 'Lekce z Claude Akademie', min: 20, kat: 'akademie' },
    { id: 'v2', text: 'Kartičky a opakování z Akademie', min: 10, kat: 'akademie' },
    { id: 'v4', text: 'Promyslet další krok na webu', min: 15, kat: 'weby' },
    { id: 'v5', text: 'Číst knihu nebo článek', min: 20, kat: 'odpocinek' },
  ],
};

export const VYCHOZI_AKADEMIE = {
  odkaz: '', // odkaz na tvou Claude Akademii, nastavuje se v aplikaci
  ulohy: [], // { id, text, hotovo, kdy }
};
