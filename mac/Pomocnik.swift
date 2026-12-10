// Kubis Productive Pomocník: malá aplikace v horní liště Macu.
// - měří čas v aplikacích a na webech v Safari (jen když u Macu opravdu jsi),
// - po denním limitu tě vyhodí z YouTube a Instagramu, reelsky přesměruje na zprávy,
// - ve 22:30 připomene večerní plánování,
// - ukazuje dnešní každodenní aktivity a v naplánovaný čas připomene ty nesplněné,
// - každých 10 minut pošle souhrn do datového repa Kubis Productive (data/mac.json).
// Sestavení: mac/sestav.sh (spolu s Aktivity.swift)

import Cocoa
import Security
import ServiceManagement

let ADRESA_APLIKACE = "https://vitezslavk.github.io/kubis-den/"
let SLUZBA_KLICENKY = "cz.kubis.den.pomocnik"
let VYCHOZI_REPO = "VitezslavK/kubis-den-data"
let TIK: TimeInterval = 5

// MARK: - Stav dne

struct Stav: Codable {
    var datum: String
    var ytS: Double = 0
    var igS: Double = 0
    var reelsNe: Int = 0
    var aplikace: [String: Double] = [:]
    var historie: String = ""
    var zmeneno: Bool = true
    var budicekDatum: String = ""
    // Rozpis aplikací za uplynulé dny (datum → název → sekundy), nejvýš 30 dní.
    // Volitelné, aby šel načíst i starší stav.json bez tohoto pole.
    var aplikaceHistorie: [String: [String: Double]]? = nil
    // Každodenní aktivity, které už dnes dostaly připomínku (aby se neopakovala).
    var pripomenuto: [String]? = nil
}

let DNI_HISTORIE = 30

// Nejvýš 15 položek, každá aspoň minuta.
func nejvic(_ aplikace: [String: Double]) -> [String: Double] {
    Dictionary(uniqueKeysWithValues: aplikace.sorted { $0.value > $1.value }.prefix(15).filter { $0.value >= 60 }.map { ($0.key, $0.value) })
}

func dnesniDatum(_ d: Date = Date()) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: d)
}

func minuty(_ s: Double) -> Int { Int((s / 60).rounded(.down)) }

func hezkyCas(_ s: Double) -> String {
    let m = minuty(s)
    return m >= 60 ? "\(m / 60) h \(m % 60) min" : "\(m) min"
}

// MARK: - Klíčenka (GitHub token)

enum Klicenka {
    static func nacti() -> String? {
        let dotaz: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: SLUZBA_KLICENKY,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var vysledek: AnyObject?
        guard SecItemCopyMatching(dotaz as CFDictionary, &vysledek) == errSecSuccess, let d = vysledek as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }

    static func uloz(_ token: String) {
        let zaklad: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: SLUZBA_KLICENKY]
        SecItemDelete(zaklad as CFDictionary)
        guard !token.isEmpty else { return }
        var novy = zaklad
        novy[kSecValueData as String] = Data(token.utf8)
        SecItemAdd(novy as CFDictionary, nil)
    }
}

// MARK: - Safari

final class Safari {
    private let ctiAdresu = NSAppleScript(source: """
        tell application "Safari"
            if (count of windows) > 0 then return URL of current tab of front window
        end tell
        return ""
        """)

    func adresa() -> String? {
        var chyba: NSDictionary?
        let r = ctiAdresu?.executeAndReturnError(&chyba)
        if chyba != nil { return nil }
        let s = r?.stringValue ?? ""
        return s.isEmpty ? nil : s
    }

    func presmeruj(na url: String) {
        let skript = NSAppleScript(source: "tell application \"Safari\" to set URL of current tab of front window to \"\(url)\"")
        var chyba: NSDictionary?
        skript?.executeAndReturnError(&chyba)
    }
}

enum Web {
    case youtube, instagram(reels: Bool), jiny(String)
}

