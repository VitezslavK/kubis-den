// Každodenní aktivity: nadefinuješ je jednou a každý den je odškrtáváš.
import { useState } from 'preact/hooks';
import { Repeat, Flame, Pencil, ChevronDown, NotebookPen } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { navykyDne, serieNavyku, upravDen, nactiDen, KAT } from '../jadro/model.js';
import { Trenink, AkademieUlohy } from './Detaily.jsx';
import { dnes, posun, minuty, hezkyDen, naHodiny } from '../jadro/datum.js';
import { Zaskrtavatko, Tecka, Panel, RychlePridani, VyberKategorie, Smazat, oznam } from '../komponenty.jsx';
import { useDen, odhadKategorie } from './spolecne.jsx';

const dniText = (n) => (n === 1 ? '1 den' : n < 5 ? `${n} dny` : `${n} dní`);

function SpravaAktivit({ zavrit }) {
  const [navyky, setNavyky] = useKlic('navyky', []);
  const aktivni = navyky.filter((n) => !n.ukonceno && (!n.do || n.do > dnes()));
  const zmen = (nid, zmena) => setNavyky(navyky.map((n) => (n.id === nid ? { ...n, ...zmena } : n)));
  const pridat = (text) => setNavyky([...navyky, { id: id(), nazev: text, kat: odhadKategorie(text), min: 0, od: dnes() }]);
  const prestat = (n) => {
    if (!confirm(`Přestat plnit „${n.nazev}“? Dosavadní historie zůstane ve statistikách.`)) return;
    // Dnes už splněná zůstane dnes vidět, zmizí až od zítřka.
    zmen(n.id, { do: nactiDen(dnes()).navyky?.[n.id] ? posun(dnes(), 1) : dnes(), ukonceno: true });
    oznam(`„${n.nazev}“ už se nebude objevovat`);
  };
  return (
    <Panel nadpis="Každodenní aktivity" zavrit={zavrit}>
      <p class="napoveda" style={{ marginTop: 0 }}>
        Objeví se každý den k odškrtnutí a dají se rozkliknout, abys k nim mohl psát, co jsi udělal. Kategorie Gym přidá zápis tréninku, Akademie úlohy z Claude Akademie.
      </p>
      {aktivni.length > 0 && (
        <ul class="seznam">
          {aktivni.map((n) => (
            <li key={n.id} style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <label class="pole roste" style={{ minWidth: 160 }}>
                <span class="male">Název</span>
                <input class="vstup" value={n.nazev} onChange={(e) => e.target.value.trim() && zmen(n.id, { nazev: e.target.value.trim() })} />
              </label>
              <label class="pole" style={{ width: 96 }}>
                <span class="male">Minut</span>
                <input class="vstup" type="number" inputMode="numeric" min="0" step="5" value={n.min || ''} onChange={(e) => zmen(n.id, { min: Number(e.target.value) || 0 })} />
              </label>
              <div style={{ width: '100%' }}>
                <VyberKategorie hodnota={n.kat} zmena={(kat) => zmen(n.id, { kat })} />
              </div>
              <button type="button" class="tl nebezpecne" onClick={() => prestat(n)}>
                Přestat plnit
              </button>
            </li>
          ))}
        </ul>
      )}
      <RychlePridani zastupny="Třeba: 30 min Claude Akademie" popis="Nová každodenní aktivita" pridat={pridat} />
    </Panel>
  );
}

const podleCasu = (d) => (a, b) => (d.navykyCas?.[a.id] || '99:99').localeCompare(d.navykyCas?.[b.id] || '99:99');

// Posledních 14 dní jako tečky: splněno / nesplněno.
function Historie({ navyk, datum }) {
  const dny = [];
  for (let i = 13; i >= 0; i--) dny.push(posun(datum, -i));
  const platne = dny.filter((x) => (navyk.od || '') <= x);
  const splnene = platne.filter((x) => nactiDen(x).navyky?.[navyk.id]).length;
  return (
    <div class="historie">
      <div class="historie-tecky" role="img" aria-label={`Za posledních 14 dní splněno ${splnene}×`}>
        {dny.map((x) => {
          const pred = (navyk.od || '') > x;
          const ok = nactiDen(x).navyky?.[navyk.id];
          return <span class={pred ? 'pred' : ok ? 'ok' : ''} title={`${hezkyDen(x)}: ${pred ? 'ještě nebyla' : ok ? 'splněno' : 'nesplněno'}`} />;
        })}
      </div>
      <span class="male tlumene cisla">
        14 dní: {splnene}/{platne.length}
      </span>
    </div>
  );
}

function predchoziZapis(nid, datum) {
  for (let i = 1; i <= 60; i++) {
    const x = posun(datum, -i);
    const z = nactiDen(x).zapisy?.[nid];
    if (z?.length) return { datum: x, text: z[z.length - 1].text };
  }
  return null;
}

