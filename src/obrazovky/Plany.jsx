// Plány: dlouhodobé projekty jako stálá připomínka v Dnes. Nic se tu neodškrtává,
// jen jsou pořád na očích. Data v klíči „projekty“: { id, nazev, popis, termin, archiv }.
import { useState } from 'preact/hooks';
import { Telescope, Pencil, Plus, Trash2, EyeOff, Eye } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { dnes } from '../jadro/datum.js';
import { Panel, oznam } from '../komponenty.jsx';

const zbyva = (termin) => {
  if (!termin) return '';
  const dni = Math.round((new Date(termin + 'T12:00') - new Date(dnes() + 'T12:00')) / 86400000);
  const datum = new Date(termin + 'T12:00').toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' });
  if (dni < 0) return `termín ${datum} minul`;
  if (dni === 0) return 'termín dnes';
  if (dni === 1) return 'termín zítra';
  return `do ${datum} · ${dni < 5 ? `za ${dni} dny` : `za ${dni} dní`}`;
};

function UpravaPlanu({ zavrit }) {
  const [projekty, setProjekty] = useKlic('projekty', []);
  const [novy, setNovy] = useState('');
  const zmen = (pid, zmena) => setProjekty(projekty.map((p) => (p.id === pid ? { ...p, ...zmena } : p)));
  const smazat = (p) => {
    if (!confirm(`Smazat plán „${p.nazev}“? Nejde to vrátit.`)) return;
    setProjekty(projekty.filter((x) => x.id !== p.id));
    oznam(`Plán „${p.nazev}“ smazán`);
  };
  const pridat = (e) => {
    e.preventDefault();
    if (!novy.trim()) return;
    setProjekty([...projekty, { id: id(), nazev: novy.trim(), popis: '', termin: '', archiv: false }]);
    setNovy('');
  };
  const serazene = [...projekty].sort((a, b) => Number(!!a.archiv) - Number(!!b.archiv));
  return (
    <Panel nadpis="Moje plány" zavrit={zavrit}>
      <form class="psani" onSubmit={pridat} style={{ marginBottom: 16 }}>
        <label class="pole">
          <span class="sr-only">Nový plán</span>
          <input class="vstup" value={novy} onInput={(e) => setNovy(e.target.value)} placeholder="Třeba: web pro pekárnu, naučit se Claude Code" aria-label="Nový plán" />
        </label>
        <button class="tl hlavni ikona" type="submit" aria-label="Přidat plán" disabled={!novy.trim()}>
          <Plus size={22} />
        </button>
      </form>
      {serazene.length === 0 && <p class="prazdne">Zatím žádný plán. Napiš sem velké věci, na kterých dlouhodobě děláš.</p>}
      <div class="sloupec" style={{ gap: 12 }}>
        {serazene.map((p) => (
          <div class={`uprava-planu ${p.archiv ? 'odlozeny' : ''}`} key={p.id}>
            <label class="pole">
              <span class="male">Název</span>
              <input class="vstup" value={p.nazev} onChange={(e) => e.target.value.trim() && zmen(p.id, { nazev: e.target.value.trim() })} />
            </label>
            <label class="pole">
              <span class="male">Poznámka (co je cíl)</span>
              <textarea class="vstup" rows={2} value={p.popis || ''} onChange={(e) => zmen(p.id, { popis: e.target.value })} />
            </label>
            <div class="radek" style={{ alignItems: 'flex-end' }}>
              <label class="pole roste">
                <span class="male">Termín (nepovinný)</span>
                <input class="vstup" type="date" value={p.termin || ''} onChange={(e) => zmen(p.id, { termin: e.target.value })} />
              </label>
              <button type="button" class="tl ikona" onClick={() => zmen(p.id, { archiv: !p.archiv })} aria-label={p.archiv ? `Zase připomínat: ${p.nazev}` : `Odložit: ${p.nazev}`} title={p.archiv ? 'Zase připomínat' : 'Odložit (nepřipomínat)'}>
                {p.archiv ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
              <button type="button" class="tl ikona nebezpecne" onClick={() => smazat(p)} aria-label={`Smazat plán ${p.nazev}`} title="Smazat">
                <Trash2 size={18} />
              </button>
            </div>
            {p.archiv && <span class="male tlumene">Odložený, v Dnes se neukazuje.</span>}
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function Plany() {
  const [projekty] = useKlic('projekty', []);
  const [uprava, setUprava] = useState(false);
  const aktivni = projekty.filter((p) => !p.archiv);
  return (
    <section class="karta plany" aria-labelledby="plany-nadpis">
      <div class="karta-hlava">
        <h2 id="plany-nadpis">
          <Telescope size={20} aria-hidden="true" /> Plány
        </h2>
        <button type="button" class="tl" onClick={() => setUprava(true)}>
          {aktivni.length ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />} {aktivni.length ? 'Upravit' : 'Přidat'}
        </button>
      </div>
      {aktivni.length === 0 ? (
        <p class="male" style={{ margin: 0 }}>
          Dlouhodobé projekty, na které nechceš zapomenout. Budou tu pořád na očích, ať děláš cokoliv.
        </p>
      ) : (
        <ul class="plany-seznam">
          {aktivni.map((p) => (
            <li key={p.id}>
              <strong>{p.nazev}</strong>
              {p.popis && <span class="plany-popis">{p.popis}</span>}
              {p.termin && <span class="plany-termin cisla">{zbyva(p.termin)}</span>}
            </li>
          ))}
        </ul>
      )}
      {uprava && <UpravaPlanu zavrit={() => setUprava(false)} />}
    </section>
  );
}