func rozpoznej(_ adresa: String) -> Web? {
    guard let u = URL(string: adresa), let host = u.host?.lowercased() else { return nil }
    let cisty = host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    if cisty == "youtube.com" || cisty.hasSuffix(".youtube.com") || cisty == "youtu.be" { return .youtube }
    if cisty == "instagram.com" || cisty.hasSuffix(".instagram.com") {
        let p = u.path.lowercased()
        return .instagram(reels: p.hasPrefix("/reels") || p.hasPrefix("/reel/"))
    }
    return .jiny(cisty)
}

// MARK: - Aplikace

final class Pomocnik: NSObject, NSApplicationDelegate, NSMenuDelegate {
    let lista = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    let menu = NSMenu()
    let safari = Safari()
    var stav: Stav
    var posledniTik = Date()
    var posledniOdeslani = Date.distantPast
    var posledniVyhozeni = Date.distantPast
    var odlozenyBudicek: Date?
    var chybaOdeslani = ""
    var tiku = 0
    // Každodenní aktivity z datového repa (jen pro čtení, obnovují se po 5 minutách).
    var aktivity: [Aktivita] = []
    var aktivityDatum = ""
    var aktivityNacteno = Date.distantPast
    var aktivityNacitam = false
    var chybaAktivit = ""
    var pripominam = false
    var poNacteni: [() -> Void] = []

    let nast = UserDefaults.standard
    var limitYT: Int { nast.object(forKey: "limitYT") as? Int ?? 30 }
    var limitIG: Int { nast.object(forKey: "limitIG") as? Int ?? 30 }
    var repo: String { nast.string(forKey: "repo") ?? VYCHOZI_REPO }
    var budicek: (Int, Int) { (nast.object(forKey: "budicekH") as? Int ?? 22, nast.object(forKey: "budicekM") as? Int ?? 30) }

    static var souborStavu: URL {
        let slozka = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("KubisDen")
        try? FileManager.default.createDirectory(at: slozka, withIntermediateDirectories: true)
        return slozka.appendingPathComponent("stav.json")
    }

