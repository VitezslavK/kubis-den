// Kalorické tabulky: jídla dne, základní potraviny a vyhledávání v Open Food Facts.
//
// Den má v `jidla` čtyři chody, v každém položky:
//   { id, nazev, znacka?, g, kcal, b, s, t }  (kcal, b = bílkoviny, s = sacharidy, t = tuky na 100 g)
// a v `jidlaHotovo` ručně odškrtnuté chody (snědl jsem, ale nezapisoval).
import { ziskej, uloz, id } from './uloziste.js';
import { upravDen } from './model.js';

export const CHODY = [
  { id: 'snidane', nazev: 'Snídaně', velke: true },
  { id: 'obed', nazev: 'Oběd', velke: true },
  { id: 'vecere', nazev: 'Večeře', velke: true },
  { id: 'svacina', nazev: 'Svačina', velke: false },
];

export const VYCHOZI_CIL = 2500;

// Základní potraviny, orientační hodnoty na 100 g (podle běžných nutričních tabulek).
// ks = kolik gramů má obvykle jeden kus / porce.
const Z = (nazev, kcal, b, s, t, ks) => ({ nazev, kcal, b, s, t, ks, zaklad: true });
export const ZAKLADNI = [
  Z('Rohlík', 285, 9, 56, 3, 43),
  Z('Chléb kmínový', 240, 8, 48, 1.5, 40),
  Z('Chléb celozrnný', 230, 9, 42, 3, 40),
  Z('Toustový chléb', 265, 8, 49, 3.5, 25),
  Z('Tortilla pšeničná', 310, 8, 52, 8, 60),
  Z('Ovesné vločky', 370, 13, 60, 7, 50),
  Z('Müsli', 370, 9, 64, 7, 50),
  Z('Cornflakes', 360, 7.5, 84, 0.5, 40),
  Z('Rýže vařená', 130, 2.7, 28, 0.3, 200),
  Z('Rýže syrová', 350, 7, 78, 0.6, 80),
  Z('Těstoviny vařené', 155, 5.8, 30, 0.9, 220),
  Z('Těstoviny syrové', 360, 12, 72, 1.5, 90),
  Z('Kuskus vařený', 112, 3.8, 23, 0.2, 200),
  Z('Brambory vařené', 85, 1.9, 19, 0.1, 250),
  Z('Bramborová kaše', 100, 2, 15, 3.5, 250),
  Z('Hranolky', 310, 3.4, 41, 15, 150),
  Z('Knedlík houskový', 230, 7, 47, 1.5, 120),
  Z('Kuřecí prsa syrová', 110, 23, 0, 1.5, 150),
  Z('Kuřecí prsa pečená', 165, 31, 0, 3.6, 150),
  Z('Kuřecí stehno pečené', 210, 26, 0, 11, 150),
  Z('Hovězí mleté', 250, 17, 0, 20, 150),
  Z('Vepřová kotleta', 230, 25, 0, 14, 150),
  Z('Šunka', 110, 18, 2, 3.5, 15),
  Z('Salám', 330, 13, 1, 30, 10),
  Z('Párek', 280, 12, 2, 25, 50),
  Z('Losos', 208, 20, 0, 13, 125),
  Z('Tuňák ve vlastní šťávě', 116, 26, 0, 1, 80),
  Z('Vejce', 140, 12.5, 0.7, 9.5, 55),
  Z('Mléko polotučné', 47, 3.4, 4.9, 1.5, 250),
  Z('Jogurt bílý', 65, 4.5, 5, 3, 150),
  Z('Řecký jogurt', 120, 6, 4, 9, 140),
  Z('Skyr', 63, 11, 4, 0.2, 140),
  Z('Tvaroh polotučný', 95, 10, 3.6, 4.4, 250),
  Z('Eidam 30 %', 265, 27, 1, 16, 20),
  Z('Mozzarella', 250, 18, 2, 19, 125),
  Z('Máslo', 717, 0.9, 0.1, 81, 10),
  Z('Olivový olej', 884, 0, 0, 100, 10),
  Z('Arašídové máslo', 590, 25, 20, 50, 15),
  Z('Med', 304, 0.3, 82, 0, 20),
  Z('Banán', 89, 1.1, 23, 0.3, 120),
  Z('Jablko', 52, 0.3, 14, 0.2, 150),
  Z('Pomeranč', 47, 0.9, 12, 0.1, 150),
  Z('Jahody', 32, 0.7, 7.7, 0.3, 150),
  Z('Hrozny', 69, 0.7, 18, 0.2, 100),
  Z('Avokádo', 160, 2, 9, 15, 150),
  Z('Mrkev', 41, 0.9, 10, 0.2, 80),
  Z('Rajče', 18, 0.9, 3.9, 0.2, 100),
  Z('Okurka', 15, 0.7, 3.6, 0.1, 150),
  Z('Paprika', 31, 1, 6, 0.3, 150),
  Z('Brokolice', 34, 2.8, 7, 0.4, 150),
  Z('Čočka vařená', 116, 9, 20, 0.4, 200),
  Z('Fazole vařené', 127, 8.7, 23, 0.5, 200),
  Z('Vlašské ořechy', 654, 15, 14, 65, 30),
  Z('Mandle', 579, 21, 22, 50, 30),
  Z('Hořká čokoláda 70 %', 600, 8, 46, 43, 20),
  Z('Mléčná čokoláda', 535, 7.7, 59, 30, 20),
  Z('Chipsy', 536, 7, 53, 34, 50),
  Z('Pizza', 266, 11, 33, 10, 350),
  Z('Kebab v tortille', 220, 12, 22, 9, 400),
  Z('Hamburger', 250, 13, 26, 10, 220),
  Z('Coca-Cola', 42, 0, 10.6, 0, 330),
  Z('Pomerančový džus', 45, 0.7, 10, 0.2, 250),
  Z('Pivo 12°', 43, 0.5, 3.6, 0, 500),
  Z('Proteinový prášek', 390, 78, 8, 6, 30),
];

