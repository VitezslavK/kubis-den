// Můj den: den rozdělený na bloky (ráno, vlaky, škola, odpoledne) a v každém
// úkoly, které si ten den napíšeš. Časy bloků jdou ze šablony pro den v týdnu
// a jdou upravit jen pro jeden den (odpadlé hodiny) nebo natrvalo v šabloně.
import { Fragment } from 'preact';
import { useState, useRef, useEffect } from 'preact/hooks';
import { Sunrise, TrainFront, School, Sun, Sparkles, Plus, Pencil, Zap, MessagesSquare, CalendarClock, Trash2 } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { upravDen, VYCHOZI_VLAK } from '../jadro/model.js';
import { hezkyDen, nazevDne } from '../jadro/datum.js';
import { TYPY_BLOKU, NAZVY_DNU, denTydne, sablona, ulozSablonu, blokyDne, upravenyDen, ulozBlokyDne, blokUkolu, aktualniBlok, odDo, hodinyBloku, tedVeSkole } from '../jadro/rozvrh.js';
import { useDen, odhadKategorie } from './spolecne.jsx';
import { ChodRychle } from './Jidlo.jsx';
import { Panel, Zaskrtavatko, oznam } from '../komponenty.jsx';

const IKONY = { rano: Sunrise, vlak: TrainFront, skola: School, odpoledne: Sun, vlastni: Sparkles };

function UkolPanel({ datum, ukol, bloky, zavrit }) {
  const [u, setU] = useState({ ...ukol, blok: blokUkolu(ukol, bloky) });
  const ulozit = () => {
    upravDen(datum, (x) => void (x.plan = x.plan.map((q) => (q.id === u.id ? { ...u, text: u.text.trim() } : q))));
    zavrit();
  };
  const smazat = () => {
    upravDen(datum, (x) => void (x.plan = x.plan.filter((q) => q.id !== u.id)));
    zavrit();
  };
  return (
    <Panel nadpis="Úkol" zavrit={zavrit}>
      <div class="sloupec">
        <label class="pole">
          <span>Co</span>
          <input class="vstup" value={u.text} onInput={(e) => setU({ ...u, text: e.target.value })} />
        </label>
        <label class="pole">
          <span>Kdy</span>
          <select class="vstup" value={u.blok} onChange={(e) => setU({ ...u, blok: e.target.value })}>
            {bloky.map((b) => (
              <option value={b.id}>
                {b.nazev} ({odDo(b)})
              </option>
            ))}
          </select>
        </label>
        <div class="radek mezera">
          <button type="button" class="tl nebezpecne" onClick={smazat}>
            Smazat
          </button>
          <button type="button" class="tl hlavni" onClick={ulozit} disabled={!u.text.trim()}>
            Uložit
          </button>
        </div>
      </div>
    </Panel>
  );
}

function PridatUkol({ datum, blok }) {
  const [text, setText] = useState('');
  const [otevreno, setOtevreno] = useState(false);
  const pole = useRef();
  useEffect(() => {
    if (otevreno) pole.current?.focus();
  }, [otevreno]);
  const pridat = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    upravDen(datum, (x) => void (x.plan = [...x.plan, { id: id(), text: text.trim(), blok: blok.id, kat: odhadKategorie(text), hotovo: false }]));
    setText('');
  };
  if (!otevreno)
    return (
      <button type="button" class="tl tenke" onClick={() => setOtevreno(true)}>
        <Plus size={16} aria-hidden="true" /> Úkol
      </button>
    );
  return (
    <form class="psani" onSubmit={pridat}>
      <label class="pole">
        <span class="sr-only">Nový úkol: {blok.nazev}</span>
        <input
          class="vstup"
          ref={pole}
          value={text}
          onInput={(e) => setText(e.target.value)}
          onBlur={() => !text.trim() && setOtevreno(false)}
          placeholder={blok.typ === 'vlak' ? 'Co ve vlaku stihnu…' : 'Co udělám…'}
          aria-label={`Nový úkol: ${blok.nazev}`}
        />
      </label>
      <button class="tl hlavni ikona" type="submit" aria-label="Přidat úkol" disabled={!text.trim()}>
        <Plus size={22} />
      </button>
    </form>
  );
}