function Zapisy({ navyk, datum }) {
  const d = nactiDen(datum);
  const zapisy = d.zapisy?.[navyk.id] || [];
  const minule = zapisy.length ? null : predchoziZapis(navyk.id, datum);
  const uloz = (fn) =>
    upravDen(datum, (x) => {
      x.zapisy = { ...(x.zapisy || {}) };
      x.zapisy[navyk.id] = fn(x.zapisy[navyk.id] || []);
    });
  return (
    <div class="zapisy">
      <h4>
        <NotebookPen size={16} aria-hidden="true" /> Zápisy
      </h4>
      {minule && (
        <p class="male tlumene" style={{ margin: '0 0 6px' }}>
          Minule ({hezkyDen(minule.datum).toLowerCase()}): {minule.text}
        </p>
      )}
      {zapisy.length > 0 && (
        <ul class="seznam">
          {zapisy.map((z) => (
            <li key={z.id}>
              <span class="male tlumene cisla" style={{ minWidth: 40 }}>
                {z.kdy}
              </span>
              <span class="roste" style={{ whiteSpace: 'pre-wrap' }}>
                {z.text}
              </span>
              <Smazat popis={`Smazat zápis ${z.text}`} akce={() => uloz((l) => l.filter((q) => q.id !== z.id))} />
            </li>
          ))}
        </ul>
      )}
      <RychlePridani zastupny={`Co jsem dnes udělal: ${navyk.nazev}…`} popis={`Nový zápis: ${navyk.nazev}`} pridat={(text) => uloz((l) => [...l, { id: id(), text, kdy: naHodiny(Date.now()) }])} />
    </div>
  );
}

function Aktivita({ navyk: n, datum, splneno, zmen, kdy }) {
  const [otevreno, setOtevreno] = useState(false);
  const d = nactiDen(datum);
  const serie = serieNavyku(n.id, datum);
  const pocetZapisu = (d.zapisy?.[n.id] || []).length + (n.kat === 'gym' ? d.trenink?.cviky?.length || 0 : 0);
  return (
    <li class={`aktivita ${otevreno ? 'otevrena' : ''}`}>
      <div class="aktivita-radek">
        <Zaskrtavatko hotovo={splneno} zmena={(h) => zmen(n.id, h)} popis={`Splněno: ${n.nazev}`} />
        <button type="button" class="aktivita-hlava" aria-expanded={otevreno} onClick={() => setOtevreno(!otevreno)}>
          <span class="roste">
            <span class={splneno ? 'preskrtnute' : ''} style={{ fontWeight: 650, display: 'block' }}>
              {n.nazev}
            </span>
            <span class="male tlumene radek cisla" style={{ gap: 6 }}>
              {kdy && <strong>{kdy}</strong>}
              <Tecka kat={n.kat} />
              {KAT[n.kat]?.nazev}
              {n.min ? ` · ${minuty(n.min)}` : ''}
              {serie > 0 && (
                <span class="radek" style={{ gap: 3, color: 'var(--primarni)', fontWeight: 650 }}>
                  · <Flame size={14} aria-hidden="true" /> {dniText(serie)}
                </span>
              )}
              {pocetZapisu > 0 && <span>· {pocetZapisu} zápis{pocetZapisu === 1 ? '' : pocetZapisu < 5 ? 'y' : 'ů'}</span>}
            </span>
          </span>
          <ChevronDown size={20} aria-hidden="true" class="sipka" />
        </button>
      </div>
      {otevreno && (
        <div class="aktivita-detail">
          <Historie navyk={n} datum={datum} />
          {n.kat === 'gym' && <Trenink datum={datum} />}
          {n.kat === 'akademie' && <AkademieUlohy />}
          <Zapisy navyk={n} datum={datum} />
        </div>
      )}
    </li>
  );
}

export function KazdodenniAktivity({ datum }) {
  useKlic('navyky', []);
  const d = useDen(datum);
  const [sprava, setSprava] = useState(false);
  const navyky = navykyDne(datum).sort(podleCasu(d));
  const hotovo = navyky.filter((n) => d.navyky?.[n.id]).length;
  const zmen = (nid, h) =>
    upravDen(datum, (x) => {
      x.navyky = { ...(x.navyky || {}) };
      if (h) x.navyky[nid] = true;
      else delete x.navyky[nid];
    });

  return (
    <section class="karta" aria-labelledby="navyky-nadpis">
      <div class="karta-hlava">
        <h2 id="navyky-nadpis">
          <Repeat size={20} aria-hidden="true" /> Každý den
        </h2>
        <button type="button" class="tl" onClick={() => setSprava(true)}>
          <Pencil size={16} aria-hidden="true" /> {navyky.length ? 'Upravit' : 'Přidat'}
        </button>
      </div>
      {navyky.length === 0 ? (
        <p class="male" style={{ margin: 0 }}>
          Stálé věci, které děláš každý den: práce, škola, gym, Claude Akademie… Nadefinuješ je jednou, každý den je tu odškrtneš a po rozkliknutí si k nim zapíšeš, co jsi udělal.
        </p>
      ) : (
        <>
          <div class="sloupec" style={{ gap: 6, marginBottom: 4 }}>
            <div class="ukazatel" role="progressbar" aria-valuenow={hotovo} aria-valuemin={0} aria-valuemax={navyky.length} aria-label="Splněno z každodenních aktivit">
              <div style={{ width: `${(hotovo / navyky.length) * 100}%`, background: hotovo === navyky.length ? 'var(--akcent)' : undefined }} />
            </div>
            <span class="male tlumene">{hotovo === navyky.length ? 'Všechno splněno' : `Splněno ${hotovo} z ${navyky.length} · klepni na aktivitu a rozbalíš ji`}</span>
          </div>
          <ul class="seznam aktivity">
            {navyky.map((n) => (
              <Aktivita key={n.id} navyk={n} datum={datum} splneno={!!d.navyky?.[n.id]} zmen={zmen} kdy={d.navykyCas?.[n.id]} />
            ))}
          </ul>
        </>
      )}
      {sprava && <SpravaAktivit zavrit={() => setSprava(false)} />}
    </section>
  );
}
