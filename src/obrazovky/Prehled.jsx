// Přehled: jak se daří ve všem, co aplikace sleduje. Grafy po dnech za 7, 30 nebo 90 dní.
// Barvy grafů (--graf-1 … --graf-4) jsou ověřené validátorem palety pro tmavé pozadí
// (barvoslepost, kontrast); pořadí je pevné: první řada vždy --graf-1, druhá --graf-2.
import { useState } from 'preact/hooks';
import { Repeat, ListChecks, Utensils, Smartphone, Dumbbell, TrainFront, Laptop, Flame, TrendingUp, TrendingDown } from 'lucide-preact';
import { useKlice } from '../jadro/uloziste.js';
import { rada, souhrn, podleAktivit, aplikaceZaObdobi, predchozi } from '../jadro/prehled.js';
import { cil, CHODY } from '../jadro/jidlo.js';
import { nazevDne, hezkyDen, minuty } from '../jadro/datum.js';

const cislo = (x) => Math.round(x).toLocaleString('cs-CZ');
const kratce = (d) => `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`;

function Zmena({ ted, predtim, mensiJeLepsi = false, jednotka = ' %' }) {
  if (ted == null || predtim == null) return null;
  const r = Math.round(ted - predtim);
  if (!r) return <div class="zmena">stejně jako předtím</div>;
  const lepsi = mensiJeLepsi ? r < 0 : r > 0;
  const Ikona = r > 0 ? TrendingUp : TrendingDown;
  return (
    <div class={`zmena ${lepsi ? 'dobre' : 'spatne'}`}>
      <Ikona size={14} aria-hidden="true" /> {r > 0 ? '+' : ''}
      {cislo(r)}
      {jednotka} oproti předtím
    </div>
  );
}

