import { useState } from 'preact/hooks';
import { Train, Play, Sparkles, Plus } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { KAT, VYCHOZI_VLAK } from '../jadro/model.js';
import { minuty } from '../jadro/datum.js';
import { maKlic, napadyNaVlak } from '../jadro/claude.js';
import { Tecka, Smazat, Panel, VyberKategorie } from '../komponenty.jsx';
import { spustCasovac } from './spolecne.jsx';

export function Vlak() {
  const [vlak, setVlak] = useKlic('vlak', VYCHOZI_VLAK);
  const [delka, setDelka] = useState(40);
  const [rada, setRada] = useState('');
  const [prace, setPrace] = useState(false);
  const [chyba, setChyba] = useState('');
  const [novy, setNovy] = useState(null);
  const vejde = vlak.napady.filter((n) => n.min <= delka);

  const zeptat = async () => {
    setChyba('');
    setPrace(true);
    try {
      setRada(await napadyNaVlak(delka));
    } catch (e) {
      setChyba(e.message);
    } finally {
      setPrace(false);
    }
  };

  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Čas na cestě</div>
          <h1>Ve vlaku</h1>
        </div>
      </header>
      <section class="karta zvyraznena">
        <div class="pole">
          <span id="delka-cesty">Jak dlouho pojedu</span>
          <div class="cipy" role="group" aria-labelledby="delka-cesty">
            {[15, 30, 45, 60, 90].map((m) => (
              <button type="button" class="cip" aria-pressed={delka === m} onClick={() => setDelka(m)}>
                {minuty(m)}
              </button>
            ))}
          </div>
        </div>
        <p class="male tlumene" style={{ marginBottom: 0 }}>
          Vyber si úkol, klepni na start a měří se čas s označením „ve vlaku“. Všechno funguje i bez signálu.
        </p>
      </section>

      <section class="karta">
        <div class="karta-hlava">
          <h2>
            <Train size={20} aria-hidden="true" /> Co stihnu
          </h2>
          <button type="button" class="tl" onClick={() => setNovy({ text: '', min: 15, kat: 'akademie' })}>
            <Plus size={18} /> Nápad
          </button>
        </div>
        <ul class="seznam">
          {vejde.map((n) => (
            <li key={n.id}>
              <div class="roste">
                <div style={{ fontWeight: 650 }}>{n.text}</div>
                <div class="male tlumene radek" style={{ gap: 6 }}>
                  <Tecka kat={n.kat} /> {KAT[n.kat]?.nazev} · {minuty(n.min)}
                </div>
              </div>
              <button type="button" class="tl" onClick={() => spustCasovac({ kat: n.kat, popis: n.text, vlak: true })} aria-label={`Začít: ${n.text}`}>
                <Play size={16} fill="currentColor" /> Start
              </button>
              <Smazat popis={`Smazat nápad ${n.text}`} akce={() => setVlak({ ...vlak, napady: vlak.napady.filter((x) => x.id !== n.id) })} />
            </li>
          ))}
        </ul>
        {vejde.length === 0 && <p class="prazdne">Na takhle krátkou cestu nemáš žádný nápad. Přidej nějaký.</p>}
      </section>

      {maKlic() && (
        <section class="karta">
          <div class="karta-hlava">
            <h2>
              <Sparkles size={20} aria-hidden="true" /> Poraď mi
            </h2>
          </div>
          {rada ? <div class="bublina claude" style={{ maxWidth: 'none' }}>{rada}</div> : <p class="tlumene">Claude podle tvých projektů a plánu navrhne, co teď ve vlaku udělat. Potřebuje signál.</p>}
          {chyba && <p role="alert" style={{ color: 'var(--nebezpeci)' }}>{chyba}</p>}
          <button type="button" class="tl hlavni cele" style={{ marginTop: 12 }} onClick={zeptat} disabled={prace}>
            {prace ? 'Claude přemýšlí…' : rada ? 'Jiné návrhy' : 'Co mám teď dělat?'}
          </button>
        </section>
      )}

      {novy && (
        <Panel nadpis="Nápad na vlak" zavrit={() => setNovy(null)}>
          <div class="sloupec">
            <label class="pole">
              <span>Co</span>
              <input class="vstup" value={novy.text} onInput={(e) => setNovy({ ...novy, text: e.target.value })} placeholder="Třeba: napsat texty na web" />
            </label>
            <label class="pole">
              <span>Minut</span>
              <input class="vstup" type="number" inputMode="numeric" min="5" step="5" value={novy.min} onInput={(e) => setNovy({ ...novy, min: Number(e.target.value) })} />
            </label>
            <div class="pole">
              <span>Kategorie</span>
              <VyberKategorie hodnota={novy.kat} zmena={(kat) => setNovy({ ...novy, kat })} />
            </div>
            <button
              type="button"
              class="tl hlavni"
              disabled={!novy.text.trim()}
              onClick={() => {
                setVlak({ ...vlak, napady: [...vlak.napady, { id: id(), text: novy.text.trim(), min: novy.min || 15, kat: novy.kat }] });
                setNovy(null);
              }}
            >
              Přidat
            </button>
          </div>
        </Panel>
      )}
    </>
  );
}
