// Statistiky za období: vše se počítá z dnů a z dat hlídačů, nic se neukládá.
import { ziskej } from './uloziste.js';
import { KATEGORIE, PRODUKTIVNI, nactiDen, minutyPodleKategorii, bodyDne, bonusPlanovani, socialniDne, delkaMin } from './model.js';
import { poslednichDni, posun, nazevDne, dnes } from './datum.js';

export function denniRada(dny) {
  return dny.map((d) => {
    const den = nactiDen(d);
    const m = minutyPodleKategorii(den);
    const soc = socialniDne(d);
    const produktivni = PRODUKTIVNI.reduce((s, k) => s + (m[k] || 0), 0);
    const flakani = m.flakani || 0;
    const socialni = soc ? soc.youtube + soc.instagram : 0;
    const plan = den.plan || [];
    return {
      d,
      m,
      produktivni,
      flakani,
      socialni,
      ztraceno: flakani + socialni,
      body: bodyDne(den).b + bonusPlanovani(d),
      planu: plan.length,
      hotovo: plan.filter((p) => p.hotovo).length,
      vecerniPlan: !!den.planHotovVecer,
      trenink: !!den.trenink?.cviky?.length,
      denik: (den.denik || '').trim().length >= 40,
      nalada: den.nalada || 0,
      zaznamy: den.zaznamy || [],
      reelsNe: soc?.reelsNe || 0,
    };
  });
}

const prumer = (cisla) => (cisla.length ? cisla.reduce((a, b) => a + b, 0) / cisla.length : 0);

export function souhrn(dny) {
  const rada = denniRada(dny);
  const n = rada.length || 1;
  const soucet = (p) => rada.reduce((a, x) => a + x[p], 0);

  const kategorie = {};
  for (const x of rada) for (const [k, min] of Object.entries(x.m)) kategorie[k] = (kategorie[k] || 0) + min;

  const projektyMin = {};
  for (const x of rada) for (const z of x.zaznamy) if (z.projektId) projektyMin[z.projektId] = (projektyMin[z.projektId] || 0) + delkaMin(z);
  const nazvyProjektu = Object.fromEntries((ziskej('projekty', []) || []).map((p) => [p.id, p.nazev]));
  const projekty = Object.entries(projektyMin)
    .map(([id, min]) => ({ id, nazev: nazvyProjektu[id] || 'Smazaný projekt', min }))
    .sort((a, b) => b.min - a.min);

  // Průměr produktivního času podle dne v týdnu (jen dny, kdy se něco zapsalo).
  const tyden = {};
  for (const x of rada) {
    if (!x.zaznamy.length) continue;
    const den = nazevDne(x.d);
    (tyden[den] ||= []).push(x.produktivni);
  }
  const dnyTydne = Object.entries(tyden).map(([den, cisla]) => ({ den, prumer: prumer(cisla) }));
  const nejlepsiDenTydne = dnyTydne.length >= 2 ? dnyTydne.sort((a, b) => b.prumer - a.prumer)[0] : null;
  const nejlepsiDen = rada.reduce((a, x) => (x.produktivni > (a?.produktivni || 0) ? x : a), null);

  const planu = soucet('planu');
  const nalady = rada.map((x) => x.nalada).filter(Boolean);
  return {
    rada,
    dni: rada.length,
    zapsanychDni: rada.filter((x) => x.zaznamy.length).length,
    produktivni: soucet('produktivni'),
    ztraceno: soucet('ztraceno'),
    socialni: soucet('socialni'),
    flakani: soucet('flakani'),
    prumerProduktivni: soucet('produktivni') / n,
    prumerZtraceno: soucet('ztraceno') / n,
    body: soucet('body'),
    planu,
    hotovo: soucet('hotovo'),
    splneno: planu ? soucet('hotovo') / planu : null,
    vecernichPlanu: rada.filter((x) => x.vecerniPlan).length,
    treninku: rada.filter((x) => x.trenink).length,
    deniku: rada.filter((x) => x.denik).length,
    nalada: nalady.length ? prumer(nalady) : null,
    reelsNe: soucet('reelsNe'),
    kategorie: KATEGORIE.filter((k) => kategorie[k.id]).map((k) => ({ ...k, min: kategorie[k.id] })).sort((a, b) => b.min - a.min),
    projekty,
    nejlepsiDen: nejlepsiDen?.produktivni ? nejlepsiDen : null,
    nejlepsiDenTydne,
  };
}

// Aktuální období a stejně dlouhé období před ním (pro šipky nahoru/dolů).
export function obdobi(delka, konec = dnes()) {
  return {
    ted: poslednichDni(delka, konec),
    predtim: poslednichDni(delka, posun(konec, -delka)),
  };
}

// Krátký textový souhrn pro Clauda (týdenní rozbor).
export function textProClauda(s, p) {
  const h = (min) => `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`;
  const radky = [
    `Období: ${s.rada[0]?.d} až ${s.rada.at(-1)?.d} (${s.dni} dní, zapsáno ${s.zapsanychDni}).`,
    `Produktivně celkem ${h(s.produktivni)} (předtím ${h(p.produktivni)}), průměr ${h(s.prumerProduktivni)} denně.`,
    `Ztracený čas ${h(s.ztraceno)} (předtím ${h(p.ztraceno)}): z toho YouTube a Instagram ${h(s.socialni)}, flákání zapsané ručně ${h(s.flakani)}. Reelsky odmítnuty ${s.reelsNe}×.`,
    `Plán: splněno ${s.hotovo} z ${s.planu} úkolů${s.splneno !== null ? ` (${Math.round(s.splneno * 100)} %)` : ''}, večerní plánování ${s.vecernichPlanu}× z ${s.dni}.`,
    `Tréninky ${s.treninku}×, deník ${s.deniku}×${s.nalada ? `, průměrná nálada ${s.nalada.toFixed(1)} z 5` : ''}. Body ${s.body} (předtím ${p.body}).`,
    `Kategorie: ${s.kategorie.map((k) => `${k.nazev} ${h(k.min)}`).join(', ') || 'nic'}.`,
    `Projekty: ${s.projekty.map((x) => `${x.nazev} ${h(x.min)}`).join(', ') || 'nic'}.`,
    s.nejlepsiDenTydne ? `Nejproduktivnější den v týdnu: ${s.nejlepsiDenTydne.den}.` : '',
    'Po dnech (produktivně / ztraceno v minutách / splněno z plánu):',
    ...s.rada.map((x) => `- ${x.d}: ${Math.round(x.produktivni)} / ${Math.round(x.ztraceno)} / ${x.hotovo} z ${x.planu}`),
  ];
  return radky.filter(Boolean).join('\n');
}
