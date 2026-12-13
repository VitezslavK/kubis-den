// Widget Kubis Productive: dnešní každodenní aktivity (kolik splněno, co zbývá a v kolik).
// Data si stahuje sám ze synchronizace (soukromé GitHub repo), jen je čte.
// S bezplatným Apple účtem nemůže aplikace s widgetem sdílet data (App Groups
// jsou jen pro placený účet), proto má widget vlastní nastavení s GitHub tokenem:
// podržet widget → Upravit widget → vložit token (aplikace: Nastavení → Hlídač → Kopírovat token).

import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Nastavení widgetu

struct NastaveniWidgetu: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Kubis Productive"
    static var description = IntentDescription("Dnešní každodenní aktivity ze synchronizace Kubis Productive.")

    @Parameter(title: "GitHub token", description: "Stejný token jako v Nastavení aplikace")
    var token: String?

    @Parameter(title: "Repo s daty", default: "VitezslavK/kubis-den-data")
    var repo: String

    init() {}
}

// MARK: - Data

struct Aktivita: Codable, Hashable {
    var nazev: String
    var cas: String
    var hotovo: Bool
}

enum Stav: String, Codable {
    case ok, bezTokenu, spatnyToken, bezDat
}

struct Zaznam: TimelineEntry {
    var date = Date()
    var stav: Stav
    var aktivity: [Aktivita] = []
    var nacteno: Date?
    var offline = false

    var hotovo: Int { aktivity.filter(\.hotovo).count }
    var celkem: Int { aktivity.count }
    var zbyva: [Aktivita] { aktivity.filter { !$0.hotovo } }
    /// Nesplněné nahoře (podle času), splněné pod nimi.
    var serazene: [Aktivita] { zbyva + aktivity.filter(\.hotovo) }

    static let ukazka = Zaznam(stav: .ok, aktivity: [
        Aktivita(nazev: "Claude Akademie", cas: "08:00", hotovo: true),
        Aktivita(nazev: "Čtení", cas: "", hotovo: false),
        Aktivita(nazev: "Gym", cas: "18:30", hotovo: false),
    ], nacteno: Date())
}

enum Zdroj {
    enum Chyba: Error { case token, sit }

    static func dnes(_ d: Date = Date()) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: d)
    }

    /// Stejné pravidlo jako v aplikaci: aktivita platí od „od“ do dne před „do“.
    static func aktivityDne(navyky: [[String: Any]], den: [String: Any]?, datum: String) -> [Aktivita] {
        let splneno = den?["navyky"] as? [String: Any] ?? [:]
        let casy = den?["navykyCas"] as? [String: Any] ?? [:]
        return navyky.compactMap { n -> Aktivita? in
            guard let id = n["id"] as? String else { return nil }
            let od = n["od"] as? String ?? ""
            if od > datum { return nil }
            if let konec = n["do"] as? String, !konec.isEmpty, datum >= konec { return nil }
            var cas = casy[id] as? String ?? ""
            if cas.range(of: #"^\d{2}:\d{2}$"#, options: .regularExpression) == nil { cas = "" }
            let hotovo = (splneno[id] as? Bool) ?? (splneno[id] != nil && !(splneno[id] is NSNull))
            return Aktivita(nazev: n["nazev"] as? String ?? "Aktivita", cas: cas, hotovo: hotovo)
        }
        .sorted { ($0.cas.isEmpty ? "99:99" : $0.cas) < ($1.cas.isEmpty ? "99:99" : $1.cas) }
    }

    static func stahni(_ soubor: String, repo: String, token: String) async throws -> [String: Any]? {
        guard let url = URL(string: "https://api.github.com/repos/\(repo)/contents/data/\(soubor)") else { return nil }
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.setValue("application/vnd.github.raw+json", forHTTPHeaderField: "Accept")
        r.setValue("2022-11-28", forHTTPHeaderField: "X-GitHub-Api-Version")
        let (data, odpoved) = try await URLSession.shared.data(for: r)
        switch (odpoved as? HTTPURLResponse)?.statusCode ?? 0 {
        case 200: return try JSONSerialization.jsonObject(with: data) as? [String: Any]
        case 404: return nil
        case 401, 403: throw Chyba.token
        default: throw Chyba.sit
        }
    }

    // Poslední stažená data pro režim bez internetu (vlastní úložiště widgetu).
    private static let klicMezipameti = "posledni-data"

    private struct Mezipamet: Codable {
        var datum: String
        var navyky: Data
        var den: Data?
        var nacteno: Date
    }

    static func nacti(token: String?, repo: String) async -> Zaznam {
        let token = token?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let repo = repo.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "VitezslavK/kubis-den-data" : repo.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !token.isEmpty else { return Zaznam(stav: .bezTokenu) }
        let datum = dnes()
        do {
            guard let zaklad = try await stahni("zaklad.json", repo: repo, token: token) else { return Zaznam(stav: .bezDat) }
            let mesic = try await stahni("\(datum.prefix(7)).json", repo: repo, token: token)
            let navyky = (zaklad["navyky"] as? [String: Any])?["v"] as? [[String: Any]] ?? []
            let den = (mesic?["den:\(datum)"] as? [String: Any])?["v"] as? [String: Any]
            let ted = Date()
            if let n = try? JSONSerialization.data(withJSONObject: navyky) {
                let d = den.flatMap { try? JSONSerialization.data(withJSONObject: $0) }
                let m = Mezipamet(datum: datum, navyky: n, den: d, nacteno: ted)
                UserDefaults.standard.set(try? JSONEncoder().encode(m), forKey: klicMezipameti)
            }
            return Zaznam(stav: .ok, aktivity: aktivityDne(navyky: navyky, den: den, datum: datum), nacteno: ted)
        } catch Chyba.token {
            return Zaznam(stav: .spatnyToken)
        } catch {
            // Bez internetu: poslední stažená data. Odškrtnutí platí jen pro stejný den.
            guard let ulozeno = UserDefaults.standard.data(forKey: klicMezipameti),
                  let m = try? JSONDecoder().decode(Mezipamet.self, from: ulozeno),
                  let navyky = try? JSONSerialization.jsonObject(with: m.navyky) as? [[String: Any]] else {
                return Zaznam(stav: .bezDat, offline: true)
            }
            let den = m.datum == datum ? m.den.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } : nil
            return Zaznam(stav: .ok, aktivity: aktivityDne(navyky: navyky, den: den, datum: datum), nacteno: m.nacteno, offline: true)
        }
    }
}

