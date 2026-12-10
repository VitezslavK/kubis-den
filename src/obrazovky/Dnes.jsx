import { useEffect, useState } from 'preact/hooks';
import { ChevronLeft, ChevronRight, Square, Play, Plus, Moon, Utensils, NotebookPen, Clock, ListChecks, Train, Flame, Dumbbell, Smartphone } from 'lucide-preact';
import { useKlic, useKlice, id } from '../jadro/uloziste.js';
import { upravDen, bodyDne, KAT, minutyPodleKategorii, nactiDen } from '../jadro/model.js';
import { dnes, zitra, posun, hezkyDen, dlouhyDen, cas, minuty, stopky, naHodiny } from '../jadro/datum.js';
import { KazdodenniAktivity } from './Aktivity.jsx';
import { useDen, PlanSeznam, ZaznamPanel, spustCasovac, zastavCasovac, zahoditCasovac, casKonce, DLOUHE_MERENI, seznamZaznamu } from './spolecne.jsx';
import { Tecka, VyberKategorie, Smazat, Prazdne } from '../komponenty.jsx';
import { celkemBodu, serie, socialniDne } from '../jadro/model.js';

const RYCHLE = ['prace', 'weby', 'akademie', 'skola', 'gym', 'jidlo', 'odpocinek', 'flakani'];

function pozdrav() {
  const h = new Date().getHours();
  if (h < 5) return 'Už bys měl spát';
  if (h < 10) return 'Dobré ráno';
  if (h < 18) return 'Ahoj';
  return 'Dobrý večer';
}

