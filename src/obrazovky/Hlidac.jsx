import { ShieldCheck, Download, Workflow, AlarmClock, CircleCheck, CircleDashed } from 'lucide-preact';
import { useKlic } from '../jadro/uloziste.js';
import { hlidac } from '../jadro/model.js';
import { nastaveno } from '../jadro/sync.js';

const ZKRATKY = [
  { soubor: 'Kubis Hlidac.shortcut', nazev: 'Kubis Hlídač', popis: 'Měří YouTube a Instagram, po limitu tě z YouTube vyhodí, u Instagramu se zeptá na reelsky. Při přidání se zeptá na denní limity.' },
  { soubor: 'Kubis Vecer.shortcut', nazev: 'Kubis Večer', popis: 'Ve 22:30 připomene plánování a pošle dnešní čas z telefonu do aplikace. Při přidání se zeptá na repo a GitHub token (stejný jako v Nastavení).' },
];

const AUTOMATIZACE = [
  ['YouTube', 'Je otevřena', 'yt-start'],
  ['YouTube', 'Je zavřena', 'yt-stop'],
  ['Instagram', 'Je otevřena', 'ig-start'],
  ['Instagram', 'Je zavřena', 'ig-stop'],
];

export function Hlidac() {
  useKlic('hlidac:telefon', null);
  const h = hlidac();
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">YouTube a Instagram na iPhonu</div>
          <h1>Hlídač</h1>
        </div>
      </header>

      <section class="karta" aria-labelledby="h-stav">
        <div class="karta-hlava">
          <h2 id="h-stav">
            <ShieldCheck size={20} aria-hidden="true" /> Stav
          </h2>
        </div>
        {h ? (
          <p class="radek male" style={{ margin: 0, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <CircleCheck size={18} aria-hidden="true" style={{ color: 'var(--akcent)', flexShrink: 0 }} />
            <span>Data z iPhonu dorazila {h.odeslano ? new Date(h.odeslano).toLocaleString('cs-CZ') : ''}.</span>
          </p>
        ) : (
          <p class="radek male" style={{ margin: 0, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <CircleDashed size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span>Z iPhonu zatím nic nepřišlo. Data se posílají večer zkratkou Kubis Večer{nastaveno() ? '' : ' a aplikace potřebuje zapnutou synchronizaci v Nastavení'}.</span>
          </p>
        )}
      </section>

      <section class="karta" aria-labelledby="h-zkratky">
        <div class="karta-hlava">
          <h2 id="h-zkratky">
            <Download size={20} aria-hidden="true" /> 1. Přidej dvě zkratky
          </h2>
        </div>
        <p class="napoveda" style={{ marginTop: 0 }}>
          Otevři tuhle stránku v Safari na iPhonu a klepni na zkratku. Otevřou se Zkratky s tlačítkem Přidat zkratku.
        </p>
        <div class="sloupec">
          {ZKRATKY.map((z) => (
            <a class="dlazdice-odkaz" href={`./zkratky/${encodeURIComponent(z.soubor)}`} download={z.soubor}>
              <span class="ikona-kruh">
                <Download size={22} />
              </span>
              <span class="roste">
                {z.nazev}
                <div class="male tlumene" style={{ fontWeight: 500 }}>
                  {z.popis}
                </div>
              </span>
            </a>
          ))}
        </div>
      </section>

      <section class="karta" aria-labelledby="h-auto">
        <div class="karta-hlava">
          <h2 id="h-auto">
            <Workflow size={20} aria-hidden="true" /> 2. Čtyři automatizace
          </h2>
        </div>
        <p class="male" style={{ marginTop: 0 }}>
          Ve Zkratkách: Automatizace → + → Aplikace. Pro každý řádek níže zvol aplikaci a stav, zapni <strong>Spustit okamžitě</strong>, pak Nová
          prázdná automatizace. Přidej akci <strong>Text</strong> s textem z tabulky a za ni <strong>Spustit zkratku</strong> → Kubis Hlídač (vstup
          nech na Text).
        </p>
        <table class="serie male">
            <thead>
              <tr>
                <th scope="col">Aplikace</th>
                <th scope="col">Když</th>
                <th scope="col">Text</th>
              </tr>
            </thead>
            <tbody>
              {AUTOMATIZACE.map(([app, kdy, text]) => (
                <tr>
                  <td>{app}</td>
                  <td>{kdy}</td>
                  <td>
                    <code>{text}</code>
                  </td>
                </tr>
              ))}
            </tbody>
        </table>
        <p class="napoveda" style={{ marginBottom: 0 }}>
          Každá musí být zvlášť, aby hlídač poznal, jestli se aplikace otevřela, nebo zavřela.
        </p>
      </section>

      <section class="karta" aria-labelledby="h-vecer">
        <div class="karta-hlava">
          <h2 id="h-vecer">
            <AlarmClock size={20} aria-hidden="true" /> 3. Budíček ve 22:30
          </h2>
        </div>
        <p class="male" style={{ margin: 0 }}>
          Automatizace → + → Denní doba → 22:30, Denně, <strong>Spustit okamžitě</strong> → akce Spustit zkratku → Kubis Večer. Večer pak přijde
          upozornění a čas z telefonu se objeví v aplikaci. Kubis Večer můžeš spustit i ručně, když chceš data poslat dřív.
        </p>
      </section>
    </>
  );
}
