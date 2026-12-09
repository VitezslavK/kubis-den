import { Dumbbell, Train, GraduationCap, Settings, ChevronRight, RefreshCw, ShieldCheck } from 'lucide-preact';
import { useKlic } from '../jadro/uloziste.js';
import { nastaveno } from '../jadro/sync.js';

const POLOZKY = [
  { href: '#/gym', nazev: 'Gym', popis: 'Trénink, série a váhy', Ikona: Dumbbell },
  { href: '#/vlak', nazev: 'Ve vlaku', popis: 'Co dělat na cestě', Ikona: Train },
  { href: '#/akademie', nazev: 'Claude Akademie', popis: 'Úlohy a lekce', Ikona: GraduationCap },
  { href: '#/hlidac', nazev: 'Hlídač', popis: 'YouTube a Instagram na iPhonu, budíček', Ikona: ShieldCheck },
  { href: '#/nastaveni', nazev: 'Nastavení', popis: 'Claude, synchronizace, budíček, záloha', Ikona: Settings },
];

export function Vice() {
  const [stav] = useKlic('mistni:sync', {});
  return (
    <>
      <header class="hlavicka">
        <div>
          <div class="rukopis podnadpis">Všechno ostatní</div>
          <h1>Více</h1>
        </div>
      </header>
      {POLOZKY.map(({ href, nazev, popis, Ikona }) => (
        <a class="dlazdice-odkaz" href={href}>
          <span class="ikona-kruh">
            <Ikona size={22} />
          </span>
          <span class="roste">
            {nazev}
            <div class="male tlumene" style={{ fontWeight: 500 }}>
              {popis}
            </div>
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </a>
      ))}
      <p class="male tlumene radek" style={{ justifyContent: 'center', marginTop: 24 }}>
        <RefreshCw size={14} aria-hidden="true" />
        {nastaveno()
          ? stav.posledni
            ? `Synchronizováno ${new Date(stav.posledni).toLocaleString('cs-CZ')}`
            : 'Synchronizace čeká na první spojení'
          : 'Synchronizace vypnutá, data jsou jen v tomto zařízení'}
      </p>
    </>
  );
}
