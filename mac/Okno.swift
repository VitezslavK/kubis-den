// Okno s aplikací Kubis Productive (webová aplikace ve WKWebView) a most mezi ní
// a hlídačem v liště: hlídač z ní čte každodenní aktivity a token pro GitHub
// a zapisuje do ní data z Macu, takže všechno funguje i bez GitHubu.

import Cocoa
import WebKit

final class OknoAplikace: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, NSWindowDelegate {
    let okno: NSWindow
    let web: WKWebView
    private let adresa: URL
    private var nacteno = false
    private var cekajiciCesta: String?
    private var zkusenoOffline = false

    init(adresa: URL, docasne: Bool = false) {
        self.adresa = adresa
        let nastaveni = WKWebViewConfiguration()
        // docasne = úložiště jen v paměti (pro testy, skutečná data zůstanou netknutá)
        nastaveni.websiteDataStore = docasne ? .nonPersistent() : .default()
        nastaveni.applicationNameForUserAgent = "KubisProductiveMac/1"
        web = WKWebView(frame: .zero, configuration: nastaveni)
        web.allowsBackForwardNavigationGestures = false
        web.setValue(false, forKey: "drawsBackground") // žádný bílý záblesk při načítání
        okno = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1100, height: 780),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false)
        super.init()
        okno.title = "Kubis Productive"
        okno.minSize = NSSize(width: 380, height: 520)
        okno.isReleasedWhenClosed = false
        okno.contentView = web
        okno.delegate = self
        okno.center()
        okno.setFrameAutosaveName("KubisProductiveOkno")
        // Jen tmavé (černo-fialové), stejně jako web.
        okno.appearance = NSAppearance(named: .darkAqua)
        okno.backgroundColor = NSColor(srgbRed: 5 / 255, green: 3 / 255, blue: 8 / 255, alpha: 1)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.load(URLRequest(url: adresa))
    }

    /// Ukáže okno; `cesta` je část adresy za #, třeba "#/plan?vecer=1".
    func ukaz(cesta: String? = nil) {
        if let cesta { prejdi(cesta) }
        NSApp.activate(ignoringOtherApps: true)
        okno.makeKeyAndOrderFront(nil)
    }

    func prejdi(_ cesta: String) {
        guard nacteno else { cekajiciCesta = cesta; return }
        let bezpecna = cesta.replacingOccurrences(of: "'", with: "")
        web.evaluateJavaScript("location.hash = '\(bezpecna)'")
    }

    func obnov() {
        zkusenoOffline = false
        web.reload()
    }

    // MARK: Most do dat aplikace (IndexedDB „kubis-den“, úložiště „data“, záznamy {_t, v})

    private static let otevriDB = """
        const db = await new Promise((ok, ko) => {
          const r = indexedDB.open('kubis-den');
          // Databázi zakládá aplikace sama; tady ji nikdy nevytvářet prázdnou.
          r.onupgradeneeded = () => r.transaction.abort();
          r.onsuccess = () => ok(r.result);
          r.onerror = () => ko(r.error);
        }).catch(() => null);
        if (!db || !db.objectStoreNames.contains('data')) return null;
        const precti = (k) => new Promise((ok) => {
          const q = db.transaction('data').objectStore('data').get(k);
          q.onsuccess = () => ok(q.result ?? null);
          q.onerror = () => ok(null);
        });
        """

    /// Přečte záznamy aplikace podle klíčů. Vrací slovník klíč → {_t, v} jako JSON data, nil když aplikace ještě nemá data.
    func prectiZaznamy(_ klice: [String], hotovo: @escaping ([String: Any]?) -> Void) {
        guard nacteno else { return hotovo(nil) }
        let js = OknoAplikace.otevriDB + """
            const out = {};
            for (const k of klice) out[k] = await precti(k);
            db.close();
            return JSON.stringify(out);
            """
        web.callAsyncJavaScript(js, arguments: ["klice": klice], in: nil, in: .page) { vysledek in
            guard case .success(let v) = vysledek, let text = v as? String,
                  let j = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any] else { return hotovo(nil) }
            hotovo(j)
        }
    }

    /// Zapíše záznam hlídače (např. „hlidac:mac“) a oznámí ho běžící aplikaci, ať se hned překreslí.
    func zapisHlidac(_ klic: String, hodnota: [String: Any]) {
        guard nacteno, klic.hasPrefix("hlidac:"),
              let data = try? JSONSerialization.data(withJSONObject: hodnota),
              let text = String(data: data, encoding: .utf8) else { return }
        let js = OknoAplikace.otevriDB + """
            const z = { _t: Date.now(), v: JSON.parse(hodnota) };
            await new Promise((ok) => {
              const tx = db.transaction('data', 'readwrite');
              tx.objectStore('data').put(z, klic);
              tx.oncomplete = ok; tx.onerror = ok; tx.onabort = ok;
            });
            db.close();
            new BroadcastChannel('kubis-den').postMessage({ klic, z });
            return true;
            """
        web.callAsyncJavaScript(js, arguments: ["klic": klic, "hodnota": text], in: nil, in: .page) { _ in }
    }

    /// Souhrn dneška pro widget na ploše (JSON z window.kubisWidget ve webové aplikaci).
    func souhrnWidgetu(hotovo: @escaping (String?) -> Void) {
        guard nacteno else { return hotovo(nil) }
        web.evaluateJavaScript("window.kubisWidget ? window.kubisWidget() : null") { v, _ in
            hotovo(v as? String)
        }
    }

    // MARK: Navigace

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        nacteno = true
        zkusenoOffline = false
        if let c = cekajiciCesta { cekajiciCesta = nil; prejdi(c) }
    }

    private func selhalo(_ chyba: Error) {
        let e = chyba as NSError
        guard e.domain == NSURLErrorDomain, !zkusenoOffline else { return }
        // Bez internetu zkusit naposledy uloženou verzi z mezipaměti.
        zkusenoOffline = true
        web.load(URLRequest(url: adresa, cachePolicy: .returnCacheDataDontLoad))
    }

    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError chyba: Error) { selhalo(chyba) }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError chyba: Error) { selhalo(chyba) }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
        nacteno = false
        w.reload()
    }

    func webView(_ w: WKWebView, decidePolicyFor akce: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if akce.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = akce.request.url else { return decisionHandler(.allow) }
        let vlastni = url.host == adresa.host && url.path.hasPrefix(adresa.path)
        if url.scheme == "blob" || url.scheme == "data" || url.scheme == "about" || vlastni || akce.targetFrame?.isMainFrame == false {
            return decisionHandler(.allow)
        }
        // Odkazy mimo aplikaci (Claude Console, GitHub…) do výchozího prohlížeče.
        NSWorkspace.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, decidePolicyFor odpoved: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(odpoved.canShowMIMEType ? .allow : .download)
    }

    func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    // target="_blank" a window.open
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for akce: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = akce.request.url { NSWorkspace.shared.open(url) }
        return nil
    }

    // MARK: Stahování (záloha z Nastavení)

    func download(_ d: WKDownload, decideDestinationUsing odpoved: URLResponse, suggestedFilename nazev: String, completionHandler: @escaping (URL?) -> Void) {
        let slozka = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        var cil = slozka.appendingPathComponent(nazev)
        var i = 2
        while FileManager.default.fileExists(atPath: cil.path) {
            let zaklad = (nazev as NSString).deletingPathExtension
            let pripona = (nazev as NSString).pathExtension
            cil = slozka.appendingPathComponent("\(zaklad) \(i)" + (pripona.isEmpty ? "" : ".\(pripona)"))
            i += 1
        }
        completionHandler(cil)
    }

    func downloadDidFinish(_ d: WKDownload) {
        let slozka = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        NSWorkspace.shared.selectFile(nil, inFileViewerRootedAtPath: slozka.path)
    }

    func download(_ d: WKDownload, didFailWithError chyba: Error, resumeData: Data?) {
        let a = NSAlert()
        a.messageText = "Soubor se nepodařilo uložit"
        a.informativeText = chyba.localizedDescription
        a.beginSheetModal(for: okno)
    }

    // MARK: alert, confirm, prompt a výběr souboru (bez nich by confirm() vždy vrátil „ne“)

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage zprava: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = NSAlert()
        a.messageText = zprava
        a.addButton(withTitle: "OK")
        a.beginSheetModal(for: okno) { _ in completionHandler() }
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage zprava: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = NSAlert()
        a.messageText = zprava
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Zrušit")
        a.beginSheetModal(for: okno) { completionHandler($0 == .alertFirstButtonReturn) }
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt otazka: String, defaultText: String?, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = NSAlert()
        a.messageText = otazka
        let pole = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24))
        pole.stringValue = defaultText ?? ""
        a.accessoryView = pole
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Zrušit")
        a.window.initialFirstResponder = pole
        a.beginSheetModal(for: okno) { completionHandler($0 == .alertFirstButtonReturn ? pole.stringValue : nil) }
    }

    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = p.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: okno) { completionHandler($0 == .OK ? panel.urls : nil) }
    }
}
