// Obsah rozkliknuté každodenní aktivity podle jejího druhu: trénink (gym)
// a úlohy z Claude Akademie. Dřív to byly samostatné stránky v „Více“.
import { useState } from 'preact/hooks';
import { Plus, Trash2, GraduationCap, ExternalLink } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { upravDen, vsechnyDny, nactiDen, VYCHOZI_AKADEMIE } from '../jadro/model.js';
import { hezkyDen } from '../jadro/datum.js';
import { useDen } from './spolecne.jsx';
import { Smazat, Zaskrtavatko, RychlePridani } from '../komponenty.jsx';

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
    <div class="podkarta">
      <div class="radek mezera">
        <strong>{cvik.nazev}</strong>
        <Smazat popis={`Smazat cvik ${cvik.nazev}`} akce={smazat} />
      </div>
      {m && (
        <p class="male tlumene" style={{ margin: '0 0 6px' }}>
          Minule ({hezkyDen(m.d).toLowerCase()}): {m.serie.map((s) => `${s.kg} kg × ${s.opak}`).join(', ')}
        </p>
      )}
      {cvik.serie.length > 0 && (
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
      )}
      <button type="button" class="tl tenke" style={{ marginTop: 6 }} onClick={() => zmen({ ...cvik, serie: [...cvik.serie, posledni ? { ...posledni } : m ? { ...m.serie[0] } : { kg: 0, opak: 10 }] })}>
        <Plus size={16} /> Série
      </button>
    </div>
  );
}

export function Trenink({ datum }) {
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
  return (
    <div class="sloupec" style={{ gap: 10 }}>
      <label class="pole">
        <span class="male">Trénink</span>
        <input class="vstup" value={t.nazev} placeholder="Push, Pull, Nohy…" onInput={(e) => ulozT({ nazev: e.target.value })} />
      </label>
      {t.cviky.map((c) => (
        <Cvik
          key={c.id}
          datum={datum}
          cvik={c}
          zmen={(n) => ulozT({ cviky: t.cviky.map((x) => (x.id === c.id ? n : x)) })}
          smazat={() => ulozT({ cviky: t.cviky.filter((x) => x.id !== c.id) })}
        />
      ))}
      <form class="psani" onSubmit={pridat}>
        <input class="vstup" list="cviky" value={novy} onInput={(e) => setNovy(e.target.value)} placeholder="Přidat cvik, třeba Bench press" aria-label="Nový cvik" />
        <datalist id="cviky">
          {vsechnyCviky().map((c) => (
            <option value={c} />
          ))}
        </datalist>
        <button class="tl hlavni ikona" type="submit" aria-label="Přidat cvik" disabled={!novy.trim()}>
          <Plus size={22} />
        </button>
      </form>
      {t.cviky.length === 0 && <p class="male tlumene" style={{ margin: 0 }}>U každého cviku ti ukážu, kolik jsi dal minule.</p>}
    </div>
  );
}

export function AkademieUlohy() {
  const [ak, setAk] = useKlic('akademie', VYCHOZI_AKADEMIE);
  const otevrene = ak.ulohy.filter((u) => !u.hotovo);
  const hotovych = ak.ulohy.length - otevrene.length;
  const zmen = (uid, zmena) => setAk({ ...ak, ulohy: ak.ulohy.map((u) => (u.id === uid ? { ...u, ...zmena } : u)) });
  return (
    <div class="sloupec" style={{ gap: 8 }}>
      {ak.odkaz ? (
        <a class="tl" href={ak.odkaz} target="_blank" rel="noopener">
          <GraduationCap size={16} aria-hidden="true" /> Otevřít Claude Akademii <ExternalLink size={14} aria-hidden="true" />
        </a>
      ) : (
        <label class="pole">
          <span class="male">Odkaz na tvou Claude Akademii</span>
          <input class="vstup" type="url" placeholder="https://claude.ai/…" onChange={(e) => e.target.value.trim().startsWith('https://') && setAk({ ...ak, odkaz: e.target.value.trim() })} />
        </label>
      )}
      <span class="male tlumene">Úlohy na řadě{hotovych ? ` · hotových celkem ${hotovych}` : ''}</span>
      {otevrene.length > 0 && (
        <ul class="seznam">
          {otevrene.map((u) => (
            <li key={u.id}>
              <Zaskrtavatko hotovo={false} zmena={() => zmen(u.id, { hotovo: true, kdy: Date.now() })} popis={`Hotovo: ${u.text}`} />
              <span class="roste">{u.text}</span>
              <Smazat popis={`Smazat ${u.text}`} akce={() => setAk({ ...ak, ulohy: ak.ulohy.filter((x) => x.id !== u.id) })} />
            </li>
          ))}
        </ul>
      )}
      <RychlePridani zastupny="Další lekce, třeba Claude Code, modul 3" popis="Nová úloha z Akademie" pridat={(text) => setAk({ ...ak, ulohy: [...ak.ulohy, { id: id(), text, hotovo: false }] })} />
    </div>
  );
}
