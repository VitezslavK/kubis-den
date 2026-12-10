// Úložiště: všechna data žijí v IndexedDB v zařízení a v paměti pro rychlé čtení.
// Každý klíč má podobu { _t: čas poslední změny, v: hodnota }. Podle _t se
// při synchronizaci rozhoduje, která verze vyhraje.
// Klíče začínající „mistni:“ se nikdy nesynchronizují (API klíč, token, stav).

import { createStore, entries, set as idbSet } from 'idb-keyval';
import { useEffect, useState, useCallback } from 'preact/hooks';

const db = createStore('kubis-den', 'data');
const pamet = new Map();
const posluchaci = new Map();
const posluchaciZmen = new Set();

// Víc otevřených oken aplikace (třeba Safari a plánování v druhé záložce): každé má
// vlastní paměť, proto si změny posílají, aby starší okno nepřepsalo novější data.
const kanal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('kubis-den') : null;
if (kanal)
  kanal.onmessage = ({ data }) => {
    const mam = pamet.get(data?.klic);
    if (!data?.z || (mam && mam._t >= data.z._t)) return;
    pamet.set(data.klic, data.z);
    oznam(data.klic);
  };

export async function nacti() {
  const vse = await entries(db);
  for (const [k, z] of vse) pamet.set(k, z);
}

export function ziskej(klic, vychozi) {
  const z = pamet.get(klic);
  return z && z.v !== undefined && z.v !== null ? z.v : vychozi;
}

export function zaznam(klic) {
  return pamet.get(klic);
}

export function vsechnyKlice() {
  return [...pamet.keys()];
}

function oznam(klic) {
  for (const fn of posluchaci.get(klic) || []) fn();
}

export function uloz(klic, hodnota) {
  const z = { _t: Date.now(), v: hodnota };
  pamet.set(klic, z);
  idbSet(klic, z, db);
  oznam(klic);
  kanal?.postMessage({ klic, z });
  if (!klic.startsWith('mistni:')) for (const fn of posluchaciZmen) fn(klic);
}

// Zápis verze, která přišla ze synchronizace (nezakládá novou změnu).
export function prevezmi(klic, z) {
  pamet.set(klic, z);
  idbSet(klic, z, db);
  oznam(klic);
  kanal?.postMessage({ klic, z });
}

export function priZmene(fn) {
  posluchaciZmen.add(fn);
  return () => posluchaciZmen.delete(fn);
}

export function sleduj(klic, fn) {
  if (!posluchaci.has(klic)) posluchaci.set(klic, new Set());
  posluchaci.get(klic).add(fn);
  return () => posluchaci.get(klic).delete(fn);
}

export function useKlic(klic, vychozi) {
  const [, prekresli] = useState(0);
  useEffect(() => sleduj(klic, () => prekresli((n) => n + 1)), [klic]);
  const hodnota = ziskej(klic, vychozi);
  const nastav = useCallback(
    (nova) => uloz(klic, typeof nova === 'function' ? nova(ziskej(klic, vychozi)) : nova),
    [klic]
  );
  return [hodnota, nastav];
}

// Překreslení při změně kteréhokoli klíče z výčtu (např. přehled za týden).
export function useKlice(klice) {
  const [, prekresli] = useState(0);
  const podpis = klice.join('|');
  useEffect(() => {
    const odhlas = klice.map((k) => sleduj(k, () => prekresli((n) => n + 1)));
    return () => odhlas.forEach((fn) => fn());
  }, [podpis]);
}

export function id() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function exportuj() {
  const out = {};
  for (const [k, z] of pamet) if (!k.startsWith('mistni:')) out[k] = z;
  return out;
}

export function importuj(data) {
  let n = 0;
  for (const [k, z] of Object.entries(data)) {
    if (k.startsWith('mistni:') || !z || typeof z._t !== 'number') continue;
    const mam = pamet.get(k);
    if (!mam || z._t > mam._t) {
      prevezmi(k, z);
      n++;
      for (const fn of posluchaciZmen) fn(k);
    }
  }
  return n;
}
