// Večerní plánování s Claudem. Volá Claude API přímo z aplikace tvým
// vlastním API klíčem, který je uložený jen v tomto zařízení.

// Knihovna Anthropic a zod se načítají až při prvním volání Clauda,
// aby se aplikace otevírala rychle (a offline je to stejně k ničemu).
import { ziskej } from './uloziste.js';
import { KATEGORIE, KAT, socialniDne, navykyDne, serieNavyku, nactiDen, minutyPodleKategorii, bodyDne, celkemBodu, serie, VYCHOZI_AKADEMIE, VYCHOZI_VLAK } from './model.js';
import { dlouhyDen, posun, poslednichDni, cas, minuty } from './datum.js';

export const VYCHOZI_MODEL = 'claude-opus-5-5';
const BETAS = ['server-side-fallback-2026-07-01'];

export function maKlic() {
  return Boolean(ziskej('mistni:tajne', {}).apiKey);
}

async function klient() {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const { apiKey } = ziskej('mistni:tajne', {});
  // Klíč je tvůj a zůstává v tomto zařízení, proto je volání z prohlížeče v pořádku.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

function model() {
  return ziskej('nastaveni', {}).model || VYCHOZI_MODEL;
}

const SYSTEM = `Jsi osobní kouč produktivity v aplikaci Kubis Productive. Uživatel je mladý tvůrce webů, který se učí s Claudem (Claude Akademie), chodí do gymu, často jezdí vlakem a chce se přestat flákat na YouTube a Instagramu. Píšeš česky, tykáš, mluvíš přirozeně a stručně, bez kázání a bez emoji.

Každý večer spolu plánujete další den. Postup:
1. Krátce a upřímně shrň dnešek podle dat (co se povedlo, kolik času šlo na produktivní věci a kolik na flákání). Jednou větou pochval konkrétní věc.
2. Zeptej se nejvýš na 2 až 3 věci, které k plánu potřebuješ a z dat je nevíš (pevné časy zítra, škola nebo práce, cesta vlakem, gym, energie).
3. Až máš odpovědi, navrhni konkrétní plán s časy. Každodenní aktivity z kontextu (ty se objevují samy každý den) v něm musí mít konkrétní čas. Dál: pevné bloky, hluboká práce na webech nebo projektech, úloha z Claude Akademie, gym, jídlo, pauzy a večerní plánování ve 22:30. Čas ve vlaku využij na věci, které jdou na telefonu offline. Plán dělej realistický, s rezervou, a nepřeplňuj ho.
4. Když uživatel plán upravuje, uprav ho. Až bude spokojený, řekni mu, ať klepne na „Vytvořit plán“.

Drž se dat z kontextu a nic si nevymýšlej. Když data chybí, zeptej se.`;

export function kontext(cilovyDen) {
  const dnesek = posun(cilovyDen, -1);
  const d = nactiDen(dnesek);
  const radky = [];
  radky.push(`Plánujeme: ${dlouhyDen(cilovyDen)}. Dnes je ${dlouhyDen(dnesek)}.`);

  radky.push('\nDNEŠNÍ PLÁN:');
  if (!d.plan.length) radky.push('- (žádný plán nebyl)');
  for (const p of d.plan) radky.push(`- [${p.hotovo ? 'x' : ' '}] ${p.cas ? p.cas + ' ' : ''}${p.text} (${KAT[p.kat]?.nazev || p.kat})`);

  const navyky = navykyDne(dnesek);
  if (navyky.length) {
    radky.push('\nKAŽDODENNÍ AKTIVITY DNES:');
    for (const n of navyky) radky.push(`- [${d.navyky?.[n.id] ? 'x' : ' '}] ${n.nazev}${n.min ? ` (${minuty(n.min)})` : ''}, v řadě ${serieNavyku(n.id, dnesek)} dní`);
  }

  radky.push('\nDNEŠNÍ ČAS PODLE KATEGORIÍ:');
  const m = minutyPodleKategorii(d);
  if (!Object.keys(m).length) radky.push('- (nic nezapsáno)');
  for (const [k, min] of Object.entries(m)) radky.push(`- ${KAT[k]?.nazev || k}: ${minuty(min)}`);

  radky.push('\nZÁZNAMY:');
  for (const z of d.zaznamy) radky.push(`- ${cas(z.od)}–${cas(z.do)} ${KAT[z.kat]?.nazev}${z.popis ? ': ' + z.popis : ''}${z.vlak ? ' (ve vlaku)' : ''}`);

  const soc = socialniDne(dnesek);
  if (soc) radky.push(`\nYOUTUBE A INSTAGRAM DNES (iPhone + Mac): YouTube ${minuty(soc.youtube)}${soc.limitYT ? ' z limitu ' + minuty(soc.limitYT) : ''}, Instagram ${minuty(soc.instagram)}, reelsky odmítnuty ${soc.reelsNe}×, Instagram jen na zprávy ${soc.zpravy}×.`);
  if (soc?.aplikace) {
    const top = Object.entries(soc.aplikace).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, m]) => `${k.replace(/^web: /, '')} ${minuty(m)}`);
    radky.push(`MAC DNES: u počítače ${minuty(soc.celkemMac)}, nejvíc: ${top.join(', ')}.`);
  }

  if (d.jidlo.length) {
    radky.push('\nJÍDLO:');
    for (const j of d.jidlo) radky.push(`- ${j.cas} ${j.co}`);
  }
  if (d.trenink?.cviky?.length) radky.push(`\nTRÉNINK: ${d.trenink.nazev || 'gym'}, ${d.trenink.cviky.map((c) => c.nazev).join(', ')}`);
  if (d.denik.trim()) radky.push(`\nDENÍK:\n${d.denik.trim()}`);
  if (d.nalada) radky.push(`\nNálada: ${d.nalada}/5`);
  radky.push(`\nBody dnes: ${bodyDne(d).b}, celkem k utracení: ${celkemBodu().zbyva}, série večerních plánů: ${serie()} dní.`);

  radky.push('\nPOSLEDNÍCH 7 DNÍ (produktivní / flákání):');
  for (const den of poslednichDni(7, dnesek)) {
    const mm = minutyPodleKategorii(nactiDen(den));
    const prod = KATEGORIE.filter((k) => k.vaha > 0).reduce((s, k) => s + (mm[k.id] || 0), 0);
    const s7 = socialniDne(den);
    radky.push(`- ${den}: ${minuty(prod)} / ${minuty(mm.flakani || 0)}${s7 ? ` (+ YouTube a Instagram ${minuty(s7.youtube + s7.instagram)})` : ''}`);
  }

  const projekty = (ziskej('projekty', []) || []).filter((p) => !p.archiv);
  radky.push('\nAKTIVNÍ PROJEKTY:');
  if (!projekty.length) radky.push('- (žádné)');
  for (const p of projekty) {
    const dalsi = (p.kroky || []).filter((k) => !k.hotovo).slice(0, 3).map((k) => k.text);
    radky.push(`- ${p.nazev} [${p.typ}]${p.termin ? ', termín ' + p.termin : ''}${dalsi.length ? '; další kroky: ' + dalsi.join('; ') : ''}`);
  }

  const ak = ziskej('akademie', VYCHOZI_AKADEMIE);
  const otevrene = (ak.ulohy || []).filter((u) => !u.hotovo);
  radky.push('\nCLAUDE AKADEMIE – otevřené úlohy:');
  radky.push(otevrene.length ? otevrene.map((u) => `- ${u.text}`).join('\n') : '- (žádné zapsané, navrhni další lekci)');

  const vlak = ziskej('vlak', VYCHOZI_VLAK);
  radky.push('\nNÁPADY NA VLAK: ' + vlak.napady.map((n) => n.text).join('; '));

  const zitrek = nactiDen(cilovyDen);
  const navykyZitra = navykyDne(cilovyDen);
  if (navykyZitra.length) {
    radky.push('\nKAŽDODENNÍ AKTIVITY NA PLÁNOVANÝ DEN (objeví se samy, v plánu jim najdi čas):');
    for (const n of navykyZitra) radky.push(`- ${n.nazev}${n.min ? ` (${minuty(n.min)})` : ''}${zitrek.navykyCas?.[n.id] ? `, už naplánováno na ${zitrek.navykyCas[n.id]}` : ''}`);
  }
  if (zitrek.plan.length) {
    radky.push('\nUŽ ZAPSANÉ NA ZÍTŘEK:');
    for (const p of zitrek.plan) radky.push(`- ${p.cas ? p.cas + ' ' : ''}${p.text}`);
  }
  return radky.join('\n');
}

