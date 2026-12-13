import { useState } from 'preact/hooks';
import { Play } from 'lucide-preact';
import { useKlic, uloz, ziskej, id } from '../jadro/uloziste.js';
import { nactiDen, upravDen, klicDne, KAT, delkaMin } from '../jadro/model.js';
import { naHodiny, zHodin, den, minuty } from '../jadro/datum.js';
import { Panel, VyberKategorie, Zaskrtavatko, RychlePridani, Smazat, Tecka, Prazdne, oznam } from '../komponenty.jsx';

const SLOVA = [
  [/web|stránk|wordpress|klient|kubis/i, 'weby'],
  [/akadem|claude|lekc|kurz/i, 'akademie'],
  [/gym|trénink|posil|běh|cvič|klik|dřep|shyb|plank|protah/i, 'gym'],
  [/škol|úkol do|test|písemk|učit/i, 'skola'],
  [/jídl|oběd|večeř|snídan|svač/i, 'jidlo'],
  [/vlak|cesta|autobus/i, 'cesta'],
  [/práce|prac|směn/i, 'prace'],
  [/youtube|instagram|reels|tiktok/i, 'flakani'],
];

export function odhadKategorie(text) {
  for (const [re, kat] of SLOVA) if (re.test(text)) return kat;
  return 'jine';
}

// „08:30 Udělat úvod webu“ → { cas: '08:30', text: 'Udělat úvod webu' }
export function rozeberRadek(radek) {
  const m = radek.match(/^(\d{1,2})[:.](\d{2})\s+(.+)$/);
  if (!m) return { cas: '', text: radek };
  return { cas: `${m[1].padStart(2, '0')}:${m[2]}`, text: m[3] };
}

export function seradPlan(plan) {
  const klic = (p) => (p.cas ? p.cas.padStart(5, '0') : '99:99'); // bez času na konec
  return [...plan].sort((a, b) => klic(a).localeCompare(klic(b)));
}

export function useDen(datum) {
  useKlic(klicDne(datum), {});
  return nactiDen(datum);
}

// Měření delší než tohle je nejspíš zapomenuté: aplikace se zeptá, kdy skončilo.
export const DLOUHE_MERENI = 3 * 60 * 60 * 1000;

export function spustCasovac({ kat, popis = '', vlak = false, projektId = null }) {
  const bezi = ziskej('bezi', null);
  if (bezi) {
    const delka = Date.now() - bezi.od;
    if (delka > DLOUHE_MERENI && !confirm(`Předchozí měření (${KAT[bezi.kat]?.nazev}) běží už ${minuty(delka / 60000)}. Zapsat ho celé?\n\nZrušit = nezapisovat ho.`)) zahoditCasovac();
    else zastavCasovac(true);
  }
  uloz('bezi', { kat, popis, vlak, projektId, od: Date.now() });
  oznam(`Měřím: ${KAT[kat]?.nazev}${popis ? ' – ' + popis : ''}`);
}

export function zahoditCasovac() {
  uloz('bezi', null);
}

// konec = kdy měření skončilo (výchozí teď). Měření přes půlnoc se rozdělí do obou dní.
export function zastavCasovac(tichy = false, konec = Date.now()) {
  const b = ziskej('bezi', null);
  if (!b) return;
  konec = Math.min(konec, Date.now());
  uloz('bezi', null);
  if (konec - b.od < 60 * 1000) {
    if (!tichy) oznam('Kratší než minuta, nezapisuji.');
    return;
  }
  let od = b.od;
  while (od < konec) {
    const pulnoc = new Date(od);
    pulnoc.setHours(24, 0, 0, 0);
    const doCasu = Math.min(konec, pulnoc.getTime());
    if (doCasu - od >= 60 * 1000) {
      const usek = { id: id(), kat: b.kat, popis: b.popis, od, do: doCasu, vlak: b.vlak, projektId: b.projektId };
      upravDen(den(new Date(od)), (d) => {
        d.zaznamy = [...d.zaznamy, usek];
      });
    }
    od = doCasu;
  }
  if (!tichy) oznam(`Zapsáno: ${minuty((konec - b.od) / 60000)}`);
}

// "HH:MM" → poslední takový okamžik, který už nastal (dnes, nebo včera).
export function casKonce(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const t = new Date();
  t.setHours(h, m, 0, 0);
  if (t.getTime() > Date.now()) t.setDate(t.getDate() - 1);
  return t.getTime();
}

