import { GraduationCap, ExternalLink, Play, CalendarPlus } from 'lucide-preact';
import { useKlic, id } from '../jadro/uloziste.js';
import { VYCHOZI_AKADEMIE, upravDen, vsechnyDny, nactiDen } from '../jadro/model.js';
import { zitra, dnes, minuty } from '../jadro/datum.js';
import { Zaskrtavatko, RychlePridani, Smazat, Prazdne, oznam } from '../komponenty.jsx';
import { spustCasovac } from './spolecne.jsx';

export function Akademie() {
  const [ak, setAk] = useKlic('akademie', VYCHOZI_AKADEMIE);
  const otevrene = ak.ulohy.filter((u) => !u.hotovo);
  const hotove = ak.ulohy.filter((u) => u.hotovo);
  let celkem = 0;
  for (const d of vsechnyDny()) for (const z of nactiDen(d).zaznamy) if (z.kat === 'akademie') celkem += (z.do - z.od) / 60000;
  const zmen = (uid, zmena) => setAk({ ...ak, ulohy: ak.ulohy.map((u) => (u.id === uid ? { ...u, ...zmena } : u)) });
  const doPlanu = (u) => {
    const cil = new Date().getHours() >= 15 ? zitra() : dnes();
    upravDen(cil, (d) => void (d.plan = [...d.plan, { id: id(), text: u.text, cas: '', kat: 'akademie', min: 30, hotovo: false }]));
    oznam(cil === dnes() ? 'Přidáno do dnešního plánu' : 'Přidáno do zítřejšího plánu');
  };
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Učím se s Claudem</div>
          <h1>Claude Akademie</h1>
        </div>
      </header>
      {!ak.odkaz && (
        <section class="karta zvyraznena">
          <label class="pole">
            <span>Odkaz na tvou Claude Akademii</span>
            <input
              class="vstup"
              type="url"
              placeholder="https://claude.ai/artifact/…"
              onChange={(e) => e.target.value.trim().startsWith('https://') && setAk({ ...ak, odkaz: e.target.value.trim() })}
            />
            <span class="napoveda">Vlož jednou, uloží se a synchronizuje do druhého zařízení.</span>
          </label>
        </section>
      )}
      {ak.odkaz && (
      <a class="dlazdice-odkaz zvyraznena" href={ak.odkaz} target="_blank" rel="noopener">
        <span class="ikona-kruh">
          <GraduationCap size={22} />
        </span>
        <span class="roste">
          Otevřít Claude Akademii
          <div class="male tlumene" style={{ fontWeight: 500 }}>
            Lekce, kvízy a souboje (potřebuje internet)
          </div>
        </span>
        <ExternalLink size={18} aria-hidden="true" />
      </a>
      )}
      <div class="dlazdice">
        <div>
          <div class="popisek">Čas v Akademii</div>
          <div class="hodnota">{minuty(celkem)}</div>
        </div>
        <div>
          <div class="popisek">Splněné úlohy</div>
          <div class="hodnota">{hotove.length}</div>
        </div>
      </div>
      <section class="karta">
        <div class="karta-hlava">
          <h2>Úlohy na řadě</h2>
        </div>
        {otevrene.length === 0 ? (
          <Prazdne>Zapiš si další lekce a úkoly z Akademie, které chceš udělat. Claude je pak zařadí do plánu.</Prazdne>
        ) : (
          <ul class="seznam">
            {otevrene.map((u) => (
              <li key={u.id}>
                <Zaskrtavatko hotovo={false} zmena={() => zmen(u.id, { hotovo: true, kdy: Date.now() })} popis={`Hotovo: ${u.text}`} />
                <span class="roste">{u.text}</span>
                <button type="button" class="tl ikona" aria-label={`Do plánu: ${u.text}`} title="Přidat do plánu" onClick={() => doPlanu(u)}>
                  <CalendarPlus size={18} />
                </button>
                <button type="button" class="tl ikona" aria-label={`Začít: ${u.text}`} title="Začít měřit" onClick={() => spustCasovac({ kat: 'akademie', popis: u.text })}>
                  <Play size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <RychlePridani zastupny="Třeba: Stezka Claude Code, modul 3" popis="Nová úloha z Akademie" pridat={(text) => setAk({ ...ak, ulohy: [...ak.ulohy, { id: id(), text, hotovo: false }] })} />
      </section>
      {hotove.length > 0 && (
        <section class="karta">
          <details>
            <summary style={{ cursor: 'pointer', minHeight: 32, fontWeight: 700 }}>Splněné ({hotove.length})</summary>
            <ul class="seznam">
              {[...hotove].reverse().map((u) => (
                <li key={u.id}>
                  <Zaskrtavatko hotovo zmena={() => zmen(u.id, { hotovo: false })} popis={`Vrátit: ${u.text}`} />
                  <span class="roste preskrtnute">{u.text}</span>
                  <Smazat popis={`Smazat ${u.text}`} akce={() => setAk({ ...ak, ulohy: ak.ulohy.filter((x) => x.id !== u.id) })} />
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}
    </>
  );
}