    override init() {
        if let d = try? Data(contentsOf: Pomocnik.souborStavu), let s = try? JSONDecoder().decode(Stav.self, from: d) {
            stav = s
        } else {
            stav = Stav(datum: dnesniDatum())
        }
        super.init()
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        if let tl = lista.button {
            tl.image = NSImage(systemSymbolName: "hourglass", accessibilityDescription: "Kubis Productive Pomocník")
            tl.imagePosition = .imageLeading
        }
        menu.delegate = self
        lista.menu = menu
        novyDen()
        obnovTitulek()
        let t = Timer(timeInterval: TIK, repeats: true) { [weak self] _ in self?.tik() }
        RunLoop.main.add(t, forMode: .common)
        NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in
            self?.posledniTik = Date()
            self?.obnovAktivity()
        }
        obnovAktivity()
    }

    func applicationWillTerminate(_ n: Notification) { ulozStav() }

    // MARK: Měření

    func necinnost() -> Double {
        let typy: [CGEventType] = [.mouseMoved, .keyDown, .leftMouseDown, .rightMouseDown, .scrollWheel, .leftMouseDragged]
        return typy.map { CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: $0) }.min() ?? 0
    }

    func novyDen() {
        let dnes = dnesniDatum()
        guard stav.datum != dnes else { return }
        if stav.ytS + stav.igS > 0 || !stav.aplikace.isEmpty {
            stav.historie += "\(stav.datum);\(minuty(stav.ytS));\(minuty(stav.igS));\(stav.reelsNe);0\n"
            let radky = stav.historie.split(separator: "\n").suffix(60)
            stav.historie = radky.joined(separator: "\n") + "\n"
        }
        var hist = stav.aplikaceHistorie ?? [:]
        if !stav.aplikace.isEmpty {
            var zaDen = nejvic(stav.aplikace)
            zaDen["__celkem"] = stav.aplikace.values.reduce(0, +)
            hist[stav.datum] = zaDen
        }
        let hranice = dnesniDatum(Date().addingTimeInterval(-Double(DNI_HISTORIE) * 86400))
        hist = hist.filter { $0.key >= hranice }
        stav = Stav(datum: dnes, historie: stav.historie, budicekDatum: stav.budicekDatum, aplikaceHistorie: hist)
        aktivity = []
        aktivityNacteno = .distantPast
        odesli(rucne: false)
    }

    func tik() {
        let ted = Date()
        let dt = min(ted.timeIntervalSince(posledniTik), TIK * 2)
        posledniTik = ted
        novyDen()
        hlidejBudicek(ted)
        if ted.timeIntervalSince(aktivityNacteno) > 300 || aktivityDatum != stav.datum { obnovAktivity() }
        hlidejAktivity(ted)

        guard let app = NSWorkspace.shared.frontmostApplication else { return }
        let bundle = app.bundleIdentifier ?? ""
        var nazev = app.localizedName ?? bundle
        var web: Web?
        if bundle == "com.apple.Safari", let adresa = safari.adresa() {
            web = rozpoznej(adresa)
        } else if bundle.hasPrefix("com.apple.Safari.WebApp") {
            let n = nazev.lowercased()
            if n.contains("youtube") { web = .youtube } else if n.contains("instagram") { web = .instagram(reels: false) }
        }

        // U videa se nehýbe myš, proto je u YouTube a Instagramu tolerance delší.
        let socialni: Bool
        switch web {
        case .youtube, .instagram: socialni = true
        default: socialni = false
        }
        if obrazovkaZamcena() { return }
        let idle = necinnost()
        // Video se dívá bez pohybu myši, ale zapomenutá pauza se nemá počítat celou půlhodinu.
        if idle > (socialni ? 900 : 120) { return }

        switch web {
        case .youtube:
            nazev = "web: youtube.com"
            stav.ytS += dt
            if minuty(stav.ytS) >= limitYT { vyhod(app, "YouTube na dnes stačilo", "Dnes máš za sebou \(hezkyCas(stav.ytS)) z limitu \(limitYT) min.") }
        case .instagram(let reels):
            nazev = "web: instagram.com"
            if reels && bundle == "com.apple.Safari" {
                stav.reelsNe += 1
                safari.presmeruj(na: "https://www.instagram.com/direct/inbox/")
                upozorni("Reelsky ne", "Přesměroval jsem tě na zprávy. Za odolání máš 2 body.")
            } else {
                stav.igS += dt
                if minuty(stav.igS) >= limitIG { vyhod(app, "Instagram na dnes stačilo", "Dnes máš za sebou \(hezkyCas(stav.igS)) z limitu \(limitIG) min.") }
            }
        case .jiny(let host):
            nazev = "web: \(host)"
        case nil:
            break
        }
        stav.aplikace[nazev, default: 0] += dt
        stav.zmeneno = true

        tiku += 1
        if tiku % 6 == 0 { ulozStav() }
        if ted.timeIntervalSince(posledniOdeslani) > 600 { odesli(rucne: false) }
        obnovTitulek()
    }

    func obrazovkaZamcena() -> Bool {
        guard let d = CGSessionCopyCurrentDictionary() as? [String: Any] else { return false }
        return (d["CGSSessionScreenIsLocked"] as? Bool) == true
    }

    func vyhod(_ app: NSRunningApplication, _ titulek: String, _ text: String) {
        if app.bundleIdentifier == "com.apple.Safari" {
            safari.presmeruj(na: ADRESA_APLIKACE + "#/dnes")
        } else {
            // Webová aplikace v Docku: Safari ovládat nejde, tak ji aspoň schovat.
            app.hide()
        }
        guard Date().timeIntervalSince(posledniVyhozeni) > 60 else { return }
        posledniVyhozeni = Date()
        upozorni(titulek, text + " Vrať se k plánu v Kubis Productive.")
    }

    func upozorni(_ titulek: String, _ text: String) {
        DispatchQueue.main.async {
            NSApp.activate(ignoringOtherApps: true)
            let a = NSAlert()
            a.messageText = titulek
            a.informativeText = text
            a.addButton(withTitle: "Rozumím")
            a.runModal()
        }
    }

    func hlidejBudicek(_ ted: Date) {
        let dnes = dnesniDatum(ted)
        guard stav.budicekDatum != dnes else { return }
        if let o = odlozenyBudicek, ted < o { return }
        let c = Calendar.current.dateComponents([.hour, .minute], from: ted)
        let (h, m) = budicek
        guard (c.hour ?? 0) * 60 + (c.minute ?? 0) >= h * 60 + m else { return }
        stav.budicekDatum = dnes
        odlozenyBudicek = nil
        ulozStav()
        odesli(rucne: false)
        DispatchQueue.main.async { [self] in
            NSApp.activate(ignoringOtherApps: true)
            let a = NSAlert()
            a.messageText = "Je čas naplánovat zítřek"
            var text = "Dnes: YouTube \(hezkyCas(stav.ytS)), Instagram \(hezkyCas(stav.igS))."
            let zbyva = aktivityDatum == dnes ? aktivity.filter { !$0.hotovo }.map { $0.nazev } : []
            if !zbyva.isEmpty { text += " Z každodenních aktivit ještě zbývá: \(zbyva.joined(separator: ", "))." }
            a.informativeText = text + " Pár minut s Claudem a zítřek máš jasný."
            a.addButton(withTitle: "Otevřít plánování")
            a.addButton(withTitle: "Za 10 minut")
            if a.runModal() == .alertFirstButtonReturn {
                otevriAplikaci(cesta: "#/plan?vecer=1")
            } else {
                stav.budicekDatum = ""
                odlozenyBudicek = Date().addingTimeInterval(600)
            }
        }
    }

    // MARK: Každodenní aktivity

    func obnovAktivity(_ potom: (() -> Void)? = nil) {
        guard let token = Klicenka.nacti(), !token.isEmpty else {
            aktivity = []
            chybaAktivit = ""
            potom?()
            return
        }
        if let potom { poNacteni.append(potom) }
        if aktivityNacitam { return }
        aktivityNacitam = true
        let datum = dnesniDatum()
        nactiAktivity(repo: repo, token: token, datum: datum) { [weak self] vysledek in
            guard let self else { return }
            self.aktivityNacitam = false
            self.aktivityNacteno = Date()
            switch vysledek {
            case .success(let a):
                self.aktivity = a
                self.aktivityDatum = datum
                self.chybaAktivit = ""
            case .failure(let e):
                self.chybaAktivit = e.localizedDescription
            }
            self.obnovTitulek()
            let cekajici = self.poNacteni
            self.poNacteni = []
            cekajici.forEach { $0() }
        }
    }

    // V naplánovaný čas (nejpozději do hodiny) připomene nesplněnou aktivitu.
    // Předtím načte čerstvá data, aby nepřipomínal něco, co jsi mezitím odškrtl na iPhonu.
    func hlidejAktivity(_ ted: Date) {
        guard !pripominam, aktivityDatum == stav.datum else { return }
        let c = Calendar.current.dateComponents([.hour, .minute], from: ted)
        let nyni = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        let hotove = Set(stav.pripomenuto ?? [])
        func naRade(_ a: Aktivita) -> Bool {
            guard !a.hotovo, !a.cas.isEmpty, !hotove.contains(a.id) else { return false }
            let casti = a.cas.split(separator: ":").compactMap { Int($0) }
            guard casti.count == 2 else { return false }
            let kdy = casti[0] * 60 + casti[1]
            return nyni >= kdy && nyni < kdy + 60
        }
        guard aktivity.contains(where: naRade) else { return }
        pripominam = true
        obnovAktivity { [weak self] in
            guard let self else { return }
            guard let a = self.aktivity.first(where: naRade) else { self.pripominam = false; return }
            self.stav.pripomenuto = (self.stav.pripomenuto ?? []) + [a.id]
            self.ulozStav()
            NSApp.activate(ignoringOtherApps: true)
            let okno = NSAlert()
            okno.messageText = "Čas na: \(a.nazev)"
            okno.informativeText = "Naplánoval sis ji na \(a.cas)\(a.min > 0 ? ", \(a.min) min" : ""). Až ji dáš, odškrtni ji v Kubis Productive."
            okno.addButton(withTitle: "Otevřít Kubis Productive")
            okno.addButton(withTitle: "Za 15 minut")
            okno.addButton(withTitle: "Dnes už ne")
            let volba = okno.runModal()
            if volba == .alertFirstButtonReturn {
                self.otevriAplikaci(cesta: "#/dnes")
            } else if volba == .alertSecondButtonReturn {
                // Odložit: za 15 minut se připomene znovu (pokud bude pořád nesplněná).
                DispatchQueue.main.asyncAfter(deadline: .now() + 900) { [weak self] in
                    self?.stav.pripomenuto?.removeAll { $0 == a.id }
                }
            }
            self.pripominam = false
        }
    }

    func ulozStav() {
        if let d = try? JSONEncoder().encode(stav) { try? d.write(to: Pomocnik.souborStavu, options: .atomic) }
    }

    // MARK: Odeslání do Kubis Productive

    func vystup() -> [String: Any] {
        let aplikace = nejvic(stav.aplikace).mapValues { minuty($0) }
        // Historie: { datum: { celkem: min, aplikace: { název: min } } }
        var historieAplikaci: [String: Any] = [:]
        for (datum, zaDen) in stav.aplikaceHistorie ?? [:] {
            historieAplikaci[datum] = [
                "celkem": minuty(zaDen["__celkem"] ?? 0),
                "aplikace": zaDen.filter { $0.key != "__celkem" }.mapValues { minuty($0) },
            ]
        }
        return [
            "aplikace_historie": historieAplikaci,
            "datum": stav.datum,
            "youtube": minuty(stav.ytS),
            "instagram": minuty(stav.igS),
            "reels_ne": stav.reelsNe,
            "zpravy": 0,
            "limit_yt": limitYT,
            "limit_ig": limitIG,
            "aplikace": aplikace,
            "celkem": minuty(stav.aplikace.values.reduce(0, +)),
            "historie": stav.historie,
        ]
    }

    func odesli(rucne: Bool) {
        posledniOdeslani = Date()
        guard let token = Klicenka.nacti(), !token.isEmpty else {
            chybaOdeslani = "chybí GitHub token"
            if rucne { upozorni("Chybí GitHub token", "Nastav ho v menu pomocníka (stejný token jako v Kubis Productive).") }
            return
        }
        let iso = ISO8601DateFormatter().string(from: Date())
        let zaznam: [String: Any] = ["hlidac:mac": ["_t": 0, "odeslano": iso, "v": vystup()]]
        guard let obsah = try? JSONSerialization.data(withJSONObject: zaznam, options: [.prettyPrinted, .sortedKeys]),
              let url = URL(string: "https://api.github.com/repos/\(repo)/contents/data/mac.json") else { return }

        func pozadavek(_ metoda: String) -> URLRequest {
            var r = URLRequest(url: url)
            r.httpMethod = metoda
            r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            r.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
            r.setValue("2022-11-28", forHTTPHeaderField: "X-GitHub-Api-Version")
            r.setValue("kubis-pomocnik", forHTTPHeaderField: "User-Agent")
            return r
        }

        URLSession.shared.dataTask(with: pozadavek("GET")) { data, _, _ in
            var sha: String?
            if let d = data, let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] { sha = j["sha"] as? String }
            var telo: [String: Any] = ["message": "Pomocník z Macu", "content": obsah.base64EncodedString()]
            if let sha { telo["sha"] = sha }
            var put = pozadavek("PUT")
            put.setValue("application/json", forHTTPHeaderField: "Content-Type")
            put.httpBody = try? JSONSerialization.data(withJSONObject: telo)
            URLSession.shared.dataTask(with: put) { _, odpoved, chyba in
                let kod = (odpoved as? HTTPURLResponse)?.statusCode ?? 0
                DispatchQueue.main.async {
                    if (200..<300).contains(kod) {
                        self.chybaOdeslani = ""
                        self.stav.zmeneno = false
                    } else {
                        self.chybaOdeslani = chyba?.localizedDescription ?? "GitHub odpověděl \(kod)"
                    }
                    if rucne {
                        self.upozorni(self.chybaOdeslani.isEmpty ? "Odesláno" : "Neodesláno",
                                      self.chybaOdeslani.isEmpty ? "Data z Macu jsou v Kubis Productive." : self.chybaOdeslani)
                    }
                }
            }.resume()
        }.resume()
    }

    // MARK: Lišta a menu

    func obnovTitulek() {
        var titulek = " YT \(minuty(stav.ytS))/\(limitYT)"
        var tip = "YouTube \(hezkyCas(stav.ytS)), Instagram \(hezkyCas(stav.igS))"
        if aktivityDatum == stav.datum && !aktivity.isEmpty {
            let hotove = aktivity.filter { $0.hotovo }.count
            titulek += "  ✓ \(hotove)/\(aktivity.count)"
            tip += ", každodenní aktivity \(hotove) z \(aktivity.count)"
        }
        lista.button?.title = titulek
        lista.button?.toolTip = tip
    }

    func polozka(_ text: String, _ akce: Selector? = nil, klavesa: String = "") -> NSMenuItem {
        let p = NSMenuItem(title: text, action: akce, keyEquivalent: klavesa)
        p.target = self
        p.isEnabled = akce != nil
        return p
    }

    func menuNeedsUpdate(_ m: NSMenu) {
        m.removeAllItems()
        m.addItem(polozka("Dnes"))
        m.addItem(polozka("YouTube: \(hezkyCas(stav.ytS)) z \(limitYT) min"))
        m.addItem(polozka("Instagram: \(hezkyCas(stav.igS)) z \(limitIG) min"))
        if stav.reelsNe > 0 { m.addItem(polozka("Reelsky odmítnuty: \(stav.reelsNe)×")) }
        m.addItem(polozka("U Macu celkem: \(hezkyCas(stav.aplikace.values.reduce(0, +)))"))
        m.addItem(.separator())
        pridejAktivity(m)
        m.addItem(polozka("Nejvíc času"))
        for (k, v) in stav.aplikace.sorted(by: { $0.value > $1.value }).prefix(6) {
            m.addItem(polozka("   \(k.replacingOccurrences(of: "web: ", with: "Safari · ")) – \(hezkyCas(v))"))
        }
        m.addItem(.separator())
        m.addItem(polozka("Otevřít Kubis Productive", #selector(otevri), klavesa: "o"))
        m.addItem(polozka("Odeslat do Kubis Productive teď", #selector(odesliTed)))

        let limity = NSMenuItem(title: "Limity", action: nil, keyEquivalent: "")
        let pod = NSMenu()
        for (nazev, klic, akt) in [("YouTube", "limitYT", limitYT), ("Instagram", "limitIG", limitIG)] {
            pod.addItem(polozka(nazev))
            for min in [15, 30, 45, 60, 90] {
                let p = polozka("   \(min) min", #selector(nastavLimit(_:)))
                p.representedObject = [klic, min]
                p.state = min == akt ? .on : .off
                pod.addItem(p)
            }
        }
        limity.submenu = pod
        m.addItem(limity)

        m.addItem(polozka(Klicenka.nacti() == nil ? "Nastavit GitHub token…" : "Změnit GitHub token…", #selector(nastavToken)))
        let prihlaseni = polozka("Spouštět po přihlášení", #selector(prepniPrihlaseni))
        prihlaseni.state = SMAppService.mainApp.status == .enabled ? .on : .off
        m.addItem(prihlaseni)
        if !chybaOdeslani.isEmpty { m.addItem(polozka("Odesílání: \(chybaOdeslani)")) }
        m.addItem(.separator())
        m.addItem(polozka("Ukončit pomocníka", #selector(ukoncit), klavesa: "q"))
    }

    func pridejAktivity(_ m: NSMenu) {
        if Date().timeIntervalSince(aktivityNacteno) > 60 { obnovAktivity() }
        guard Klicenka.nacti() != nil else {
            m.addItem(polozka("Každodenní aktivity"))
            m.addItem(polozka("   Ukážou se po nastavení GitHub tokenu"))
            m.addItem(.separator())
            return
        }
        let dnesni = aktivityDatum == stav.datum ? aktivity : []
        if dnesni.isEmpty && chybaAktivit.isEmpty && aktivityDatum == stav.datum { return }
        let hotove = dnesni.filter { $0.hotovo }.count
        m.addItem(polozka(dnesni.isEmpty ? "Každodenní aktivity" : "Každodenní aktivity: \(hotove) z \(dnesni.count)"))
        if !chybaAktivit.isEmpty {
            m.addItem(polozka("   Nejde načíst: \(chybaAktivit)"))
        } else if aktivityDatum != stav.datum {
            m.addItem(polozka("   Načítám…"))
        }
        for a in dnesni {
            var text = a.nazev
            if a.min > 0 { text += " – \(a.min) min" }
            if !a.cas.isEmpty { text += " · \(a.cas)" }
            let p = polozka(text, #selector(otevri))
            p.state = a.hotovo ? .on : .off
            p.toolTip = a.hotovo ? "Splněno" : "Odškrtneš ji v Kubis Productive"
            m.addItem(p)
        }
        m.addItem(.separator())
    }

    func otevriAplikaci(cesta: String) {
        if let u = URL(string: ADRESA_APLIKACE + cesta) { NSWorkspace.shared.open(u) }
    }

    @objc func otevri() { otevriAplikaci(cesta: "#/dnes") }
    @objc func odesliTed() { odesli(rucne: true) }
    @objc func ukoncit() { ulozStav(); NSApp.terminate(nil) }

    @objc func nastavLimit(_ p: NSMenuItem) {
        guard let o = p.representedObject as? [Any], let klic = o[0] as? String, let min = o[1] as? Int else { return }
        nast.set(min, forKey: klic)
        stav.zmeneno = true
        obnovTitulek()
    }

    @objc func nastavToken() {
        NSApp.activate(ignoringOtherApps: true)
        let a = NSAlert()
        a.messageText = "GitHub token pro Kubis Productive"
        a.informativeText = "Stejný token jako v Nastavení aplikace (repo \(repo), oprávnění Contents: Read and write). Uloží se do Klíčenky."
        let pole = NSSecureTextField(frame: NSRect(x: 0, y: 0, width: 300, height: 24))
        a.accessoryView = pole
        a.addButton(withTitle: "Uložit")
        a.addButton(withTitle: "Zrušit")
        a.window.initialFirstResponder = pole
        if a.runModal() == .alertFirstButtonReturn {
            Klicenka.uloz(pole.stringValue.trimmingCharacters(in: .whitespacesAndNewlines))
            odesli(rucne: true)
            aktivityNacteno = .distantPast
            obnovAktivity()
        }
    }

    @objc func prepniPrihlaseni() {
        do {
            if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() }
        } catch {
            upozorni("Nejde nastavit", "Přesuň pomocníka do složky Aplikace a zkus to znovu. (\(error.localizedDescription))")
        }
    }
}

@main
enum Spusteni {
    static func main() {
        let app = NSApplication.shared
        let pomocnik = Pomocnik()
        app.delegate = pomocnik
        app.setActivationPolicy(.accessory)
        app.run()
    }
}
