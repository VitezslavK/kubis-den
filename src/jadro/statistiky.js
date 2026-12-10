// Statistiky za období: vše se počítá z dnů a z dat hlídačů, nic se neukládá.
import { ziskej } from './uloziste.js';
import { KATEGORIE, PRODUKTIVNI, navykyDne, serieNavyku, nactiDen, minutyPodleKategorii, bodyDne, bonusPlanovani, socialniDne, delkaMin } from './model.js';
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
      navyky: navykyDne(d).map((n) => ({ id: n.id, splneno: !!den.navyky?.[n.id], cas: den.navykyCas?.[n.id] || '' })),
      mac: soc?.celkemMac || 0,
      macAplikace: soc?.aplikace || null,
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

  // Mac: součet aplikací a webů za období (z pomocníka v liště).
  const macMin = {};
  for (const x of rada) for (const [k, min] of Object.entries(x.macAplikace || {})) macMin[k] = (macMin[k] || 0) + Number(min || 0);
  const macDni = rada.filter((x) => x.mac > 0).length;
  const mac = {
    celkem: soucet('mac'),
    dni: macDni,
    aplikace: Object.entries(macMin)
      .map(([nazev, min]) => ({ nazev, min }))
      .sort((a, b) => b.min - a.min)
      .slice(0, 10),
  };

  // Každodenní aktivity: kolik dní z těch, kdy byla aktivní, je splněná.
  const definice = Object.fromEntries((ziskej('navyky', []) || []).map((n) => [n.id, n]));
  const navykyMapa = {};
  for (const x of rada)
    for (const n of x.navyky) {
      if (x.d === dnes() && !n.splneno) continue; // dnešek ještě běží, nesplněná se zatím nepočítá
      const z = (navykyMapa[n.id] ||= {
        id: n.id,
        nazev: definice[n.id]?.nazev || 'Smazaná aktivita',
        min: definice[n.id]?.min || 0,
        dni: 0,
        splneno: 0,
        vynechane: [],
        sCasem: 0,
        sCasemSplneno: 0,
        nejdelsiSerie: 0,
        _rada: 0,
      });
      z.dni++;
      if (n.splneno) {
        z.splneno++;
        z._rada++;
        z.nejdelsiSerie = Math.max(z.nejdelsiSerie, z._rada);
      } else {
        z._rada = 0;
        z.vynechane.push(x.d);
      }
      if (n.cas) {
        z.sCasem++;
        if (n.splneno) z.sCasemSplneno++;
      }
    }
  const konecObdobi = rada.at(-1)?.d;
  for (const z of Object.values(navykyMapa)) {
    delete z._rada;
    z.serieTed = konecObdobi ? serieNavyku(z.id, konecObdobi) : 0;
  }
  const navyky = Object.values(navykyMapa).sort((a, b) => b.splneno / b.dni - a.splneno / a.dni);
  const navykyDni = navyky.reduce((a, z) => a + z.dni, 0);
  const navykySplneno = navyky.reduce((a, z) => a + z.splneno, 0);

  // Ve kterém dni týdne se každodenní aktivity vynechávají nejčastěji (podíl, ne počet).
  const vynechaniPodleDne = {};
  for (const x of rada)
    for (const n of x.navyky) {
      if (x.d === dnes() && !n.splneno) continue;
      const den = nazevDne(x.d);
      const z = (vynechaniPodleDne[den] ||= { den, dni: 0, vynechano: 0, data: new Set() });
      z.dni++;
      z.data.add(x.d);
      if (!n.splneno) z.vynechano++;
    }
  const nejhorsiDenNavyku =
    Object.values(vynechaniPodleDne)
      .filter((z) => z.data.size >= 2 && z.vynechano >= 2) // aspoň dva různé týdny, jinak to není vzorec
      .sort((a, b) => b.vynechano / b.dni - a.vynechano / a.dni)[0] || null;
  const sCasem = navyky.reduce((a, z) => a + z.sCasem, 0);
  const sCasemSplneno = navyky.reduce((a, z) => a + z.sCasemSplneno, 0);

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
    mac,
    navyky,
    navykyDni,
    navykySplneno,
    navykyPodil: navykyDni ? navykySplneno / navykyDni : null,
    nejhorsiDenNavyku,
    navykyCas: { sCasem, sCasemSplneno, bezCasu: navykyDni - sCasem, bezCasuSplneno: navykySplneno - sCasemSplneno },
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

const KRATKE_DNY = { pondělí: 'po', úterý: 'út', středa: 'st', čtvrtek: 'čt', pátek: 'pá', sobota: 'so', neděle: 'ne' };

