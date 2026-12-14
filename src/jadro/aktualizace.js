// Sama se obnoví na novou verzi. Aplikace (hlavně v okně na Macu a v iPhonu)
// bývá otevřená celé dny, takže by jinak pořád ukazovala starý kód.
// Kontroluje dist/verze.json při návratu do aplikace a každých 10 minut;
// viditelná aplikace se obnoví jen tehdy, když zrovna nepíšeš a není otevřený žádný panel.
/* global __VERZE__ */
const MOJE = typeof __VERZE__ === 'undefined' ? null : __VERZE__;

async function naWebu() {
  try {
    const r = await fetch(`./verze.json?t=${Date.now()}`, { cache: 'no-store' });
    return r.ok ? (await r.json()).verze : null;
  } catch {
    return null;
  }
}

const zaneprazdneny = () => {
  const a = document.activeElement;
  return (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || !!document.querySelector('[role="dialog"]');
};

let ceka = false;

async function zkontroluj() {
  if (!MOJE) return;
  const v = await naWebu();
  if (!v || v === MOJE) return;
  // Schované okno (třeba na Macu) se obnoví hned, viditelné jen když zrovna nepíšeš.
  if (document.visibilityState === 'visible' && zaneprazdneny()) {
    ceka = true;
    return;
  }
  location.reload();
}

export function spustAktualizace() {
  if (!MOJE) return;
  document.addEventListener('visibilitychange', zkontroluj);
  window.addEventListener('focus', zkontroluj);
  document.addEventListener('focusout', () => ceka && setTimeout(zkontroluj, 1500));
  setInterval(zkontroluj, 10 * 60 * 1000);
  setTimeout(zkontroluj, 5000);
}
