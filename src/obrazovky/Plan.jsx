import { useEffect, useRef, useState } from 'preact/hooks';
import { Sparkles, Send, Wand2, ChevronLeft, ChevronRight, RotateCcw, WifiOff, KeyRound } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { upravDen, KAT, navykyDne } from '../jadro/model.js';
import { dnes, zitra, posun, dlouhyDen, hezkyDen, minuty } from '../jadro/datum.js';
import { maKlic, kontext, odpovez, vytvorPlan } from '../jadro/claude.js';
import { PlanSeznam, useDen } from './spolecne.jsx';
import { KazdodenniAktivity } from './Aktivity.jsx';
import { Panel, Tecka, oznam } from '../komponenty.jsx';

// Večerní plán (body a série) se počítá jen pro následující den, ne pro plán na dnes ráno
// ani pro dny dopředu. Po půlnoci do 5:00 je „následující den“ už dnešek.
function jeVecerniPlan(cil) {
  return cil === (new Date().getHours() < 5 ? dnes() : zitra());
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const a = () => setOnline(true);
    const b = () => setOnline(false);
    window.addEventListener('online', a);
    window.addEventListener('offline', b);
    return () => (window.removeEventListener('online', a), window.removeEventListener('offline', b));
  }, []);
  return online;
}

