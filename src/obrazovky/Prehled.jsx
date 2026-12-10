import { useState } from 'preact/hooks';
import { Gift, Plus, Flame, Trophy, ChartColumn, ChevronRight, Smartphone, Repeat, Check, X } from 'lucide-preact';
import { useKlic, useKlice, id } from '../jadro/uloziste.js';
import { KATEGORIE, KAT, nactiDen, klicDne, minutyPodleKategorii, bodyDne, bonusPlanovani, celkemBodu, serie, PRODUKTIVNI, VYCHOZI_ODMENY, socialniDne, navykyDne, serieNavyku } from '../jadro/model.js';
import { poslednichDni, posun, dnes, nazevDne, minuty, hezkyDen } from '../jadro/datum.js';
import { Tecka, Smazat, Panel, oznam } from '../komponenty.jsx';

function Tyden({ dny }) {
  const data = dny.map((d) => ({ d, m: minutyPodleKategorii(nactiDen(d)) }));
  const max = Math.max(60, ...data.map((x) => Object.values(x.m).reduce((a, b) => a + b, 0)));
  const pouzite = KATEGORIE.filter((k) => data.some((x) => x.m[k.id]));
  return (
    <section class="karta" aria-labelledby="tyden-nadpis">
      <div class="karta-hlava">
        <h2 id="tyden-nadpis">Posledních 7 dní</h2>
      </div>
      {pouzite.length === 0 ? (
        <p class="prazdne">Až začneš zapisovat čas, uvidíš tu graf týdne.</p>
      ) : (
        <>
          <div class="sloupce" role="img" aria-label="Čas podle kategorií za posledních 7 dní">
            {data.map((x) => (
              <div class="sloupec-graf" title={hezkyDen(x.d)}>
                {pouzite.map((k) =>
                  x.m[k.id] ? <div style={{ height: `${(x.m[k.id] / max) * 100}%`, background: `var(--k-${k.id})`, borderTop: '1px solid var(--povrch)' }} title={`${k.nazev}: ${minuty(x.m[k.id])}`} /> : null
                )}
              </div>
            ))}
          </div>
          <div class="osa" aria-hidden="true">
            {data.map((x) => (
              <span>{nazevDne(x.d).slice(0, 2)}</span>
            ))}
          </div>
          <div class="legenda">
            {pouzite.map((k) => (
              <span>
                <Tecka kat={k.id} /> {k.nazev}
              </span>
            ))}
          </div>
          <details style={{ marginTop: 12 }}>
            <summary class="male" style={{ cursor: 'pointer', minHeight: 32 }}>
              Zobrazit jako tabulku
            </summary>
            <table class="serie male">
              <thead>
                <tr>
                  <th scope="col">Den</th>
                  {pouzite.map((k) => (
                    <th scope="col">{k.nazev}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((x) => (
                  <tr>
                    <th scope="row">{hezkyDen(x.d)}</th>
                    {pouzite.map((k) => (
                      <td>{x.m[k.id] ? Math.round(x.m[k.id]) : ''}</td>
                    ))}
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

// YouTube a Instagram po dnech za 30 dní: skládané sloupce, data z hlídačů na iPhonu a Macu.
function GrafSocialni() {
  useKlice(['hlidac:telefon', 'hlidac:mac']);
  const [vybrany, setVybrany] = useState(null);
  const data = poslednichDni(30).map((d) => {
    const s = socialniDne(d);
    const yt = s?.youtube || 0;
    const ig = s?.instagram || 0;
    const nadLimitem = !!s && ((s.limitYT && yt >= s.limitYT) || (s.limitIG && ig >= s.limitIG));
    return { d, yt, ig, s, nadLimitem };
  });
  const sDaty = data.filter((x) => x.s);
  const max = Math.max(30, ...data.map((x) => x.yt + x.ig));
  const celkem = data.reduce((a, x) => a + x.yt + x.ig, 0);
  const nadLimitem = data.filter((x) => x.nadLimitem).length;
  const info = vybrany !== null ? data[vybrany] : null;

  return (
    <section class="karta" aria-labelledby="soc30-nadpis">
      <div class="karta-hlava">
        <h2 id="soc30-nadpis">
          <Smartphone size={20} aria-hidden="true" /> YouTube a Instagram za 30 dní
        </h2>
      </div>
      {!sDaty.length ? (
        <p class="prazdne">
          Zatím žádná data. Nastav hlídač na iPhonu a pomocníka na Macu ve <a href="#/hlidac">Více → Hlídač</a>.
        </p>
      ) : (
        <>
          <p class="male" style={{ marginTop: 0 }}>
            Celkem <strong>{minuty(celkem)}</strong>, průměrně <strong>{minuty(celkem / sDaty.length)}</strong> za den s daty
            {nadLimitem > 0 ? (
              <>
                , limit překročen <strong>{nadLimitem}×</strong>
              </>
            ) : (
              ', limit ani jednou nepřekročen'
            )}
            .
          </p>
          <div class="legenda" style={{ marginTop: 0, marginBottom: 12 }}>
            <span>
              <span class="znacka" style={{ background: 'var(--graf-youtube)' }} /> YouTube
            </span>
            <span>
              <span class="znacka" style={{ background: 'var(--graf-instagram)' }} /> Instagram
            </span>
          </div>
          <div class="sloupky" style={{ '--sloupcu': data.length }} onMouseLeave={() => setVybrany(null)}>
            {data.map((x, i) => (
              <button
                type="button"
                class={`sloupky-den ${vybrany === i ? 'vybrany' : ''}`}
                aria-label={`${hezkyDen(x.d)}: YouTube ${minuty(x.yt)}, Instagram ${minuty(x.ig)}${x.nadLimitem ? ', nad limitem' : ''}`}
                onMouseEnter={() => setVybrany(i)}
                onFocus={() => setVybrany(i)}
                onClick={() => setVybrany(i)}
              >
                <span class="sloupky-stack" style={{ height: `${((x.yt + x.ig) / max) * 100}%` }}>
                  {x.yt > 0 && <span style={{ flexGrow: x.yt, background: 'var(--graf-youtube)' }} />}
                  {x.ig > 0 && <span style={{ flexGrow: x.ig, background: 'var(--graf-instagram)' }} />}
                </span>
              </button>
            ))}
          </div>
          <div class="osa" aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${data.length}, 1fr)`, gap: '2px' }}>
            {data.map((x, i) => (
              <span>{i % 5 === 0 || i === data.length - 1 ? x.d.slice(8).replace(/^0/, '') + '.' : ''}</span>
            ))}
          </div>
          <div class="graf-info" aria-live="polite">
            {info ? (
              <>
                <strong>{hezkyDen(info.d)}</strong>
                {info.s ? (
                  <>
                    <span>
                      <span class="znacka" style={{ background: 'var(--graf-youtube)' }} /> YouTube {minuty(info.yt)}
                      {info.s.limitYT ? ` z ${minuty(info.s.limitYT)}` : ''}
                    </span>
                    <span>
                      <span class="znacka" style={{ background: 'var(--graf-instagram)' }} /> Instagram {minuty(info.ig)}
                      {info.s.limitIG ? ` z ${minuty(info.s.limitIG)}` : ''}
                    </span>
                    {info.s.reelsNe > 0 && <span>reelsky ne {info.s.reelsNe}×</span>}
                    {info.nadLimitem && <strong style={{ color: 'var(--nebezpeci)' }}>nad limitem</strong>}
                  </>
                ) : (
                  <span class="tlumene">bez dat z hlídačů</span>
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
                  <th scope="col">YouTube</th>
                  <th scope="col">Instagram</th>
                  <th scope="col">Limit</th>
                </tr>
              </thead>
              <tbody>
                {sDaty.map((x) => (
                  <tr>
                    <th scope="row">{hezkyDen(x.d)}</th>
                    <td>{minuty(x.yt)}</td>
                    <td>{minuty(x.ig)}</td>
                    <td>{x.nadLimitem ? 'překročen' : 'v pořádku'}</td>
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

// Každodenní aktivity za posledních 7 dní: řádek = aktivita, sloupec = den.
// Dnešek, který ještě není splněný, se nepočítá jako vynechaný.
function tydenNavyku(dny) {
  const vsechny = [];
  const bunky = {};
  let splneno = 0;
  let celkem = 0;
  for (const d of dny) {
    const den = nactiDen(d);
    for (const n of navykyDne(d)) {
      if (!vsechny.some((x) => x.id === n.id)) vsechny.push(n);
      const hotovo = !!den.navyky?.[n.id];
      const stav = hotovo ? 'hotovo' : d === dnes() ? 'ceka' : 'vynechano';
      bunky[`${n.id}|${d}`] = stav;
      if (hotovo) splneno++;
      if (stav !== 'ceka') celkem++;
    }
  }
  return { navyky: vsechny, bunky, splneno, celkem };
}

const POPIS_STAVU = { hotovo: 'splněno', vynechano: 'nesplněno', ceka: 'dnes ještě zbývá' };

function NavykyTyden({ dny, t }) {
  if (!t.navyky.length) {
    return (
      <section class="karta" aria-labelledby="navyky-tyden-nadpis">
        <div class="karta-hlava">
          <h2 id="navyky-tyden-nadpis">
            <Repeat size={20} aria-hidden="true" /> Každodenní aktivity
          </h2>
        </div>
        <p class="prazdne">
          Zatím žádné. Přidej si je na obrazovce <a href="#/dnes">Dnes</a>.
        </p>
      </section>
    );
  }
  return (
    <section class="karta" aria-labelledby="navyky-tyden-nadpis">
      <div class="karta-hlava">
        <h2 id="navyky-tyden-nadpis">
          <Repeat size={20} aria-hidden="true" /> Každodenní aktivity
        </h2>
        <span class="male tlumene cisla">
          {t.splneno} z {t.celkem}
        </span>
      </div>
      <table class="navyky-tyden">
        <caption class="sr-only">Splnění každodenních aktivit za posledních 7 dní</caption>
        <thead>
          <tr>
            <th scope="col">
              <span class="sr-only">Aktivita</span>
            </th>
            {dny.map((d) => (
              <th scope="col" class={d === dnes() ? 'dnes' : ''}>
                <abbr title={hezkyDen(d)}>{nazevDne(d).slice(0, 2)}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.navyky.map((n) => {
            const s = serieNavyku(n.id);
            return (
              <tr>
                <th scope="row">
                  <span class="navyky-tyden-nazev">{n.nazev}</span>
                  {s > 0 && (
                    <span class="male tlumene cisla navyky-tyden-serie">
                      <Flame size={13} aria-hidden="true" /> {s} {s === 1 ? 'den' : s < 5 ? 'dny' : 'dní'} v řadě
                    </span>
                  )}
                </th>
                {dny.map((d) => {
                  const stav = t.bunky[`${n.id}|${d}`];
                  return (
                    <td>
                      {stav ? (
                        <span class={`navyky-bunka ${stav}`} title={`${hezkyDen(d)}: ${POPIS_STAVU[stav]}`}>
                          {stav === 'hotovo' && <Check size={16} strokeWidth={3} aria-hidden="true" />}
                          {stav === 'vynechano' && <X size={14} aria-hidden="true" />}
                          <span class="sr-only">{POPIS_STAVU[stav]}</span>
                        </span>
                      ) : (
                        <span class="navyky-bunka mimo" title={`${hezkyDen(d)}: aktivita ještě nebyla`}>
                          <span class="sr-only">aktivita ještě nebyla</span>
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Odmeny() {
  const [odmeny, setOdmeny] = useKlic('odmeny', VYCHOZI_ODMENY);
  const [novaPanel, setNovaPanel] = useState(false);
  const [nazev, setNazev] = useState('');
  const [cena, setCena] = useState(100);
  const body = celkemBodu();
  const vybrat = (o) => {
    if (body.zbyva < o.cena) return;
    if (!confirm(`Vybrat odměnu „${o.nazev}“ za ${o.cena} bodů?`)) return;
    setOdmeny({ ...odmeny, vybrano: [...odmeny.vybrano, { id: id(), odmenaId: o.id, nazev: o.nazev, cena: o.cena, kdy: Date.now() }] });
    oznam(`Užij si to: ${o.nazev}`);
  };
  return (
    <section class="karta" aria-labelledby="odmeny-nadpis">
      <div class="karta-hlava">
        <h2 id="odmeny-nadpis">
          <Gift size={20} aria-hidden="true" /> Odměny
        </h2>
        <button type="button" class="tl" onClick={() => setNovaPanel(true)}>
          <Plus size={18} /> Nová
        </button>
      </div>
      <ul class="seznam">
        {odmeny.katalog.map((o) => {
          const lze = body.zbyva >= o.cena;
          return (
            <li key={o.id}>
              <div class="roste">
                <div style={{ fontWeight: 650 }}>{o.nazev}</div>
                <div class="male tlumene cisla">
                  {o.cena} bodů{!lze && ` · chybí ${o.cena - body.zbyva}`}
                </div>
              </div>
              <button type="button" class={`tl ${lze ? 'zelene' : ''}`} disabled={!lze} onClick={() => vybrat(o)}>
                Vybrat
              </button>
              <Smazat popis={`Smazat odměnu ${o.nazev}`} akce={() => confirm(`Smazat odměnu „${o.nazev}“?`) && setOdmeny({ ...odmeny, katalog: odmeny.katalog.filter((x) => x.id !== o.id) })} />
            </li>
          );
        })}
      </ul>
      {odmeny.vybrano.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary class="male" style={{ cursor: 'pointer', minHeight: 32 }}>
            Vybrané odměny ({odmeny.vybrano.length})
          </summary>
          <ul class="seznam">
            {[...odmeny.vybrano].reverse().map((v) => (
              <li>
                <span class="roste">{v.nazev}</span>
                <span class="male tlumene cisla">
                  −{v.cena} · {new Date(v.kdy).toLocaleDateString('cs-CZ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {novaPanel && (
        <Panel nadpis="Nová odměna" zavrit={() => setNovaPanel(false)}>
          <div class="sloupec">
            <label class="pole">
              <span>Odměna</span>
              <input class="vstup" value={nazev} onInput={(e) => setNazev(e.target.value)} placeholder="Třeba: nové tričko do gymu" />
            </label>
            <label class="pole">
              <span>Cena v bodech</span>
              <input class="vstup" type="number" inputMode="numeric" min="10" step="10" value={cena} onInput={(e) => setCena(Number(e.target.value))} />
            </label>
            <p class="napoveda">Pro představu: hodina práce na webu je asi 6 bodů, splněný úkol z plánu 5 bodů, trénink 15 bodů.</p>
            <button
              type="button"
              class="tl hlavni"
              disabled={!nazev.trim() || !(cena > 0)}
              onClick={() => {
                setOdmeny({ ...odmeny, katalog: [...odmeny.katalog, { id: id(), nazev: nazev.trim(), cena }] });
                setNazev('');
                setNovaPanel(false);
              }}
            >
              Přidat
            </button>
          </div>
        </Panel>
      )}
    </section>
  );
}

export function Prehled() {
  const dny = poslednichDni(7);
  useKlice([...dny.map(klicDne), klicDne(posun(dnes(), 1)), 'odmeny', 'hlidac:telefon', 'hlidac:mac', 'navyky']);
  const body = celkemBodu();
  const navykyT = tydenNavyku(dny);
  let prod = 0;
  let flak = 0;
  let bodyTyden = 0;
  let socialni = 0;
  let reelsNe = 0;
  for (const d of dny) {
    const den = nactiDen(d);
    const m = minutyPodleKategorii(den);
    prod += PRODUKTIVNI.reduce((s, k) => s + (m[k] || 0), 0);
    flak += m.flakani || 0;
    bodyTyden += bodyDne(den).b + bonusPlanovani(d);
    const soc = socialniDne(d);
    if (soc) {
      socialni += soc.youtube + soc.instagram;
      reelsNe += soc.reelsNe;
    }
  }
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Jak mi to jde</div>
          <h1>Přehled</h1>
        </div>
      </header>
      <div class="dlazdice">
        <div>
          <div class="popisek">Produktivně za týden</div>
          <div class="hodnota">{minuty(prod)}</div>
        </div>
        <div>
          <div class="popisek">Flákání za týden</div>
          <div class="hodnota" style={{ color: flak > 0 ? 'var(--k-flakani)' : undefined }}>
            {minuty(flak)}
          </div>
        </div>
        <div>
          <div class="popisek">YouTube + Instagram za týden</div>
          <div class="hodnota">{minuty(socialni)}</div>
          {reelsNe > 0 && <div class="popisek">reelsky ne {reelsNe}×</div>}
        </div>
        <div>
          <div class="popisek radek" style={{ gap: 4 }}>
            <Trophy size={14} aria-hidden="true" /> Body za týden
          </div>
          <div class="hodnota">{bodyTyden}</div>
        </div>
        {navykyT.celkem > 0 && (
          <div>
            <div class="popisek radek" style={{ gap: 4 }}>
              <Repeat size={14} aria-hidden="true" /> Každodenní za týden
            </div>
            <div class="hodnota">{Math.round((navykyT.splneno / navykyT.celkem) * 100)} %</div>
            <div class="popisek">
              {navykyT.splneno} z {navykyT.celkem} splněno
            </div>
          </div>
        )}
        <div>
          <div class="popisek radek" style={{ gap: 4 }}>
            <Flame size={14} aria-hidden="true" /> Série plánů
          </div>
          <div class="hodnota">{serie()} dní</div>
        </div>
      </div>
      <NavykyTyden dny={dny} t={navykyT} />
      <Tyden dny={dny} />
      <GrafSocialni />
      <a class="dlazdice-odkaz" href="#/statistiky">
        <span class="ikona-kruh">
          <ChartColumn size={22} />
        </span>
        <span class="roste">
          Podrobné statistiky
          <div class="male tlumene" style={{ fontWeight: 500 }}>
            7 a 30 dní, porovnání s minulým obdobím, rozbor s Claudem
          </div>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </a>
      <section class="karta">
        <div class="radek mezera">
          <div>
            <div class="male tlumene" style={{ fontWeight: 650 }}>
              Body k utracení
            </div>
            <div class="stopky" style={{ fontSize: 36 }}>
              {body.zbyva}
            </div>
          </div>
          <div class="male tlumene cisla" style={{ textAlign: 'right' }}>
            získáno {body.ziskano}
            <br />
            utraceno {body.utraceno}
          </div>
        </div>
        <details style={{ marginTop: 8 }}>
          <summary class="male" style={{ cursor: 'pointer', minHeight: 32 }}>
            Jak se body počítají
          </summary>
          <ul class="male tlumene">
            <li>Každých 10 minut produktivní práce: 1 bod (Akademie 1,5, gym 1,2).</li>
            <li>10 minut flákání nebo YouTube a Instagramu (z iPhonu a Macu): −1 bod.</li>
            <li>Každé odmítnutí reelsek: +2 body.</li>
            <li>Splněná aktivita na den: 5 bodů, všechny (aspoň 3): +20.</li>
            <li>Splněná každodenní aktivita: 5 bodů, všechny najednou (aspoň 2): +10.</li>
            <li>Deník: 5 bodů, trénink: 15 bodů, večerní plán na další den: 10 bodů.</li>
          </ul>
        </details>
      </section>
      <Odmeny />
    </>
  );
}
