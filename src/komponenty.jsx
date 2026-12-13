import { useEffect, useRef, useState } from 'preact/hooks';
import { Check, Trash2, X, Plus } from 'lucide-preact';
import { createPortal } from 'preact/compat';
import { KATEGORIE, KAT } from './jadro/model.js';

export function Tecka({ kat }) {
  return <span class="tecka" style={{ background: `var(--k-${kat})` }} aria-hidden="true" />;
}

export function KatStitek({ kat }) {
  return (
    <span class="stitek">
      <Tecka kat={kat} />
      {KAT[kat]?.nazev || kat}
    </span>
  );
}

export function VyberKategorie({ hodnota, zmena, jen }) {
  const seznam = jen ? KATEGORIE.filter((k) => jen.includes(k.id)) : KATEGORIE;
  return (
    <div class="cipy" role="group" aria-label="Kategorie">
      {seznam.map((k) => (
        <button type="button" class="cip" aria-pressed={hodnota === k.id} onClick={() => zmena(k.id)}>
          <Tecka kat={k.id} />
          {k.nazev}
        </button>
      ))}
    </div>
  );
}

export function Zaskrtavatko({ hotovo, zmena, popis }) {
  return (
    <button type="button" class="zaskrtavatko" role="checkbox" aria-checked={hotovo} aria-label={popis} onClick={() => zmena(!hotovo)}>
      {hotovo && <Check size={18} strokeWidth={3} aria-hidden="true" />}
    </button>
  );
}

export function Panel({ nadpis, zavrit, children }) {
  const ref = useRef();
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && zavrit();
    document.addEventListener('keydown', esc);
    const prvni = ref.current?.querySelector('input, textarea, select, button:not(.zavrit)');
    prvni?.focus();
    return () => document.removeEventListener('keydown', esc);
  }, []);
  // Do body, aby ho neovlivnil 3D náklon karty, ve které je panel zapsaný.
  return createPortal(
    <div class="zaves" onClick={(e) => e.target === e.currentTarget && zavrit()}>
      <div class="panel" role="dialog" aria-modal="true" aria-label={nadpis} ref={ref}>
        <div class="karta-hlava">
          <h2>{nadpis}</h2>
          <button type="button" class="tl ikona zavrit" onClick={zavrit} aria-label="Zavřít">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function Smazat({ akce, popis = 'Smazat' }) {
  return (
    <button type="button" class="tl ikona" onClick={akce} aria-label={popis} title={popis}>
      <Trash2 size={18} />
    </button>
  );
}

// Rychlé přidání položky jedním řádkem.
export function RychlePridani({ zastupny, pridat, popis }) {
  const [text, setText] = useState('');
  const odeslat = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    pridat(text.trim());
    setText('');
  };
  return (
    <form class="psani" onSubmit={odeslat} style={{ marginTop: 12 }}>
      <label class="pole">
        <span class="sr-only">
          {popis}
        </span>
        <input class="vstup" value={text} onInput={(e) => setText(e.target.value)} placeholder={zastupny} aria-label={popis} />
      </label>
      <button class="tl hlavni ikona" style={{ background: 'var(--primarni)' }} type="submit" aria-label="Přidat" disabled={!text.trim()}>
        <Plus size={22} color="var(--na-primarni)" />
      </button>
    </form>
  );
}

let zobrazOznameni = () => {};
export function oznam(text) {
  zobrazOznameni(text);
}

export function Oznameni() {
  const [text, setText] = useState('');
  useEffect(() => {
    let t;
    zobrazOznameni = (x) => {
      setText(x);
      clearTimeout(t);
      t = setTimeout(() => setText(''), 3500);
    };
  }, []);
  if (!text) return null;
  return (
    <div class="oznameni" role="status" aria-live="polite">
      {text}
    </div>
  );
}

export function Prazdne({ children }) {
  return <p class="prazdne">{children}</p>;
}