// MARK: - Časová osa

struct Poskytovatel: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> Zaznam { .ukazka }

    func snapshot(for nastaveni: NastaveniWidgetu, in context: Context) async -> Zaznam {
        if context.isPreview { return .ukazka }
        return await Zdroj.nacti(token: nastaveni.token, repo: nastaveni.repo)
    }

    func timeline(for nastaveni: NastaveniWidgetu, in context: Context) async -> Timeline<Zaznam> {
        let zaznam = await Zdroj.nacti(token: nastaveni.token, repo: nastaveni.repo)
        // Obnova zhruba každých 15 minut a hned po půlnoci (nový den = nové aktivity).
        let ted = Date()
        let pulnoc = Calendar.current.startOfDay(for: ted.addingTimeInterval(86_400)).addingTimeInterval(30)
        return Timeline(entries: [zaznam], policy: .after(min(ted.addingTimeInterval(15 * 60), pulnoc)))
    }
}

// MARK: - Vzhled

extension Color {
    static func dvoji(_ svetla: UInt32, _ tmava: UInt32) -> Color {
        func barva(_ h: UInt32) -> UIColor {
            UIColor(red: CGFloat((h >> 16) & 0xff) / 255, green: CGFloat((h >> 8) & 0xff) / 255, blue: CGFloat(h & 0xff) / 255, alpha: 1)
        }
        return Color(UIColor { $0.userInterfaceStyle == .dark ? barva(tmava) : barva(svetla) })
    }
}

// Černo-fialové jako aplikace, ve světlém i tmavém režimu systému.
enum B {
    static let pozadi = Color.dvoji(0x0a0612, 0x0a0612)
    static let pozadiHorni = Color.dvoji(0x24124a, 0x24124a)
    static let text = Color.dvoji(0xf5f1ff, 0xf5f1ff)
    static let text2 = Color.dvoji(0xb6a9d0, 0xb6a9d0)
    static let primarni = Color.dvoji(0xb78bff, 0xb78bff)
    static let hotovo = Color.dvoji(0x43e5a8, 0x43e5a8)
    static let draha = Color.dvoji(0x2c2145, 0x2c2145)
}

func dalsich(_ n: Int) -> String { "a \(n) \(n >= 5 ? "dalších" : "další")" }

