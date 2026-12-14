// Rozvrh dne: den rozdělený na bloky (ráno, vlak, škola, odpoledne…).
//
// Šablona (klíč „rozvrh“) má bloky pro každý den v týdnu (0 = neděle … 6 = sobota).
// Konkrétní den si může šablonu upravit (třeba když odpadne hodina): úprava se uloží
// jen do toho dne do den.bloky, šablona zůstane.
// Blok: { id, typ: 'rano' | 'vlak' | 'skola' | 'odpoledne' | 'vlastni', nazev, od: 'HH:MM', do: 'HH:MM' }
import { ziskej, uloz } from './uloziste.js';
import { nactiDen, upravDen } from './model.js';

export const TYPY_BLOKU = {
  rano: 'Ráno',
  vlak: 'Vlak',
  skola: 'Škola',
  odpoledne: 'Odpoledne',
  vlastni: 'Vlastní',
};

const B = (id, typ, nazev, od, doo) => ({ id, typ, nazev, od, do: doo });

// Všední dny podle školního rozvrhu (zvonění 8:00, 8:50, 9:45, 10:50, 11:40, 12:30, 13:20, 14:10, 15:00).
// Okna mezi hodinami jsou samostatný blok „Volno ve škole“. Ranní vlak jede v 7:01,
// odpolední hned po škole; jízda odhadem 45 minut, pak začíná odpoledne.
const JIZDA_MIN = 45;
const pricti = (hhmm, min) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m + min;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const skolniDen = (konecSkoly, volno) => [
  B('rano', 'rano', 'Ráno', '06:20', '07:01'),
  B('vlak-rano', 'vlak', 'Ranní vlak', '07:01', '07:50'),
  ...(volno
    ? [
        B('skola', 'skola', 'Škola', '08:00', volno[0]),
        B('volno', 'vlastni', 'Volno ve škole', volno[0], volno[1]),
        B('skola-2', 'skola', 'Škola', volno[1], konecSkoly),
      ]
    : [B('skola', 'skola', 'Škola', '08:00', konecSkoly)]),
  B('vlak-odpoledne', 'vlak', 'Odpolední vlak', konecSkoly, pricti(konecSkoly, JIZDA_MIN)),
  B('odpoledne', 'odpoledne', 'Odpoledne', pricti(konecSkoly, JIZDA_MIN), '22:00'),
];

const PONDELI = skolniDen('15:45', ['13:15', '14:10']);
const UTERY = skolniDen('15:45', ['12:25', '14:10']);
const STREDA = skolniDen('15:45', ['12:25', '14:10']);
const CTVRTEK = skolniDen('14:55', ['12:25', '13:20']);
const PATEK = skolniDen('11:35', null);

const VIKEND = [B('rano', 'rano', 'Ráno', '08:00', '09:00'), B('odpoledne', 'odpoledne', 'Den', '09:00', '22:00')];

export const VYCHOZI_ROZVRH = { dny: { 0: VIKEND, 1: PONDELI, 2: UTERY, 3: STREDA, 4: CTVRTEK, 5: PATEK, 6: VIKEND } };

// Zvonění: časy vyučovacích hodin (podle rozvrhu školy).
export const ZVONENI = [
  ['08:00', '08:45'],
  ['08:50', '09:35'],
  ['09:45', '10:30'],
  ['10:50', '11:35'],
  ['11:40', '12:25'],
  ['12:30', '13:15'],
  ['13:20', '14:05'],
  ['14:10', '14:55'],
  ['15:00', '15:45'],
  ['16:25', '17:10'],
];

// Hodiny, které spadají do bloku školy: { cislo, od, do }. Když blok zkrátíš
// (odpadne hodina), zmizí z něj i ta hodina.
export function hodinyBloku(blok) {
  if (blok.typ !== 'skola') return [];
  return ZVONENI.map(([od, doo], i) => ({ cislo: i + 1, od, do: doo })).filter((h) => h.od >= blok.od && h.do <= blok.do);
}

const hhmmTed = (ted) => `${String(ted.getHours()).padStart(2, '0')}:${String(ted.getMinutes()).padStart(2, '0')}`;

// Co právě probíhá ve škole: { hodina } nebo { prestavkaDo, dalsi }, jinak null.
export function tedVeSkole(hodiny, ted = new Date()) {
  const t = hhmmTed(ted);
  const h = hodiny.find((x) => x.od <= t && t < x.do);
  if (h) return { hodina: h };
  const dalsi = hodiny.find((x) => x.od > t);
  if (dalsi && hodiny[0].od <= t) return { prestavkaDo: dalsi.od, dalsi };
  return null;
}

export const NAZVY_DNU = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

export const denTydne = (datum) => new Date(datum + 'T12:00:00').getDay();

const podleCasu = (a, b) => (a.od || '').localeCompare(b.od || '');

export function sablona(dt) {
  const r = ziskej('rozvrh', VYCHOZI_ROZVRH) || VYCHOZI_ROZVRH;
  return [...(r.dny?.[dt] || VYCHOZI_ROZVRH.dny[dt])].sort(podleCasu);
}

export function ulozSablonu(dt, bloky) {
  const r = ziskej('rozvrh', VYCHOZI_ROZVRH) || VYCHOZI_ROZVRH;
  uloz('rozvrh', { ...r, dny: { ...r.dny, [dt]: [...bloky].sort(podleCasu) } });
}

export function blokyDne(datum, den = nactiDen(datum)) {
  return den.bloky ? [...den.bloky].sort(podleCasu) : sablona(denTydne(datum));
}

export const upravenyDen = (den) => Array.isArray(den.bloky);

export function ulozBlokyDne(datum, bloky) {
  upravDen(datum, (d) => void (d.bloky = bloky ? [...bloky].sort(podleCasu) : null));
}

// Blok, do kterého patří úkol: podle uloženého bloku, jinak podle času, jinak poslední.
export function blokUkolu(ukol, bloky) {
  if (!bloky.length) return null;
  const b = bloky.find((x) => x.id === ukol.blok);
  if (b) return b.id;
  if (ukol.cas) {
    const v = bloky.filter((x) => x.od <= ukol.cas).pop();
    if (v) return v.id;
  }
  return bloky[bloky.length - 1].id;
}

export function aktualniBlok(bloky, ted = new Date()) {
  const hhmm = `${String(ted.getHours()).padStart(2, '0')}:${String(ted.getMinutes()).padStart(2, '0')}`;
  return bloky.find((b) => b.od <= hhmm && hhmm < b.do) || null;
}

export const odDo = (b) => `${b.od.replace(/^0/, '')}–${b.do.replace(/^0/, '')}`;