// Sloupcový graf po dnech. serie = [{ klic, nazev, barva }] se skládají na sebe.
// zbytek = klíč hodnoty, která se doplní šedě do celku (třeba nesplněné úkoly).
function GrafDnu({ id, nadpis, Ikona, r, serie, zbytek, cilHodnota, format = cislo, popis, prazdne, jednotka = '' }) {
  const [vybrany, setVybrany] = useState(null);
  const celek = (x) => serie.reduce((a, s) => a + (x[s.klic] || 0), 0) + (zbytek ? x[zbytek] || 0 : 0);
  const max = Math.max(1, cilHodnota || 0, ...r.map(celek)) * 1.08;
  const nic = r.every((x) => !celek(x));
  const info = vybrany !== null ? r[vybrany] : null;
  const popisOsy = (x, i) => {
    if (r.length <= 7) return nazevDne(x.d).slice(0, 2);
    const krok = r.length <= 31 ? 5 : 15;
    return (r.length - 1 - i) % krok === 0 ? kratce(x.d) : '';
  };
  return (
    <section class="karta" aria-labelledby={id}>
      <div class="karta-hlava">
        <h2 id={id}>
          <Ikona size={20} aria-hidden="true" /> {nadpis}
        </h2>
      </div>
      {(serie.length > 1 || zbytek || cilHodnota) && (
        <div class="legenda" style={{ marginTop: 0, marginBottom: 10 }}>
          {serie.map((s) => (
            <span>
              <span class="znacka" style={{ background: s.barva }} /> {s.nazev}
            </span>
          ))}
          {zbytek && (
            <span>
              <span class="znacka" style={{ background: 'var(--graf-zbytek)' }} /> {zbytek === 'zbyvaUkolu' ? 'nesplněno' : 'zbývá'}
            </span>
          )}
          {cilHodnota && (
            <span>
              <span class="znacka cara" /> cíl {format(cilHodnota)}
              {jednotka}
            </span>
          )}
        </div>
      )}
      {nic ? (
        <p class="prazdne">{prazdne}</p>
      ) : (
        <>
          <div class="g-graf" style={{ '--sloupcu': r.length, '--mezera': r.length > 31 ? '1px' : '3px', gridTemplateColumns: `repeat(${r.length}, minmax(0, 1fr))` }} onMouseLeave={() => setVybrany(null)}>
            <span class="g-max male tlumene cisla" aria-hidden="true">
              {format(max / 1.08)}
              {jednotka}
            </span>
            {cilHodnota ? <span class="g-cil" style={{ bottom: `${(cilHodnota / max) * 100}%` }} aria-hidden="true" /> : null}
            {r.map((x, i) => (
              <button
                type="button"
                class={`g-den ${vybrany === i ? 'vybrany' : ''}`}
                aria-label={`${hezkyDen(x.d)}: ${popis(x)}`}
                onMouseEnter={() => setVybrany(i)}
                onFocus={() => setVybrany(i)}
                onClick={() => setVybrany(i)}
              >
                <span class="g-stoh" style={{ height: `${(celek(x) / max) * 100}%` }}>
                  {zbytek && x[zbytek] > 0 && <span style={{ flexGrow: x[zbytek], background: 'var(--graf-zbytek)' }} />}
                  {[...serie].reverse().map((s) => (x[s.klic] > 0 ? <span style={{ flexGrow: x[s.klic], background: s.barva }} /> : null))}
                </span>
              </button>
            ))}
          </div>
          <div class="osa" aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${r.length}, minmax(0, 1fr))`, gap: r.length > 31 ? '1px' : '3px' }}>
            {r.map((x, i) => (
              <span>{popisOsy(x, i)}</span>
            ))}
          </div>
          <div class="graf-info" aria-live="polite">
            {info ? (
              <>
                <strong>{hezkyDen(info.d)}</strong>
                <span>{popis(info)}</span>
              </>
            ) : (
              <span class="tlumene">Najeď nebo klepni na den pro podrobnosti.</span>
            )}
          </div>
          <details style={{ marginTop: 8 }}>
            <summary class="male" style={{ cursor: 'pointer', minHeight: 32 }}>
              Zobrazit jako tabulku
            </summary>
            <table class="serie male">
              <thead>
                <tr>
                  <th scope="col">Den</th>
                  <th scope="col">Hodnota</th>
                </tr>
              </thead>
              <tbody>
                {[...r].reverse().map((x) => (
                  <tr>
                    <th scope="row">{hezkyDen(x.d)}</th>
                    <td>{popis(x)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}

// Vodorovné pruhy: [{ nazev, hodnota, max, text, barva? }]
function Pruhy({ polozky }) {
  return (
    <ul class="pruhy-h">
      {polozky.map((p) => (
        <li>
          <div class="radek mezera male">
            <span style={{ fontWeight: 650 }}>{p.nazev}</span>
            <span class="cisla tlumene">{p.text}</span>
          </div>
          <div class="pruh-h" aria-hidden="true">
            <span style={{ width: `${p.max && p.hodnota ? Math.max(1.5, (p.hodnota / p.max) * 100) : 0}%`, background: p.barva || 'var(--graf-1)' }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Aktivity({ r }) {
  const akt = podleAktivit(r);
  const ukaz = r.slice(-30);
  return (
    <section class="karta" aria-labelledby="pr-akt">
      <div class="karta-hlava">
        <h2 id="pr-akt">
          <Flame size={20} aria-hidden="true" /> Jednotlivé aktivity
        </h2>
      </div>
      {akt.length === 0 ? (
        <p class="prazdne">Až si v Dnes nastavíš každodenní aktivity, uvidíš tu, jak se daří každé zvlášť.</p>
      ) : (
        <div class="sloupec" style={{ gap: 16 }}>
          {akt.map((a) => (
            <div>
              <div class="radek mezera male">
                <span style={{ fontWeight: 700 }}>{a.nazev}</span>
                <span class="cisla tlumene">
                  {a.hotovo}/{a.dni} · {a.procento} %
                </span>
              </div>
              <div class="pruh-h" aria-hidden="true">
                <span style={{ width: `${a.procento ? Math.max(1.5, a.procento) : 0}%` }} />
              </div>
              <div class="historie-tecky siroke" role="img" aria-label={`${a.nazev}: posledních ${ukaz.length} dní`} style={{ marginTop: 6, '--n': ukaz.length }}>
                {ukaz.map((x) => {
                  const n = x.navyky.find((q) => q.id === a.id);
                  return <span class={!n ? 'pred' : n.splneno ? 'ok' : ''} title={`${hezkyDen(x.d)}: ${!n ? 'neplatila' : n.splneno ? 'splněno' : 'nesplněno'}`} />;
                })}
              </div>
              <div class="male tlumene" style={{ marginTop: 4 }}>
                Teď {a.serie} {a.serie === 1 ? 'den' : a.serie > 1 && a.serie < 5 ? 'dny' : 'dní'} v řadě · nejdelší série v období {a.nejdelsi}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const DELKY = [7, 30, 90];

export function Prehled() {
  useKlice(['navyky', 'hlidac:telefon', 'hlidac:mac', 'nastaveni', 'rozvrh']);
  const [delka, setDelka] = useState(7);
  const r = rada(delka);
  useKlice(r.map((x) => `den:${x.d}`));
  const s = souhrn(r);
  const p = souhrn(predchozi(delka));
  const kcalCil = cil();
  const g = r.map((x) => ({ ...x, zbyvaNavyku: x.navykyCelkem - x.navykyHotovo, zbyvaUkolu: x.ukolu - x.ukoluHotovo }));
  const apps = aplikaceZaObdobi(r);
  const obdobi = delka === 7 ? 'týden' : `${delka} dní`;

  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Jak se mi daří</div>
          <h1>Přehled</h1>
        </div>
      </header>

      <div class="cipy" role="group" aria-label="Období" style={{ marginBottom: 16 }}>
        {DELKY.map((d) => (
          <button type="button" class="cip" aria-pressed={delka === d} onClick={() => setDelka(d)}>
            {d === 7 ? 'Týden' : `${d} dní`}
          </button>
        ))}
      </div>

      <div class="dlazdice souhrn">
        <div>
          <div class="popisek">Každodenní aktivity</div>
          <div class="hodnota">{s.navyky == null ? '–' : `${s.navyky} %`}</div>
          <Zmena ted={s.navyky} predtim={p.navyky} />
        </div>
        <div>
          <div class="popisek">Úkoly dne</div>
          <div class="hodnota">{s.ukoly == null ? '–' : `${s.ukoly} %`}</div>
          <Zmena ted={s.ukoly} predtim={p.ukoly} />
        </div>
        <div>
          <div class="popisek">Dny se 4 jídly</div>
          <div class="hodnota">
            {s.dny4Jidla}/{s.dni}
          </div>
          <Zmena ted={s.dny4Jidla} predtim={p.dny4Jidla} jednotka=" dní" />
        </div>
        <div>
          <div class="popisek">Průměr kcal</div>
          <div class="hodnota">{s.prumerKcal == null ? '–' : cislo(s.prumerKcal)}</div>
          {s.prumerKcal != null && <div class="zmena">cíl {cislo(kcalCil)}</div>}
        </div>
        <div>
          <div class="popisek">YouTube + Instagram</div>
          <div class="hodnota">{s.socialniPrumer == null ? '–' : minuty(s.socialniPrumer)}</div>
          {s.socialniPrumer != null && <div class="zmena">průměrně za den</div>}
          <Zmena ted={s.socialniPrumer} predtim={p.socialniPrumer} mensiJeLepsi jednotka=" min" />
        </div>
        <div>
          <div class="popisek">Tréninky</div>
          <div class="hodnota">{s.treninku}×</div>
          <Zmena ted={s.treninku} predtim={p.treninku} jednotka="×" />
        </div>
      </div>

      <GrafDnu
        id="pr-navyky"
        nadpis="Každodenní aktivity po dnech"
        Ikona={Repeat}
        r={g}
        serie={[{ klic: 'navykyHotovo', nazev: 'splněno', barva: 'var(--graf-1)' }]}
        zbytek="zbyvaNavyku"
        popis={(x) => (x.navykyCelkem ? `splněno ${x.navykyHotovo} z ${x.navykyCelkem}` : 'žádné aktivity')}
        prazdne="Za tohle období zatím žádné každodenní aktivity."
      />

      <Aktivity r={r} />

      <GrafDnu
        id="pr-ukoly"
        nadpis="Úkoly v Můj den"
        Ikona={ListChecks}
        r={g}
        serie={[{ klic: 'ukoluHotovo', nazev: 'hotovo', barva: 'var(--graf-1)' }]}
        zbytek="zbyvaUkolu"
        popis={(x) => (x.ukolu ? `hotovo ${x.ukoluHotovo} z ${x.ukolu}` : 'žádné úkoly')}
        prazdne="Za tohle období žádné úkoly. Piš si je do bloků v Můj den."
      />

      <GrafDnu
        id="pr-kcal"
        nadpis="Kalorie po dnech"
        Ikona={Utensils}
        r={r}
        serie={[{ klic: 'kcal', nazev: 'kcal', barva: 'var(--graf-1)' }]}
        cilHodnota={kcalCil}
        jednotka=" kcal"
        popis={(x) => `${cislo(x.kcal)} kcal · ${x.jidel} ze ${CHODY.length} jídel${x.zapsanoJidlo ? ` · B ${cislo(x.b)} g, S ${cislo(x.s)} g, T ${cislo(x.t)} g` : ''}`}
        prazdne="Za tohle období žádné zapsané jídlo."
      />

      <section class="karta" aria-labelledby="pr-jidla">
        <div class="karta-hlava">
          <h2 id="pr-jidla">
            <Utensils size={20} aria-hidden="true" /> Jídla a živiny
          </h2>
        </div>
        <Pruhy
          polozky={[
            { nazev: 'Dny se všemi 4 jídly', hodnota: s.dny4Jidla, max: s.dni, text: `${s.dny4Jidla} z ${s.dni}` },
            { nazev: 'Průměrně jídel za den', hodnota: s.prumerJidel, max: CHODY.length, text: `${s.prumerJidel.toFixed(1).replace('.', ',')} ze 4` },
            { nazev: 'Dny v cíli kalorií (±10 %)', hodnota: s.dnyVCili, max: s.dnySJidlem || 1, text: `${s.dnyVCili} z ${s.dnySJidlem} se zapsaným jídlem` },
          ]}
        />
        {s.prumerKcal != null && (
          <div class="makra cisla">
            <div>
              <span>Bílkoviny Ø</span>
              <strong>{cislo(s.prumerB)} g</strong>
            </div>
            <div>
              <span>Sacharidy Ø</span>
              <strong>{cislo(s.prumerS)} g</strong>
            </div>
            <div>
              <span>Tuky Ø</span>
              <strong>{cislo(s.prumerT)} g</strong>
            </div>
          </div>
        )}
      </section>

      <GrafDnu
        id="pr-soc"
        nadpis="YouTube a Instagram"
        Ikona={Smartphone}
        r={r}
        serie={[
          { klic: 'youtube', nazev: 'YouTube', barva: 'var(--graf-1)' },
          { klic: 'instagram', nazev: 'Instagram', barva: 'var(--graf-2)' },
        ]}
        format={(x) => minuty(x)}
        popis={(x) => (x.socData ? `YouTube ${minuty(x.youtube)}, Instagram ${minuty(x.instagram)}${x.reelsNe ? `, reelsky odmítnuty ${x.reelsNe}×` : ''}` : 'bez dat z hlídače')}
        prazdne="Z hlídače zatím nepřišla žádná data. Nastav ho v Nastavení → Hlídač."
      />

      <GrafDnu
        id="pr-gym"
        nadpis="Gym: zvednuto po dnech"
        Ikona={Dumbbell}
        r={r}
        serie={[{ klic: 'objem', nazev: 'kg × opakování', barva: 'var(--graf-1)' }]}
        jednotka=" kg"
        popis={(x) => (x.cviku ? `${x.cviku} cviků, ${x.serii} sérií, celkem ${cislo(x.objem)} kg` : 'bez tréninku')}
        prazdne="Za tohle období žádný trénink. Zapisuje se v aktivitě s kategorií Gym."
      />

      <section class="karta" aria-labelledby="pr-ostatni">
        <div class="karta-hlava">
          <h2 id="pr-ostatni">
            <TrainFront size={20} aria-hidden="true" /> Vlak, zápisy a reelsky
          </h2>
        </div>
        <Pruhy
          polozky={[
            { nazev: 'Vlak: něco jsem stihl', hodnota: s.vlakProduktivne, max: Math.max(1, s.vlakProduktivne + s.vlakKamaradi), text: `${s.vlakProduktivne}×` },
            { nazev: 'Vlak: s kámoši', hodnota: s.vlakKamaradi, max: Math.max(1, s.vlakProduktivne + s.vlakKamaradi), text: `${s.vlakKamaradi}×`, barva: 'var(--graf-2)' },
            { nazev: 'Zápisy k aktivitám', hodnota: s.zapisu, max: Math.max(1, s.zapisu, p.zapisu), text: `${s.zapisu} (předtím ${p.zapisu})` },
            { nazev: 'Odolal jsem reelskám', hodnota: s.reelsNe, max: Math.max(1, s.reelsNe, p.reelsNe), text: `${s.reelsNe}× (předtím ${p.reelsNe}×)` },
          ]}
        />
      </section>

      {apps.length > 0 && (
        <section class="karta" aria-labelledby="pr-mac">
          <div class="karta-hlava">
            <h2 id="pr-mac">
              <Laptop size={20} aria-hidden="true" /> Na Macu za {obdobi}
            </h2>
          </div>
          <Pruhy polozky={apps.map(([k, m]) => ({ nazev: k.replace(/^web: /, 'Safari · '), hodnota: m, max: apps[0][1], text: minuty(m) }))} />
        </section>
      )}
    </>
  );
}