function Casovac() {
  const [bezi] = useKlic('bezi', null);
  const [, tik] = useState(0);
  const [kat, setKat] = useState('prace');
  const [popis, setPopis] = useState('');
  const [vlak, setVlak] = useState(false);
  const [konec, setKonec] = useState('');
  const [chybaKonce, setChybaKonce] = useState('');
  useEffect(() => {
    if (!bezi) return;
    const t = setInterval(() => tik((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [bezi]);

  if (bezi) {
    return (
      <section class="karta zvyraznena" aria-label="Právě měřím">
        <div class="radek mezera">
          <div>
            <div class="radek male" style={{ fontWeight: 700 }}>
              <Tecka kat={bezi.kat} /> {KAT[bezi.kat]?.nazev}
              {bezi.vlak && <span class="stitek">ve vlaku</span>}
            </div>
            {bezi.popis && <div class="tlumene">{bezi.popis}</div>}
            <div class="stopky" aria-live="off">
              {stopky(Date.now() - bezi.od)}
            </div>
            <div class="male tlumene">od {cas(bezi.od)}</div>
          </div>
          <button type="button" class="tl hlavni" style={{ minHeight: 56, paddingInline: 20 }} onClick={() => zastavCasovac()}>
            <Square size={18} fill="currentColor" /> Hotovo
          </button>
        </div>
        {Date.now() - bezi.od > DLOUHE_MERENI && (
          <div class="sloupec" style={{ marginTop: 12, gap: 8 }}>
            <p role="status" style={{ margin: 0 }}>
              Měříš už {minuty((Date.now() - bezi.od) / 60000)}. Nezapomněl jsi ho vypnout?
            </p>
            <div class="radek" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <label class="pole" style={{ width: 130 }}>
                <span class="male">Skončil jsem v</span>
                <input class="vstup cisla" type="time" aria-label="Skončil jsem v" value={konec} onInput={(e) => (setKonec(e.target.value), setChybaKonce(''))} />
              </label>
              <button
                type="button"
                class="tl"
                disabled={!konec}
                onClick={() => {
                  const t = casKonce(konec);
                  if (t <= bezi.od) return setChybaKonce(`Měření začalo v ${cas(bezi.od)}, konec musí být později.`);
                  zastavCasovac(false, t);
                  setKonec('');
                }}
              >
                Zapsat do tohoto času
              </button>
              <button type="button" class="tl nebezpecne" onClick={() => confirm('Zahodit celé měření a nic nezapsat?') && zahoditCasovac()}>
                Nezapisovat
              </button>
            </div>
            {chybaKonce && (
              <p role="alert" class="chyba" style={{ margin: 0 }}>
                {chybaKonce}
              </p>
            )}
          </div>
        )}
      </section>
    );
  }
  return (
    <section class="karta" aria-labelledby="ted-nadpis">
      <div class="karta-hlava">
        <h2 id="ted-nadpis">
          <Clock size={20} aria-hidden="true" /> Teď dělám
        </h2>
      </div>
      <VyberKategorie hodnota={kat} zmena={setKat} jen={RYCHLE} />
      <div class="psani" style={{ marginTop: 12 }}>
        <input class="vstup" value={popis} onInput={(e) => setPopis(e.target.value)} placeholder="Na čem přesně? (nepovinné)" aria-label="Popis činnosti" />
        <button type="button" class="tl hlavni" onClick={() => (spustCasovac({ kat, popis, vlak }), setPopis(''))}>
          <Play size={18} fill="currentColor" /> Start
        </button>
      </div>
      <label class="radek male" style={{ marginTop: 8, minHeight: 40 }}>
        <input type="checkbox" checked={vlak} onChange={(e) => setVlak(e.target.checked)} style={{ width: 20, height: 20 }} />
        <Train size={16} aria-hidden="true" /> Jsem ve vlaku
      </label>
    </section>
  );
}

function Pruh({ nazev, min, limit }) {
  const pres = limit && min >= limit;
  return (
    <div class="sloupec" style={{ gap: 4 }}>
      <div class="radek mezera male">
        <strong>{nazev}</strong>
        <span class="cisla" style={{ color: pres ? 'var(--k-flakani)' : undefined, fontWeight: 700 }}>
          {minuty(min)}
          {limit ? ` z ${minuty(limit)}` : ''}
          {pres ? ' · limit vyčerpán' : ''}
        </span>
      </div>
      {limit > 0 && (
        <div class="ukazatel" aria-hidden="true">
          <div style={{ width: `${Math.min(100, (min / limit) * 100)}%`, background: pres ? 'var(--k-flakani)' : 'var(--primarni)' }} />
        </div>
      )}
    </div>
  );
}

function SocialniSite({ datum }) {
  useKlic('hlidac:telefon', null);
  useKlic('hlidac:mac', null);
  const s = socialniDne(datum);
  if (!s) return null;
  return (
    <section class="karta" aria-labelledby="soc-nadpis">
      <div class="karta-hlava">
        <h2 id="soc-nadpis">
          <Smartphone size={20} aria-hidden="true" /> YouTube a Instagram
        </h2>
        {s.reelsNe > 0 && <span class="stitek zeleny">reelsky ne {s.reelsNe}×</span>}
      </div>
      <div class="sloupec">
        <Pruh nazev="YouTube" min={s.youtube} limit={s.limitYT} />
        <Pruh nazev="Instagram" min={s.instagram} limit={s.limitIG} />
      </div>
      {s.aplikace && Object.keys(s.aplikace).length > 0 && (
        <details class="male" style={{ marginTop: 12 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Na Macu celkem {minuty(s.celkemMac)}, nejvíc času</summary>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            {Object.entries(s.aplikace)
              .sort((x, y) => y[1] - x[1])
              .slice(0, 8)
              .map(([k, m]) => (
                <li>
                  {k.replace(/^web: /, 'Safari · ')} <span class="tlumene cisla">{minuty(m)}</span>
                </li>
              ))}
          </ul>
        </details>
      )}
      <p class="napoveda" style={{ marginBottom: 0 }}>
        {s.casti
          .map((c) => `${c.nazev} ${minuty(c.youtube + c.instagram)}${c.odeslano ? `, odesláno ${new Date(c.odeslano).toLocaleString('cs-CZ', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}`)
          .join(' · ')}
      </p>
    </section>
  );
}

function Zaznamy({ datum }) {
  const d = useDen(datum);
  const [panel, setPanel] = useState(undefined);
  const zaznamy = seznamZaznamu(d);
  const souhrn = Object.entries(minutyPodleKategorii(d)).sort((a, b) => b[1] - a[1]);
  return (
    <section class="karta" aria-labelledby="cas-nadpis">
      <div class="karta-hlava">
        <h2 id="cas-nadpis">
          <ListChecks size={20} aria-hidden="true" /> Kam šel čas
        </h2>
        <button type="button" class="tl" onClick={() => setPanel(null)}>
          <Plus size={18} /> Zapsat
        </button>
      </div>
      {souhrn.length > 0 && (
        <div class="cipy" style={{ marginBottom: 8 }}>
          {souhrn.map(([k, m]) => (
            <span class="stitek cisla">
              <Tecka kat={k} /> {KAT[k]?.nazev} {minuty(m)}
            </span>
          ))}
        </div>
      )}
      {zaznamy.length === 0 ? (
        <Prazdne>Nic zapsaného. Spusť „Teď dělám“, nebo zapiš čas zpětně.</Prazdne>
      ) : (
        <ul class="seznam">
          {zaznamy.map((z) => (
            <li key={z.id}>
              <span class="pruh" style={{ background: `var(--k-${z.kat})` }} aria-hidden="true" />
              <button type="button" class="roste" style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, cursor: 'pointer', minHeight: 44 }} onClick={() => setPanel(z)} aria-label={`Upravit záznam ${KAT[z.kat]?.nazev} ${cas(z.od)}`}>
                <div style={{ fontWeight: 650 }}>
                  {KAT[z.kat]?.nazev}
                  {z.popis ? <span class="tlumene" style={{ fontWeight: 500 }}> · {z.popis}</span> : null}
                </div>
                <div class="male tlumene cisla">
                  {cas(z.od)}–{cas(z.do)} · {minuty(z.min)}
                  {z.vlak ? ' · vlak' : ''}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {panel !== undefined && <ZaznamPanel datum={datum} zaznam={panel} zavrit={() => setPanel(undefined)} />}
    </section>
  );
}

function Jidlo({ datum }) {
  const d = useDen(datum);
  const [co, setCo] = useState('');
  const pridat = (e) => {
    e.preventDefault();
    if (!co.trim()) return;
    upravDen(datum, (x) => {
      x.jidlo = [...x.jidlo, { id: id(), cas: naHodiny(Date.now()), co: co.trim() }];
    });
    setCo('');
  };
  return (
    <section class="karta" aria-labelledby="jidlo-nadpis">
      <div class="karta-hlava">
        <h2 id="jidlo-nadpis">
          <Utensils size={20} aria-hidden="true" /> Jídlo
        </h2>
      </div>
      {d.jidlo.length > 0 && (
        <ul class="seznam">
          {d.jidlo.map((j) => (
            <li key={j.id}>
              <span class="cas-stitek">{j.cas}</span>
              <span class="roste">{j.co}</span>
              <Smazat popis={`Smazat ${j.co}`} akce={() => upravDen(datum, (x) => void (x.jidlo = x.jidlo.filter((q) => q.id !== j.id)))} />
            </li>
          ))}
        </ul>
      )}
      <form class="psani" onSubmit={pridat} style={{ marginTop: 8 }}>
        <input class="vstup" value={co} onInput={(e) => setCo(e.target.value)} placeholder="Co jsem jedl…" aria-label="Co jsem jedl" />
        <button class="tl" type="submit" disabled={!co.trim()}>
          Přidat
        </button>
      </form>
    </section>
  );
}

function Denik({ datum }) {
  const d = useDen(datum);
  const [text, setText] = useState(d.denik);
  useEffect(() => setText(nactiDen(datum).denik), [datum]);
  useEffect(() => {
    if (text === d.denik) return;
    const t = setTimeout(() => upravDen(datum, (x) => void (x.denik = text)), 600);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <section class="karta" aria-labelledby="denik-nadpis">
      <div class="karta-hlava">
        <h2 id="denik-nadpis">
          <NotebookPen size={20} aria-hidden="true" /> Deník
        </h2>
        <span class="male tlumene">ukládá se samo</span>
      </div>
      <textarea class="vstup" value={text} onInput={(e) => setText(e.target.value)} placeholder="Jak šel den? Co se povedlo, co ne, co zítra jinak…" aria-label="Deník" rows={5} />
      <div class="pole" style={{ marginTop: 12 }}>
        <span>Jak se cítím</span>
        <div class="nalada" role="group" aria-label="Nálada od 1 do 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" aria-pressed={d.nalada === n} onClick={() => upravDen(datum, (x) => void (x.nalada = x.nalada === n ? 0 : n))}>
              {n}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Dnes() {
  const [datum, setDatum] = useState(dnes());
  const d = useDen(datum);
  useKlic('odmeny', null);
  useKlice(['navyky', 'hlidac:telefon', 'hlidac:mac']); // body závisí i na nich
  const body = bodyDne(d);
  const zitrek = useDen(zitra());
  const vecer = new Date().getHours() >= 21 && datum === dnes() && !zitrek.planHotovVecer;
  const jeDnes = datum === dnes();
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">{jeDnes ? pozdrav() : hezkyDen(datum)}</div>
          <h1>{dlouhyDen(datum)}</h1>
        </div>
        <div class="radek" style={{ gap: 0 }}>
          <button type="button" class="tl ikona" aria-label="Předchozí den" onClick={() => setDatum(posun(datum, -1))}>
            <ChevronLeft size={22} />
          </button>
          <button type="button" class="tl ikona" aria-label="Další den" onClick={() => setDatum(posun(datum, 1))} disabled={datum >= zitra()}>
            <ChevronRight size={22} />
          </button>
        </div>
      </header>

      {!jeDnes && (
        <button type="button" class="tl cele" style={{ marginBottom: 16 }} onClick={() => setDatum(dnes())}>
          Zpět na dnešek
        </button>
      )}

      <div class="dlazdice">
        <div>
          <div class="popisek">Body {jeDnes ? 'dnes' : 'za den'}</div>
          <div class="hodnota">{body.b}</div>
        </div>
        <div>
          <div class="popisek">K utracení</div>
          <div class="hodnota">{celkemBodu().zbyva}</div>
        </div>
        <div>
          <div class="popisek radek" style={{ gap: 4 }}>
            <Flame size={14} aria-hidden="true" /> Série plánů
          </div>
          <div class="hodnota">{serie()} dní</div>
        </div>
      </div>

      {vecer && (
        <a class="dlazdice-odkaz zvyraznena" href="#/plan?vecer=1">
          <span class="ikona-kruh">
            <Moon size={22} />
          </span>
          <span class="roste">
            Je večer, naplánuj zítřek
            <div class="male tlumene" style={{ fontWeight: 500 }}>
              S Claudem nebo ručně, pár minut.
            </div>
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </a>
      )}

      {jeDnes && <Casovac />}

      <KazdodenniAktivity datum={datum} jeDnes={jeDnes} />

      <section class="karta" aria-labelledby="plan-nadpis">
        <div class="karta-hlava">
          <h2 id="plan-nadpis">
            <ListChecks size={20} aria-hidden="true" /> Aktivity {jeDnes ? 'na dnes' : ''}
          </h2>
          {d.planHotovVecer && <span class="stitek zeleny">naplánováno večer</span>}
        </div>
        <PlanSeznam datum={datum} sCasovacem={jeDnes} />
      </section>

      <SocialniSite datum={datum} />

      <Zaznamy datum={datum} />

      {d.trenink?.cviky?.length > 0 && (
        <a class="dlazdice-odkaz" href="#/gym">
          <span class="ikona-kruh">
            <Dumbbell size={22} />
          </span>
          <span class="roste">
            Trénink: {d.trenink.nazev || 'gym'}
            <div class="male tlumene" style={{ fontWeight: 500 }}>
              {d.trenink.cviky.length} cviků
            </div>
          </span>
        </a>
      )}

      <Jidlo datum={datum} />
      <Denik datum={datum} />
    </>
  );
}
