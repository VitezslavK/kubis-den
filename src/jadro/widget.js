// Souhrn dneška pro widget na ploše Macu. Aplikace pro Mac si ho z okna
// s webovou aplikací přečte (window.kubisWidget) a uloží do souboru, který widget čte.
import { ziskej } from './uloziste.js';
import { nactiDen, navykyDne } from './model.js';
import { dnes } from './datum.js';
import { blokyDne, blokUkolu, hodinyBloku } from './rozvrh.js';
import { soucet, polozkyDne, splnenaJidla, cil } from './jidlo.js';

export function souhrnProWidget() {
  const datum = dnes();
  const den = nactiDen(datum);
  const bloky = blokyDne(datum, den);
  const ukoly = den.plan || [];
  return {
    verze: 1,
    datum,
    plany: (ziskej('projekty', []) || [])
      .filter((p) => !p.archiv)
      .map((p) => ({ nazev: p.nazev, termin: p.termin || '' })),
    bloky: bloky.map((b) => ({
      nazev: b.nazev,
      typ: b.typ,
      od: b.od,
      do: b.do,
      hodiny: hodinyBloku(b),
      ukoly: ukoly.filter((u) => blokUkolu(u, bloky) === b.id).map((u) => ({ text: u.text, hotovo: !!u.hotovo })),
    })),
    aktivity: navykyDne(datum).map((n) => ({ nazev: n.nazev, hotovo: !!den.navyky?.[n.id] })),
    jidla: { snezeno: splnenaJidla(den), kcal: Math.round(soucet(polozkyDne(den)).kcal), cil: cil() },
  };
}

if (typeof window !== 'undefined') window.kubisWidget = () => JSON.stringify(souhrnProWidget());