function zpravy(historie) {
  return historie.map((m) => ({ role: m.role, content: m.text }));
}

function chybaText(e) {
  if (!navigator.onLine) return 'Jsi offline. Claude potřebuje internet, plán zatím můžeš psát ručně.';
  if (e?.status === 401) return 'API klíč neplatí. Zkontroluj ho v Nastavení.';
  if (e?.status === 429) return 'Claude je teď přetížený nebo jsi narazil na limit. Zkus to za chvíli.';
  if (e?.status === 529 || e?.status >= 500) return 'Claude má výpadek. Zkus to za chvíli.';
  return e?.message || 'Něco se pokazilo.';
}

// Odešle rozhovor a průběžně vrací text. Vrátí celou odpověď.
export async function odpovez(historie, priTextu, { system = SYSTEM, effort = 'low' } = {}) {
  try {
    const stream = (await klient()).beta.messages.stream({
      model: model(),
      max_tokens: 16000,
      betas: BETAS,
      fallbacks: 'default',
      output_config: { effort },
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: zpravy(historie),
    });
    let text = '';
    for await (const ev of stream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
        text += ev.delta.text;
        priTextu(text);
      }
    }
    const zprava = await stream.finalMessage();
    if (zprava.stop_reason === 'refusal') throw new Error('Claude tuhle odpověď odmítl. Zkus to napsat jinak.');
    return text;
  } catch (e) {
    throw new Error(chybaText(e));
  }
}

