import { useState } from 'preact/hooks';
import { ChevronLeft, ChevronRight, Smartphone, Settings } from 'lucide-preact';
import { useKlic } from '../jadro/uloziste.js';
import { dnes, zitra, posun, hezkyDen, dlouhyDen, minuty } from '../jadro/datum.js';
import { KazdodenniAktivity } from './Aktivity.jsx';
import { Jidlo } from './Jidlo.jsx';
import { Plany } from './Plany.jsx';
import { MujDen } from './Rozvrh.jsx';
import { socialniDne } from '../jadro/model.js';

function pozdrav() {
  const h = new Date().getHours();
  if (h < 5) return 'Už bys měl spát';
  if (h < 10) return 'Dobré ráno';
  if (h < 18) return 'Ahoj';
  return 'Dobrý večer';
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

export function Dnes() {
  const [datum, setDatum] = useState(dnes());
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
          <a class="tl ikona" href="#/nastaveni" aria-label="Nastavení a Hlídač" title="Nastavení a Hlídač">
            <Settings size={20} />
          </a>
        </div>
      </header>

      {!jeDnes && (
        <button type="button" class="tl cele" style={{ marginBottom: 16 }} onClick={() => setDatum(dnes())}>
          Zpět na dnešek
        </button>
      )}

      <Plany />
      <MujDen datum={datum} jeDnes={jeDnes} />
      <KazdodenniAktivity datum={datum} />
      <Jidlo datum={datum} />
      <SocialniSite datum={datum} />
    </>
  );
}