struct Hlavicka: View {
    var kratka: Bool
    var body: some View {
        Label(kratka ? "Každý den" : "Každodenní aktivity", systemImage: "checkmark.seal.fill")
            .font(.system(size: kratka ? 12 : 13, weight: .semibold))
            .foregroundStyle(B.primarni)
            .labelStyle(.titleAndIcon)
            .lineLimit(1)
    }
}

struct Pocet: View {
    var hotovo: Int
    var celkem: Int
    var velikost: CGFloat
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            Text("\(hotovo)").font(.system(size: velikost, weight: .bold, design: .rounded)).foregroundStyle(B.text)
            Text(" z \(celkem)").font(.system(size: velikost * 0.5, weight: .semibold, design: .rounded)).foregroundStyle(B.text2)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Splněno \(hotovo) z \(celkem)")
    }
}

struct Pruh: View {
    var hotovo: Int
    var celkem: Int
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(B.draha)
                if hotovo > 0 {
                    Capsule().fill(B.hotovo).frame(width: max(6, g.size.width * CGFloat(hotovo) / CGFloat(max(celkem, 1))))
                }
            }
        }
        .frame(height: 6)
        .accessibilityHidden(true)
    }
}

struct Radek: View {
    var a: Aktivita
    var velikost: CGFloat
    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: a.hotovo ? "checkmark.circle.fill" : "circle")
                .font(.system(size: velikost + 1))
                .foregroundStyle(a.hotovo ? B.hotovo : B.text2)
            Text(a.nazev)
                .font(.system(size: velikost, weight: a.hotovo ? .regular : .medium))
                .foregroundStyle(a.hotovo ? B.text2 : B.text)
                .lineLimit(1)
            Spacer(minLength: 4)
            if !a.cas.isEmpty {
                Text(a.cas)
                    .font(.system(size: velikost - 1, weight: .medium).monospacedDigit())
                    .foregroundStyle(a.hotovo ? B.text2 : B.primarni)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(a.nazev)\(a.cas.isEmpty ? "" : ", \(a.cas)"), \(a.hotovo ? "splněno" : "nesplněno")")
    }
}

let ZPRAVY: [Stav: (String, String)] = [
    .bezTokenu: ("Vlož GitHub token", "Podrž widget → Upravit widget. Token zkopíruješ v aplikaci: Nastavení → Hlídač."),
    .spatnyToken: ("Token nefunguje", "Podrž widget → Upravit widget a vlož token znovu."),
    .bezDat: ("Zatím žádná data", "V aplikaci zapni Nastavení → Synchronizace."),
]

struct ObsahWidgetu: View {
    @Environment(\.widgetFamily) var rodina
    var z: Zaznam

    var zprava: (String, String)? {
        if let m = ZPRAVY[z.stav] { return m }
        if z.celkem == 0 { return ("Žádné aktivity na dnes", "Přidej každodenní aktivity v aplikaci na obrazovce Dnes.") }
        return nil
    }

