import { useEffect, useState } from 'preact/hooks';
import { Sun, CalendarCheck, FolderKanban, Trophy, LayoutGrid } from 'lucide-preact';
import { Oznameni } from './komponenty.jsx';
import { Dnes } from './obrazovky/Dnes.jsx';
import { Plan } from './obrazovky/Plan.jsx';
import { Projekty } from './obrazovky/Projekty.jsx';
import { Prehled } from './obrazovky/Prehled.jsx';
import { Vice } from './obrazovky/Vice.jsx';
import { Gym } from './obrazovky/Gym.jsx';
import { Vlak } from './obrazovky/Vlak.jsx';
import { Akademie } from './obrazovky/Akademie.jsx';
import { Hlidac } from './obrazovky/Hlidac.jsx';
import { Statistiky } from './obrazovky/Statistiky.jsx';
import { Nastaveni } from './obrazovky/Nastaveni.jsx';
import { spustBudicek } from './jadro/budicek.js';

const NAV = [
  { cesta: 'dnes', nazev: 'Dnes', Ikona: Sun },
  { cesta: 'plan', nazev: 'Plán', Ikona: CalendarCheck },
  { cesta: 'projekty', nazev: 'Projekty', Ikona: FolderKanban },
  { cesta: 'prehled', nazev: 'Přehled', Ikona: Trophy },
  { cesta: 'vice', nazev: 'Více', Ikona: LayoutGrid },
];

const OBRAZOVKY = { dnes: Dnes, plan: Plan, projekty: Projekty, prehled: Prehled, vice: Vice, gym: Gym, vlak: Vlak, akademie: Akademie, hlidac: Hlidac, statistiky: Statistiky, nastaveni: Nastaveni };
const POD_VICE = ['gym', 'vlak', 'akademie', 'hlidac', 'nastaveni'];

function ctiCestu() {
  const h = location.hash.replace(/^#\/?/, '');
  const [cesta, dotaz = ''] = h.split('?');
  return { cesta: OBRAZOVKY[cesta] ? cesta : 'dnes', parametry: new URLSearchParams(dotaz) };
}

export function App() {
  const [{ cesta, parametry }, setCesta] = useState(ctiCestu);
  useEffect(() => {
    const zmena = () => {
      setCesta(ctiCestu());
      window.scrollTo(0, 0);
      document.getElementById('obsah')?.focus({ preventScroll: true });
    };
    window.addEventListener('hashchange', zmena);
    spustBudicek();
    return () => window.removeEventListener('hashchange', zmena);
  }, []);
  const Obrazovka = OBRAZOVKY[cesta];
  const aktivni = POD_VICE.includes(cesta) ? 'vice' : cesta === 'statistiky' ? 'prehled' : cesta;
  return (
    <div class="aplikace">
      <a class="preskocit" href="#obsah" onClick={(e) => (e.preventDefault(), document.getElementById('obsah').focus())}>
        Přeskočit na obsah
      </a>
      <nav class="navigace" aria-label="Hlavní navigace">
        <div class="logo">Kubis Productive</div>
        {NAV.map(({ cesta: c, nazev, Ikona }) => (
          <a href={`#/${c}`} aria-current={aktivni === c ? 'page' : undefined}>
            <Ikona size={22} aria-hidden="true" />
            {nazev}
          </a>
        ))}
      </nav>
      <main class="obsah" id="obsah" tabIndex={-1} style={{ outline: 'none' }}>
        <Obrazovka parametry={parametry} />
      </main>
      <Oznameni />
    </div>
  );
}
