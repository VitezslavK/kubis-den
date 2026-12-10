#!/usr/bin/env python3
"""Vyrobí zkratky pro iPhone: „Kubis Hlidac“ (hlídá YouTube a Instagram) a „Kubis Vecer“ (budíček ve 22:30 a odeslání dat).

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


def hlidac():
    z = Zkratka()
    z.komentar('Kubis Hlídač: spouští ho automatizace při otevření a zavření YouTube a Instagramu. Vstup: yt-start, yt-stop, ig-start, ig-stop.')
    limit_yt = z.text('30')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'Kolik minut YouTube denně?', '30')
    z.nastav('LimitYT', vystup(limit_yt, 'Text'))
    limit_ig = z.text('30')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'Kolik minut Instagramu denně?', '30')
    z.nastav('LimitIG', vystup(limit_ig, 'Text'))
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
    z.uloz('Kubis Hlidac' + PRIPONA, 59446, 4271458815, ['WFStringContentItem'])


def odeslat():
    z = Zkratka()
    z.komentar('Kubis Vecer: ve 22:30 připomene plánování a pošle čas z YouTube a Instagramu do aplikace (přes soukromé GitHub repo).')
    z.oznameni('Kubis Productive', 'Je čas naplánovat zítřek. Otevři Kubis Productive.')
    repo = z.text('VitezslavK/kubis-den-data')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'Repo s daty Kubis Productive (vlastník/název)', 'VitezslavK/kubis-den-data')
    z.nastav('Repo', vystup(repo, 'Text'))
    token = z.text('')
    z.otazka(len(z.akce) - 1, 'WFTextActionText', 'GitHub token (stejný jako v aplikaci, oprávnění Contents: Read and write)', '')
    z.nastav('Token', vystup(token, 'Text'))

    soubor = z.pridej('documentpicker.open', WFGetFilePath=SOUBOR, WFFileErrorIfNotFound=False, WFShowFilePicker=False)
    g = z.kdyz(vystup(soubor, 'File'), NEMA_HODNOTU)
    z.pridej('exit')
    z.konec(g)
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
    z.uloz('Kubis Vecer' + PRIPONA, 59511, 4282601983, [])


if __name__ == '__main__':
    hlidac()
    odeslat()