function textNavyku(s, p) {
  if (!s.navyky.length) return [];
  const radky = ['Každodenní aktivity (nadefinované jednou, odškrtávají se každý den):'];
  for (const n of s.navyky) {
    const minule = p.navyky.find((x) => x.id === n.id);
    const casti = [`splněno ${n.splneno} z ${n.dni} dní`];
    if (minule) casti.push(`předtím ${minule.splneno} z ${minule.dni}`);
    casti.push(`teď ${n.serieTed} ${n.serieTed === 1 ? 'den' : n.serieTed >= 2 && n.serieTed <= 4 ? 'dny' : 'dní'} v řadě, nejdelší série v období ${n.nejdelsiSerie}`);
    if (n.vynechane.length) casti.push(`vynecháno: ${n.vynechane.map((d) => KRATKE_DNY[nazevDne(d)] + ' ' + d.slice(8).replace(/^0/, '') + '.').join(', ')}`);
    if (n.sCasem) casti.push(`s naplánovaným časem splněno ${n.sCasemSplneno} z ${n.sCasem}, bez času ${n.splneno - n.sCasemSplneno} z ${n.dni - n.sCasem}`);
    const radek = `- ${n.nazev}${n.min ? ` (${n.min} min)` : ''}: ${casti.join('; ')}`;
    radky.push(radek.endsWith('.') ? radek : radek + '.');
  }
  return radky;
}

// Krátký textový souhrn pro Clauda (týdenní rozbor).
export function textProClauda(s, p) {
  const h = (min) => `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`;
  const radky = [
    `Období: ${s.rada[0]?.d} až ${s.rada.at(-1)?.d} (${s.dni} dní, zapsáno ${s.zapsanychDni}).`,
    `Produktivně celkem ${h(s.produktivni)} (předtím ${h(p.produktivni)}), průměr ${h(s.prumerProduktivni)} denně.`,
    `Ztracený čas ${h(s.ztraceno)} (předtím ${h(p.ztraceno)}): z toho YouTube a Instagram ${h(s.socialni)}, flákání zapsané ručně ${h(s.flakani)}. Reelsky odmítnuty ${s.reelsNe}×.`,
    `Plán: splněno ${s.hotovo} z ${s.planu} úkolů${s.splneno !== null ? ` (${Math.round(s.splneno * 100)} %)` : ''}, večerní plánování ${s.vecernichPlanu}× z ${s.dni}.`,
    ...textNavyku(s, p),
    `Tréninky ${s.treninku}×, deník ${s.deniku}×${s.nalada ? `, průměrná nálada ${s.nalada.toFixed(1)} z 5` : ''}. Body ${s.body} (předtím ${p.body}).`,
    `Kategorie: ${s.kategorie.map((k) => `${k.nazev} ${h(k.min)}`).join(', ') || 'nic'}.`,
    s.mac.celkem ? `Mac (pomocník, ${s.mac.dni} dní): u počítače ${h(s.mac.celkem)}, nejvíc ${s.mac.aplikace.slice(0, 8).map((a) => `${a.nazev.replace(/^web: /, '')} ${h(a.min)}`).join(', ')}.` : '',
    `Projekty: ${s.projekty.map((x) => `${x.nazev} ${h(x.min)}`).join(', ') || 'nic'}.`,
    s.nejlepsiDenTydne ? `Nejproduktivnější den v týdnu: ${s.nejlepsiDenTydne.den}.` : '',
    'Po dnech (produktivně / ztraceno v minutách / splněno z aktivit na den / splněno z každodenních):',
    ...s.rada.map((x) => `- ${x.d} (${KRATKE_DNY[nazevDne(x.d)]}): ${Math.round(x.produktivni)} / ${Math.round(x.ztraceno)} / ${x.hotovo} z ${x.planu} / ${x.navyky.filter((n) => n.splneno).length} z ${x.navyky.length}`),
  ];
  return radky.filter(Boolean).join('\n');
}

// YouTube a Instagram po týdnech (pondělí až neděle), posledních `pocet` týdnů včetně aktuálního.
export function socialniPoTydnech(pocet = 8, konec = dnes()) {
  const denTydne = (new Date(konec + 'T12:00:00').getDay() + 6) % 7; // 0 = pondělí
  const pondeli = posun(konec, -denTydne);
  const tydny = [];
  for (let w = pocet - 1; w >= 0; w--) {
    const od = posun(pondeli, -7 * w);
    const dny = [];
    for (let i = 0; i < 7; i++) {
      const d = posun(od, i);
      if (d <= konec) dny.push(d);
    }
    let yt = 0;
    let ig = 0;
    let reelsNe = 0;
    let sDaty = 0;
    for (const d of dny) {
      const s = socialniDne(d);
      if (!s) continue;
      sDaty++;
      yt += s.youtube;
      ig += s.instagram;
      reelsNe += s.reelsNe;
    }
    tydny.push({ od, do: posun(od, 6), yt, ig, reelsNe, sDaty, aktualni: w === 0, prumer: sDaty ? (yt + ig) / sDaty : 0 });
  }
  return tydny;
}
