#!/usr/bin/env python3
"""Vyrobí zkratky pro iPhone: „Kubis Hlidac“ (hlídá YouTube a Instagram) a „Kubis Vecer“ (večerní kontrola ve 22:30 a odeslání dat).
Obě umí připomenout nesplněné každodenní aktivity: čtou je z datového repa
(data/zaklad.json → navyky, data/RRRR-MM.json → den:RRRR-MM-DD), jen pro čtení.

Použití:  python3 zkratky/generuj.py [--test]
Výstup:   public/zkratky/*.wflow (nepodepsané), pak je podepíše `shortcuts sign`
          do public/zkratky/*.shortcut. S --test vzniknou testovací verze
          (jiný soubor se stavem, API na localhostu) do složky test/.

Stav hlídače žije v iCloud Drive/Shortcuts/KubisDen/hlidac.json:
  datum, youtube, instagram (minuty dnes), reels_ne, zpravy (počty),
  yt_od, ig_od (ISO čas otevření, prázdné = zavřeno),
  historie (řádky „datum;youtube;instagram;reels_ne;zpravy“).
"""
import plistlib
import subprocess
import sys
import uuid
from pathlib import Path

TEST = '--test' in sys.argv
KOREN = Path(__file__).resolve().parent.parent
VYSTUP = KOREN / ('zkratky/test' if TEST else 'public/zkratky')
SOUBOR = 'KubisDenTest/hlidac.json' if TEST else 'KubisDen/hlidac.json'
API = 'http://localhost:8765' if TEST else 'https://api.github.com'
PRIPONA = ' TEST' if TEST else ''


# ---------- pomocníci pro formát zkratek ----------

def nove_uuid():
    return str(uuid.uuid4()).upper()


def vystup(u, jmeno):
    return {'Type': 'ActionOutput', 'OutputUUID': u, 'OutputName': jmeno}


def promenna(jmeno):
    return {'Type': 'Variable', 'VariableName': jmeno}


VSTUP = {'Type': 'ExtensionInput'}
DATUM_TED = {'Type': 'CurrentDate'}


def klic(att, k, cislo=False):
    a = dict(att)
    agg = [{'Type': 'WFDictionaryValueVariableAggrandizement', 'DictionaryKey': k}]
    if cislo:
        agg.append({'Type': 'WFCoercionVariableAggrandizement', 'CoercionItemClass': 'WFNumberContentItem'})
    a['Aggrandizements'] = agg
    return a


def cislo(jmeno):
    """Proměnná převedená na číslo (pro akci Vypočítat)."""
    return {'Type': 'Variable', 'VariableName': jmeno,
            'Aggrandizements': [{'Type': 'WFCoercionVariableAggrandizement', 'CoercionItemClass': 'WFNumberContentItem'}]}


OPAKOVANA = promenna('Repeat Item')


def priloha(att):
    return {'Value': att, 'WFSerializationType': 'WFTextTokenAttachment'}


def text(*casti):
    """Textové pole složené z řetězců a proměnných."""
    s = ''
    prilohy = {}
    for c in casti:
        if isinstance(c, str):
            s += c
        else:
            prilohy[f'{{{len(s)}, 1}}'] = c
            s += '￼'
    if not prilohy:
        return s
    return {'Value': {'string': s, 'attachmentsByRange': prilohy}, 'WFSerializationType': 'WFTextTokenString'}


def slovnik(polozky):
    """polozky: [(klic, hodnota_text)]"""
    return {
        'Value': {
            'WFDictionaryFieldValueItems': [
                {'WFItemType': 0, 'WFKey': text(k), 'WFValue': v if isinstance(v, dict) else text(v)} for k, v in polozky
            ]
        },
        'WFSerializationType': 'WFDictionaryFieldValue',
    }


