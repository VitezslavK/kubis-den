// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: orange; icon-glyph: check-circle;

// Kubis Productive – widget s každodenními aktivitami pro aplikaci Scriptable.
// Data bere ze synchronizace aplikace (soukromé GitHub repo), jen je čte.
// Poprvé skript spusť přímo ve Scriptable: zeptá se na GitHub token
// (stejný jako v Nastavení aplikace) a uloží ho do Klíčenky iPhonu.
// Pak přidej na plochu widget Scriptable a vyber v něm tenhle skript.
// Funguje v malé, střední i velké velikosti a na zamčené obrazovce.

const VERZE = 1;
const ADRESA_APLIKACE = 'https://vitezslavk.github.io/kubis-den/#/dnes';
const VYCHOZI_REPO = 'VitezslavK/kubis-den-data';
const KLIC_TOKEN = 'kubis-productive-token';
const KLIC_REPO = 'kubis-productive-repo';
const SOUBOR_MEZIPAMETI = 'kubis-productive-widget.json';
const OBNOVA_MINUT = 15;

// Barvy podle aplikace (světlý / tmavý režim)
const B = {
  pozadi: Color.dynamic(new Color('#fffbeb'), new Color('#161412')),
  text: Color.dynamic(new Color('#1c1917'), new Color('#fafaf9')),
  text2: Color.dynamic(new Color('#57534e'), new Color('#c4bdb4')),
  primarni: Color.dynamic(new Color('#b45309'), new Color('#f59e0b')),
  hotovo: Color.dynamic(new Color('#047857'), new Color('#34d399')),
  draha: Color.dynamic(new Color('#f0e3cc'), new Color('#3a352f')),
};

// ---------- data ----------

