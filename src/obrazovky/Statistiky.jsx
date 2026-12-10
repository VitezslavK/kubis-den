import { useState } from 'preact/hooks';
import { ArrowUp, ArrowDown, Minus, Sparkles, FolderKanban, Tags, Lightbulb, Laptop, Smartphone, Repeat, Flame } from 'lucide-preact';
import { useKlic, useKlice } from '../jadro/uloziste.js';
import { klicDne } from '../jadro/model.js';
import { minuty, hezkyDen, nazevDne, dnes } from '../jadro/datum.js';
import { souhrn, obdobi, textProClauda, socialniPoTydnech } from '../jadro/statistiky.js';
import { maKlic, rozbor } from '../jadro/claude.js';
import { Tecka } from '../komponenty.jsx';

// Šipka změny proti minulému období. U „ztraceného času“ je pokles dobrá zpráva.
function Zmena({ ted, predtim, mensiJeLepsi = false, jednotka = 'min' }) {
  if (!predtim && !ted) return null;
  const rozdil = ted - predtim;
  const nic = Math.abs(rozdil) < (jednotka === 'min' ? 5 : jednotka === '%' ? 3 : 1);
  const dobre = nic ? null : mensiJeLepsi ? rozdil < 0 : rozdil > 0;
  const Ikona = nic ? Minus : rozdil > 0 ? ArrowUp : ArrowDown;
  const velikost = jednotka === 'min' ? minuty(Math.abs(rozdil)) : `${Math.abs(Math.round(rozdil))} ${jednotka === '%' ? '%' : 'b'}`;
  const text = nic ? 'stejně jako minule' : `o ${velikost} ${rozdil > 0 ? 'víc' : 'míň'} než minule`;
  return (
    <div class={`zmena ${dobre === true ? 'dobre' : dobre === false ? 'spatne' : ''}`}>
      <Ikona size={14} aria-hidden="true" /> {text}
    </div>
  );
}

function Dlazdice({ s, p }) {
  return (
    <div class="dlazdice">
      <div>
        <div class="popisek">Produktivně za den</div>
        <div class="hodnota">{minuty(s.prumerProduktivni)}</div>
        <Zmena ted={s.prumerProduktivni} predtim={p.prumerProduktivni} />
      </div>
      <div>
        <div class="popisek">Ztracený čas za den</div>
        <div class="hodnota">{minuty(s.prumerZtraceno)}</div>
        <Zmena ted={s.prumerZtraceno} predtim={p.prumerZtraceno} mensiJeLepsi />
      </div>
      <div>
        <div class="popisek">Splněno z plánu</div>
        <div class="hodnota">{s.splneno === null ? '–' : `${Math.round(s.splneno * 100)} %`}</div>
        <div class="popisek cisla">
          {s.hotovo} z {s.planu} úkolů
        </div>
      </div>
      {s.navykyPodil !== null && (
        <div>
          <div class="popisek">Každodenní aktivity</div>
          <div class="hodnota">{Math.round(s.navykyPodil * 100)} %</div>
          {p.navykyPodil !== null ? (
            <Zmena ted={s.navykyPodil * 100} predtim={p.navykyPodil * 100} jednotka="%" />
          ) : (
            <div class="popisek cisla">
              {s.navykySplneno} z {s.navykyDni} splněno
            </div>
          )}
        </div>
      )}
      <div>
        <div class="popisek">Body</div>
        <div class="hodnota">{s.body}</div>
        <Zmena ted={s.body} predtim={p.body} jednotka="b" />
      </div>
      <div>
        <div class="popisek">Večerní plánování</div>
        <div class="hodnota">
          {s.vecernichPlanu}× <span class="popisek">z {s.dni}</span>
        </div>
      </div>
      <div>
        <div class="popisek">Tréninky · deník</div>
        <div class="hodnota">
          {s.treninku}× · {s.deniku}×
        </div>
        {s.nalada && <div class="popisek">nálada průměrně {s.nalada.toFixed(1).replace('.', ',')} z 5</div>}
      </div>
    </div>
  );
}

