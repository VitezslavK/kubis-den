import { useState } from 'preact/hooks';
import { Dumbbell, Plus, Trash2 } from 'lucide-preact';
import { id } from '../jadro/uloziste.js';
import { upravDen, vsechnyDny, nactiDen } from '../jadro/model.js';
import { dnes, hezkyDen } from '../jadro/datum.js';
import { useDen } from './spolecne.jsx';
import { Prazdne, Smazat } from '../komponenty.jsx';

function minule(nazev, predDnem) {
  const dny = vsechnyDny().filter((d) => d < predDnem).reverse();
  for (const d of dny) {
    const c = nactiDen(d).trenink?.cviky?.find((x) => x.nazev.toLowerCase() === nazev.toLowerCase());
    if (c && c.serie.length) return { d, serie: c.serie };
  }
  return null;
}

function vsechnyCviky() {
  const s = new Set();
  for (const d of vsechnyDny()) for (const c of nactiDen(d).trenink?.cviky || []) s.add(c.nazev);
  return [...s].sort();
}

function Cvik({ datum, cvik, zmen, smazat }) {
  const m = minule(cvik.nazev, datum);
  const zmenSerii = (i, zmena) => zmen({ ...cvik, serie: cvik.serie.map((s, j) => (j === i ? { ...s, ...zmena } : s)) });
  const posledni = cvik.serie[cvik.serie.length - 1];
  return (
    <section class="karta">
      <div class="karta-hlava">
        <h2>{cvik.nazev}</h2>
        <Smazat popis={`Smazat cvik ${cvik.nazev}`} akce={smazat} />
      </div>
      {m && (
        <p class="male tlumene" style={{ marginTop: -6 }}>
          Minule ({hezkyDen(m.d).toLowerCase()}): {m.serie.map((s) => `${s.kg} kg × ${s.opak}`).join(', ')}
        </p>
      )}
      <table class="serie">
        <thead>
          <tr class="male tlumene">
            <th scope="col">Série</th>
            <th scope="col">kg</th>
            <th scope="col">Opakování</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {cvik.serie.map((s, i) => (
            <tr>
              <td style={{ fontWeight: 700 }}>{i + 1}</td>
              <td>
                <input class="vstup" type="number" inputMode="decimal" step="0.5" value={s.kg} aria-label={`Váha série ${i + 1}`} onChange={(e) => zmenSerii(i, { kg: Number(e.target.value) })} />
              </td>
              <td>
                <input class="vstup" type="number" inputMode="numeric" value={s.opak} aria-label={`Opakování série ${i + 1}`} onChange={(e) => zmenSerii(i, { opak: Number(e.target.value) })} />
              </td>
              <td style={{ width: 44 }}>
                <button type="button" class="tl ikona" aria-label={`Smazat sérii ${i + 1}`} onClick={() => zmen({ ...cvik, serie: cvik.serie.filter((_, j) => j !== i) })}>
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" class="tl" style={{ marginTop: 8 }} onClick={() => zmen({ ...cvik, serie: [...cvik.serie, posledni ? { ...posledni } : m ? { ...m.serie[0] } : { kg: 0, opak: 10 }] })}>
        <Plus size={16} /> Série
      </button>
    </section>
  );
}

export function Gym() {
  const datum = dnes();
  const d = useDen(datum);
  const [novy, setNovy] = useState('');
  const t = d.trenink || { nazev: '', cviky: [], poznamka: '' };
  const ulozT = (zmena) => upravDen(datum, (x) => void (x.trenink = { ...t, ...zmena }));
  const pridat = (e) => {
    e.preventDefault();
    if (!novy.trim()) return;
    ulozT({ cviky: [...t.cviky, { id: id(), nazev: novy.trim(), serie: [] }] });
    setNovy('');
  };
  const historie = vsechnyDny()
    .filter((x) => x < datum && nactiDen(x).trenink?.cviky?.length)
    .reverse()
    .slice(0, 8);
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Dnešní trénink</div>
          <h1>Gym</h1>
        </div>
      </header>
      <section class="karta">
        <label class="pole">
          <span>Název tréninku</span>
          <input class="vstup" value={t.nazev} placeholder="Push, Pull, Nohy…" onInput={(e) => ulozT({ nazev: e.target.value })} />
        </label>
        <form class="psani" onSubmit={pridat} style={{ marginTop: 12 }}>
          <input class="vstup" list="cviky" value={novy} onInput={(e) => setNovy(e.target.value)} placeholder="Přidat cvik, třeba Bench press" aria-label="Nový cvik" />
          <datalist id="cviky">
            {vsechnyCviky().map((c) => (
              <option value={c} />
            ))}
          </datalist>
          <button class="tl hlavni" type="submit" disabled={!novy.trim()}>
            <Plus size={18} /> Cvik
          </button>
        </form>
      </section>
      {t.cviky.length === 0 && (
        <div class="karta">
          <Prazdne>Dnes zatím žádný cvik. U každého ti ukážu, kolik jsi dal minule.</Prazdne>
        </div>
      )}
      {t.cviky.map((c) => (
        <Cvik
          key={c.id}
          datum={datum}
          cvik={c}
          zmen={(n) => ulozT({ cviky: t.cviky.map((x) => (x.id === c.id ? n : x)) })}
          smazat={() => ulozT({ cviky: t.cviky.filter((x) => x.id !== c.id) })}
        />
      ))}
      {historie.length > 0 && (
        <section class="karta">
          <div class="karta-hlava">
            <h2>
              <Dumbbell size={20} aria-hidden="true" /> Poslední tréninky
            </h2>
          </div>
          <ul class="seznam">
            {historie.map((x) => {
              const tr = nactiDen(x).trenink;
              return (
                <li>
                  <div class="roste">
                    <div style={{ fontWeight: 650 }}>{tr.nazev || 'Trénink'}</div>
                    <div class="male tlumene">{tr.cviky.map((c) => c.nazev).join(', ')}</div>
                  </div>
                  <span class="male tlumene">{hezkyDen(x)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
