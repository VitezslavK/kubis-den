import { useState } from 'preact/hooks';
import { Plus, Globe, GraduationCap, Briefcase, User, Archive, ArchiveRestore, Pencil, Play } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { minutyProjektu } from '../jadro/model.js';
import { minuty } from '../jadro/datum.js';
import { Panel, Zaskrtavatko, RychlePridani, Smazat, Prazdne } from '../komponenty.jsx';
import { spustCasovac } from './spolecne.jsx';

export const TYPY = {
  web: { nazev: 'Web', Ikona: Globe, kat: 'weby' },
  akademie: { nazev: 'Akademie', Ikona: GraduationCap, kat: 'akademie' },
  prace: { nazev: 'Práce', Ikona: Briefcase, kat: 'prace' },
  osobni: { nazev: 'Osobní', Ikona: User, kat: 'jine' },
};

function ProjektPanel({ projekt, ulozit, zavrit }) {
  const [p, setP] = useState(projekt || { id: id(), nazev: '', typ: 'web', popis: '', termin: '', kroky: [], archiv: false });
  return (
    <Panel nadpis={projekt ? 'Upravit projekt' : 'Nový projekt'} zavrit={zavrit}>
      <div class="sloupec">
        <label class="pole">
          <span>Název</span>
          <input class="vstup" value={p.nazev} onInput={(e) => setP({ ...p, nazev: e.target.value })} placeholder="Třeba: web Pekárna Kvásek" />
        </label>
        <div class="pole">
          <span>Typ</span>
          <div class="cipy" role="group" aria-label="Typ projektu">
            {Object.entries(TYPY).map(([k, t]) => (
              <button type="button" class="cip" aria-pressed={p.typ === k} onClick={() => setP({ ...p, typ: k })}>
                <t.Ikona size={16} aria-hidden="true" /> {t.nazev}
              </button>
            ))}
          </div>
        </div>
        <label class="pole">
          <span>Cíl a poznámky</span>
          <textarea class="vstup" rows={3} value={p.popis} onInput={(e) => setP({ ...p, popis: e.target.value })} placeholder="Co má být hotové a proč" />
        </label>
        <label class="pole">
          <span>Termín (nepovinný)</span>
          <input class="vstup" type="date" value={p.termin} onInput={(e) => setP({ ...p, termin: e.target.value })} />
        </label>
        <button type="button" class="tl hlavni" disabled={!p.nazev.trim()} onClick={() => (ulozit(p), zavrit())}>
          Uložit
        </button>
      </div>
    </Panel>
  );
}

function Projekt({ p, zmen, upravit }) {
  const T = TYPY[p.typ] || TYPY.osobni;
  const hotovo = p.kroky.filter((k) => k.hotovo).length;
  const [otevreno, setOtevreno] = useState(false);
  const cas = minutyProjektu(p.id);
  const zmenKrok = (kid, zmena) => zmen({ ...p, kroky: p.kroky.map((k) => (k.id === kid ? { ...k, ...zmena } : k)) });
  return (
    <section class="karta">
      <div class="karta-hlava" style={{ alignItems: 'flex-start' }}>
        <button type="button" onClick={() => setOtevreno(!otevreno)} aria-expanded={otevreno} style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer', flex: 1, minHeight: 44 }}>
          <div class="radek male tlumene" style={{ fontWeight: 650, gap: 6 }}>
            <T.Ikona size={16} aria-hidden="true" /> {T.nazev}
            {p.termin && <span>· do {new Date(p.termin + 'T12:00').toLocaleDateString('cs-CZ')}</span>}
          </div>
          <h2>{p.nazev}</h2>
          <div class="male tlumene cisla">
            {p.kroky.length ? `${hotovo}/${p.kroky.length} kroků` : 'bez kroků'}
            {cas > 0 && ` · ${minuty(cas)} práce`}
          </div>
        </button>
        <button type="button" class="tl ikona" aria-label={`Pracovat na ${p.nazev}`} title="Začít měřit" onClick={() => spustCasovac({ kat: T.kat, popis: p.nazev, projektId: p.id })}>
          <Play size={18} />
        </button>
      </div>
      {p.kroky.length > 0 && (
        <div class="ukazatel" aria-hidden="true">
          <div style={{ width: `${(hotovo / p.kroky.length) * 100}%` }} />
        </div>
      )}
      {otevreno && (
        <div style={{ marginTop: 12 }}>
          {p.popis && <p class="tlumene" style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{p.popis}</p>}
          <ul class="seznam">
            {p.kroky.map((k) => (
              <li key={k.id}>
                <Zaskrtavatko hotovo={k.hotovo} zmena={(h) => zmenKrok(k.id, { hotovo: h })} popis={k.text} />
                <span class={`roste ${k.hotovo ? 'preskrtnute' : ''}`}>{k.text}</span>
                <Smazat popis={`Smazat krok ${k.text}`} akce={() => zmen({ ...p, kroky: p.kroky.filter((x) => x.id !== k.id) })} />
              </li>
            ))}
          </ul>
          <RychlePridani zastupny="Další krok…" popis="Nový krok projektu" pridat={(text) => zmen({ ...p, kroky: [...p.kroky, { id: id(), text, hotovo: false }] })} />
          <div class="radek" style={{ marginTop: 12 }}>
            <button type="button" class="tl" onClick={upravit}>
              <Pencil size={16} /> Upravit
            </button>
            <button type="button" class="tl" onClick={() => zmen({ ...p, archiv: !p.archiv })}>
              {p.archiv ? <ArchiveRestore size={16} /> : <Archive size={16} />} {p.archiv ? 'Obnovit' : 'Archivovat'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function Projekty() {
  const [projekty, setProjekty] = useKlic('projekty', []);
  const [panel, setPanel] = useState(undefined);
  const [archiv, setArchiv] = useState(false);
  const ulozit = (p) => setProjekty((vse) => (vse.some((x) => x.id === p.id) ? vse.map((x) => (x.id === p.id ? p : x)) : [...vse, p]));
  const zobrazene = projekty.filter((p) => Boolean(p.archiv) === archiv);
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Dlouhodobě</div>
          <h1>Projekty</h1>
        </div>
        <button type="button" class="tl hlavni" onClick={() => setPanel(null)}>
          <Plus size={18} /> Nový
        </button>
      </header>
      <div class="cipy" style={{ marginBottom: 16 }}>
        <button type="button" class="cip" aria-pressed={!archiv} onClick={() => setArchiv(false)}>
          Aktivní
        </button>
        <button type="button" class="cip" aria-pressed={archiv} onClick={() => setArchiv(true)}>
          Archiv
        </button>
      </div>
      {zobrazene.length === 0 && (
        <div class="karta">
          <Prazdne>{archiv ? 'Archiv je prázdný.' : 'Zatím žádný projekt. Přidej weby, na kterých děláš, a velké cíle.'}</Prazdne>
        </div>
      )}
      {zobrazene.map((p) => (
        <Projekt key={p.id} p={p} zmen={ulozit} upravit={() => setPanel(p)} />
      ))}
      {panel !== undefined && <ProjektPanel projekt={panel} ulozit={ulozit} zavrit={() => setPanel(undefined)} />}
    </>
  );
}
