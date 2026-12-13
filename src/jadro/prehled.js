// Data pro Přehled: všechno, co aplikace sleduje, po dnech a souhrnně za období.
import { nactiDen, navykyDne, serieNavyku, socialniDne } from './model.js';
import { CHODY, soucet, polozkyDne, splnenaJidla, cil } from './jidlo.js';
import { blokyDne } from './rozvrh.js';
import { posun, dnes, poslednichDni } from './datum.js';

export function den(d) {
  const x = nactiDen(d);
  const navyky = navykyDne(d);
  const jidlo = soucet(polozkyDne(x));
  const soc = socialniDne(d);
  const cviky = x.trenink?.cviky || [];
  const vlakBloky = blokyDne(d, x).filter((b) => b.typ === 'vlak');
  return {
    d,
    navyky: navyky.map((n) => ({ id: n.id, nazev: n.nazev, splneno: !!x.navyky?.[n.id] })),
    navykyHotovo: navyky.filter((n) => x.navyky?.[n.id]).length,
    navykyCelkem: navyky.length,
    ukolu: x.plan.length,
    ukoluHotovo: x.plan.filter((p) => p.hotovo).length,
    kcal: jidlo.kcal,
    b: jidlo.b,
    s: jidlo.s,
    t: jidlo.t,
    zapsanoJidlo: polozkyDne(x).length > 0,
    jidel: splnenaJidla(x),
    youtube: soc?.youtube || 0,
    instagram: soc?.instagram || 0,
    reelsNe: soc?.reelsNe || 0,
    socData: !!soc,
    aplikace: soc?.aplikace || null,
    cviku: cviky.length,
    objem: cviky.reduce((a, c) => a + c.serie.reduce((s, r) => s + (Number(r.kg) || 0) * (Number(r.opak) || 0), 0), 0),
    serii: cviky.reduce((a, c) => a + c.serie.length, 0),
    vlakProduktivne: vlakBloky.filter((b) => x.vlak?.[b.id] === 'produktivne').length,
    vlakKamaradi: vlakBloky.filter((b) => x.vlak?.[b.id] === 'kamaradi').length,
    zapisu: Object.values(x.zapisy || {}).reduce((a, l) => a + l.length, 0),
  };
}

export function rada(delka, konec = dnes()) {
  return poslednichDni(delka, konec).map(den);
}

const procento = (a, b) => (b ? Math.round((a / b) * 100) : null);

export function souhrn(r) {
  const s = (f) => r.reduce((a, x) => a + f(x), 0);
  const sJidlem = r.filter((x) => x.zapsanoJidlo);
  const sSoc = r.filter((x) => x.socData);
  return {
    dni: r.length,
    navyky: procento(s((x) => x.navykyHotovo), s((x) => x.navykyCelkem)),
    dnyVsechnyNavyky: r.filter((x) => x.navykyCelkem && x.navykyHotovo === x.navykyCelkem).length,
    ukoly: procento(s((x) => x.ukoluHotovo), s((x) => x.ukolu)),
    ukolu: s((x) => x.ukolu),
    ukoluHotovo: s((x) => x.ukoluHotovo),
    dny4Jidla: r.filter((x) => x.jidel === CHODY.length).length,
    prumerJidel: r.length ? s((x) => x.jidel) / r.length : 0,
    prumerKcal: sJidlem.length ? s((x) => (x.zapsanoJidlo ? x.kcal : 0)) / sJidlem.length : null,
    prumerB: sJidlem.length ? s((x) => (x.zapsanoJidlo ? x.b : 0)) / sJidlem.length : null,
    prumerS: sJidlem.length ? s((x) => (x.zapsanoJidlo ? x.s : 0)) / sJidlem.length : null,
    prumerT: sJidlem.length ? s((x) => (x.zapsanoJidlo ? x.t : 0)) / sJidlem.length : null,
    dnySJidlem: sJidlem.length,
    dnyVCili: sJidlem.filter((x) => Math.abs(x.kcal - cil()) <= cil() * 0.1).length,
    socialniPrumer: sSoc.length ? s((x) => x.youtube + x.instagram) / sSoc.length : null,
    youtube: s((x) => x.youtube),
    instagram: s((x) => x.instagram),
    reelsNe: s((x) => x.reelsNe),
    dnySoc: sSoc.length,
    treninku: r.filter((x) => x.cviku > 0).length,
    objem: s((x) => x.objem),
    vlakProduktivne: s((x) => x.vlakProduktivne),
    vlakKamaradi: s((x) => x.vlakKamaradi),
    zapisu: s((x) => x.zapisu),
  };
}

// Úspěšnost každé aktivity v období (jen dny, kdy aktivita platila).
export function podleAktivit(r, konec = dnes()) {
  const mapa = new Map();
  for (const x of r)
    for (const n of x.navyky) {
      const m = mapa.get(n.id) || { id: n.id, nazev: n.nazev, dni: 0, hotovo: 0 };
      m.dni++;
      if (n.splneno) m.hotovo++;
      m.nazev = n.nazev;
      mapa.set(n.id, m);
    }
  return [...mapa.values()]
    .map((m) => ({ ...m, procento: procento(m.hotovo, m.dni), serie: serieNavyku(m.id, konec), nejdelsi: nejdelsiSerie(r, m.id) }))
    .sort((a, b) => b.procento - a.procento);
}

function nejdelsiSerie(r, id) {
  let nej = 0;
  let ted = 0;
  for (const x of r) {
    const n = x.navyky.find((q) => q.id === id);
    if (n?.splneno) nej = Math.max(nej, ++ted);
    else if (n) ted = 0;
  }
  return nej;
}

// Aplikace na Macu sečtené za období.
export function aplikaceZaObdobi(r) {
  const o = {};
  for (const x of r) for (const [k, m] of Object.entries(x.aplikace || {})) o[k] = (o[k] || 0) + m;
  return Object.entries(o)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
}

export const predchozi = (delka) => rada(delka, posun(dnes(), -delka));
