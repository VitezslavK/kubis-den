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

const VSEDNI = [
  B('rano', 'rano', 'Ráno', '06:30', '07:10'),
  B('vlak-rano', 'vlak', 'Ranní vlak', '07:10', '07:50'),
  B('skola', 'skola', 'Škola', '08:00', '14:00'),
  B('vlak-odpoledne', 'vlak', 'Odpolední vlak', '14:10', '14:50'),
  B('odpoledne', 'odpoledne', 'Odpoledne', '15:00', '22:00'),
];

const VIKEND = [B('rano', 'rano', 'Ráno', '08:00', '09:00'), B('odpoledne', 'odpoledne', 'Den', '09:00', '22:00')];

export const VYCHOZI_ROZVRH = { dny: { 0: VIKEND, 1: VSEDNI, 2: VSEDNI, 3: VSEDNI, 4: VSEDNI, 5: VSEDNI, 6: VIKEND } };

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