class Zkratka:
    def __init__(self):
        self.akce = []
        self.otazky = []

    def pridej(self, ident, **param):
        u = param.pop('UUID', None) or nove_uuid()
        param['UUID'] = u
        self.akce.append({'WFWorkflowActionIdentifier': f'is.workflow.actions.{ident}', 'WFWorkflowActionParameters': param})
        return u

    def otazka(self, index, klic_parametru, otazka, vychozi):
        self.otazky.append({'ActionIndex': index, 'Category': 'Parameter', 'ParameterKey': klic_parametru, 'Text': otazka, 'DefaultValue': vychozi})

    # Základní akce
    def komentar(self, t):
        self.pridej('comment', WFCommentActionText=t)

    def text(self, *casti):
        return self.pridej('gettext', WFTextActionText=text(*casti))

    def nastav(self, jmeno, att):
        self.pridej('setvariable', WFVariableName=jmeno, WFInput=priloha(att))

    def kdyz(self, att, podminka, hodnota=None, cislo=None):
        g = nove_uuid()
        p = {'GroupingIdentifier': g, 'WFControlFlowMode': 0, 'WFCondition': podminka, 'WFInput': {'Type': 'Variable', 'Variable': priloha(att)}}
        if hodnota is not None:
            p['WFConditionalActionString'] = text(hodnota) if isinstance(hodnota, str) else hodnota
        if cislo is not None:
            p['WFNumberValue'] = cislo
        self.pridej('conditional', **p)
        return g

    def jinak(self, g):
        self.pridej('conditional', GroupingIdentifier=g, WFControlFlowMode=1)

    def konec(self, g):
        self.pridej('conditional', GroupingIdentifier=g, WFControlFlowMode=2)

    def nastav_klic(self, jmeno_slovniku, k, *hodnota):
        u = self.pridej('setvalueforkey', WFDictionary=priloha(promenna(jmeno_slovniku)), WFDictionaryKey=k, WFDictionaryValue=text(*hodnota))
        self.nastav(jmeno_slovniku, vystup(u, 'Dictionary'))

    def oznameni(self, titulek, *telo):
        self.pridej('notification', WFNotificationActionTitle=titulek, WFNotificationActionBody=text(*telo), WFNotificationActionSound=True)

    def upozorneni(self, titulek, *zprava):
        self.pridej('alert', WFAlertActionTitle=titulek, WFAlertActionMessage=text(*zprava), WFAlertActionCancelButtonShown=False)

    def domu(self):
        self.pridej('returntohomescreen')

    def hodnota(self, slovnik_att, *klic_casti):
        """Hodnota ze slovníku pro klíč (klíč může obsahovat proměnné)."""
        u = self.pridej('getvalueforkey', WFInput=priloha(slovnik_att), WFGetDictionaryValueType='Value', WFDictionaryKey=text(*klic_casti))
        return vystup(u, 'Dictionary Value')

    def pricti(self, jmeno):
        u = self.pridej('math', WFInput=priloha(cislo(jmeno)), WFMathOperation='+', WFMathOperand='1')
        self.nastav(jmeno, vystup(u, 'Calculation Result'))

    def opakuj_kazdy(self, att):
        g = nove_uuid()
        self.pridej('repeat.each', GroupingIdentifier=g, WFControlFlowMode=0, WFInput=priloha(att))
        return g

    def konec_opakovani(self, g):
        self.pridej('repeat.each', GroupingIdentifier=g, WFControlFlowMode=2)

    def uloz(self, nazev, ikona, barva, vstupni_tridy):
        wf = {
            'WFWorkflowClientVersion': '2607.0.2',
            'WFWorkflowMinimumClientVersion': 900,
            'WFWorkflowMinimumClientVersionString': '900',
            'WFWorkflowIcon': {'WFWorkflowIconStartColor': barva, 'WFWorkflowIconGlyphNumber': ikona},
            'WFWorkflowImportQuestions': self.otazky,
            'WFWorkflowTypes': [],
            'WFWorkflowInputContentItemClasses': vstupni_tridy,
            'WFWorkflowHasShortcutInputVariables': bool(vstupni_tridy),
            'WFWorkflowActions': self.akce,
            'WFWorkflowOutputContentItemClasses': [],
            'WFWorkflowHasOutputFallback': False,
        }
        VYSTUP.mkdir(parents=True, exist_ok=True)
        nepodepsany = VYSTUP / f'{nazev}.wflow'
        podepsany = VYSTUP / f'{nazev}.shortcut'
        with open(nepodepsany, 'wb') as f:
            plistlib.dump(wf, f, fmt=plistlib.FMT_BINARY)
        subprocess.run(['shortcuts', 'sign', '--mode', 'anyone', '--input', str(nepodepsany), '--output', str(podepsany)], check=True, capture_output=True)
        nepodepsany.unlink()
        print('hotovo:', podepsany.relative_to(KOREN))