function VlakVolba({ datum, blok, rezim, ukoly }) {
  const [vlak] = useKlic('vlak', VYCHOZI_VLAK);
  const nastav = (r) => upravDen(datum, (x) => void (x.vlak = { ...(x.vlak || {}), [blok.id]: x.vlak?.[blok.id] === r ? undefined : r }));
  const napady = (vlak?.napady || []).filter((n) => !ukoly.some((u) => u.text === n.text)).slice(0, 4);
  return (
    <>
      <div class="cipy" role="group" aria-label={`${blok.nazev}: jak ho strávím`}>
        <button type="button" class="cip" aria-pressed={rezim === 'produktivne'} onClick={() => nastav('produktivne')}>
          <Zap size={16} aria-hidden="true" /> Něco stihnu
        </button>
        <button type="button" class="cip" aria-pressed={rezim === 'kamaradi'} onClick={() => nastav('kamaradi')}>
          <MessagesSquare size={16} aria-hidden="true" /> S kámoši
        </button>
      </div>
      {rezim === 'produktivne' && napady.length > 0 && (
        <div class="napady">
          <span class="male tlumene">Nápady:</span>
          {napady.map((n) => (
            <button
              type="button"
              class="cip maly"
              onClick={() => upravDen(datum, (x) => void (x.plan = [...x.plan, { id: id(), text: n.text, blok: blok.id, kat: n.kat, hotovo: false }]))}
              aria-label={`Přidat úkol: ${n.text}`}
            >
              <Plus size={14} aria-hidden="true" /> {n.text}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

const bezNuly = (hm) => hm.replace(/^0/, '');
const minut = (a, b) => {
  const [ah, am] = a.split(':').map(Number);
  const [bh, bm] = b.split(':').map(Number);
  return bh * 60 + bm - (ah * 60 + am);
};

// Vyučovací hodiny v bloku školy s časy a přestávkami; probíhající hodina je zvýrazněná.
function Hodiny({ blok, ted }) {
  const hodiny = hodinyBloku(blok);
  if (!hodiny.length) return null;
  const stav = ted ? tedVeSkole(hodiny) : null;
  return (
    <>
      {stav?.prestavkaDo && (
        <p class="male hodiny-stav">
          Přestávka do {bezNuly(stav.prestavkaDo)}, pak {stav.dalsi.cislo}. hodina
        </p>
      )}
      <ol class="hodiny" aria-label={`Hodiny: ${blok.nazev} ${odDo(blok)}`}>
        {hodiny.map((h, i) => {
          const pauza = i > 0 ? minut(hodiny[i - 1].do, h.od) : 0;
          const tedHodina = stav?.hodina?.cislo === h.cislo;
          return (
            <Fragment key={h.cislo}>
              {pauza >= 15 && (
                <li class="hodiny-pauza">
                  Velká přestávka {pauza} min
                </li>
              )}
              <li class={tedHodina ? 'ted' : ''} aria-current={tedHodina ? 'time' : undefined}>
                <span class="hodiny-cislo">{h.cislo}.</span>
                <span class="cisla">
                  {bezNuly(h.od)}–{bezNuly(h.do)}
                </span>
                {tedHodina && <span class="stitek ted-stitek">teď</span>}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </>
  );
}

function Blok({ datum, blok, ukoly, ted, bloky, upravit }) {
  const d = useDen(datum);
  const Ikona = IKONY[blok.typ] || Sparkles;
  const hotovo = ukoly.filter((u) => u.hotovo).length;
  const zmen = (uid, h) => upravDen(datum, (x) => void (x.plan = x.plan.map((q) => (q.id === uid ? { ...q, hotovo: h } : q))));
  return (
    <li class={`blok blok-${blok.typ} ${ted ? 'ted' : ''}`}>
      <span class="blok-bod" aria-hidden="true">
        <Ikona size={18} />
      </span>
      <div class="blok-telo">
        <div class="blok-hlava">
          <h3>{blok.nazev}</h3>
          <span class="blok-cas cisla">{odDo(blok)}</span>
          {ted && <span class="stitek ted-stitek">teď</span>}
          {ukoly.length > 0 && (
            <span class="male tlumene cisla" style={{ marginLeft: 'auto' }}>
              {hotovo}/{ukoly.length}
            </span>
          )}
        </div>
        {blok.typ === 'rano' && <ChodRychle datum={datum} chod="snidane" />}
        {blok.typ === 'skola' && <Hodiny blok={blok} ted={ted} />}
        {blok.typ === 'vlak' && <VlakVolba datum={datum} blok={blok} rezim={d.vlak?.[blok.id]} ukoly={ukoly} />}
        {ukoly.length > 0 && (
          <ul class="seznam blok-ukoly">
            {ukoly.map((u) => (
              <li key={u.id}>
                <Zaskrtavatko hotovo={u.hotovo} zmena={(h) => zmen(u.id, h)} popis={`Hotovo: ${u.text}`} />
                <button type="button" class="roste text-tlacitko" onClick={() => upravit(u)} aria-label={`Upravit: ${u.text}`}>
                  <span class={u.hotovo ? 'preskrtnute' : ''}>{u.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!(blok.typ === 'vlak' && d.vlak?.[blok.id] === 'kamaradi' && !ukoly.length) && <PridatUkol datum={datum} blok={blok} />}
      </div>
    </li>
  );
}

function UpravaRozvrhu({ datum, zavrit }) {
  const d = useDen(datum);
  const [rezim, setRezim] = useState('den'); // 'den' | 'sablona'
  const [dt, setDt] = useState(denTydne(datum));
  const [bloky, setBloky] = useState(() => blokyDne(datum, d).map((b) => ({ ...b })));
  const prepni = (r, novyDt = dt) => {
    setRezim(r);
    setDt(novyDt);
    setBloky((r === 'den' ? blokyDne(datum, d) : sablona(novyDt)).map((b) => ({ ...b })));
  };
  const zmen = (i, zmena) => setBloky(bloky.map((b, j) => (j === i ? { ...b, ...zmena } : b)));
  const pridat = () => {
    const posledni = bloky[bloky.length - 1];
    setBloky([...bloky, { id: id(), typ: 'vlastni', nazev: 'Nový blok', od: posledni?.do || '08:00', do: '22:00' }]);
  };
  const chyba = bloky.some((b) => !b.nazev.trim() || !b.od || !b.do || b.do <= b.od);
  const ulozit = () => {
    const ciste = bloky.map((b) => ({ ...b, nazev: b.nazev.trim() }));
    if (rezim === 'den') {
      ulozBlokyDne(datum, ciste);
      oznam(`Rozvrh upraven jen pro: ${hezkyDen(datum).toLowerCase()}`);
    } else {
      ulozSablonu(dt, ciste);
      oznam(`Šablona pro ${NAZVY_DNU[dt]} uložena`);
    }
    zavrit();
  };
  const naVsedni = () => {
    for (const x of [1, 2, 3, 4, 5]) ulozSablonu(x, bloky.map((b) => ({ ...b, nazev: b.nazev.trim() })));
    oznam('Uloženo pro pondělí až pátek');
    zavrit();
  };
  const podleSablony = () => {
    ulozBlokyDne(datum, null);
    oznam('Den jede zase podle šablony');
    zavrit();
  };
  return (
    <Panel nadpis="Upravit rozvrh" zavrit={zavrit}>
      <div class="cipy" role="group" aria-label="Co upravuji" style={{ marginBottom: 12 }}>
        <button type="button" class="cip" aria-pressed={rezim === 'den'} onClick={() => prepni('den')}>
          Jen {hezkyDen(datum).toLowerCase()}
        </button>
        <button type="button" class="cip" aria-pressed={rezim === 'sablona'} onClick={() => prepni('sablona')}>
          Šablona (natrvalo)
        </button>
      </div>
      {rezim === 'den' ? (
        <p class="napoveda" style={{ marginTop: 0 }}>
          Změna platí jen pro tento den, třeba když odpadnou hodiny. Šablona zůstane.
        </p>
      ) : (
        <>
          <div class="cipy" role="group" aria-label="Den v týdnu" style={{ marginBottom: 8 }}>
            {[1, 2, 3, 4, 5, 6, 0].map((x) => (
              <button type="button" class="cip" aria-pressed={dt === x} onClick={() => prepni('sablona', x)}>
                {NAZVY_DNU[x]}
              </button>
            ))}
          </div>
          <p class="napoveda" style={{ marginTop: 0 }}>
            Rozvrh, který se použije každý tento den v týdnu.
          </p>
        </>
      )}
      <div class="sloupec" style={{ gap: 10 }}>
        {bloky.map((b, i) => (
          <div class="uprava-bloku" key={b.id}>
            <label class="pole roste">
              <span class="male">Název</span>
              <input class="vstup" value={b.nazev} onInput={(e) => zmen(i, { nazev: e.target.value })} />
            </label>
            <label class="pole">
              <span class="male">Druh</span>
              <select class="vstup" value={b.typ} onChange={(e) => zmen(i, { typ: e.target.value })}>
                {Object.entries(TYPY_BLOKU).map(([k, n]) => (
                  <option value={k}>{n}</option>
                ))}
              </select>
            </label>
            <label class="pole">
              <span class="male">Od</span>
              <input class="vstup cisla" type="time" value={b.od} onInput={(e) => zmen(i, { od: e.target.value })} />
            </label>
            <label class="pole">
              <span class="male">Do</span>
              <input class="vstup cisla" type="time" value={b.do} onInput={(e) => zmen(i, { do: e.target.value })} />
            </label>
            <button type="button" class="tl ikona" onClick={() => setBloky(bloky.filter((_, j) => j !== i))} aria-label={`Odebrat blok ${b.nazev}`} title="Odebrat blok">
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" class="tl" style={{ marginTop: 12 }} onClick={pridat}>
        <Plus size={16} /> Přidat blok
      </button>
      {chyba && (
        <p class="male" role="alert" style={{ color: 'var(--nebezpeci)' }}>
          Každý blok potřebuje název a konec až po začátku.
        </p>
      )}
      <div class="sloupec" style={{ marginTop: 16 }}>
        <button type="button" class="tl hlavni" disabled={chyba || !bloky.length} onClick={ulozit}>
          Uložit
        </button>
        {rezim === 'sablona' && dt >= 1 && dt <= 5 && (
          <button type="button" class="tl" disabled={chyba || !bloky.length} onClick={naVsedni}>
            Uložit pro všechny všední dny
          </button>
        )}
        {rezim === 'den' && upravenyDen(d) && (
          <button type="button" class="tl" onClick={podleSablony}>
            Vrátit podle šablony
          </button>
        )}
      </div>
    </Panel>
  );
}

export function MujDen({ datum, jeDnes }) {
  const d = useDen(datum);
  useKlic('rozvrh', null);
  const [uprava, setUprava] = useState(false);
  const [ukol, setUkol] = useState(null);
  const [, setTik] = useState(0);
  useEffect(() => {
    if (!jeDnes) return;
    const t = setInterval(() => setTik((x) => x + 1), 30 * 1000);
    return () => clearInterval(t);
  }, [jeDnes]);
  const bloky = blokyDne(datum, d);
  const ted = jeDnes ? aktualniBlok(bloky) : null;
  const vBloku = {};
  for (const u of d.plan) (vBloku[blokUkolu(u, bloky)] ||= []).push(u);
  const hotovo = d.plan.filter((u) => u.hotovo).length;
  return (
    <section class="karta muj-den" aria-labelledby="den-nadpis">
      <div class="karta-hlava">
        <h2 id="den-nadpis">
          <CalendarClock size={20} aria-hidden="true" /> Můj den
        </h2>
        <button type="button" class="tl" onClick={() => setUprava(true)}>
          <Pencil size={16} aria-hidden="true" /> Časy
        </button>
      </div>
      <p class="male tlumene" style={{ margin: '-6px 0 10px' }}>
        {upravenyDen(d) ? 'Upraveno jen pro tento den' : `Podle šablony: ${nazevDne(datum)}`}
        {d.plan.length > 0 && ` · úkoly ${hotovo} z ${d.plan.length}`}
      </p>
      {d.plan.length > 0 && (
        <div class="ukazatel" role="progressbar" aria-valuenow={hotovo} aria-valuemin={0} aria-valuemax={d.plan.length} aria-label="Splněno z úkolů dne" style={{ marginBottom: 14 }}>
          <div style={{ width: `${(hotovo / d.plan.length) * 100}%`, background: hotovo === d.plan.length ? 'var(--akcent)' : undefined }} />
        </div>
      )}
      <ol class="casova-osa">
        {bloky.map((b) => (
          <Blok key={b.id} datum={datum} blok={b} ukoly={vBloku[b.id] || []} ted={ted?.id === b.id} bloky={bloky} upravit={setUkol} />
        ))}
      </ol>
      {uprava && <UpravaRozvrhu datum={datum} zavrit={() => setUprava(false)} />}
      {ukol && <UkolPanel datum={datum} ukol={ukol} bloky={bloky} zavrit={() => setUkol(null)} />}
    </section>
  );
}

