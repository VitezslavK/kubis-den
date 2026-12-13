import { ShieldCheck, Download, Workflow, AlarmClock, CircleCheck, CircleDashed, Laptop, Smartphone, Copy, ChevronLeft } from 'lucide-preact';
import { oznam } from '../komponenty.jsx';
import { useKlic } from '../jadro/uloziste.js';
import { hlidac, ZDROJE } from '../jadro/model.js';
import { nastaveno } from '../jadro/sync.js';

const ZKRATKY = [
  { soubor: 'Kubis Hlidac.shortcut', nazev: 'Kubis Hlídač', popis: 'Měří YouTube a Instagram, po limitu tě z YouTube vyhodí, u Instagramu se zeptá na reelsky. Když pustí, připomene každodenní aktivity, které máš dnes ještě nesplněné. Při přidání se zeptá na denní limity, repo a GitHub token (bez tokenu nepřipomíná).' },
  { soubor: 'Kubis Vecer.shortcut', nazev: 'Kubis Večer', popis: 'Ve 22:30 připomene večerní kontrolu (odškrtat hotové, dopsat jídlo), pošle dnešní čas z telefonu do aplikace a vyjmenuje každodenní aktivity, které dnes ještě zbývají. Při přidání se zeptá na repo a GitHub token (stejný jako v Nastavení).' },
];

const AUTOMATIZACE = [
  ['YouTube', 'Je otevřena', 'yt-start'],
  ['YouTube', 'Je zavřena', 'yt-stop'],
  ['Instagram', 'Je otevřena', 'ig-start'],
  ['Instagram', 'Je zavřena', 'ig-stop'],
];

const CEKA = {
  'hlidac:telefon': 'Z iPhonu zatím nic nepřišlo. Data se posílají večer zkratkou Kubis Večer.',
  'hlidac:mac': 'Z Macu zatím nic nepřišlo. Aplikace Kubis Productive pro Mac zapisuje data rovnou do sebe a pro iPhone je každých 10 minut posílá přes GitHub (potřebuje token v Nastavení).',
};