# Podmínky akce „Když“
JE = 4
NENI = 5
VETSI_ROVNO = 3
MA_HODNOTU = 100
NEMA_HODNOTU = 101


def nacti_stav(z):
    """Načte stav ze souboru a na začátku nového dne ho vynuluje (včerejšek uloží do historie)."""
    z.komentar('Načtení stavu z iCloud Drive/Shortcuts/' + SOUBOR)
    soubor = z.pridej('documentpicker.open', WFGetFilePath=SOUBOR, WFFileErrorIfNotFound=False, WFShowFilePicker=False)
    d = z.pridej('detect.dictionary', WFInput=priloha(vystup(soubor, 'File')))
    z.nastav('Stav', vystup(d, 'Dictionary'))
    ted = z.pridej('date', WFDateActionMode='Current Date')
    dnes = z.pridej('format.date', WFDateFormatStyle='Custom', WFDateFormat='yyyy-MM-dd', WFDate=text(vystup(ted, 'Date')))
    z.nastav('Dnes', vystup(dnes, 'Formatted Date'))
    S = promenna('Stav')
    g = z.kdyz(klic(S, 'datum'), NENI, text(promenna('Dnes')))
    z.komentar('Nový den: včerejšek do historie a nulování')
    hist = z.text(
        klic(S, 'historie'), klic(S, 'datum'), ';', klic(S, 'youtube'), ';', klic(S, 'instagram'), ';', klic(S, 'reels_ne'), ';', klic(S, 'zpravy'), '\n'
    )
    novy = z.pridej(
        'dictionary',
        WFItems=slovnik([
            ('datum', text(promenna('Dnes'))),
            ('youtube', '0'),
            ('instagram', '0'),
            ('reels_ne', '0'),
            ('zpravy', '0'),
            ('yt_od', ''),
            ('ig_od', ''),
            ('historie', text(vystup(hist, 'Text'))),
        ]),
    )
    z.nastav('Stav', vystup(novy, 'Dictionary'))
    z.konec(g)


def zavri(z, od, pole):
    """Aplikace se zavřela: připočítá minuty od otevření."""
    S = promenna('Stav')
    g = z.kdyz(klic(S, od), MA_HODNOTU)
    rozdil = z.pridej('gettimebetweendates', WFInput=text(klic(S, od)), WFTimeUntilFromDate=text(DATUM_TED), WFTimeUntilUnit='Minutes')
    soucet = z.pridej('math', WFInput=priloha(klic(S, pole, cislo=True)), WFMathOperation='+', WFMathOperand=text(vystup(rozdil, 'Time Between Dates')))
    z.nastav_klic('Stav', pole, vystup(soucet, 'Calculation Result'))
    z.nastav_klic('Stav', od, '')
    z.konec(g)


def ted_iso(z):
    ted = z.pridej('date', WFDateActionMode='Current Date')
    iso = z.pridej('format.date', WFDateFormatStyle='ISO 8601', WFISO8601IncludeTime=True, WFDate=text(vystup(ted, 'Date')))
    return vystup(iso, 'Formatted Date')


