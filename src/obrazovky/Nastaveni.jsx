import { useState } from 'preact/hooks';
import { KeyRound, RefreshCw, AlarmClock, Download, Upload, Smartphone, Eye, EyeOff, Bell } from 'lucide-preact';
import { useKlic, exportuj, importuj } from '../jadro/uloziste.js';
import { synchronizuj, nastaveno } from '../jadro/sync.js';
import { VYCHOZI_MODEL } from '../jadro/claude.js';
import { povolUpozorneni } from '../jadro/budicek.js';
import { oznam } from '../komponenty.jsx';

const MODELY = [
  { id: 'claude-opus-5-5', nazev: 'Claude Opus 5.5 (nejlepší plánování)' },
  { id: 'claude-sonnet-5-5', nazev: 'Claude Sonnet 5.5 (levnější, rychlý)' },
  { id: 'claude-haiku-5-5', nazev: 'Claude Haiku 5.5 (nejlevnější)' },
];

function TajnePole({ popis, hodnota, zmena, napoveda, autocomplete = 'off' }) {
  const [videt, setVidet] = useState(false);
  return (
    <label class="pole">
      <span>{popis}</span>
      <div class="psani">
        <input class="vstup" type={videt ? 'text' : 'password'} value={hodnota} onChange={(e) => zmena(e.target.value.trim())} autoComplete={autocomplete} spellcheck={false} />
        <button type="button" class="tl ikona" onClick={() => setVidet(!videt)} aria-label={videt ? 'Skrýt' : 'Zobrazit'}>
          {videt ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {napoveda && <span class="napoveda">{napoveda}</span>}
    </label>
  );
}

export function Nastaveni() {
  const [tajne, setTajne] = useKlic('mistni:tajne', {});
  const [nast, setNast] = useKlic('nastaveni', {});
  const [stav] = useKlic('mistni:sync', {});
  const [synchronizuji, setSynchronizuji] = useState(false);

  const syncTed = async () => {
    setSynchronizuji(true);
    const r = await synchronizuj();
    setSynchronizuji(false);
    oznam(r.ok ? `Synchronizováno${r.prevzato ? `, staženo ${r.prevzato} změn` : ''}` : r.duvod === 'offline' ? 'Jsi offline nebo chybí nastavení.' : `Chyba: ${r.duvod}`);
  };

  const stahnoutZalohu = () => {
    const blob = new Blob([JSON.stringify(exportuj(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kubis-den-zaloha-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const nahratZalohu = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const n = importuj(JSON.parse(await f.text()));
      oznam(`Obnoveno ${n} položek`);
    } catch {
      oznam('Soubor se nepodařilo přečíst.');
    }
    e.target.value = '';
  };

  const adresa = location.origin + location.pathname;

  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Jak to funguje</div>
          <h1>Nastavení</h1>
        </div>
      </header>

      <section class="karta" aria-labelledby="n-claude">
        <div class="karta-hlava">
          <h2 id="n-claude">
            <KeyRound size={20} aria-hidden="true" /> Claude
          </h2>
        </div>
        <div class="sloupec">
          <TajnePole
            popis="API klíč"
            hodnota={tajne.apiKey || ''}
            zmena={(v) => setTajne({ ...tajne, apiKey: v })}
            napoveda="Vytvoříš ho v Claude Console (platform.claude.com) v sekci API keys. Uloží se jen v tomto zařízení a nesynchronizuje se, na iPhonu a Macu ho vlož zvlášť."
          />
          <label class="pole">
            <span>Model</span>
            <select class="vstup" value={nast.model || VYCHOZI_MODEL} onChange={(e) => setNast({ ...nast, model: e.target.value })}>
              {MODELY.map((m) => (
                <option value={m.id}>{m.nazev}</option>
              ))}
            </select>
            <span class="napoveda">Platí se podle použití. Jedno večerní plánování s Opusem vyjde řádově na pár korun.</span>
          </label>
        </div>
      </section>

      <section class="karta" aria-labelledby="n-sync">
        <div class="karta-hlava">
          <h2 id="n-sync">
            <RefreshCw size={20} aria-hidden="true" /> Synchronizace iPhone ↔ Mac
          </h2>
        </div>
        <div class="sloupec">
          <p class="male tlumene" style={{ margin: 0 }}>
            Data se ukládají v zařízení a fungují offline. Když jsi online, posílají se do tvého soukromého repa na GitHubu, odkud si je bere druhé zařízení.
          </p>
          <label class="pole">
            <span>Repo (vlastník/název)</span>
            <input class="vstup" value={tajne.ghRepo || ''} placeholder="VitezslavK/kubis-den-data" onChange={(e) => setTajne({ ...tajne, ghRepo: e.target.value.trim() })} spellcheck={false} autoCapitalize="off" />
          </label>
          <TajnePole
            popis="GitHub token"
            hodnota={tajne.ghToken || ''}
            zmena={(v) => setTajne({ ...tajne, ghToken: v })}
            napoveda="GitHub → Settings → Developer settings → Fine-grained tokens. Přístup jen k datovému repu, oprávnění Contents: Read and write."
          />
          <button type="button" class="tl hlavni" onClick={syncTed} disabled={!nastaveno() || synchronizuji}>
            <RefreshCw size={18} /> {synchronizuji ? 'Synchronizuji…' : 'Synchronizovat teď'}
          </button>
          <p class="male tlumene" style={{ margin: 0 }} aria-live="polite">
            {stav.chyba ? (
              <span style={{ color: 'var(--nebezpeci)' }}>Poslední pokus selhal: {stav.chyba}</span>
            ) : stav.posledni ? (
              `Naposledy ${new Date(stav.posledni).toLocaleString('cs-CZ')}`
            ) : (
              'Zatím nesynchronizováno'
            )}
            {stav.spinave?.length ? ` · čeká ${stav.spinave.length} souborů` : ''}
          </p>
        </div>
      </section>

      <section class="karta" aria-labelledby="n-budicek">
        <div class="karta-hlava">
          <h2 id="n-budicek">
            <AlarmClock size={20} aria-hidden="true" /> Budíček na plánování
          </h2>
        </div>
        <div class="sloupec">
          <label class="pole">
            <span>Čas</span>
            <input class="vstup" type="time" value={nast.budicek || '22:30'} onChange={(e) => setNast({ ...nast, budicek: e.target.value })} />
          </label>
          <p class="male tlumene" style={{ margin: 0 }}>
            Když otevřeš Kubis Productive po tomhle čase a zítřek ještě nemáš naplánovaný, aplikace skočí rovnou do plánování. Na Macu tě upozorní aplikace Kubis Productive.
          </p>
          <p class="male tlumene" style={{ margin: 0 }}>
            <strong>Na iPhonu:</strong> webová aplikace se sama vzbudit neumí. V Hodinách si nastav budík na {nast.budicek || '22:30'} s opakováním každý den a názvem „Kubis Productive“. Ve druhé fázi ho nahradí automatizace ve Zkratkách.
          </p>
          <button
            type="button"
            class="tl"
            onClick={async () => {
              const r = await povolUpozorneni();
              oznam(r === 'granted' ? 'Upozornění povolena' : r === 'nepodporovano' ? 'Tento prohlížeč upozornění nepodporuje' : 'Upozornění nejsou povolena');
            }}
          >
            <Bell size={18} /> Povolit upozornění
          </button>
        </div>
      </section>

      <section class="karta" aria-labelledby="n-instalace">
        <div class="karta-hlava">
          <h2 id="n-instalace">
            <Smartphone size={20} aria-hidden="true" /> Na plochu
          </h2>
        </div>
        <ul class="male" style={{ margin: 0, paddingLeft: 20 }}>
          <li>
            <strong>iPhone:</strong> otevři {adresa} v Safari → Sdílet → Přidat na plochu.
          </li>
          <li>
            <strong>Mac:</strong> aplikace Kubis Productive ve složce Aplikace (okno a hlídač v liště v jednom). Má vlastní úložiště, takže v ní jednou nastav GitHub token, nebo do ní nahraj zálohu.
          </li>
          <li>Po prvním otevření funguje i bez internetu.</li>
        </ul>
      </section>

      <section class="karta" aria-labelledby="n-zaloha">
        <div class="karta-hlava">
          <h2 id="n-zaloha">
            <Download size={20} aria-hidden="true" /> Záloha
          </h2>
        </div>
        <div class="radek">
          <button type="button" class="tl" onClick={stahnoutZalohu}>
            <Download size={18} /> Stáhnout zálohu
          </button>
          <label class="tl" style={{ cursor: 'pointer' }}>
            <Upload size={18} /> Obnovit ze zálohy
            <input type="file" accept="application/json,.json" onChange={nahratZalohu} style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} />
          </label>
        </div>
        <p class="napoveda">Obnova doplní chybějící data a přepíše jen to, co máš starší než v záloze.</p>
      </section>
    </>
  );
}