// Zrcadlový sloupcový graf: produktivní čas nahoru, ztracený dolů, jedna osa minut.
function GrafDnu({ rada, delka }) {
  const [vybrany, setVybrany] = useState(null);
  const maxNahoru = Math.max(60, ...rada.map((x) => x.produktivni));
  const maxDolu = Math.max(30, ...rada.map((x) => x.ztraceno));
  const celkem = maxNahoru + maxDolu;
  const vyskaNahoru = (maxNahoru / celkem) * 100;
  const prazdne = rada.every((x) => !x.produktivni && !x.ztraceno);
  const info = vybrany !== null ? rada[vybrany] : null;
  const sNavyky = rada.some((x) => x.navyky.length);
  const popisOsy = (x, i) => (delka <= 7 ? nazevDne(x.d).slice(0, 2) : i % 5 === 0 || i === rada.length - 1 ? x.d.slice(8).replace(/^0/, '') + '.' : '');

  return (
    <section class="karta" aria-labelledby="graf-nadpis">
      <div class="karta-hlava">
        <h2 id="graf-nadpis">Produktivně a ztracený čas po dnech</h2>
      </div>
      <div class="legenda" style={{ marginTop: 0, marginBottom: 12 }}>
        <span>
          <span class="znacka" style={{ background: 'var(--graf-produktivni)' }} /> Produktivně (nahoru)
        </span>
        <span>
          <span class="znacka" style={{ background: 'var(--graf-ztraceno)' }} /> Ztraceno: flákání, YouTube, Instagram (dolů)
        </span>
      </div>
      {prazdne ? (
        <p class="prazdne">Za tohle období zatím nic není. Zapisuj čas v „Teď dělám“ a data z hlídačů se přidají sama.</p>
      ) : (
        <>
          <div class="zrcadlo" style={{ '--sloupcu': rada.length, '--nula': `${vyskaNahoru}%` }} onMouseLeave={() => setVybrany(null)}>
            {rada.map((x, i) => (
              <button
                type="button"
                class={`zrcadlo-den ${vybrany === i ? 'vybrany' : ''}`}
                aria-label={`${hezkyDen(x.d)}: produktivně ${minuty(x.produktivni)}, ztraceno ${minuty(x.ztraceno)}`}
                onMouseEnter={() => setVybrany(i)}
                onFocus={() => setVybrany(i)}
                onClick={() => setVybrany(i)}
              >
                <span class="zrcadlo-nahoru" style={{ height: `${vyskaNahoru}%` }}>
                  {x.produktivni > 0 && <span style={{ height: `${(x.produktivni / maxNahoru) * 100}%`, background: 'var(--graf-produktivni)' }} />}
                </span>
                <span class="zrcadlo-dolu" style={{ height: `${100 - vyskaNahoru}%` }}>
                  {x.ztraceno > 0 && <span style={{ height: `${(x.ztraceno / maxDolu) * 100}%`, background: 'var(--graf-ztraceno)' }} />}
                </span>
              </button>
            ))}
          </div>
          <div class="osa" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${rada.length}, 1fr)`, display: 'grid' }}>
            {rada.map((x, i) => (
              <span>{popisOsy(x, i)}</span>
            ))}
          </div>
          <div class="graf-info" aria-live="polite">
            {info ? (
              <>
                <strong>{hezkyDen(info.d)}</strong>
                <span>
                  <span class="znacka" style={{ background: 'var(--graf-produktivni)' }} /> produktivně {minuty(info.produktivni)}
                </span>
                <span>
                  <span class="znacka" style={{ background: 'var(--graf-ztraceno)' }} /> ztraceno {minuty(info.ztraceno)}
                  {info.socialni > 0 && ` (YouTube a Instagram ${minuty(info.socialni)})`}
                </span>
                {info.planu > 0 && (
                  <span>
                    plán {info.hotovo} z {info.planu}
                  </span>
                )}
                {info.navyky.length > 0 && (
                  <span>
                    každodenní {info.navyky.filter((n) => n.splneno).length} z {info.navyky.length}
                  </span>
                )}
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
                  <th scope="col">Produktivně</th>
                  <th scope="col">Ztraceno</th>
                  <th scope="col">Plán</th>
                  {sNavyky && <th scope="col">Každodenní</th>}
                </tr>
              </thead>
              <tbody>
                {rada.map((x) => (
                  <tr>
                    <th scope="row">{hezkyDen(x.d)}</th>
                    <td>{minuty(x.produktivni)}</td>
                    <td>{minuty(x.ztraceno)}</td>
                    <td>{x.planu ? `${x.hotovo}/${x.planu}` : ''}</td>
                    {sNavyky && <td>{x.navyky.length ? `${x.navyky.filter((n) => n.splneno).length}/${x.navyky.length}` : ''}</td>}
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

const kratce = (d) => `${Number(d.slice(8))}. ${Number(d.slice(5, 7))}.`;

// Průměr za den v každém týdnu, aby šel porovnat i rozjetý týden nebo týden bez některých dat.
function GrafTydnu() {
  const [vybrany, setVybrany] = useState(null);
  const tydny = socialniPoTydnech(8);
  const sDaty = tydny.filter((t) => t.sDaty);
  const max = Math.max(15, ...tydny.map((t) => t.prumer));
  const info = vybrany !== null ? tydny[vybrany] : null;
  const ted = tydny.at(-1);
  const minule = tydny.at(-2);
  let souhrnText = '';
  if (ted.sDaty && minule.sDaty) {
    const rozdil = ted.prumer - minule.prumer;
    souhrnText = Math.abs(rozdil) < 3 ? 'skoro stejně jako minulý týden' : `o ${minuty(Math.abs(rozdil))} ${rozdil < 0 ? 'míň' : 'víc'} než minulý týden`;
  }
  const za = (t) => (t.sDaty ? (min) => min / t.sDaty : () => 0);

  return (
    <section class="karta" aria-labelledby="tydny-nadpis">
      <div class="karta-hlava">
        <h2 id="tydny-nadpis">
          <Smartphone size={20} aria-hidden="true" /> YouTube a Instagram po týdnech
        </h2>
      </div>
      {!sDaty.length ? (
        <p class="prazdne">
          Zatím žádná data z hlídačů. Nastavíš je ve <a href="#/hlidac">Více → Hlídač</a>.
        </p>
      ) : (
        <>
          <p class="male" style={{ marginTop: 0 }}>
            Průměr za den v posledních 8 týdnech.
            {ted.sDaty > 0 && (
              <>
                {' '}
                Tento týden <strong>{minuty(ted.prumer)}</strong> denně{souhrnText && (
                  <>
                    ,{' '}
                    <span style={{ color: Math.abs(ted.prumer - minule.prumer) < 3 ? undefined : ted.prumer < minule.prumer ? 'var(--akcent)' : 'var(--nebezpeci)', fontWeight: 600 }}>{souhrnText}</span>
                  </>
                )}.
              </>
            )}
          </p>
          <div class="legenda" style={{ marginTop: 0, marginBottom: 12 }}>
            <span>
              <span class="znacka" style={{ background: 'var(--graf-youtube)' }} /> YouTube
            </span>
            <span>
              <span class="znacka" style={{ background: 'var(--graf-instagram)' }} /> Instagram
            </span>
          </div>
          <div class="sloupky" style={{ '--sloupcu': tydny.length }} onMouseLeave={() => setVybrany(null)}>
            {tydny.map((t, i) => {
              const f = za(t);
              return (
                <button
                  type="button"
                  class={`sloupky-den ${vybrany === i ? 'vybrany' : ''}`}
                  aria-label={`Týden od ${kratce(t.od)}: průměrně ${minuty(t.prumer)} denně, YouTube ${minuty(t.yt)}, Instagram ${minuty(t.ig)} celkem`}
                  onMouseEnter={() => setVybrany(i)}
                  onFocus={() => setVybrany(i)}
                  onClick={() => setVybrany(i)}
                >
                  <span class="sloupky-stack" style={{ height: `${(t.prumer / max) * 100}%`, width: 'min(100%, 40px)' }}>
                    {t.yt > 0 && <span style={{ flexGrow: f(t.yt), background: 'var(--graf-youtube)' }} />}
                    {t.ig > 0 && <span style={{ flexGrow: f(t.ig), background: 'var(--graf-instagram)' }} />}
                  </span>
                </button>
              );
            })}
          </div>
          <div class="osa" aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${tydny.length}, 1fr)`, gap: '2px' }}>
            {tydny.map((t) => (
              <span>{t.aktualni ? 'teď' : kratce(t.od)}</span>
            ))}
          </div>
          <div class="graf-info" aria-live="polite">
            {info ? (
              <>
                <strong>
                  {kratce(info.od)}–{kratce(info.do)}
                  {info.aktualni ? ' (tento týden)' : ''}
                </strong>
                {info.sDaty ? (
                  <>
                    <span>průměrně {minuty(info.prumer)} denně</span>
                    <span>
                      <span class="znacka" style={{ background: 'var(--graf-youtube)' }} /> YouTube {minuty(info.yt)}
                    </span>
                    <span>
                      <span class="znacka" style={{ background: 'var(--graf-instagram)' }} /> Instagram {minuty(info.ig)}
                    </span>
                    {info.reelsNe > 0 && <span>reelsky ne {info.reelsNe}×</span>}
                    {info.sDaty < 7 && <span class="tlumene">data z {info.sDaty} dní</span>}
                  </>
                ) : (
                  <span class="tlumene">bez dat z hlídačů</span>
                )}
              </>
            ) : (
              <span class="tlumene">Najeď nebo klepni na týden pro podrobnosti.</span>
            )}
          </div>
          <details style={{ marginTop: 8 }}>
            <summary class="male" style={{ cursor: 'pointer', minHeight: 32 }}>
              Zobrazit jako tabulku
            </summary>
            <table class="serie male">
              <thead>
                <tr>
                  <th scope="col">Týden</th>
                  <th scope="col">Za den</th>
                  <th scope="col">YouTube</th>
                  <th scope="col">Instagram</th>
                </tr>
              </thead>
              <tbody>
                {tydny.map((t) => (
                  <tr>
                    <th scope="row">
                      {kratce(t.od)}–{kratce(t.do)}
                    </th>
                    <td>{t.sDaty ? minuty(t.prumer) : '–'}</td>
                    <td>{t.sDaty ? minuty(t.yt) : '–'}</td>
                    <td>{t.sDaty ? minuty(t.ig) : '–'}</td>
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

function Kategorie({ s }) {
  if (!s.kategorie.length) return null;
  const max = s.kategorie[0].min;
  const celkem = s.kategorie.reduce((a, k) => a + k.min, 0);
  return (
    <section class="karta" aria-labelledby="kat-nadpis">
      <div class="karta-hlava">
        <h2 id="kat-nadpis">
          <Tags size={20} aria-hidden="true" /> Kam šel zapsaný čas
        </h2>
      </div>
      <ul class="pruhy">
        {s.kategorie.map((k) => (
          <li>
            <span class="pruhy-nazev">
              <Tecka kat={k.id} /> {k.nazev}
            </span>
            <span class="pruhy-pruh" aria-hidden="true">
              <span style={{ width: `${(k.min / max) * 100}%` }} />
            </span>
            <span class="pruhy-hodnota cisla">
              {minuty(k.min)} <span class="tlumene">· {Math.round((k.min / celkem) * 100)} %</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const dnu = (n) => (n === 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní');
const POPIS_STAVU = { hotovo: 'splněno', vynechano: 'nesplněno', ceka: 'dnes ještě zbývá', mimo: 'aktivita ještě nebyla' };

function stavNavyku(x, id) {
  const n = x.navyky.find((y) => y.id === id);
  if (!n) return 'mimo';
  if (n.splneno) return 'hotovo';
  return x.d === dnes() ? 'ceka' : 'vynechano';
}

// Každá aktivita: podíl splnění, změna proti minulému období, pás dnů a série.
function Navyky({ s, p }) {
  if (!s.navyky.length) return null;
  const c = s.navykyCas;
  return (
    <section class="karta" aria-labelledby="navyky-stat-nadpis">
      <div class="karta-hlava">
        <h2 id="navyky-stat-nadpis">
          <Repeat size={20} aria-hidden="true" /> Každodenní aktivity
        </h2>
        <span class="male tlumene cisla" aria-label={`splněno ${s.navykySplneno} z ${s.navykyDni}`}>
          {s.navykySplneno} z {s.navykyDni}
        </span>
      </div>
      <ul class="navyky-stat">
        {s.navyky.map((n) => {
          const minule = p.navyky.find((x) => x.id === n.id);
          const podil = n.splneno / n.dni;
          const stavy = s.rada.map((x) => stavNavyku(x, n.id));
          return (
            <li>
              <div class="navyky-stat-hlava">
                <span class="navyky-stat-nazev">{n.nazev}</span>
                <span class="cisla navyky-stat-hodnota">
                  {Math.round(podil * 100)} % <span class="tlumene male">· {n.splneno} z {n.dni}</span>
                </span>
              </div>
              <div
                class={`navyky-pas ${s.rada.length > 14 ? 'husty' : ''}`}
                style={{ '--dnu': s.rada.length }}
                role="img"
                aria-label={`${n.nazev}: ${s.rada
                  .map((x, i) => (stavy[i] === 'mimo' ? null : `${hezkyDen(x.d)} ${POPIS_STAVU[stavy[i]]}`))
                  .filter(Boolean)
                  .join(', ')}`}
              >
                {s.rada.map((x, i) => (
                  <span class={`navyky-bunka ${stavy[i]}`} title={`${hezkyDen(x.d)}: ${POPIS_STAVU[stavy[i]]}`} />
                ))}
              </div>
              <div class="navyky-stat-meta male tlumene cisla">
                {n.serieTed > 0 && (
                  <span class="navyky-tyden-serie">
                    <Flame size={13} aria-hidden="true" /> {n.serieTed} {dnu(n.serieTed)} v řadě
                  </span>
                )}
                {n.nejdelsiSerie > 1 && <span>nejdelší série {n.nejdelsiSerie} {dnu(n.nejdelsiSerie)}</span>}
                {minule && <Zmena ted={podil * 100} predtim={(minule.splneno / minule.dni) * 100} jednotka="%" />}
              </div>
            </li>
          );
        })}
      </ul>
      <div class="legenda">
        <span>
          <span class="navyky-bunka hotovo maly" /> splněno
        </span>
        <span>
          <span class="navyky-bunka vynechano maly" /> nesplněno
        </span>
        {s.rada.at(-1)?.d === dnes() && (
          <span>
            <span class="navyky-bunka ceka maly" /> dnes ještě zbývá
          </span>
        )}
      </div>
      {c.sCasem >= 3 && c.bezCasu >= 3 && (
        <p class="napoveda" style={{ marginBottom: 0 }}>
          S naplánovaným časem splněno {Math.round((c.sCasemSplneno / c.sCasem) * 100)} % ({c.sCasemSplneno} z {c.sCasem}), bez času {Math.round((c.bezCasuSplneno / c.bezCasu) * 100)} % ({c.bezCasuSplneno} z {c.bezCasu}).
        </p>
      )}
      <details style={{ marginTop: 8 }}>
        <summary class="male" style={{ cursor: 'pointer', minHeight: 32 }}>
          Zobrazit jako tabulku
        </summary>
        <table class="serie male">
          <thead>
            <tr>
              <th scope="col">Aktivita</th>
              <th scope="col">Splněno</th>
              <th scope="col">Minule</th>
              <th scope="col">Série teď</th>
              <th scope="col">Nejdelší</th>
            </tr>
          </thead>
          <tbody>
            {s.navyky.map((n) => {
              const minule = p.navyky.find((x) => x.id === n.id);
              return (
                <tr>
                  <th scope="row">{n.nazev}</th>
                  <td>
                    {n.splneno}/{n.dni}
                  </td>
                  <td>{minule ? `${minule.splneno}/${minule.dni}` : '–'}</td>
                  <td>{n.serieTed}</td>
                  <td>{n.nejdelsiSerie}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function NaMacu({ s }) {
  const { celkem, dni, aplikace } = s.mac;
  if (!aplikace.length) return null;
  const max = aplikace[0].min;
  return (
    <section class="karta" aria-labelledby="mac-nadpis">
      <div class="karta-hlava">
        <h2 id="mac-nadpis">
          <Laptop size={20} aria-hidden="true" /> Na Macu
        </h2>
        <span class="male tlumene cisla">
          {minuty(celkem)} za {dni} {dni === 1 ? 'den' : dni < 5 ? 'dny' : 'dní'}, průměrně {minuty(celkem / (dni || 1))}
        </span>
      </div>
      <ul class="pruhy">
        {aplikace.map((a) => (
          <li>
            <span class="pruhy-nazev">{a.nazev.replace(/^web: /, 'Safari · ')}</span>
            <span class="pruhy-pruh" aria-hidden="true">
              <span style={{ width: `${(a.min / max) * 100}%` }} />
            </span>
            <span class="pruhy-hodnota cisla">{minuty(a.min)}</span>
          </li>
        ))}
      </ul>
      <p class="napoveda" style={{ marginBottom: 0 }}>
        Z pomocníka v liště, jen čas, kdy jsi u Macu opravdu byl.
      </p>
    </section>
  );
}

function Projekty({ s }) {
  if (!s.projekty.length) return null;
  return (
    <section class="karta" aria-labelledby="proj-nadpis">
      <div class="karta-hlava">
        <h2 id="proj-nadpis">
          <FolderKanban size={20} aria-hidden="true" /> Projekty
        </h2>
      </div>
      <ul class="seznam">
        {s.projekty.map((x) => (
          <li>
            <span class="roste">{x.nazev}</span>
            <span class="cisla" style={{ fontWeight: 700 }}>
              {minuty(x.min)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const V_DEN = { pondělí: 'v pondělí', úterý: 'v úterý', středa: 've středu', čtvrtek: 've čtvrtek', pátek: 'v pátek', sobota: 'v sobotu', neděle: 'v neděli' };

function Postrehy({ s }) {
  const body = [];
  if (s.nejlepsiDen) body.push(`Nejlepší den: ${hezkyDen(s.nejlepsiDen.d).toLowerCase()}, produktivně ${minuty(s.nejlepsiDen.produktivni)}.`);
  if (s.nejlepsiDenTydne) body.push(`Nejvíc toho uděláš ${V_DEN[s.nejlepsiDenTydne.den]} (průměrně ${minuty(s.nejlepsiDenTydne.prumer)}).`);
  const nejlepsiNavyk = s.navyky.find((n) => n.dni >= 3);
  const nejslabsiNavyk = [...s.navyky].reverse().find((n) => n.dni >= 3);
  if (nejlepsiNavyk && nejslabsiNavyk && nejlepsiNavyk !== nejslabsiNavyk && nejlepsiNavyk.splneno / nejlepsiNavyk.dni > nejslabsiNavyk.splneno / nejslabsiNavyk.dni)
    body.push(`Z každodenních aktivit ti nejlíp jde ${nejlepsiNavyk.nazev} (${nejlepsiNavyk.splneno} z ${nejlepsiNavyk.dni}), nejvíc vynecháváš ${nejslabsiNavyk.nazev} (${nejslabsiNavyk.splneno} z ${nejslabsiNavyk.dni}).`);
  if (s.nejhorsiDenNavyku) body.push(`Každodenní aktivity nejčastěji vynecháváš ${V_DEN[s.nejhorsiDenNavyku.den]} (${s.nejhorsiDenNavyku.vynechano} z ${s.nejhorsiDenNavyku.dni}).`);
  if (s.socialni) body.push(`YouTube a Instagram dohromady ${minuty(s.socialni)}${s.reelsNe ? `, reelsky jsi odmítl ${s.reelsNe}×` : ''}.`);
  if (s.zapsanychDni < s.dni) body.push(`Čas zapsaný ${s.zapsanychDni} z ${s.dni} dní. Čím víc zapíšeš, tím přesnější čísla.`);
  if (!body.length) return null;
  return (
    <section class="karta" aria-labelledby="post-nadpis">
      <div class="karta-hlava">
        <h2 id="post-nadpis">
          <Lightbulb size={20} aria-hidden="true" /> Postřehy
        </h2>
      </div>
      <ul class="male" style={{ margin: 0, paddingLeft: 20 }}>
        {body.map((t) => (
          <li>{t}</li>
        ))}
      </ul>
    </section>
  );
}

// Jednoduché zobrazení **tučného** textu z Claudovy odpovědi.
function Tucne({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((cast) => (cast.startsWith('**') && cast.endsWith('**') ? <strong>{cast.slice(2, -2)}</strong> : cast));
}

function Rozbor({ s, p, delka }) {
  const [ulozeny, setUlozeny] = useKlic('rozbor', null);
  const [text, setText] = useState('');
  const [bezi, setBezi] = useState(false);
  const [chyba, setChyba] = useState('');
  const spust = async () => {
    setBezi(true);
    setChyba('');
    setText('');
    try {
      const hotovo = await rozbor(textProClauda(s, p), setText);
      setUlozeny({ datum: dnes(), delka, text: hotovo });
    } catch (e) {
      setChyba(e.message);
    }
    setBezi(false);
  };
  const zobrazit = bezi ? text : ulozeny?.text;
  return (
    <section class="karta" aria-labelledby="rozbor-nadpis">
      <div class="karta-hlava">
        <h2 id="rozbor-nadpis">
          <Sparkles size={20} aria-hidden="true" /> Rozbor s Claudem
        </h2>
        {maKlic() && (
          <button type="button" class="tl hlavni" onClick={spust} disabled={bezi}>
            {bezi ? 'Píše…' : ulozeny ? 'Nový rozbor' : `Rozbor za ${delka} dní`}
          </button>
        )}
      </div>
      {!maKlic() && (
        <p class="male" style={{ margin: 0 }}>
          Claude projde čísla za období včetně každodenních aktivit, porovná je s minulým a navrhne 3 změny na další týden. Potřebuje API klíč, zadáš ho v <a href="#/nastaveni">Nastavení</a>.
        </p>
      )}
      {chyba && (
        <p class="chyba" role="alert">
          {chyba}
        </p>
      )}
      {zobrazit ? (
        <div class="bublina claude" aria-busy={bezi} style={{ maxWidth: 'none' }}>
          <Tucne text={zobrazit} />
        </div>
      ) : (
        maKlic() && !bezi && <p class="male tlumene" style={{ margin: 0 }}>Nejlíp funguje jednou týdně, třeba v neděli večer.</p>
      )}
      {!bezi && ulozeny && (
        <p class="napoveda" style={{ marginBottom: 0 }}>
          Rozbor za {ulozeny.delka} dní, {hezkyDen(ulozeny.datum)}.
        </p>
      )}
    </section>
  );
}

export function Statistiky() {
  const [delka, setDelka] = useState(7);
  const { ted, predtim } = obdobi(delka);
  useKlice([...ted.map(klicDne), ...predtim.map(klicDne), 'hlidac:telefon', 'hlidac:mac', 'projekty', 'navyky']);
  const s = souhrn(ted);
  const p = souhrn(predtim);
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Jak se mi daří dlouhodobě</div>
          <h1>Statistiky</h1>
        </div>
      </header>
      <div class="cipy" role="group" aria-label="Období" style={{ marginBottom: 16 }}>
        {[7, 30].map((d) => (
          <button type="button" class="cip" aria-pressed={delka === d} onClick={() => setDelka(d)}>
            Posledních {d} dní
          </button>
        ))}
      </div>
      <Dlazdice s={s} p={p} />
      <GrafDnu rada={s.rada} delka={delka} />
      <GrafTydnu />
      <Navyky s={s} p={p} />
      <Postrehy s={s} />
      <Kategorie s={s} />
      <NaMacu s={s} />
      <Projekty s={s} />
      <Rozbor s={s} p={p} delka={delka} />
    </>
  );
}