def nacti_aktivity(z):
    """Z datového repa spočítá dnešní každodenní aktivity.
    Potřebuje proměnné Repo, Token a Dnes (RRRR-MM-DD). Nastaví Celkem, Hotovo
    a seznam Zbyva (názvy nesplněných, s naplánovaným časem).
    Aktivita, kterou jsi přestal plnit, má vyplněné „do“ a nepočítá se."""
    z.komentar('Každodenní aktivity z datového repa (jen čtení)')
    hlavicky = slovnik([
        ('Authorization', text('Bearer ', promenna('Token'))),
        ('Accept', 'application/vnd.github.raw+json'),
        ('X-GitHub-Api-Version', '2022-11-28'),
    ])
    zaklad = z.pridej('downloadurl', WFURL=text(API, '/repos/', promenna('Repo'), '/contents/data/zaklad.json'), WFHTTPMethod='GET', ShowHeaders=True, WFHTTPHeaders=hlavicky)
    zd = z.pridej('detect.dictionary', WFInput=priloha(vystup(zaklad, 'Contents of URL')))
    z.nastav('Zaklad', vystup(zd, 'Dictionary'))
    # Prázdné výchozí hodnoty: chybějící soubor, den nebo klíč (i neplatný token) nesmí zkratku shodit.
    prazdny = z.pridej('dictionary', WFItems=slovnik([]))
    z.nastav('Splnene', vystup(prazdny, 'Dictionary'))
    z.nastav('Casy', vystup(prazdny, 'Dictionary'))
    z.nastav('Celkem', vystup(z.text('0'), 'Text'))
    z.nastav('Hotovo', vystup(z.text('0'), 'Text'))
    navyky = z.hodnota(promenna('Zaklad'), 'navyky')
    z.nastav('Navyky', navyky)
    g_def = z.kdyz(promenna('Navyky'), MA_HODNOTU)
    z.nastav('Definice', z.hodnota(promenna('Navyky'), 'v'))

    ted = z.pridej('date', WFDateActionMode='Current Date')
    mesic = z.pridej('format.date', WFDateFormatStyle='Custom', WFDateFormat='yyyy-MM', WFDate=text(vystup(ted, 'Date')))
    soubor_mesice = z.pridej('downloadurl', WFURL=text(API, '/repos/', promenna('Repo'), '/contents/data/', vystup(mesic, 'Formatted Date'), '.json'),
                             WFHTTPMethod='GET', ShowHeaders=True, WFHTTPHeaders=hlavicky)
    md = z.pridej('detect.dictionary', WFInput=priloha(vystup(soubor_mesice, 'Contents of URL')))
    z.nastav('Mesic', vystup(md, 'Dictionary'))
    zaznam = z.hodnota(promenna('Mesic'), 'den:', promenna('Dnes'))
    z.nastav('Zaznam', zaznam)
    g_den = z.kdyz(promenna('Zaznam'), MA_HODNOTU)
    z.nastav('Den', z.hodnota(promenna('Zaznam'), 'v'))
    sp = z.hodnota(promenna('Den'), 'navyky')
    z.nastav('Sp', sp)
    g_sp = z.kdyz(promenna('Sp'), MA_HODNOTU)
    z.nastav('Splnene', promenna('Sp'))
    z.konec(g_sp)
    ca = z.hodnota(promenna('Den'), 'navykyCas')
    z.nastav('Ca', ca)
    g_ca = z.kdyz(promenna('Ca'), MA_HODNOTU)
    z.nastav('Casy', promenna('Ca'))
    z.konec(g_ca)
    z.konec(g_den)

    g = z.opakuj_kazdy(promenna('Definice'))
    konec = z.hodnota(OPAKOVANA, 'do')
    g_aktivni = z.kdyz(konec, NEMA_HODNOTU)
    z.pricti('Celkem')
    ident = z.hodnota(OPAKOVANA, 'id')
    z.nastav('Id', ident)
    splneno = z.hodnota(promenna('Splnene'), promenna('Id'))
    g_hotovo = z.kdyz(splneno, MA_HODNOTU)
    z.pricti('Hotovo')
    z.jinak(g_hotovo)
    nazev = z.hodnota(OPAKOVANA, 'nazev')
    z.nastav('Nazev', nazev)
    cas = z.hodnota(promenna('Casy'), promenna('Id'))
    z.nastav('Cas', cas)
    g_cas = z.kdyz(promenna('Cas'), MA_HODNOTU)
    polozka = z.text(promenna('Nazev'), ' (', promenna('Cas'), ')')
    z.pridej('appendvariable', WFVariableName='Zbyva', WFInput=priloha(vystup(polozka, 'Text')))
    z.jinak(g_cas)
    z.pridej('appendvariable', WFVariableName='Zbyva', WFInput=priloha(promenna('Nazev')))
    z.konec(g_cas)
    z.konec(g_hotovo)
    z.konec(g_aktivni)
    z.konec_opakovani(g)
    z.konec(g_def)