async function planSchema(nazvyNavyku) {
  const [{ z }, { betaZodOutputFormat }] = await Promise.all([import('zod'), import('@anthropic-ai/sdk/helpers/beta/zod')]);
  const tvar = {
    polozky: z.array(
      z.object({
        cas: z.string().describe('Začátek ve tvaru HH:MM, nebo prázdný řetězec, když nemá pevný čas'),
        text: z.string().describe('Co dělat, krátce a konkrétně'),
        kat: z.enum(KATEGORIE.map((k) => k.id)),
        min: z.number().describe('Odhad délky v minutách'),
      })
    ),
  };
  if (nazvyNavyku.length) {
    tvar.kazdodenni = z
      .array(
        z.object({
          nazev: z.enum(nazvyNavyku),
          cas: z.string().describe('Kdy ji udělá, ve tvaru HH:MM'),
        })
      )
      .describe('Čas pro každou každodenní aktivitu. Tyhle aktivity nedávej do položek.');
  }
  return betaZodOutputFormat(z.object(tvar));
}

// "8:00" → "08:00"; nesmysl (např. "9:75") → "".
function normalizujCas(cas) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((cas || '').trim());
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
}

export async function vytvorPlan(historie, cilovyDen) {
  try {
    const navyky = navykyDne(cilovyDen);
    const nazvy = [...new Set(navyky.map((n) => n.nazev))];
    const format = await planSchema(nazvy);
    const odpoved = await (await klient()).beta.messages.parse({
      model: model(),
      max_tokens: 16000,
      betas: BETAS,
      fallbacks: 'default',
      output_config: { effort: 'medium', format },
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [
        ...zpravy(historie),
        {
          role: 'user',
          content:
            'Převeď plán, na kterém jsme se domluvili, do seznamu položek seřazených podle času. Kategorie: ' +
            KATEGORIE.map((k) => `${k.id} = ${k.nazev}`).join(', ') +
            '. Večerní plánování ve 22:30 přidej jako poslední položku.' +
            (nazvy.length ? ` Každodenní aktivity (${nazvy.join(', ')}) do položek nedávej, jejich časy patří do pole kazdodenni.` : ''),
        },
      ],
    });
    if (odpoved.stop_reason === 'refusal') throw new Error('Claude plán odmítl vytvořit.');
    if (!odpoved.parsed_output) throw new Error('Plán se nepodařilo přečíst. Zkus to znovu.');
    const vystup = odpoved.parsed_output;
    const kazdodenni = (vystup.kazdodenni || [])
      .map((k) => ({ ...k, id: navyky.find((n) => n.nazev === k.nazev)?.id, cas: normalizujCas(k.cas) }))
      .filter((k) => k.id && k.cas);
    const polozky = vystup.polozky.map((p) => ({ ...p, cas: normalizujCas(p.cas) }));
    return { polozky, kazdodenni };
  } catch (e) {
    throw new Error(chybaText(e));
  }
}

export async function napadyNaVlak(minutyCesty) {
  const historie = [
    {
      role: 'user',
      text: `${kontext(posun(new Date().toLocaleDateString('sv-SE'), 1))}\n\nTeď sedím ve vlaku asi ${minutyCesty} minut. Navrhni mi 3 konkrétní věci, které teď udělám na telefonu (i bez internetu), seřazené podle užitečnosti. Každou jednou větou a s odhadem minut. Bez úvodu.`,
    },
  ];
  return odpovez(historie, () => {});
}

const SYSTEM_ROZBOR = `Jsi osobní kouč produktivity v aplikaci Kubis Productive. Uživatel je mladý tvůrce webů, učí se s Claudem (Claude Akademie), chodí do gymu, jezdí vlakem a chce se přestat flákat na YouTube a Instagramu. Píšeš česky, tykáš, stručně a věcně, bez kázání a bez emoji.

Dostaneš statistiky za období a za stejně dlouhé období před ním. Napiš rozbor v tomhle pořadí, každou část jako krátký odstavec s tučným nadpisem:
**Jak to šlo**: 2 až 3 věty, čísla porovnej s minulým obdobím.
**Co funguje**: jedna konkrétní věc, kterou si udržet.
**Kde utíká čas**: kde se nejvíc ztrácí (YouTube, Instagram, flákání, nesplněné úkoly) a kdy.
**Každodenní aktivity**: jen když nějaké jsou. Které držíš (série), které vypadávají a ve které dny. Když data ukazují, že aktivity s naplánovaným časem se plní líp, řekni to.
**Na příště**: přesně 3 konkrétní změny na další týden. Smíš navrhnout i úpravu denních limitů YouTube a Instagramu, délky plánu nebo každodenní aktivity (jiný čas, kratší verze, dočasně ubrat, když jich je moc).
Drž se dat, nic si nevymýšlej. Když je dat málo, řekni to a poraď, co začít zapisovat.`;

export async function rozbor(statistiky, priTextu) {
  return odpovez([{ role: 'user', text: statistiky }], priTextu, { system: SYSTEM_ROZBOR, effort: 'medium' });
}