function dnesniDatum(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function nastaveni() {
  return {
    token: Keychain.contains(KLIC_TOKEN) ? Keychain.get(KLIC_TOKEN) : '',
    repo: Keychain.contains(KLIC_REPO) ? Keychain.get(KLIC_REPO) : VYCHOZI_REPO,
  };
}

async function stahni(repo, token, soubor) {
  const r = new Request(`https://api.github.com/repos/${repo}/contents/data/${soubor}`);
  r.headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github.raw+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  r.timeoutInterval = 15;
  const text = await r.loadString();
  const kod = r.response && r.response.statusCode;
  if (kod === 404) return null;
  if (kod === 401 || kod === 403) throw new Error('token');
  if (kod !== 200) throw new Error('sit');
  return JSON.parse(text);
}

function mezipamet() {
  const fm = FileManager.local();
  return { fm, cesta: fm.joinPath(fm.documentsDirectory(), SOUBOR_MEZIPAMETI) };
}

function nactiMezipamet() {
  try {
    const { fm, cesta } = mezipamet();
    return fm.fileExists(cesta) ? JSON.parse(fm.readString(cesta)) : null;
  } catch (e) {
    return null;
  }
}

function ulozMezipamet(data) {
  try {
    const { fm, cesta } = mezipamet();
    fm.writeString(cesta, JSON.stringify(data));
  } catch (e) {}
}

// Stejné pravidlo jako v aplikaci: aktivita platí od „od“ do dne před „do“.
function aktivityDne(navyky, den, datum) {
  const splneno = (den && den.navyky) || {};
  const casy = (den && den.navykyCas) || {};
  return (Array.isArray(navyky) ? navyky : [])
    .filter((n) => n && n.id && (n.od || '') <= datum && (!n.do || datum < n.do))
    .map((n) => ({
      nazev: String(n.nazev || 'Aktivita'),
      cas: /^\d{2}:\d{2}$/.test(casy[n.id] || '') ? casy[n.id] : '',
      hotovo: !!splneno[n.id],
    }))
    .sort((a, b) => (a.cas || '99:99').localeCompare(b.cas || '99:99'));
}

// Vrátí { stav, aktivity, nacteno } – stav: ok | bez-tokenu | spatny-token | bez-dat
async function nactiData() {
  const { token, repo } = nastaveni();
  if (!token) return { stav: 'bez-tokenu', aktivity: [] };
  const datum = dnesniDatum();
  const ulozena = nactiMezipamet();
  try {
    const zaklad = await stahni(repo, token, 'zaklad.json');
    const mesic = await stahni(repo, token, `${datum.slice(0, 7)}.json`);
    const navyky = zaklad && zaklad.navyky ? zaklad.navyky.v : null;
    const zaznam = mesic && mesic[`den:${datum}`];
    const den = zaznam ? zaznam.v : null;
    if (!zaklad) return { stav: 'bez-dat', aktivity: [] };
    const data = { datum, navyky: navyky || [], den, nacteno: Date.now() };
    ulozMezipamet(data);
    return { stav: 'ok', aktivity: aktivityDne(data.navyky, den, datum), nacteno: data.nacteno, offline: false };
  } catch (e) {
    if (e.message === 'token') return { stav: 'spatny-token', aktivity: [] };
    // Bez internetu: poslední stažená data. Odškrtnutí platí jen pro stejný den.
    if (ulozena) {
      const den = ulozena.datum === datum ? ulozena.den : null;
      return { stav: 'ok', aktivity: aktivityDne(ulozena.navyky, den, datum), nacteno: ulozena.nacteno, offline: true };
    }
    return { stav: 'bez-dat', aktivity: [], offline: true };
  }
}

// ---------- vzhled ----------

function cas(ms) {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function text(rodic, obsah, font, barva, radku = 1) {
  const t = rodic.addText(obsah);
  t.font = font;
  t.textColor = barva;
  t.lineLimit = radku;
  t.minimumScaleFactor = 0.8;
  return t;
}

function ikona(rodic, symbol, barva, velikost) {
  const i = rodic.addImage(SFSymbol.named(symbol).image);
  i.tintColor = barva;
  i.imageSize = new Size(velikost, velikost);
  return i;
}

function hlavicka(w, malá) {
  const r = w.addStack();
  r.centerAlignContent();
  ikona(r, 'checkmark.seal.fill', B.primarni, malá ? 13 : 14);
  r.addSpacer(5);
  text(r, malá ? 'Každý den' : 'Každodenní aktivity', Font.semiboldSystemFont(malá ? 12 : 13), B.primarni);
  return r;
}

function pruh(rodic, hotovo, celkem, sirka) {
  const draha = rodic.addStack();
  draha.size = new Size(sirka, 6);
  draha.cornerRadius = 3;
  draha.backgroundColor = B.draha;
  const podil = celkem ? hotovo / celkem : 0;
  if (podil > 0) {
    const plna = draha.addStack();
    plna.size = new Size(Math.max(6, Math.round(sirka * podil)), 6);
    plna.cornerRadius = 3;
    plna.backgroundColor = B.hotovo;
  }
  draha.addSpacer();
}

function pocet(rodic, hotovo, celkem, velikost) {
  const r = rodic.addStack();
  r.bottomAlignContent();
  text(r, String(hotovo), Font.boldRoundedSystemFont(velikost), B.text);
  text(r, ` z ${celkem}`, Font.semiboldRoundedSystemFont(Math.round(velikost * 0.5)), B.text2);
}

function radekAktivity(rodic, a, velikost) {
  const r = rodic.addStack();
  r.centerAlignContent();
  ikona(r, a.hotovo ? 'checkmark.circle.fill' : 'circle', a.hotovo ? B.hotovo : B.text2, velikost + 2);
  r.addSpacer(6);
  text(r, a.nazev, a.hotovo ? Font.systemFont(velikost) : Font.mediumSystemFont(velikost), a.hotovo ? B.text2 : B.text);
  r.addSpacer();
  if (a.cas) text(r, a.cas, Font.mediumMonospacedSystemFont(velikost - 1), a.hotovo ? B.text2 : B.primarni);
  return r;
}

function zprava(w, velikost, nadpis, popis) {
  hlavicka(w, velikost === 'small');
  w.addSpacer(8);
  text(w, nadpis, Font.semiboldSystemFont(14), B.text, 2);
  w.addSpacer(3);
  text(w, popis, Font.systemFont(12), B.text2, 4);
  w.addSpacer();
}

const ZPRAVY = {
  'bez-tokenu': ['Chybí GitHub token', 'Spusť skript Kubis Productive ve Scriptable a zadej token z Nastavení aplikace.'],
  'spatny-token': ['Token nefunguje', 'Spusť skript ve Scriptable a zadej token znovu.'],
  'bez-dat': ['Zatím žádná data', 'Zapni v aplikaci Nastavení → Synchronizace. Pak se tu ukážou aktivity.'],
  prazdne: ['Žádné aktivity na dnes', 'Přidej každodenní aktivity v Kubis Productive na obrazovce Dnes.'],
};

function paticka(w, data) {
  if (!data.nacteno) return;
  const t = text(w, `${data.offline ? 'Bez internetu · ' : ''}${cas(data.nacteno)}`, Font.systemFont(10), B.text2);
  t.rightAlignText();
}

function dalsi(n) {
  return `a ${n} ${n >= 5 ? 'dalších' : 'další'}`;
}

function seradit(aktivity) {
  // Nesplněné nahoře (podle času), splněné pod nimi.
  return [...aktivity.filter((a) => !a.hotovo), ...aktivity.filter((a) => a.hotovo)];
}

function vyrobWidget(data, velikost) {
  const w = new ListWidget();
  w.backgroundColor = B.pozadi;
  w.url = ADRESA_APLIKACE;
  w.refreshAfterDate = new Date(Date.now() + OBNOVA_MINUT * 60 * 1000);

  const akt = data.aktivity;
  const hotovo = akt.filter((a) => a.hotovo).length;
  const celkem = akt.length;
  const zbyva = akt.filter((a) => !a.hotovo);
  const klic = data.stav !== 'ok' ? data.stav : celkem ? null : 'prazdne';

  // --- zamčená obrazovka ---
  if (velikost === 'accessoryInline') {
    w.addText(klic ? 'Kubis: ' + ZPRAVY[klic][0] : `✓ ${hotovo}/${celkem}` + (zbyva[0] ? ` · ${zbyva[0].nazev}` : ' · vše splněno'));
    return w;
  }
  if (velikost === 'accessoryCircular') {
    const s = w.addStack();
    s.layoutVertically();
    const r1 = s.addStack();
    r1.addSpacer();
    text(r1, klic ? '–' : `${hotovo}/${celkem}`, Font.boldRoundedSystemFont(16), Color.white());
    r1.addSpacer();
    const r2 = s.addStack();
    r2.addSpacer();
    text(r2, 'den', Font.systemFont(10), Color.white());
    r2.addSpacer();
    return w;
  }
  if (velikost === 'accessoryRectangular') {
    text(w, klic ? 'Kubis Productive' : `Každý den ${hotovo} z ${celkem}`, Font.semiboldSystemFont(13), Color.white());
    if (klic) text(w, ZPRAVY[klic][0], Font.systemFont(12), Color.white(), 2);
    else if (!zbyva.length) text(w, 'Vše splněno', Font.systemFont(12), Color.white());
    else for (const a of zbyva.slice(0, 2)) text(w, `○ ${a.nazev}${a.cas ? ' ' + a.cas : ''}`, Font.systemFont(12), Color.white());
    return w;
  }

  // --- plocha ---
  if (klic) {
    w.setPadding(14, 14, 14, 14);
    zprava(w, velikost, ...ZPRAVY[klic]);
    paticka(w, data);
    return w;
  }

  if (velikost === 'small') {
    w.setPadding(14, 14, 12, 14);
    hlavicka(w, true);
    w.addSpacer(6);
    pocet(w, hotovo, celkem, 34);
    w.addSpacer(6);
    pruh(w, hotovo, celkem, 128);
    w.addSpacer();
    if (zbyva.length) {
      text(w, 'Další', Font.mediumSystemFont(11), B.text2);
      const r = w.addStack();
      text(r, zbyva[0].nazev, Font.semiboldSystemFont(13), B.text, 2);
      if (zbyva[0].cas) {
        r.addSpacer(4);
        text(r, zbyva[0].cas, Font.mediumMonospacedSystemFont(12), B.primarni);
      }
    } else {
      const r = w.addStack();
      r.centerAlignContent();
      ikona(r, 'checkmark.circle.fill', B.hotovo, 15);
      r.addSpacer(4);
      text(r, 'Vše splněno', Font.semiboldSystemFont(13), B.hotovo);
    }
    return w;
  }

  if (velikost === 'medium') {
    w.setPadding(14, 16, 12, 16);
    const radek = w.addStack();
    const vlevo = radek.addStack();
    vlevo.layoutVertically();
    vlevo.size = new Size(104, 0);
    hlavicka(vlevo, true);
    vlevo.addSpacer(6);
    pocet(vlevo, hotovo, celkem, 34);
    vlevo.addSpacer(6);
    pruh(vlevo, hotovo, celkem, 92);
    vlevo.addSpacer();
    if (!zbyva.length) text(vlevo, 'Vše splněno', Font.semiboldSystemFont(12), B.hotovo);
    else text(vlevo, data.offline ? 'Bez internetu' : `Zbývá ${zbyva.length}`, Font.mediumSystemFont(12), B.text2);
    radek.addSpacer(14);
    const vpravo = radek.addStack();
    vpravo.layoutVertically();
    const seznam = seradit(akt);
    const vejde = seznam.length > 5 ? 4 : 5;
    for (const [i, a] of seznam.slice(0, vejde).entries()) {
      if (i) vpravo.addSpacer(5);
      radekAktivity(vpravo, a, 13);
    }
    if (seznam.length > vejde) {
      vpravo.addSpacer(5);
      text(vpravo, dalsi(seznam.length - vejde), Font.systemFont(11), B.text2);
    }
    vpravo.addSpacer();
    return w;
  }

  // large a extraLarge
  w.setPadding(16, 16, 14, 16);
  hlavicka(w, false);
  w.addSpacer(8);
  const r = w.addStack();
  r.bottomAlignContent();
  pocet(r, hotovo, celkem, 40);
  r.addSpacer();
  text(r, zbyva.length ? `zbývá ${zbyva.length}` : 'vše splněno', Font.semiboldSystemFont(13), zbyva.length ? B.text2 : B.hotovo);
  w.addSpacer(8);
  pruh(w, hotovo, celkem, 296);
  w.addSpacer(14);
  const seznam = seradit(akt);
  const vejde = seznam.length > 9 ? 8 : 9;
  for (const [i, a] of seznam.slice(0, vejde).entries()) {
    if (i) w.addSpacer(8);
    radekAktivity(w, a, 15);
  }
  if (seznam.length > vejde) {
    w.addSpacer(8);
    text(w, dalsi(seznam.length - vejde), Font.systemFont(12), B.text2);
  }
  w.addSpacer();
  paticka(w, data);
  return w;
}

// ---------- spuštění ve Scriptable (nastavení tokenu) ----------

async function zadejToken() {
  const { token, repo } = nastaveni();
  const a = new Alert();
  a.title = 'Kubis Productive';
  a.message = 'Vlož GitHub token, stejný jako v Nastavení → Synchronizace v aplikaci. Uloží se jen do Klíčenky tohohle iPhonu.';
  a.addSecureTextField('GitHub token', token);
  a.addTextField('Repo s daty', repo);
  a.addAction('Uložit');
  a.addCancelAction('Zrušit');
  if ((await a.present()) === -1) return false;
  const novy = a.textFieldValue(0).trim();
  const noveRepo = a.textFieldValue(1).trim() || VYCHOZI_REPO;
  if (novy) Keychain.set(KLIC_TOKEN, novy);
  else if (Keychain.contains(KLIC_TOKEN)) Keychain.remove(KLIC_TOKEN);
  Keychain.set(KLIC_REPO, noveRepo);
  return true;
}

async function menu() {
  const { token } = nastaveni();
  if (!token) {
    await zadejToken();
    return 'medium';
  }
  const a = new Alert();
  a.title = 'Kubis Productive';
  a.message = 'Widget přidáš na plochu: podrž prst na ploše → Upravit → Přidat widget → Scriptable, pak na widgetu Upravit widget → Script: Kubis Productive.';
  a.addAction('Náhled: malý');
  a.addAction('Náhled: střední');
  a.addAction('Náhled: velký');
  a.addAction('Změnit token');
  a.addDestructiveAction('Smazat token z iPhonu');
  a.addCancelAction('Hotovo');
  const volba = await a.present();
  if (volba === 3) {
    await zadejToken();
    return 'medium';
  }
  if (volba === 4) {
    Keychain.remove(KLIC_TOKEN);
    return null;
  }
  return ['small', 'medium', 'large'][volba] || null;
}

async function hlavni() {
  if (config.runsInWidget) {
    const data = await nactiData();
    Script.setWidget(vyrobWidget(data, config.widgetFamily || 'medium'));
  } else {
    const velikost = await menu();
    if (velikost) {
      const w = vyrobWidget(await nactiData(), velikost);
      if (velikost === 'small') await w.presentSmall();
      else if (velikost === 'large') await w.presentLarge();
      else await w.presentMedium();
    }
  }
  Script.complete();
}

if (typeof module === 'undefined' || !module.exports || !module.exports.__test) await hlavni();
if (typeof module !== 'undefined' && module.exports) module.exports = { aktivityDne, vyrobWidget, nactiData, dnesniDatum, VERZE };