def zbyvajici_text(z):
    """Seznam nesplněných aktivit jako text „A, B (21:00)“."""
    u = z.pridej('text.combine', WFInput=priloha(promenna('Zbyva')), WFTextSeparator='Custom', WFTextCustomSeparator=', ')
    return vystup(u, 'Combined Text')


def hlidac():
    z = Zkratka()
    z.komentar('Kubis Hlídač: spouští ho automatizace při otevření a zavření YouTube a Instagramu. Vstup: yt-start, yt-stop, ig-start, ig-stop.')
    limit_yt = z.text('30')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'Kolik minut YouTube denně?', '30')
    z.nastav('LimitYT', vystup(limit_yt, 'Text'))
    limit_ig = z.text('30')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'Kolik minut Instagramu denně?', '30')
    z.nastav('LimitIG', vystup(limit_ig, 'Text'))
    repo = z.text('VitezslavK/kubis-den-data')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'Repo s daty Kubis Productive (kvůli každodenním aktivitám, vlastník/název)', 'VitezslavK/kubis-den-data')
    z.nastav('Repo', vystup(repo, 'Text'))
    token = z.text('')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'GitHub token (stejný jako v aplikaci; prázdné = bez připomínání každodenních aktivit)', '')
    z.nastav('Token', vystup(token, 'Text'))
    z.nastav('Pustil', vystup(z.text('ne'), 'Text'))
    nacti_stav(z)
    S = promenna('Stav')

    # --- YouTube otevřen ---
    g1 = z.kdyz(VSTUP, JE, 'yt-start')
    g2 = z.kdyz(klic(S, 'youtube', cislo=True), VETSI_ROVNO, cislo=text(promenna('LimitYT')))
    z.upozorneni('YouTube na dnes stačilo', 'Dnes máš za sebou ', klic(S, 'youtube'), ' minut z ', promenna('LimitYT'), '. Vrať se k plánu v Kubis Productive.')
    z.domu()
    z.jinak(g2)
    z.nastav_klic('Stav', 'yt_od', ted_iso(z))
    zbyva = z.pridej('math', WFInput=priloha(promenna('LimitYT')), WFMathOperation='-', WFMathOperand=text(klic(S, 'youtube')))
    z.oznameni('YouTube', 'Zbývá ti ', vystup(zbyva, 'Calculation Result'), ' minut na dnes.')
    z.nastav('Pustil', vystup(z.text('ano'), 'Text'))
    z.konec(g2)
    z.konec(g1)

    # --- YouTube zavřen ---
    g = z.kdyz(VSTUP, JE, 'yt-stop')
    zavri(z, 'yt_od', 'youtube')
    z.konec(g)

    # --- Instagram otevřen ---
    g1 = z.kdyz(VSTUP, JE, 'ig-start')
    g2 = z.kdyz(klic(S, 'instagram', cislo=True), VETSI_ROVNO, cislo=text(promenna('LimitIG')))
    z.upozorneni('Instagram na dnes stačilo', 'Dnes máš za sebou ', klic(S, 'instagram'), ' minut z ', promenna('LimitIG'), '.')
    z.domu()
    z.jinak(g2)
    menu = nove_uuid()
    z.pridej('choosefrommenu', GroupingIdentifier=menu, WFControlFlowMode=0, WFMenuPrompt='Instagram: reelsky, nebo zprávy?', WFMenuItems=['Jen zprávy', 'Reelsky'])
    z.pridej('choosefrommenu', GroupingIdentifier=menu, WFControlFlowMode=1, WFMenuItemTitle='Jen zprávy')
    pocet = z.pridej('math', WFInput=priloha(klic(S, 'zpravy', cislo=True)), WFMathOperation='+', WFMathOperand='1')
    z.nastav_klic('Stav', 'zpravy', vystup(pocet, 'Calculation Result'))
    z.nastav_klic('Stav', 'ig_od', ted_iso(z))
    z.oznameni('Instagram', 'Jen zprávy. Reelsky nech být.')
    z.nastav('Pustil', vystup(z.text('ano'), 'Text'))
    z.pridej('choosefrommenu', GroupingIdentifier=menu, WFControlFlowMode=1, WFMenuItemTitle='Reelsky')
    pocet = z.pridej('math', WFInput=priloha(klic(S, 'reels_ne', cislo=True)), WFMathOperation='+', WFMathOperand='1')
    z.nastav_klic('Stav', 'reels_ne', vystup(pocet, 'Calculation Result'))
    z.oznameni('Reelsky ne', 'Dobrá volba. Za odolání máš 2 body, vrať se k plánu.')
    z.domu()
    z.pridej('choosefrommenu', GroupingIdentifier=menu, WFControlFlowMode=2)
    z.konec(g2)
    z.konec(g1)

    # --- Instagram zavřen ---
    g = z.kdyz(VSTUP, JE, 'ig-stop')
    zavri(z, 'ig_od', 'instagram')
    z.konec(g)

    # --- Uložení ---
    z.nastav_klic('Stav', 'limit_yt', promenna('LimitYT'))
    z.nastav_klic('Stav', 'limit_ig', promenna('LimitIG'))
    obsah = z.text(promenna('Stav'))
    z.pridej('documentpicker.save', WFInput=priloha(vystup(obsah, 'Text')), WFAskWhereToSave=False, WFFileDestinationPath=SOUBOR, WFSaveFileOverwrite=True)

    # --- Každodenní aktivity: až po uložení stavu, ať výpadek internetu nic nerozbije ---
    g1 = z.kdyz(promenna('Pustil'), JE, 'ano')
    g2 = z.kdyz(promenna('Token'), MA_HODNOTU)
    nacti_aktivity(z)
    g3 = z.kdyz(promenna('Zbyva'), MA_HODNOTU)
    z.oznameni('Ještě nemáš splněno', zbyvajici_text(z), '. Každodenní aktivity: ', promenna('Hotovo'), ' z ', promenna('Celkem'), '.')
    z.konec(g3)
    z.konec(g2)
    z.konec(g1)
    z.uloz('Kubis Hlidac' + PRIPONA, 59446, 4271458815, ['WFStringContentItem'])


