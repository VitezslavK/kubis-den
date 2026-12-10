// Budíček na večerní plánování. Když je aplikace otevřená (třeba na Macu),
// ve 22:30 upozorní sama. Na iPhonu budíček spolehlivě obstará automatizace
// ve Zkratkách, která otevře adresu …/#/plan?vecer=1 (návod je v Nastavení).

import { ziskej, uloz } from './uloziste.js';
import { dnes, zitra } from './datum.js';
import { nactiDen } from './model.js';

export function casBudicku() {
  return ziskej('nastaveni', {}).budicek || '22:30';
}

function zkontroluj() {
  const [h, m] = casBudicku().split(':').map(Number);
  const ted = new Date();
  if (ted.getHours() * 60 + ted.getMinutes() < h * 60 + m) return;
  const klic = 'mistni:budicek';
  if (ziskej(klic, '') === dnes()) return;
  if (nactiDen(zitra()).planHotovVecer) return;
  uloz(klic, dnes());
  const text = 'Je čas naplánovat zítřek. Pět minut a máš hotovo.';
  if ('Notification' in window && Notification.permission === 'granted') {
    navigator.serviceWorker?.ready
      .then((r) => r.showNotification('Kubis Productive', { body: text, tag: 'vecer', data: { url: './#/plan?vecer=1' } }))
      .catch(() => new Notification('Kubis Productive', { body: text }));
  }
  if (!location.hash.startsWith('#/plan')) location.hash = '#/plan?vecer=1';
}

export function spustBudicek() {
  zkontroluj();
  setInterval(zkontroluj, 30 * 1000);
}

export async function povolUpozorneni() {
  if (!('Notification' in window)) return 'nepodporovano';
  return Notification.requestPermission();
}
