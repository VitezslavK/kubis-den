// Kategorie času, struktura dne a výpočet bodů.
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
    plan: [], // { id, text, kat, cas: 'HH:MM' | '', min, hotovo, projektId? }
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

// Body se počítají z dat, neukládají se, takže jsou na všech zařízeních stejné.
export function bodyDne(den) {
  let b = 0;
  const rozpis = [];
  const m = minutyPodleKategorii(den);
  let zaCas = 0;
  for (const [k, min] of Object.entries(m)) zaCas += (min / 10) * (KAT[k]?.vaha || 0);
  zaCas = Math.round(zaCas);
  if (zaCas) rozpis.push({ co: 'Čas', b: zaCas });
  b += zaCas;
  const plan = den.plan || [];
  const hotovo = plan.filter((p) => p.hotovo).length;
  if (hotovo) {
    rozpis.push({ co: `Splněné aktivity na den (${hotovo}×)`, b: hotovo * 5 });
    b += hotovo * 5;
  }
  if (plan.length >= 3 && hotovo === plan.length) {
    rozpis.push({ co: 'Všechny aktivity na den splněny', b: 20 });
    b += 20;
  }
  const navyky = den.datum ? navykyDne(den.datum) : [];
  const splnene = navyky.filter((n) => den.navyky?.[n.id]).length;
  if (splnene) {
    rozpis.push({ co: `Každodenní aktivity (${splnene}×)`, b: splnene * 5 });
    b += splnene * 5;
  }
  if (navyky.length >= 2 && splnene === navyky.length) {
    rozpis.push({ co: 'Všechny každodenní aktivity', b: 10 });
    b += 10;
  }
  if ((den.denik || '').trim().length >= 40) {
    rozpis.push({ co: 'Deník', b: 5 });
    b += 5;
  }
  if (den.trenink && den.trenink.cviky?.length) {
    rozpis.push({ co: 'Trénink', b: 15 });
    b += 15;
  }
  const soc = den.datum ? socialniDne(den.datum) : null;
  if (soc) {
    const minus = -Math.round((soc.youtube + soc.instagram) / 10);
    if (minus) {
      rozpis.push({ co: 'YouTube a Instagram', b: minus });
      b += minus;
    }
    if (soc.reelsNe) {
      rozpis.push({ co: `Odolal jsi reelskám (${soc.reelsNe}×)`, b: soc.reelsNe * 2 });
      b += soc.reelsNe * 2;
    }
  }
  return { b, rozpis };
}

// Bonus za večerní plánování patří dni, ve kterém se plánovalo (den před plánem).
export function bonusPlanovani(datum) {
  const zitrek = nactiDen(posun(datum, 1));
  return zitrek.planHotovVecer ? 10 : 0;
}

export function vsechnyDny() {
  return vsechnyKlice()
    .filter((k) => k.startsWith('den:'))
    .map((k) => k.slice(4))
    .sort();
}

// Dny, ze kterých přišla data z hlídačů (i když se v aplikaci nic nezapsalo).
function dnyHlidacu() {
  const out = new Set();
  for (const { klic } of ZDROJE) {
    const h = hlidac(klic);
    if (!h) continue;
    if (h.datum) out.add(h.datum);
    for (const radek of String(h.historie || '').split('\n')) {
      const d = radek.split(';')[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) out.add(d);
    }
    for (const d of Object.keys(h.aplikace_historie || {})) out.add(d);
  }
  return out;
}

export function celkemBodu() {
  let s = 0;
  const dny = vsechnyDny();
  // I den bez vlastního záznamu dostane bonus, když se z něj plánoval zítřek.
  const naplanovano = dny.filter((d) => nactiDen(d).planHotovVecer).map((d) => posun(d, -1));
  for (const d of new Set([...dny, ...dnyHlidacu(), ...naplanovano])) {
    if (d > dnes()) continue;
    s += bodyDne(nactiDen(d)).b + bonusPlanovani(d);
  }
  const utraceno = (ziskej('odmeny', VYCHOZI_ODMENY).vybrano || []).reduce((a, x) => a + x.cena, 0);
  return { ziskano: s, utraceno, zbyva: s - utraceno };
}

export function serie() {
  // Kolik dní v řadě mělo večerní plán. Počítá se od zítřka (dnešní večerní plán
  // sérii prodlouží hned), jinak od dneška nebo včerejška.
  let n = 0;
  let d = posun(dnes(), 1);
  if (!nactiDen(d).planHotovVecer) d = dnes();
  if (!nactiDen(d).planHotovVecer) d = posun(d, -1);
  while (nactiDen(d).planHotovVecer) {
    n++;
    d = posun(d, -1);
  }
  return n;
}

export const VYCHOZI_ODMENY = {
  katalog: [
    { id: 'o1', nazev: 'Epizoda seriálu', cena: 60 },
    { id: 'o2', nazev: 'Hodina hraní', cena: 100 },
    { id: 'o3', nazev: 'Oblíbené jídlo venku', cena: 250 },
    { id: 'o4', nazev: 'Volný večer bez plánu', cena: 400 },
  ],
  vybrano: [], // { id, odmenaId, nazev, cena, kdy }
};

export const VYCHOZI_VLAK = {
  napady: [
    { id: 'v1', text: 'Lekce z Claude Akademie', min: 20, kat: 'akademie' },
    { id: 'v2', text: 'Kartičky a opakování z Akademie', min: 10, kat: 'akademie' },
    { id: 'v3', text: 'Rozepsat deník a zhodnotit den', min: 10, kat: 'jine' },
    { id: 'v4', text: 'Promyslet další krok na webu', min: 15, kat: 'weby' },
    { id: 'v5', text: 'Číst knihu nebo článek', min: 20, kat: 'odpocinek' },
  ],
};

export const VYCHOZI_AKADEMIE = {
  odkaz: '', // odkaz na tvou Claude Akademii, nastavuje se v aplikaci
  ulohy: [], // { id, text, hotovo, kdy }
};

export function minutyProjektu(projektId) {
  let s = 0;
  for (const d of vsechnyDny()) {
    for (const z of nactiDen(d).zaznamy) if (z.projektId === projektId) s += delkaMin(z);
  }
  return s;
}
