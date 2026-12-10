// Každodenní aktivity: nadefinuješ je jednou a každý den je odškrtáváš.
import { useState } from 'preact/hooks';
import { Repeat, Flame, Play, Pencil } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { navykyDne, serieNavyku, upravDen, nactiDen, KAT } from '../jadro/model.js';
import { dnes, posun, minuty } from '../jadro/datum.js';
import { Zaskrtavatko, Tecka, Panel, RychlePridani, VyberKategorie, oznam } from '../komponenty.jsx';
import { useDen, odhadKategorie, spustCasovac } from './spolecne.jsx';

const dniText = (n) => (n === 1 ? '1 den' : n < 5 ? `${n} dny` : `${n} dní`);

function SpravaAktivit({ zavrit }) {
  const [navyky, setNavyky] = useKlic('navyky', []);
  const aktivni = navyky.filter((n) => !n.ukonceno && (!n.do || n.do > dnes()));
  const zmen = (nid, zmena) => setNavyky(navyky.map((n) => (n.id === nid ? { ...n, ...zmena } : n)));
  const pridat = (text) => setNavyky([...navyky, { id: id(), nazev: text, kat: odhadKategorie(text), min: 0, od: dnes() }]);
  const prestat = (n) => {
    if (!confirm(`Přestat plnit „${n.nazev}“? Dosavadní historie zůstane ve statistikách.`)) return;
    // Dnes už splněná zůstane dnes vidět i s body, zmizí až od zítřka.
    zmen(n.id, { do: nactiDen(dnes()).navyky?.[n.id] ? posun(dnes(), 1) : dnes(), ukonceno: true });
    oznam(`„${n.nazev}“ už se nebude objevovat`);
  };
  return (
    <Panel nadpis="Každodenní aktivity" zavrit={zavrit}>
      <p class="napoveda" style={{ marginTop: 0 }}>
        Objeví se každý den k odškrtnutí. Za každou splněnou máš 5 bodů, za všechny najednou 10 navíc.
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

// planovani = večerní plánování: místo odškrtávání se každé aktivitě nastaví čas.
export function KazdodenniAktivity({ datum, jeDnes, planovani = false }) {
  useKlic('navyky', []);
  const d = useDen(datum);
  const [sprava, setSprava] = useState(false);
  const navyky = navykyDne(datum).sort(podleCasu(d));
  const nastavCas = (nid, cas) =>
    upravDen(datum, (x) => {
      x.navykyCas = { ...(x.navykyCas || {}) };
      if (cas) x.navykyCas[nid] = cas;
      else delete x.navykyCas[nid];
    });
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
          Aktivity, které chceš plnit každý den: Claude Akademie, gym, čtení, práce na webu. Nadefinuješ je jednou a každý den si je tu odškrtneš.
        </p>
      ) : planovani ? (
        <>
          <p class="napoveda" style={{ marginTop: 0 }}>
            Objeví se samy. Naplánuj si, kdy je uděláš{navyky.some((n) => n.min) ? `, dohromady zaberou ${minuty(navyky.reduce((a, n) => a + (n.min || 0), 0))}` : ''}.
          </p>
          <ul class="seznam">
            {navyky.map((n) => (
              <li key={n.id}>
                <div class="roste">
                  <div style={{ fontWeight: 600 }}>{n.nazev}</div>
                  <div class="male tlumene radek cisla" style={{ gap: 6 }}>
                    <Tecka kat={n.kat} />
                    {KAT[n.kat]?.nazev}
                    {n.min ? ` · ${minuty(n.min)}` : ''}
                  </div>
                </div>
                <label class="pole" style={{ width: 120 }}>
                  <span class="sr-only">Kdy: {n.nazev}</span>
                  <input class="vstup cisla" type="time" value={d.navykyCas?.[n.id] || ''} onChange={(e) => nastavCas(n.id, e.target.value)} aria-label={`Kdy: ${n.nazev}`} />
                </label>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <div class="sloupec" style={{ gap: 6, marginBottom: 4 }}>
            <div class="ukazatel" role="progressbar" aria-valuenow={hotovo} aria-valuemin={0} aria-valuemax={navyky.length} aria-label="Splněno z každodenních aktivit">
              <div style={{ width: `${(hotovo / navyky.length) * 100}%`, background: hotovo === navyky.length ? 'var(--akcent)' : undefined }} />
            </div>
            <span class="male tlumene">
              {hotovo === navyky.length ? 'Všechno splněno' : `Splněno ${hotovo} z ${navyky.length}`}
            </span>
          </div>
          <ul class="seznam">
            {navyky.map((n) => {
              const splneno = !!d.navyky?.[n.id];
              const serie = serieNavyku(n.id, datum);
              const kdy = d.navykyCas?.[n.id];
              return (
                <li key={n.id}>
                  <Zaskrtavatko hotovo={splneno} zmena={(h) => zmen(n.id, h)} popis={`Splněno: ${n.nazev}`} />
                  <div class="roste">
                    <div class={splneno ? 'preskrtnute' : ''} style={{ fontWeight: 600 }}>
                      {n.nazev}
                    </div>
                    <div class="male tlumene radek cisla" style={{ gap: 6 }}>
                      {kdy && <strong>{kdy}</strong>}
                      <Tecka kat={n.kat} />
                      {KAT[n.kat]?.nazev}
                      {n.min ? ` · ${minuty(n.min)}` : ''}
                      {serie > 0 && (
                        <span class="radek" style={{ gap: 3, color: 'var(--primarni)', fontWeight: 650 }}>
                          · <Flame size={14} aria-hidden="true" /> {dniText(serie)} v řadě
                        </span>
                      )}
                    </div>
                  </div>
                  {jeDnes && !splneno && (
                    <button type="button" class="tl ikona" aria-label={`Začít měřit: ${n.nazev}`} title="Začít měřit" onClick={() => spustCasovac({ kat: n.kat, popis: n.nazev })}>
                      <Play size={18} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {sprava && <SpravaAktivit zavrit={() => setSprava(false)} />}
    </section>
  );
}