export const cil = () => ziskej('nastaveni', {}).kcalCil || VYCHOZI_CIL;

const zaokr = (x, n = 0) => Math.round(x * 10 ** n) / 10 ** n;

// Hodnoty položky podle gramáže.
export function hodnoty(p) {
  const k = (p.g || 0) / 100;
  return { kcal: (p.kcal || 0) * k, b: (p.b || 0) * k, s: (p.s || 0) * k, t: (p.t || 0) * k };
}

export function soucet(polozky) {
  const o = { kcal: 0, b: 0, s: 0, t: 0 };
  for (const p of polozky) {
    const h = hodnoty(p);
    o.kcal += h.kcal;
    o.b += h.b;
    o.s += h.s;
    o.t += h.t;
  }
  return o;
}

export function polozkyDne(den) {
  return CHODY.flatMap((c) => den.jidla?.[c.id] || []);
}

export function snezeno(den, chod) {
  return (den.jidla?.[chod] || []).length > 0 || !!den.jidlaHotovo?.[chod];
}

// Kolik z „3 velká jídla + svačina“ je splněno.
export function splnenaJidla(den) {
  return CHODY.filter((c) => snezeno(den, c.id)).length;
}

export function pridejPolozku(datum, chod, potravina, g) {
  const p = {
    id: id(),
    nazev: potravina.nazev,
    znacka: potravina.znacka || '',
    g: zaokr(g),
    kcal: zaokr(potravina.kcal, 1),
    b: zaokr(potravina.b, 1),
    s: zaokr(potravina.s, 1),
    t: zaokr(potravina.t, 1),
  };
  upravDen(datum, (x) => {
    x.jidla = { ...(x.jidla || {}) };
    x.jidla[chod] = [...(x.jidla[chod] || []), p];
  });
  zapamatuj(potravina, g);
}

export function smazPolozku(datum, chod, pid) {
  upravDen(datum, (x) => {
    x.jidla = { ...(x.jidla || {}) };
    x.jidla[chod] = (x.jidla[chod] || []).filter((p) => p.id !== pid);
  });
}

export function prepniSnezeno(datum, chod) {
  upravDen(datum, (x) => {
    x.jidlaHotovo = { ...(x.jidlaHotovo || {}) };
    if (x.jidlaHotovo[chod]) delete x.jidlaHotovo[chod];
    else x.jidlaHotovo[chod] = true;
  });
}

// Naposledy použité a vlastní potraviny (synchronizují se s ostatními daty).
const KLIC_MOJE = 'jidla:moje';
export function moje() {
  return ziskej(KLIC_MOJE, []) || [];
}
function zapamatuj(potravina, g) {
  const klic = (q) => `${q.nazev}|${q.znacka || ''}`.toLowerCase();
  const ostatni = moje().filter((q) => klic(q) !== klic(potravina));
  const { zaklad, ...bez } = potravina;
  uloz(KLIC_MOJE, [{ ...bez, posledniG: zaokr(g) }, ...ostatni].slice(0, 80));
}
export function ulozVlastni(potravina) {
  zapamatuj({ ...potravina, vlastni: true }, potravina.ks || 100);
}

const bezDiakritiky = (t) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export function hledejMistne(dotaz) {
  const q = bezDiakritiky(dotaz.trim());
  const sedi = (p) => !q || q.split(/\s+/).every((slovo) => bezDiakritiky(`${p.nazev} ${p.znacka || ''}`).includes(slovo));
  const m = moje().filter(sedi);
  const videno = new Set(m.map((p) => bezDiakritiky(p.nazev)));
  const z = ZAKLADNI.filter((p) => sedi(p) && !videno.has(bezDiakritiky(p.nazev)));
  return q ? [...m, ...z].slice(0, 30) : m.slice(0, 15);
}

// Open Food Facts: otevřená databáze potravin (i české výrobky), licence ODbL.
// Staré vyhledávání (cgi/search.pl) z prohlížeče odmítá, proto nové search.openfoodfacts.org.
export async function hledejOnline(dotaz, signal) {
  const u = new URL('https://search.openfoodfacts.org/search');
  u.search = new URLSearchParams({
    q: dotaz,
    langs: 'cs',
    page_size: '25',
    fields: 'code,product_name,product_name_cs,brands,nutriments,serving_quantity',
  });
  const r = await fetch(u, { signal });
  if (!r.ok) throw new Error(`Open Food Facts: ${r.status}`);
  const data = await r.json();
  return (data.hits || [])
    .map((p) => {
      const n = p.nutriments || {};
      const kcal = n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : null);
      const nazev = (p.product_name_cs || p.product_name || '').trim();
      if (!nazev || kcal == null) return null;
      const znacka = (Array.isArray(p.brands) ? p.brands[0] : String(p.brands || '').split(',')[0]) || '';
      return {
        nazev,
        znacka: znacka.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim(),
        kcal: zaokr(kcal),
        b: zaokr(n.proteins_100g || 0, 1),
        s: zaokr(n.carbohydrates_100g || 0, 1),
        t: zaokr(n.fat_100g || 0, 1),
        ks: Number(p.serving_quantity) || undefined,
        off: p.code,
      };
    })
    .filter(Boolean);
}
