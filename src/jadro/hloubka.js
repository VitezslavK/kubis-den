// 3D náklon karet za ukazatelem (myš, trackpad i prst) s leskem v místě ukazatele.
// Karty čtou proměnné --rx, --ry (náklon) a --mx, --my, --lesk (lesk) ze styl.css.
const KARTY = '.karta, .dlazdice > div, .dlazdice-odkaz';
const MAX = 7; // stupňů

export function spustHloubku() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let karta = null;
  let snimek = 0;
  let posledni = null;

  const pust = () => {
    if (!karta) return;
    karta.classList.remove('naklon');
    karta.style.removeProperty('--rx');
    karta.style.removeProperty('--ry');
    karta.style.setProperty('--lesk', '0');
    karta = null;
  };

  const vykresli = () => {
    snimek = 0;
    const e = posledni;
    const cil = e.target instanceof Element ? e.target.closest(KARTY) : null;
    if (cil !== karta) {
      pust();
      // Panely (dialogy) se nenaklánějí.
      if (!cil || cil.closest('.panel')) return;
      karta = cil;
      karta.classList.add('naklon');
    }
    if (!karta) return;
    const r = karta.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    // Velké karty se naklánějí méně, aby se nečetly špatně.
    const sila = MAX * Math.min(1, 320 / Math.max(r.width, r.height));
    karta.style.setProperty('--ry', `${((x - 0.5) * 2 * sila).toFixed(2)}deg`);
    karta.style.setProperty('--rx', `${((0.5 - y) * 2 * sila).toFixed(2)}deg`);
    karta.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    karta.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    karta.style.setProperty('--lesk', '1');
  };

  const pohyb = (e) => {
    posledni = e;
    if (!snimek) snimek = requestAnimationFrame(vykresli);
  };

  document.addEventListener('pointermove', pohyb, { passive: true });
  document.addEventListener('pointerdown', pohyb, { passive: true });
  // Prst: po zvednutí karta dosedne zpět.
  document.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && pust(), { passive: true });
  document.addEventListener('pointercancel', pust, { passive: true });
  document.addEventListener('pointerleave', pust, { passive: true });
  window.addEventListener('blur', pust);
}
