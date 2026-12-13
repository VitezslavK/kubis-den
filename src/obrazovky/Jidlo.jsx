// Jídlo na obrazovce Dnes: 3 velká jídla + svačina a kalorické tabulky.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Utensils, Plus, Search, Target, ChevronLeft, PencilLine, Globe } from 'lucide-preact';
import { useKlic } from '../jadro/uloziste.js';
import { CHODY, cil, hodnoty, soucet, polozkyDne, snezeno, splnenaJidla, pridejPolozku, smazPolozku, prepniSnezeno, hledejMistne, hledejOnline, ulozVlastni, VYCHOZI_CIL } from '../jadro/jidlo.js';
import { useDen } from './spolecne.jsx';
import { Panel, Smazat, Zaskrtavatko, oznam } from '../komponenty.jsx';

const cislo = (x) => Math.round(x).toLocaleString('cs-CZ');
const g1 = (x) => (Math.round(x * 10) / 10).toLocaleString('cs-CZ');

export function Jidlo({ datum }) {
  const d = useDen(datum);
  const [nast, setNast] = useKlic('nastaveni', {});
  useKlic('jidla:moje', []);
  const [pridat, setPridat] = useState(null); // id chodu
  const [cilPanel, setCilPanel] = useState(false);
  const celkem = soucet(polozkyDne(d));
  const limit = cil();
  const splneno = splnenaJidla(d);
  const chybi = CHODY.filter((c) => !snezeno(d, c.id)).map((c) => c.nazev.toLowerCase());
  const pres = celkem.kcal > limit;

  return (
    <section class="karta" aria-labelledby="jidlo-nadpis">
      <div class="karta-hlava">
        <h2 id="jidlo-nadpis">
          <Utensils size={20} aria-hidden="true" /> Jídlo
        </h2>
        <span class={`stitek ${splneno === CHODY.length ? 'zeleny' : ''}`}>{splneno} ze 4 jídel</span>
      </div>

      <div class="kalorie">
        <div class="kalorie-hlavni">
          <span class="kalorie-cislo cisla">{cislo(celkem.kcal)}</span>
          <span class="tlumene">
            / {cislo(limit)} kcal
            <button type="button" class="tl ikona maly-cil" aria-label="Změnit denní cíl kalorií" title="Denní cíl" onClick={() => setCilPanel(true)}>
              <Target size={16} />
            </button>
          </span>
        </div>
        <div class="ukazatel" role="progressbar" aria-valuenow={Math.round(celkem.kcal)} aria-valuemin={0} aria-valuemax={limit} aria-label="Snědené kalorie z denního cíle">
          <div style={{ width: `${Math.min(100, (celkem.kcal / limit) * 100)}%`, background: pres ? 'var(--nebezpeci)' : undefined }} />
        </div>
        <p class="male tlumene" style={{ margin: '6px 0 0' }}>
          {pres ? `Přes cíl o ${cislo(celkem.kcal - limit)} kcal` : `Zbývá ${cislo(limit - celkem.kcal)} kcal`}
        </p>
        <div class="makra cisla">
          <div>
            <span>Bílkoviny</span>
            <strong>{g1(celkem.b)} g</strong>
          </div>
          <div>
            <span>Sacharidy</span>
            <strong>{g1(celkem.s)} g</strong>
          </div>
          <div>
            <span>Tuky</span>
            <strong>{g1(celkem.t)} g</strong>
          </div>
        </div>
      </div>

      <p class="male" style={{ margin: '14px 0 4px' }}>
        {chybi.length === 0 ? 'Máš všechna 3 velká jídla i svačinu.' : `Každý den 3 velká jídla a svačina. Ještě chybí: ${chybi.join(', ')}.`}
      </p>

      {CHODY.map((c) => {
        const polozky = d.jidla?.[c.id] || [];
        const s = soucet(polozky);
        const hotovo = snezeno(d, c.id);
        return (
          <div class="chod" key={c.id}>
            <div class="chod-hlava">
              <Zaskrtavatko
                hotovo={hotovo}
                zmena={() => (polozky.length ? oznam('Snězeno je, protože má zapsané jídlo') : prepniSnezeno(datum, c.id))}
                popis={`Snědeno: ${c.nazev}`}
              />
              <div class="roste">
                <div style={{ fontWeight: 700 }}>{c.nazev}</div>
                <div class="male tlumene cisla">{polozky.length ? `${cislo(s.kcal)} kcal · B ${g1(s.b)} · S ${g1(s.s)} · T ${g1(s.t)}` : c.velke ? 'velké jídlo' : 'malé jídlo'}</div>
              </div>
              <button type="button" class="tl" onClick={() => setPridat(c.id)} aria-label={`Přidat do: ${c.nazev}`}>
                <Plus size={18} /> Přidat
              </button>
            </div>
            {polozky.length > 0 && (
              <ul class="seznam chod-polozky">
                {polozky.map((p) => (
                  <li key={p.id}>
                    <div class="roste">
                      <div>{p.nazev}</div>
                      <div class="male tlumene cisla">
                        {p.znacka ? `${p.znacka} · ` : ''}
                        {cislo(p.g)} g
                      </div>
                    </div>
                    <span class="cisla" style={{ fontWeight: 700 }}>
                      {cislo(hodnoty(p).kcal)} kcal
                    </span>
                    <Smazat popis={`Smazat ${p.nazev}`} akce={() => smazPolozku(datum, c.id, p.id)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {pridat && <PridatPanel datum={datum} chod={CHODY.find((c) => c.id === pridat)} zavrit={() => setPridat(null)} />}
      {cilPanel && <CilPanel nast={nast} setNast={setNast} zavrit={() => setCilPanel(false)} />}
    </section>
  );
}

// Jeden chod v řádku (v rozvrhu dne u ranního bloku): stav, kalorie a rychlé zapsání.
export function ChodRychle({ datum, chod }) {
  const d = useDen(datum);
  const [pridat, setPridat] = useState(false);
  const c = CHODY.find((x) => x.id === chod);
  const polozky = d.jidla?.[chod] || [];
  const s = soucet(polozky);
  const hotovo = snezeno(d, chod);
  return (
    <div class="chod-rychle">
      <Zaskrtavatko
        hotovo={hotovo}
        zmena={() => (polozky.length ? oznam('Snězeno je, protože má zapsané jídlo') : prepniSnezeno(datum, chod))}
        popis={`Snědeno: ${c.nazev}`}
      />
      <div class="roste">
        <div style={{ fontWeight: 650 }}>{c.nazev}</div>
        <div class="male tlumene">
          {polozky.length ? `${cislo(s.kcal)} kcal · ${polozky.map((p) => p.nazev).join(', ')}` : hotovo ? 'snědeno, bez zapsaných kalorií' : 'ještě nezapsaná'}
        </div>
      </div>
      <button type="button" class="tl" onClick={() => setPridat(true)} aria-label={`Zapsat: ${c.nazev}`}>
        <Plus size={16} aria-hidden="true" /> Zapsat
      </button>
      {pridat && <PridatPanel datum={datum} chod={chod} zavrit={() => setPridat(false)} />}
    </div>
  );
}

function CilPanel({ nast, setNast, zavrit }) {
  const [hodnota, setHodnota] = useState(String(nast.kcalCil || VYCHOZI_CIL));
  const ulozit = (e) => {
    e.preventDefault();
    const n = Math.round(Number(hodnota));
    if (!(n >= 800 && n <= 8000)) return oznam('Zadej cíl mezi 800 a 8 000 kcal');
    setNast({ ...nast, kcalCil: n });
    zavrit();
  };
  return (
    <Panel nadpis="Denní cíl kalorií" zavrit={zavrit}>
      <form class="sloupec" onSubmit={ulozit}>
        <label class="pole">
          <span>Kolik kcal denně</span>
          <input class="vstup cisla" type="number" inputMode="numeric" min={800} max={8000} step={50} value={hodnota} onInput={(e) => setHodnota(e.target.value)} />
        </label>
        <p class="napoveda" style={{ margin: 0 }}>
          Orientačně: na udržení váhy dospělý muž s aktivním dnem kolem 2 500–3 000 kcal, na hubnutí o 300–500 méně, na nabírání o 300–500 víc.
        </p>
        <button class="tl hlavni" type="submit">
          Uložit
        </button>
      </form>
    </Panel>
  );
}

function PridatPanel({ datum, chod, zavrit }) {
  const [dotaz, setDotaz] = useState('');
  const [online, setOnline] = useState({ stav: 'nic', vysledky: [] });
  const [vybrana, setVybrana] = useState(null);
  const [vlastni, setVlastni] = useState(false);
  const mistni = hledejMistne(dotaz);

  useEffect(() => {
    const q = dotaz.trim();
    if (q.length < 3) return setOnline({ stav: 'nic', vysledky: [] });
    const ovladac = new AbortController();
    const t = setTimeout(async () => {
      setOnline((o) => ({ ...o, stav: 'hledam' }));
      try {
        setOnline({ stav: 'hotovo', vysledky: await hledejOnline(q, ovladac.signal) });
      } catch (e) {
        if (e.name !== 'AbortError') setOnline({ stav: 'chyba', vysledky: [] });
      }
    }, 450);
    return () => {
      clearTimeout(t);
      ovladac.abort();
    };
  }, [dotaz]);

  if (vlastni) return <VlastniPanel datum={datum} chod={chod} zpet={() => setVlastni(false)} zavrit={zavrit} />;
  if (vybrana) return <MnozstviPanel datum={datum} chod={chod} potravina={vybrana} zpet={() => setVybrana(null)} zavrit={zavrit} />;

  const Radek = ({ p }) => (
    <li>
      <button type="button" class="potravina" onClick={() => setVybrana(p)}>
        <span class="roste">
          <span class="potravina-nazev">{p.nazev}</span>
          <span class="male tlumene">
            {p.znacka ? `${p.znacka} · ` : ''}
            {p.zaklad ? 'orientačně · ' : ''}na 100 g: B {g1(p.b)} · S {g1(p.s)} · T {g1(p.t)}
          </span>
        </span>
        <span class="cisla potravina-kcal">{cislo(p.kcal)} kcal</span>
      </button>
    </li>
  );

  return (
    <Panel nadpis={`${chod.nazev}: přidat jídlo`} zavrit={zavrit}>
      <label class="pole hledani">
        <span class="sr-only">Hledat potravinu</span>
        <Search size={18} aria-hidden="true" />
        <input class="vstup" type="search" value={dotaz} onInput={(e) => setDotaz(e.target.value)} placeholder="Hledej: rohlík, kuřecí prsa, Pilos tvaroh…" autoComplete="off" />
      </label>

      {mistni.length > 0 && (
        <>
          <h3 class="hledani-nadpis">{dotaz.trim() ? 'Moje a základní potraviny' : 'Naposledy jsem jedl'}</h3>
          <ul class="seznam-potravin">
            {mistni.map((p) => (
              <Radek p={p} key={`m-${p.nazev}-${p.znacka || ''}`} />
            ))}
          </ul>
        </>
      )}

      {dotaz.trim().length >= 3 && (
        <>
          <h3 class="hledani-nadpis">
            <Globe size={14} aria-hidden="true" /> Výrobky z databáze Open Food Facts
          </h3>
          {online.stav === 'hledam' && <p class="male tlumene" aria-live="polite">Hledám…</p>}
          {online.stav === 'chyba' && <p class="male chyba">Databáze teď nejde načíst (jsi offline?). Základní potraviny výše fungují i bez internetu.</p>}
          {online.stav === 'hotovo' && online.vysledky.length === 0 && <p class="male tlumene">Nic nenalezeno. Zkus jiné slovo nebo si přidej vlastní potravinu.</p>}
          {online.vysledky.length > 0 && (
            <ul class="seznam-potravin">
              {online.vysledky.map((p) => (
                <Radek p={p} key={`o-${p.off}`} />
              ))}
            </ul>
          )}
        </>
      )}

      {!dotaz.trim() && mistni.length === 0 && <p class="male tlumene">Napiš, co jsi jedl. Hledá se v základních potravinách i v tisících českých výrobků.</p>}

      <button type="button" class="tl cele" style={{ marginTop: 12 }} onClick={() => setVlastni(true)}>
        <PencilLine size={18} /> Vlastní potravina (hodnoty z obalu)
      </button>
    </Panel>
  );
}

function MnozstviPanel({ datum, chod, potravina: p, zpet, zavrit }) {
  const vychozi = p.posledniG || p.ks || 100;
  const [g, setG] = useState(String(vychozi));
  const pole = useRef();
  useEffect(() => pole.current?.select(), []);
  const n = Number(String(g).replace(',', '.'));
  const h = hodnoty({ ...p, g: n > 0 ? n : 0 });
  const pridat = (e) => {
    e.preventDefault();
    if (!(n > 0 && n <= 5000)) return oznam('Zadej množství v gramech');
    pridejPolozku(datum, chod.id, p, n);
    oznam(`${p.nazev} přidáno do: ${chod.nazev.toLowerCase()}`);
    zavrit();
  };
  const rychle = [...new Set([p.ks, 50, 100, 150, 200].filter(Boolean))].slice(0, 5);
  return (
    <Panel nadpis={p.nazev} zavrit={zavrit}>
      <button type="button" class="tl" style={{ marginBottom: 12 }} onClick={zpet}>
        <ChevronLeft size={18} /> Zpět na hledání
      </button>
      <form class="sloupec" onSubmit={pridat}>
        <label class="pole">
          <span>Kolik gramů{p.znacka ? ` (${p.znacka})` : ''}</span>
          <input ref={pole} class="vstup cisla" type="number" inputMode="decimal" min={1} max={5000} step="any" value={g} onInput={(e) => setG(e.target.value)} />
        </label>
        <div class="cipy" role="group" aria-label="Rychlé množství">
          {rychle.map((x) => (
            <button type="button" class="cip" aria-pressed={n === x} onClick={() => setG(String(x))}>
              {x === p.ks ? `1 porce · ${x} g` : `${x} g`}
            </button>
          ))}
        </div>
        <div class="makra cisla" style={{ marginTop: 4 }}>
          <div>
            <span>Energie</span>
            <strong>{cislo(h.kcal)} kcal</strong>
          </div>
          <div>
            <span>Bílkoviny</span>
            <strong>{g1(h.b)} g</strong>
          </div>
          <div>
            <span>Sacharidy</span>
            <strong>{g1(h.s)} g</strong>
          </div>
          <div>
            <span>Tuky</span>
            <strong>{g1(h.t)} g</strong>
          </div>
        </div>
        <button class="tl hlavni" type="submit">
          <Plus size={18} /> Přidat do: {chod.nazev.toLowerCase()}
        </button>
      </form>
    </Panel>
  );
}

function VlastniPanel({ datum, chod, zpet, zavrit }) {
  const [v, setV] = useState({ nazev: '', kcal: '', b: '', s: '', t: '', g: '100' });
  const num = (x) => Number(String(x).replace(',', '.')) || 0;
  const zmen = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const ulozit = (e) => {
    e.preventDefault();
    if (!v.nazev.trim() || !(num(v.kcal) > 0)) return oznam('Vyplň název a kalorie na 100 g');
    const p = { nazev: v.nazev.trim(), kcal: num(v.kcal), b: num(v.b), s: num(v.s), t: num(v.t) };
    ulozVlastni(p);
    pridejPolozku(datum, chod.id, p, num(v.g) || 100);
    oznam(`${p.nazev} uloženo a přidáno`);
    zavrit();
  };
  const Pole = ({ k, popis, ...ostatni }) => (
    <label class="pole">
      <span>{popis}</span>
      <input class="vstup cisla" inputMode="decimal" value={v[k]} onInput={zmen(k)} {...ostatni} />
    </label>
  );
  return (
    <Panel nadpis="Vlastní potravina" zavrit={zavrit}>
      <button type="button" class="tl" style={{ marginBottom: 12 }} onClick={zpet}>
        <ChevronLeft size={18} /> Zpět na hledání
      </button>
      <form class="sloupec" onSubmit={ulozit}>
        <label class="pole">
          <span>Název</span>
          <input class="vstup" value={v.nazev} onInput={zmen('nazev')} placeholder="Třeba Babiččin guláš" />
        </label>
        <p class="napoveda" style={{ margin: 0 }}>
          Hodnoty na 100 g, najdeš je na obalu.
        </p>
        <div class="mrizka-2">
          {Pole({ k: 'kcal', popis: 'Kalorie (kcal)' })}
          {Pole({ k: 'b', popis: 'Bílkoviny (g)' })}
          {Pole({ k: 's', popis: 'Sacharidy (g)' })}
          {Pole({ k: 't', popis: 'Tuky (g)' })}
        </div>
        {Pole({ k: 'g', popis: 'Kolik jsem snědl (g)' })}
        <button class="tl hlavni" type="submit">
          Uložit a přidat
        </button>
      </form>
    </Panel>
  );
}