function Rozhovor({ cilovyDen }) {
  const [historie, setHistorie] = useKlic(`chat:${cilovyDen}`, []);
  const [psani, setPsani] = useState('');
  const [prubeh, setPrubeh] = useState('');
  const [prace, setPrace] = useState(false);
  const [chyba, setChyba] = useState('');
  const [navrh, setNavrh] = useState(null);
  const online = useOnline();
  const konec = useRef();

  useEffect(() => konec.current?.scrollIntoView({ block: 'nearest' }), [historie.length, prubeh]);

  const posli = async (nova) => {
    setChyba('');
    setPrace(true);
    setPrubeh('');
    const h = [...nova];
    setHistorie(h);
    try {
      const text = await odpovez(h, setPrubeh);
      setHistorie([...h, { role: 'assistant', text }]);
    } catch (e) {
      setChyba(e.message);
    } finally {
      setPrace(false);
      setPrubeh('');
    }
  };

  const zacit = () => posli([{ role: 'user', text: kontext(cilovyDen), kontext: true }]);

  const odeslat = (e) => {
    e?.preventDefault();
    if (!psani.trim() || prace) return;
    const t = psani.trim();
    setPsani('');
    posli([...historie, { role: 'user', text: t }]);
  };

  const sestavit = async () => {
    setChyba('');
    setPrace(true);
    try {
      setNavrh(await vytvorPlan(historie, cilovyDen));
    } catch (e) {
      setChyba(e.message);
    } finally {
      setPrace(false);
    }
  };

  const pouzit = (nahradit) => {
    upravDen(cilovyDen, (d) => {
      const nove = navrh.polozky.map((p) => ({ id: id(), text: p.text, cas: p.cas, kat: KAT[p.kat] ? p.kat : 'jine', min: Math.round(p.min) || 30, hotovo: false }));
      d.plan = nahradit ? nove : [...d.plan, ...nove];
      if (jeVecerniPlan(cilovyDen)) d.planHotovVecer = true;
      if (navrh.kazdodenni.length) {
        d.navykyCas = { ...(d.navykyCas || {}) };
        for (const k of navrh.kazdodenni) if (k.id && k.cas) d.navykyCas[k.id] = k.cas;
      }
    });
    setNavrh(null);
    oznam(jeVecerniPlan(cilovyDen) ? 'Plán uložen. Dobrou noc!' : 'Plán uložen.');
  };

  if (!maKlic()) {
    return (
      <div class="sloupec">
        <p class="tlumene">Pro plánování s Claudem vlož do Nastavení svůj API klíč z Claude Console. Ručně plánovat můžeš i bez něj.</p>
        <a class="tl hlavni" href="#/nastaveni">
          <KeyRound size={18} /> Nastavit API klíč
        </a>
      </div>
    );
  }

  if (!historie.length) {
    return (
      <div class="sloupec">
        <p class="tlumene">Claude si přečte tvůj dnešek (plán, čas, jídlo, deník, projekty, Akademii) a spolu sestavíte plán na {hezkyDen(cilovyDen).toLowerCase()}.</p>
        {!online && (
          <p class="radek tlumene">
            <WifiOff size={18} aria-hidden="true" /> Jsi offline. Claude potřebuje internet.
          </p>
        )}
        <button type="button" class="tl hlavni cele" onClick={zacit} disabled={!online || prace} style={{ minHeight: 52 }}>
          <Sparkles size={18} /> Začít večerní plánování
        </button>
        {chyba && <p role="alert" style={{ color: 'var(--nebezpeci)' }}>{chyba}</p>}
      </div>
    );
  }

  return (
    <>
      <div class="rozhovor" aria-live="polite">
        {historie.map((m) =>
          m.kontext ? (
            <details class="bublina kontext">
              <summary style={{ cursor: 'pointer', minHeight: 32 }}>Co Claude o dnešku ví</summary>
              {m.text}
            </details>
          ) : (
            <div class={`bublina ${m.role === 'user' ? 'ja' : 'claude'}`}>{m.text}</div>
          )
        )}
        {prace && (
          <div class="bublina claude" aria-busy="true">
            {prubeh || <span class="tlumene">Claude přemýšlí…</span>}
          </div>
        )}
        <div ref={konec} />
      </div>
      {chyba && (
        <p role="alert" style={{ color: 'var(--nebezpeci)' }}>
          {chyba}
        </p>
      )}
      <form class="psani" onSubmit={odeslat}>
        <textarea
          class="vstup"
          rows={2}
          value={psani}
          onInput={(e) => setPsani(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), odeslat())}
          placeholder={online ? 'Odpověz Claudovi…' : 'Offline – Claude odpoví, až budeš online'}
          aria-label="Zpráva pro Clauda"
          disabled={prace}
        />
        <button class="tl hlavni ikona" type="submit" aria-label="Odeslat" disabled={!psani.trim() || prace || !online} style={{ background: 'var(--primarni)', minHeight: 48 }}>
          <Send size={20} color="var(--na-primarni)" />
        </button>
      </form>
      <div class="radek mezera" style={{ marginTop: 12 }}>
        <button type="button" class="tl" onClick={() => confirm('Smazat rozhovor a začít znovu?') && setHistorie([])} disabled={prace}>
          <RotateCcw size={16} /> Znovu
        </button>
        <button type="button" class="tl zelene" onClick={sestavit} disabled={prace || !online || historie.length < 3}>
          <Wand2 size={18} /> Vytvořit plán
        </button>
      </div>
      {navrh && (
        <Panel nadpis={`Plán na ${hezkyDen(cilovyDen).toLowerCase()}`} zavrit={() => setNavrh(null)}>
          {navrh.kazdodenni.length > 0 && (
            <>
              <h3 class="male tlumene" style={{ margin: '0 0 4px' }}>Každý den</h3>
              <ul class="seznam" style={{ marginBottom: 12 }}>
                {navrh.kazdodenni.map((k) => (
                  <li>
                    <span class="cas-stitek">{k.cas || '—'}</span>
                    <div class="roste">{k.nazev}</div>
                  </li>
                ))}
              </ul>
              <h3 class="male tlumene" style={{ margin: '0 0 4px' }}>Aktivity</h3>
            </>
          )}
          <ul class="seznam">
            {navrh.polozky.map((p) => (
              <li>
                <span class="cas-stitek">{p.cas || '—'}</span>
                <div class="roste">
                  <div>{p.text}</div>
                  <div class="male tlumene radek" style={{ gap: 6 }}>
                    <Tecka kat={p.kat} /> {KAT[p.kat]?.nazev} · {minuty(p.min)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div class="radek mezera" style={{ marginTop: 16 }}>
            <button type="button" class="tl" onClick={() => pouzit(false)}>
              Přidat k plánu
            </button>
            <button type="button" class="tl hlavni" onClick={() => pouzit(true)}>
              Nahradit plán
            </button>
          </div>
        </Panel>
      )}
    </>
  );
}

export function Plan({ parametry }) {
  const hodina = new Date().getHours();
  // Po půlnoci (do 5:00) se ještě plánuje „zítřek“, který už je dnešek.
  const vychozi = hodina < 5 ? dnes() : hodina >= 15 || parametry?.get('vecer') ? zitra() : dnes();
  const [cil, setCil] = useState(vychozi);
  const d = useDen(cil);
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">{parametry?.get('vecer') ? 'Večerní plánování' : 'Plán'}</div>
          <h1>{dlouhyDen(cil)}</h1>
        </div>
        <div class="radek" style={{ gap: 0 }}>
          <button type="button" class="tl ikona" aria-label="Předchozí den" onClick={() => setCil(posun(cil, -1))} disabled={cil <= dnes()}>
            <ChevronLeft size={22} />
          </button>
          <button type="button" class="tl ikona" aria-label="Další den" onClick={() => setCil(posun(cil, 1))}>
            <ChevronRight size={22} />
          </button>
        </div>
      </header>

      <section class="karta" aria-labelledby="claude-nadpis">
        <div class="karta-hlava">
          <h2 id="claude-nadpis">
            <Sparkles size={20} aria-hidden="true" /> Plánování s Claudem
          </h2>
        </div>
        <Rozhovor key={cil} cilovyDen={cil} />
      </section>

      <KazdodenniAktivity datum={cil} planovani />

      <section class="karta" aria-labelledby="rucne-nadpis">
        <div class="karta-hlava">
          <h2 id="rucne-nadpis">Aktivity na {hezkyDen(cil).toLowerCase()}</h2>
          {d.planHotovVecer ? (
            <span class="stitek zeleny">hotovo</span>
          ) : (
            d.plan.length > 0 &&
            jeVecerniPlan(cil) && (
              <button type="button" class="tl" onClick={() => (upravDen(cil, (x) => void (x.planHotovVecer = true)), oznam('Plán potvrzen.'))}>
                Potvrdit plán
              </button>
            )
          )}
        </div>
        <PlanSeznam datum={cil} />
        {jeVecerniPlan(cil) && <p class="napoveda">Potvrzený plán ti přinese 10 bodů a prodlouží sérii.</p>}
      </section>
    </>
  );
}
