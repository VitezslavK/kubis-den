import { useEffect, useState } from 'preact/hooks';
import { Sun, ChartColumn } from 'lucide-preact';
import { Oznameni } from './komponenty.jsx';
import { Dnes } from './obrazovky/Dnes.jsx';
import { Prehled } from './obrazovky/Prehled.jsx';
import { Hlidac } from './obrazovky/Hlidac.jsx';
import { Nastaveni } from './obrazovky/Nastaveni.jsx';

const NAV = [
  { cesta: 'dnes', nazev: 'Dnes', Ikona: Sun },
  { cesta: 'prehled', nazev: 'Přehled', Ikona: ChartColumn },
];

const OBRAZOVKY = { dnes: Dnes, prehled: Prehled, hlidac: Hlidac, nastaveni: Nastaveni };
// Staré adresy (Projekty, Více, Gym, Vlak, Akademie jsou teď součástí Dnes).
const PRESMEROVANI = { statistiky: 'prehled' };

function ctiCestu() {
  const h = location.hash.replace(/^#\/?/, '');
  const [cesta, dotaz = ''] = h.split('?');
  const c = PRESMEROVANI[cesta] || cesta;
  return { cesta: OBRAZOVKY[c] ? c : 'dnes', parametry: new URLSearchParams(dotaz) };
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
    return () => window.removeEventListener('hashchange', zmena);
  }, []);
  const Obrazovka = OBRAZOVKY[cesta];
  const aktivni = cesta === 'prehled' ? 'prehled' : 'dnes';
  return (
    <div class="aplikace">
      <div class="scena" aria-hidden="true">
        <div class="svetlo s1" />
        <div class="svetlo s2" />
        <div class="obzor" />
        <div class="podlaha" />
      </div>
      <a class="preskocit" href="#obsah" onClick={(e) => (e.preventDefault(), document.getElementById('obsah').focus())}>
        Přeskočit na obsah
      </a>
      <nav class="navigace" aria-label="Hlavní navigace">
        <div class="logo">
          <span>Kubis</span>
          <span>Productive</span>
        </div>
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