    var body: some View {
        switch rodina {
        case .accessoryInline:
            if let m = zprava { Text("Kubis: \(m.0)") }
            else { Text("✓ \(z.hotovo)/\(z.celkem) · \(z.zbyva.first?.nazev ?? "vše splněno")") }
        case .accessoryCircular:
            if zprava != nil {
                ZStack { AccessoryWidgetBackground(); Image(systemName: "checkmark.seal") }
            } else {
                Gauge(value: Double(z.hotovo), in: 0...Double(max(z.celkem, 1))) {
                    Image(systemName: "checkmark")
                } currentValueLabel: {
                    Text("\(z.hotovo)/\(z.celkem)")
                }
                .gaugeStyle(.accessoryCircularCapacity)
            }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                if let m = zprava {
                    Text("Kubis Productive").font(.headline)
                    Text(m.0).lineLimit(2)
                } else {
                    Text("Každý den \(z.hotovo) z \(z.celkem)").font(.headline)
                    if z.zbyva.isEmpty { Text("Vše splněno") }
                    ForEach(z.zbyva.prefix(2), id: \.self) { a in
                        Text("○ \(a.nazev)\(a.cas.isEmpty ? "" : " \(a.cas)")").lineLimit(1)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case .systemSmall:
            if let m = zprava { Zprava(nadpis: m.0, popis: m.1, kratka: true) } else { mala }
        case .systemMedium:
            if let m = zprava { Zprava(nadpis: m.0, popis: m.1, kratka: true) } else { stredni }
        default:
            if let m = zprava { Zprava(nadpis: m.0, popis: m.1, kratka: false) } else { velka }
        }
    }

    var mala: some View {
        VStack(alignment: .leading, spacing: 6) {
            Hlavicka(kratka: true)
            Pocet(hotovo: z.hotovo, celkem: z.celkem, velikost: 34)
            Pruh(hotovo: z.hotovo, celkem: z.celkem)
            Spacer(minLength: 0)
            if let dalsi = z.zbyva.first {
                Text("Další").font(.system(size: 11, weight: .medium)).foregroundStyle(B.text2)
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(dalsi.nazev).font(.system(size: 13, weight: .semibold)).foregroundStyle(B.text).lineLimit(2)
                    if !dalsi.cas.isEmpty {
                        Text(dalsi.cas).font(.system(size: 12, weight: .medium).monospacedDigit()).foregroundStyle(B.primarni)
                    }
                }
            } else {
                Label("Vše splněno", systemImage: "checkmark.circle.fill")
                    .font(.system(size: 13, weight: .semibold)).foregroundStyle(B.hotovo)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    var stredni: some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                Hlavicka(kratka: true)
                Pocet(hotovo: z.hotovo, celkem: z.celkem, velikost: 34)
                Pruh(hotovo: z.hotovo, celkem: z.celkem)
                Spacer(minLength: 0)
                if z.zbyva.isEmpty {
                    Text("Vše splněno").font(.system(size: 12, weight: .semibold)).foregroundStyle(B.hotovo)
                } else {
                    Text(z.offline ? "Bez internetu" : "Zbývá \(z.zbyva.count)").font(.system(size: 12, weight: .medium)).foregroundStyle(B.text2)
                }
            }
            .frame(width: 100)
            let vejde = z.celkem > 5 ? 4 : 5
            VStack(alignment: .leading, spacing: 5) {
                ForEach(Array(z.serazene.prefix(vejde)), id: \.self) { Radek(a: $0, velikost: 13) }
                if z.celkem > vejde {
                    Text(dalsich(z.celkem - vejde)).font(.system(size: 11)).foregroundStyle(B.text2)
                }
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    var velka: some View {
        VStack(alignment: .leading, spacing: 8) {
            Hlavicka(kratka: false)
            HStack(alignment: .lastTextBaseline) {
                Pocet(hotovo: z.hotovo, celkem: z.celkem, velikost: 40)
                Spacer()
                Text(z.zbyva.isEmpty ? "vše splněno" : "zbývá \(z.zbyva.count)")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(z.zbyva.isEmpty ? B.hotovo : B.text2)
            }
            Pruh(hotovo: z.hotovo, celkem: z.celkem).padding(.bottom, 6)
            let vejde = z.celkem > 9 ? 8 : 9
            ForEach(Array(z.serazene.prefix(vejde)), id: \.self) { Radek(a: $0, velikost: 15) }
            if z.celkem > vejde {
                Text(dalsich(z.celkem - vejde)).font(.system(size: 12)).foregroundStyle(B.text2)
            }
            Spacer(minLength: 0)
            if let n = z.nacteno {
                HStack {
                    Spacer()
                    Text("\(z.offline ? "Bez internetu · " : "")\(n.formatted(date: .omitted, time: .shortened))")
                        .font(.system(size: 10)).foregroundStyle(B.text2)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct Zprava: View {
    var nadpis: String
    var popis: String
    var kratka: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Hlavicka(kratka: kratka)
            Text(nadpis).font(.system(size: 14, weight: .semibold)).foregroundStyle(B.text).lineLimit(2)
            Text(popis).font(.system(size: 12)).foregroundStyle(B.text2).lineLimit(5)
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

// MARK: - Widget

struct AktivityWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "KubisAktivity", intent: NastaveniWidgetu.self, provider: Poskytovatel()) { z in
            ObsahWidgetu(z: z)
                .containerBackground(for: .widget) {
                    LinearGradient(colors: [B.pozadiHorni, B.pozadi], startPoint: .topLeading, endPoint: .bottom)
                }
                .environment(\.colorScheme, .dark)
        }
        .configurationDisplayName("Každodenní aktivity")
        .description("Kolik máš dnes splněno, co zbývá a v kolik.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryInline, .accessoryCircular, .accessoryRectangular])
    }
}

@main
struct KubisWidgety: WidgetBundle {
    var body: some Widget { AktivityWidget() }
}