export function PlanSeznam({ datum, sCasovacem }) {
  const d = useDen(datum);
  const [upravit, setUpravit] = useState(null);
  const zmen = (pid, zmena) =>
    upravDen(datum, (x) => {
      x.plan = x.plan.map((p) => (p.id === pid ? { ...p, ...zmena } : p));
    });
  const pridat = (radek) => {
    const { cas, text } = rozeberRadek(radek);
    upravDen(datum, (x) => {
      x.plan = [...x.plan, { id: id(), text, cas, kat: odhadKategorie(text), min: 30, hotovo: false }];
    });
  };
  const plan = seradPlan(d.plan);
  const hotovo = plan.filter((p) => p.hotovo).length;
  return (
    <>
      {plan.length > 0 && (
        <div class="sloupec" style={{ gap: 6, marginBottom: 4 }}>
          <div class="ukazatel" role="progressbar" aria-valuenow={hotovo} aria-valuemin={0} aria-valuemax={plan.length} aria-label="Splněno z úkolů">
            <div style={{ width: `${(hotovo / plan.length) * 100}%` }} />
          </div>
          <span class="male tlumene">
            Splněno {hotovo} z {plan.length}
          </span>
        </div>
      )}
      {plan.length === 0 ? (
        <Prazdne>Na dnes nic. Napiš úkol, třeba „Dodělat formulář pro pekárnu“ (čas na začátku je nepovinný).</Prazdne>
      ) : (
        <ul class="seznam">
          {plan.map((p) => (
            <li key={p.id}>
              <Zaskrtavatko hotovo={p.hotovo} zmena={(h) => zmen(p.id, { hotovo: h })} popis={`Hotovo: ${p.text}`} />
              <button type="button" class="roste" onClick={() => setUpravit(p)} aria-label={`Upravit: ${p.text}`} style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, cursor: 'pointer', minHeight: 44 }}>
                <div class={p.hotovo ? 'preskrtnute' : ''} style={{ fontWeight: 600 }}>
                  {p.text}
                </div>
                <div class="male tlumene radek cisla" style={{ gap: 6 }}>
                  {p.cas && <strong>{p.cas}</strong>}
                  <Tecka kat={p.kat} />
                  {KAT[p.kat]?.nazev}
                  {p.min ? ` · ${minuty(p.min)}` : ''}
                </div>
              </button>
              {sCasovacem && !p.hotovo && (
                <button type="button" class="tl ikona" aria-label={`Začít měřit: ${p.text}`} title="Začít měřit" onClick={() => spustCasovac({ kat: p.kat, popis: p.text, projektId: p.projektId })}>
                  <Play size={18} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <RychlePridani zastupny="Co dnes konkrétně udělám…" popis="Nový úkol" pridat={pridat} />
      {upravit && <PlanPolozkaPanel datum={datum} polozka={upravit} zavrit={() => setUpravit(null)} />}
    </>
  );
}

function PlanPolozkaPanel({ datum, polozka, zavrit }) {
  const [p, setP] = useState(polozka);
  const projekty = (ziskej('projekty', []) || []).filter((x) => !x.archiv);
  const ulozit = () => {
    upravDen(datum, (x) => {
      x.plan = x.plan.map((q) => (q.id === p.id ? p : q));
    });
    zavrit();
  };
  const smazat = () => {
    upravDen(datum, (x) => {
      x.plan = x.plan.filter((q) => q.id !== p.id);
    });
    zavrit();
  };
  return (
    <Panel nadpis="Úkol v plánu" zavrit={zavrit}>
      <div class="sloupec">
        <label class="pole">
          <span>Co</span>
          <input class="vstup" value={p.text} onInput={(e) => setP({ ...p, text: e.target.value })} />
        </label>
        <div class="mrizka-2">
          <label class="pole">
            <span>Začátek</span>
            <input class="vstup" type="time" value={p.cas} onInput={(e) => setP({ ...p, cas: e.target.value })} />
          </label>
          <label class="pole">
            <span>Délka (min)</span>
            <input class="vstup" type="number" inputMode="numeric" min="5" step="5" value={p.min} onInput={(e) => setP({ ...p, min: Number(e.target.value) })} />
          </label>
        </div>
        <div class="pole">
          <span>Kategorie</span>
          <VyberKategorie hodnota={p.kat} zmena={(kat) => setP({ ...p, kat })} />
        </div>
        {projekty.length > 0 && (
          <label class="pole">
            <span>Projekt</span>
            <select class="vstup" value={p.projektId || ''} onChange={(e) => setP({ ...p, projektId: e.target.value || null })}>
              <option value="">Bez projektu</option>
              {projekty.map((x) => (
                <option value={x.id}>{x.nazev}</option>
              ))}
            </select>
          </label>
        )}
        <div class="radek mezera">
          <button type="button" class="tl nebezpecne" onClick={smazat}>
            Smazat
          </button>
          <button type="button" class="tl hlavni" onClick={ulozit} disabled={!p.text.trim()}>
            Uložit
          </button>
        </div>
      </div>
    </Panel>
  );
}

export function ZaznamPanel({ datum, zaznam, zavrit }) {
  const novy = !zaznam;
  const ted = Date.now();
  const [z, setZ] = useState(
    zaznam || { id: id(), kat: 'prace', popis: '', od: ted - 30 * 60000, do: ted, vlak: false, projektId: null }
  );
  const [od, setOd] = useState(naHodiny(z.od));
  const [doo, setDo] = useState(naHodiny(z.do));
  const projekty = (ziskej('projekty', []) || []).filter((x) => !x.archiv);
  let odMs = zHodin(datum, od);
  let doMs = zHodin(datum, doo);
  if (doMs <= odMs) doMs += 24 * 3600 * 1000; // přes půlnoc
  const delka = (doMs - odMs) / 60000;
  const casyOk = Number.isFinite(odMs) && Number.isFinite(doMs);
  const ulozit = () => {
    if (!casyOk) return;
    const hotovy = { ...z, od: odMs, do: doMs };
    upravDen(datum, (x) => {
      x.zaznamy = novy ? [...x.zaznamy, hotovy] : x.zaznamy.map((q) => (q.id === z.id ? hotovy : q));
      x.zaznamy.sort((a, b) => a.od - b.od);
    });
    zavrit();
  };
  const smazat = () => {
    upravDen(datum, (x) => {
      x.zaznamy = x.zaznamy.filter((q) => q.id !== z.id);
    });
    zavrit();
  };
  return (
    <Panel nadpis={novy ? 'Zapsat čas' : 'Upravit záznam'} zavrit={zavrit}>
      <div class="sloupec">
        <div class="pole">
          <span>Co jsem dělal</span>
          <VyberKategorie hodnota={z.kat} zmena={(kat) => setZ({ ...z, kat })} />
        </div>
        <label class="pole">
          <span>Popis</span>
          <input class="vstup" value={z.popis} placeholder="Třeba: kontaktní formulář pro pekárnu" onInput={(e) => setZ({ ...z, popis: e.target.value })} />
        </label>
        <div class="mrizka-2">
          <label class="pole">
            <span>Od</span>
            <input class="vstup" type="time" value={od} onInput={(e) => setOd(e.target.value)} />
          </label>
          <label class="pole">
            <span>Do</span>
            <input class="vstup" type="time" value={doo} onInput={(e) => setDo(e.target.value)} />
          </label>
        </div>
        <span class="napoveda cisla">{casyOk ? `Délka: ${minuty(delka)}` : "Vyplň začátek i konec."}</span>
        {projekty.length > 0 && (
          <label class="pole">
            <span>Projekt</span>
            <select class="vstup" value={z.projektId || ''} onChange={(e) => setZ({ ...z, projektId: e.target.value || null })}>
              <option value="">Bez projektu</option>
              {projekty.map((x) => (
                <option value={x.id}>{x.nazev}</option>
              ))}
            </select>
          </label>
        )}
        <label class="radek" style={{ minHeight: 44 }}>
          <input type="checkbox" checked={z.vlak} onChange={(e) => setZ({ ...z, vlak: e.target.checked })} style={{ width: 22, height: 22 }} />
          Ve vlaku
        </label>
        <div class="radek mezera">
          {novy ? <span /> : (
            <button type="button" class="tl nebezpecne" onClick={smazat}>
              Smazat
            </button>
          )}
          <button type="button" class="tl hlavni" onClick={ulozit} disabled={!casyOk}>
            Uložit
          </button>
        </div>
      </div>
    </Panel>
  );
}

export function seznamZaznamu(d) {
  return [...d.zaznamy].sort((a, b) => a.od - b.od).map((z) => ({ ...z, min: delkaMin(z) }));
}