function StavZdroje({ klic, nazev }) {
  useKlic(klic, null);
  const h = hlidac(klic);
  return (
    <p class="radek male" style={{ margin: 0, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
      {h ? (
        <CircleCheck size={18} aria-hidden="true" style={{ color: 'var(--akcent)', flexShrink: 0 }} />
      ) : (
        <CircleDashed size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
      )}
      <span>{h ? `${nazev}: data dorazila ${h.odeslano ? new Date(h.odeslano).toLocaleString('cs-CZ') : ''}.` : CEKA[klic]}</span>
    </p>
  );
}

// Widget v aplikaci pro iPhone si data stahuje sám a token mu jde vložit jen
// v jeho nastavení (bezplatný Apple účet nedovolí sdílet data s aplikací).
function IphoneKarta() {
  const [tajne] = useKlic('mistni:tajne', {});
  const token = (tajne && tajne.ghToken) || '';
  const kopiruj = async () => {
    try {
      await navigator.clipboard.writeText(token);
      oznam('Token zkopírován, vlož ho do nastavení widgetu');
    } catch {
      oznam('Kopírování nejde, zkopíruj token z Nastavení ručně');
    }
  };
  return (
    <section class="karta" aria-labelledby="h-iphone">
      <div class="karta-hlava">
        <h2 id="h-iphone">
          <Smartphone size={20} aria-hidden="true" /> Aplikace a widget pro iPhone
        </h2>
      </div>
      <p class="male" style={{ marginTop: 0 }}>
        Kubis Productive pro iPhone je vlastní aplikace s widgetem každodenních aktivit (kolik máš splněno, co zbývá a v kolik, i na zamčené
        obrazovce). Instaluje se z Macu, není v App Store.
      </p>
      <ol class="male" style={{ margin: 0, paddingLeft: 20 }}>
        <li>V aplikaci na iPhonu zapni Nastavení → Synchronizace (má vlastní úložiště, odděleně od Safari).</li>
        <li>Na ploše podrž prst → Upravit → Přidat widget → Kubis Productive a vyber velikost.</li>
        <li>
          Klepni na <strong>Kopírovat token pro widget</strong>, pak podrž widget → Upravit widget a token vlož do pole GitHub token.
        </li>
      </ol>
      <div class="radek" style={{ marginTop: 12 }}>
        <button type="button" class="tl" disabled={!token} onClick={kopiruj}>
          <Copy size={18} /> Kopírovat token pro widget
        </button>
      </div>
      {!token && <p class="napoveda">Token se dá zkopírovat, až ho tady nastavíš v Nastavení → Synchronizace.</p>}
      <p class="napoveda" style={{ marginBottom: 0 }}>
        S bezplatným Apple ID instalace platí 7 dní. Mac ji sám obnovuje přes Wi-Fi (ios/obnova.sh); když se to nedaří, upozorní tě, ať iPhone připojíš kabelem. Data zůstávají.
      </p>
    </section>
  );
}

export function Hlidac() {
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">YouTube a Instagram na iPhonu i Macu</div>
          <h1>Hlídač</h1>
        </div>
        <a class="tl" href="#/nastaveni">
          <ChevronLeft size={18} aria-hidden="true" /> Nastavení
        </a>
      </header>

      <section class="karta" aria-labelledby="h-stav">
        <div class="karta-hlava">
          <h2 id="h-stav">
            <ShieldCheck size={20} aria-hidden="true" /> Stav
          </h2>
        </div>
        <div class="sloupec">
          {ZDROJE.map((z) => (
            <StavZdroje {...z} />
          ))}
          {!nastaveno() && <p class="napoveda" style={{ margin: 0 }}>Aby data dorazila sem, zapni synchronizaci v Nastavení.</p>}
        </div>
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
            <AlarmClock size={20} aria-hidden="true" /> 3. Večer ve 22:30
          </h2>
        </div>
        <p class="male" style={{ margin: 0 }}>
          Automatizace → + → Denní doba → 22:30, Denně, <strong>Spustit okamžitě</strong> → akce Spustit zkratku → Kubis Večer. Večer pak přijde
          upozornění a čas z telefonu se objeví v aplikaci. Kubis Večer můžeš spustit i ručně, když chceš data poslat dřív.
        </p>
        <p class="napoveda" style={{ marginBottom: 0 }}>
          Každodenní aktivity si zkratky berou ze synchronizace, takže vidí, co jsi odškrtl na kterémkoli zařízení (jakmile se to synchronizuje). Kdo
          má zkratky z dřívějška, musí je stáhnout a přidat znovu.
        </p>
      </section>

      <IphoneKarta />

      <section class="karta" aria-labelledby="h-mac">
        <div class="karta-hlava">
          <h2 id="h-mac">
            <Laptop size={20} aria-hidden="true" /> Hlídač na Macu
          </h2>
        </div>
        <ul class="male" style={{ margin: 0, paddingLeft: 20 }}>
          <li>Na Macu je Kubis Productive jedna aplikace: okno s touhle aplikací a hlídač v horní liště. Zavřením okna se jen schová a hlídač běží dál. ⌘Q nebo Ukončit v Docku vypne aplikaci i hlídač.</li>
          <li>V liště jsou přesýpací hodiny s údajem „YT 12/30“ (minuty na YouTube z denního limitu) a „✓ 2/3“ (splněné každodenní aktivity).</li>
          <li>Měří čas v aplikacích a na webech v Safari, jen když u Macu opravdu jsi. U YouTube a Instagramu počítá i video bez pohybu myši.</li>
          <li>Po limitu zavře panel s YouTube nebo Instagramem a ukáže tuhle aplikaci, reelsky přesměruje rovnou na zprávy. V naplánovaný čas připomene každodenní aktivity.</li>
          <li>Při prvním YouTube se macOS zeptá, jestli smí ovládat Safari. Dej Povolit, jinak weby nepozná.</li>
          <li>Data z Macu vidíš tady hned. Pro iPhone je posílá přes GitHub token z Nastavení. V menu v liště jsou limity a Spouštět po přihlášení.</li>
        </ul>
      </section>
    </>
  );
}