def odeslat():
    z = Zkratka()
    z.komentar('Kubis Vecer: ve 22:30 připomene večerní kontrolu a pošle čas z YouTube a Instagramu do aplikace (přes soukromé GitHub repo).')
    z.oznameni('Kubis Productive', 'Večerní kontrola: odškrtni, co máš hotové, a dopiš jídlo.')
    repo = z.text('VitezslavK/kubis-den-data')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'Repo s daty Kubis Productive (vlastník/název)', 'VitezslavK/kubis-den-data')
    z.nastav('Repo', vystup(repo, 'Text'))
    token = z.text('')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'GitHub token (stejný jako v aplikaci, oprávnění Contents: Read and write)', '')
    z.nastav('Token', vystup(token, 'Text'))
    ted = z.pridej('date', WFDateActionMode='Current Date')
    dnes = z.pridej('format.date', WFDateFormatStyle='Custom', WFDateFormat='yyyy-MM-dd', WFDate=text(vystup(ted, 'Date')))
    z.nastav('Dnes', vystup(dnes, 'Formatted Date'))

    soubor = z.pridej('documentpicker.open', WFGetFilePath=SOUBOR, WFFileErrorIfNotFound=False, WFShowFilePicker=False)
    # Bez souboru se stavem se nic neposílá, každodenní aktivity se ale připomenou i tak.
    g_soubor = z.kdyz(vystup(soubor, 'File'), MA_HODNOTU)
    obsah_souboru = z.pridej('gettext', WFTextActionText=text(vystup(soubor, 'File')))
    obsah = z.text('{"hlidac:telefon":{"_t":0,"odeslano":"', ted_iso(z), '","v":', vystup(obsah_souboru, 'Text'), '}}')
    b64 = z.pridej('base64encode', WFInput=priloha(vystup(obsah, 'Text')), WFEncodeMode='Encode', WFBase64LineBreakMode='None')
    z.nastav('Obsah', vystup(b64, 'Base64 Encoded'))

    url = z.text(API, '/repos/', promenna('Repo'), '/contents/data/hlidac.json')
    z.nastav('URL', vystup(url, 'Text'))
    hlavicky = slovnik([
        ('Authorization', text('Bearer ', promenna('Token'))),
        ('Accept', 'application/vnd.github+json'),
        ('X-GitHub-Api-Version', '2022-11-28'),
    ])
    stavajici = z.pridej('downloadurl', WFURL=text(promenna('URL')), WFHTTPMethod='GET', ShowHeaders=True, WFHTTPHeaders=hlavicky)
    odpoved = z.pridej('detect.dictionary', WFInput=priloha(vystup(stavajici, 'Contents of URL')))
    z.nastav('Odpoved', vystup(odpoved, 'Dictionary'))
    O = promenna('Odpoved')
    g = z.kdyz(klic(O, 'sha'), MA_HODNOTU)
    z.pridej('downloadurl', WFURL=text(promenna('URL')), WFHTTPMethod='PUT', ShowHeaders=True, WFHTTPHeaders=hlavicky, WFHTTPBodyType='JSON',
             WFJSONValues=slovnik([('message', 'Hlídač z iPhonu'), ('content', text(promenna('Obsah'))), ('sha', text(klic(O, 'sha')))]))
    z.jinak(g)
    z.pridej('downloadurl', WFURL=text(promenna('URL')), WFHTTPMethod='PUT', ShowHeaders=True, WFHTTPHeaders=hlavicky, WFHTTPBodyType='JSON',
             WFJSONValues=slovnik([('message', 'Hlídač z iPhonu'), ('content', text(promenna('Obsah')))]))
    z.konec(g)
    z.konec(g_soubor)

    # --- Každodenní aktivity, které dnes ještě zbývají ---
    nacti_aktivity(z)
    g = z.kdyz(promenna('Zbyva'), MA_HODNOTU)
    z.oznameni('Ještě nemáš splněno', zbyvajici_text(z), '. Každodenní aktivity dnes: ', promenna('Hotovo'), ' z ', promenna('Celkem'), '. Stihneš to ještě?')
    z.konec(g)
    z.uloz('Kubis Vecer' + PRIPONA, 59511, 4282601983, [])


if __name__ == '__main__':
    hlidac()
    odeslat()
