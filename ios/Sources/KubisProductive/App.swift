// Kubis Productive pro iPhone: webová aplikace v nativním okně (WKWebView).
// Má vlastní úložiště, oddělené od Safari, takže se v ní jednou nastaví
// synchronizace (Nastavení → Synchronizace). Widget je zvlášť v KubisProductiveWidget.

import SwiftUI
import UIKit
import WebKit
import WidgetKit

let ADRESA_APLIKACE = URL(string: "https://vitezslavk.github.io/kubis-den/#/dnes")!

let barvaPozadi = UIColor { t in
    t.userInterfaceStyle == .dark
        ? UIColor(red: 0.086, green: 0.078, blue: 0.071, alpha: 1)
        : UIColor(red: 1, green: 0.984, blue: 0.922, alpha: 1)
}

@main
struct KubisProductiveApp: App {
    @Environment(\.scenePhase) private var faze

    var body: some Scene {
        WindowGroup {
            WebAplikace()
                .ignoresSafeArea()
                .background(Color(barvaPozadi))
        }
        .onChange(of: faze) { _, nova in
            // Po odchodu z aplikace ať si widget stáhne čerstvá data (odškrtnuté aktivity).
            if nova == .background { WidgetCenter.shared.reloadAllTimelines() }
        }
    }
}

struct WebAplikace: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> OknoAplikace { OknoAplikace() }
    func updateUIViewController(_ c: OknoAplikace, context: Context) {}
}

final class OknoAplikace: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private var web: WKWebView!
    private var zkusenoOffline = false
    private var stahovani: [ObjectIdentifier: URL] = [:]

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = barvaPozadi
        let nastaveni = WKWebViewConfiguration()
        nastaveni.websiteDataStore = .default()
        nastaveni.limitsNavigationsToAppBoundDomains = true
        nastaveni.applicationNameForUserAgent = "KubisProductiveiOS/1"
        nastaveni.allowsInlineMediaPlayback = true
        web = WKWebView(frame: view.bounds, configuration: nastaveni)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = barvaPozadi
        web.scrollView.backgroundColor = barvaPozadi
        // Bezpečné okraje (výřez, spodní lišta) si řeší aplikace sama přes env(safe-area-inset-*).
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsBackForwardNavigationGestures = false
        web.navigationDelegate = self
        web.uiDelegate = self
        view.addSubview(web)
        web.load(URLRequest(url: ADRESA_APLIKACE))
    }

    // MARK: Načítání a offline

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { zkusenoOffline = false }

    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        // Bez internetu (a než se poprvé zaregistruje service worker) zkusit mezipaměť.
        guard !zkusenoOffline, (e as NSError).domain == NSURLErrorDomain else { return }
        zkusenoOffline = true
        w.load(URLRequest(url: ADRESA_APLIKACE, cachePolicy: .returnCacheDataDontLoad))
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    func webView(_ w: WKWebView, decidePolicyFor akce: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if akce.shouldPerformDownload { return decisionHandler(.download) }
        guard let url = akce.request.url else { return decisionHandler(.allow) }
        let vlastni = url.host == ADRESA_APLIKACE.host && url.path.hasPrefix(ADRESA_APLIKACE.path)
        if ["blob", "data", "about"].contains(url.scheme ?? "") || vlastni || akce.targetFrame?.isMainFrame == false {
            return decisionHandler(.allow)
        }
        // Odkazy mimo aplikaci (GitHub, Claude Console…) do Safari.
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, decidePolicyFor odpoved: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(odpoved.canShowMIMEType ? .allow : .download)
    }

    // target="_blank" a window.open
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for akce: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = akce.request.url { UIApplication.shared.open(url) }
        return nil
    }

    // MARK: Dialogy z aplikace (potvrzení mazání apod.)

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage zprava: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: zprava, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        ukaz(a, jinak: completionHandler)
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage zprava: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: zprava, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Zrušit", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        ukaz(a) { completionHandler(false) }
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt otazka: String, defaultText: String?, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: otazka, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Zrušit", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
        ukaz(a) { completionHandler(nil) }
    }

    private func ukaz(_ a: UIViewController, jinak: @escaping () -> Void) {
        guard viewIfLoaded?.window != nil, presentedViewController == nil else { return jinak() }
        present(a, animated: true)
    }

    // MARK: Stahování (záloha z Nastavení) → nabídka Uložit do Souborů / Sdílet

    func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }

    func download(_ d: WKDownload, decideDestinationUsing odpoved: URLResponse, suggestedFilename nazev: String, completionHandler: @escaping (URL?) -> Void) {
        let slozka = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: slozka, withIntermediateDirectories: true)
        let cil = slozka.appendingPathComponent(nazev.isEmpty ? "kubis-productive" : nazev)
        stahovani[ObjectIdentifier(d)] = cil
        completionHandler(cil)
    }

    func downloadDidFinish(_ d: WKDownload) {
        guard let soubor = stahovani.removeValue(forKey: ObjectIdentifier(d)) else { return }
        let sdileni = UIActivityViewController(activityItems: [soubor], applicationActivities: nil)
        sdileni.popoverPresentationController?.sourceView = view
        present(sdileni, animated: true)
    }

    func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) {
        stahovani.removeValue(forKey: ObjectIdentifier(d))
    }
}
