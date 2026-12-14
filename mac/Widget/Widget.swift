// Widget Kubis Productive na plochu Macu: teď probíhající část dne s úkoly,
// dlouhodobé plány jako připomínka, každodenní aktivity a jídlo.
// Data mu zapisuje aplikace Kubis Productive (okno s webovou aplikací) do
// ~/Library/Application Support/KubisDen/widget.json; widget je jen čte.

import SwiftUI
import WidgetKit

// MARK: - Data

struct Ukol: Codable, Hashable { var text: String; var hotovo: Bool }
struct Hodina: Codable, Hashable { var cislo: Int; var od: String; var `do`: String }
struct Blok: Codable, Hashable {
    var nazev: String
    var typ: String
    var od: String
    var `do`: String
    var ukoly: [Ukol]
    var hodiny: [Hodina]? = nil
}
struct Plan: Codable, Hashable { var nazev: String; var termin: String }
struct Aktivita: Codable, Hashable { var nazev: String; var hotovo: Bool }
struct Jidla: Codable, Hashable { var snezeno: Int; var kcal: Int; var cil: Int }

struct Souhrn: Codable {
    var datum: String
    var plany: [Plan]
    var bloky: [Blok]
    var aktivity: [Aktivita]
    var jidla: Jidla

    static let ukazka = Souhrn(
        datum: Zaznam.datum(Date()),
        plany: [Plan(nazev: "Web pro pekárnu", termin: ""), Plan(nazev: "Naučit se Claude Code", termin: "")],
        bloky: [
            Blok(nazev: "Ranní vlak", typ: "vlak", od: "07:10", do: "07:50", ukoly: []),
            Blok(nazev: "Odpoledne", typ: "odpoledne", od: "15:00", do: "22:00",
                 ukoly: [Ukol(text: "Formulář pro pekárnu", hotovo: false), Ukol(text: "Test z dějepisu", hotovo: true)]),
        ],
        aktivity: [Aktivita(nazev: "Gym", hotovo: true), Aktivita(nazev: "Claude Akademie", hotovo: false)],
        jidla: Jidla(snezeno: 2, kcal: 1240, cil: 2500))
}

enum Zdroj {
    /// Skutečná domovská složka (widget běží v sandboxu, kde je „home“ jeho kontejner).
    static var domov: String {
        if let pw = getpwuid(getuid()), let d = pw.pointee.pw_dir { return String(cString: d) }
        return NSHomeDirectory()
    }
    static var soubor: URL {
        URL(fileURLWithPath: domov).appendingPathComponent("Library/Application Support/KubisDen/widget.json")
    }
    static func nacti() -> Souhrn? {
        guard let data = try? Data(contentsOf: soubor) else { return nil }
        return try? JSONDecoder().decode(Souhrn.self, from: data)
    }
}

struct Zaznam: TimelineEntry {
    var date: Date
    var souhrn: Souhrn?

    static func datum(_ d: Date) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "cs_CZ")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: d)
    }
    static func hhmm(_ d: Date) -> String {
        let f = DateFormatter()
        f.dateFormat = "HH:mm"
        return f.string(from: d)
    }

    /// Data jsou z dneška (jinak je aplikace dnes ještě neotevřela).
    var aktualni: Bool { souhrn?.datum == Zaznam.datum(date) }
    var bloky: [Blok] { aktualni ? (souhrn?.bloky ?? []) : [] }
    var ted: Blok? {
        let t = Zaznam.hhmm(date)
        return bloky.first { $0.od <= t && t < $0.do }
    }
    var dalsi: Blok? {
        let t = Zaznam.hhmm(date)
        return bloky.first { $0.od > t }
    }
    /// Blok, který widget ukáže: teď probíhající, jinak nejbližší další, jinak poslední.
    var hlavni: Blok? { ted ?? dalsi ?? bloky.last }
    var aktivity: [Aktivita] { aktualni ? (souhrn?.aktivity ?? []) : [] }
    var hotoveAktivity: Int { aktivity.filter(\.hotovo).count }
}

struct Poskytovatel: TimelineProvider {
    func placeholder(in context: Context) -> Zaznam { Zaznam(date: Date(), souhrn: .ukazka) }

    func getSnapshot(in context: Context, completion: @escaping (Zaznam) -> Void) {
        completion(Zaznam(date: Date(), souhrn: context.isPreview ? (Zdroj.nacti() ?? .ukazka) : Zdroj.nacti()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Zaznam>) -> Void) {
        let souhrn = Zdroj.nacti()
        let ted = Date()
        let kal = Calendar.current
        // Nový záznam na začátku a konci každého bloku, ať widget přepne „teď“ sám.
        var casy: [Date] = [ted]
        for b in souhrn?.bloky ?? [] {
            for hm in [b.od, b.do] + (b.hodiny ?? []).flatMap({ [$0.od, $0.do] }) {
                let c = hm.split(separator: ":").compactMap { Int($0) }
                if c.count == 2, let d = kal.date(bySettingHour: c[0], minute: c[1], second: 0, of: ted), d > ted {
                    casy.append(d)
                }
            }
        }
        if let pulnoc = kal.date(byAdding: .day, value: 1, to: kal.startOfDay(for: ted)) { casy.append(pulnoc) }
        let zaznamy = Array(Set(casy)).sorted().map { Zaznam(date: $0, souhrn: souhrn) }
        completion(Timeline(entries: zaznamy, policy: .after(ted.addingTimeInterval(15 * 60))))
    }
}

// MARK: - Vzhled

enum B {
    static let pozadi = Color(red: 10 / 255, green: 6 / 255, blue: 18 / 255)
    static let pozadiHorni = Color(red: 36 / 255, green: 18 / 255, blue: 74 / 255)
    static let text = Color(red: 245 / 255, green: 241 / 255, blue: 1)
    static let text2 = Color(red: 182 / 255, green: 169 / 255, blue: 208 / 255)
    static let primarni = Color(red: 183 / 255, green: 139 / 255, blue: 1)
    static let hotovo = Color(red: 67 / 255, green: 229 / 255, blue: 168 / 255)
    static let draha = Color(red: 44 / 255, green: 33 / 255, blue: 69 / 255)
}

func ikona(_ typ: String) -> String {
    switch typ {
    case "rano": return "sunrise.fill"
    case "vlak": return "tram.fill"
    case "skola": return "graduationcap.fill"
    case "odpoledne": return "sun.max.fill"
    default: return "circle.grid.2x2.fill"
    }
}

func cas(_ hm: String) -> String { hm.hasPrefix("0") ? String(hm.dropFirst()) : hm }

func doTerminu(_ termin: String, od: Date) -> String? {
    let f = DateFormatter()
    f.dateFormat = "yyyy-MM-dd"
    guard let d = f.date(from: termin) else { return nil }
    let kal = Calendar.current
    let dny = kal.dateComponents([.day], from: kal.startOfDay(for: od), to: kal.startOfDay(for: d)).day ?? 0
    if dny < 0 { return "po termínu" }
    if dny == 0 { return "dnes" }
    if dny == 1 { return "zítra" }
    return "za \(dny) \(dny < 5 ? "dny" : "dní")"
}

struct Nadpis: View {
    var text: String
    var symbol: String
    var body: some View {
        Label(text, systemImage: symbol)
            .font(.system(size: 11, weight: .bold))
            .textCase(.uppercase)
            .foregroundStyle(B.primarni)
            .lineLimit(1)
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
                    Capsule().fill(B.hotovo)
                        .frame(width: max(6, g.size.width * CGFloat(hotovo) / CGFloat(max(celkem, 1))))
                }
            }
        }
        .frame(height: 5)
        .accessibilityHidden(true)
    }
}

struct RadekUkolu: View {
    var text: String
    var hotovo: Bool
    var velikost: CGFloat = 12
    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: hotovo ? "checkmark.circle.fill" : "circle")
                .font(.system(size: velikost))
                .foregroundStyle(hotovo ? B.hotovo : B.text2)
            Text(text)
                .font(.system(size: velikost, weight: hotovo ? .regular : .medium))
                .foregroundStyle(hotovo ? B.text2 : B.text)
                .strikethrough(hotovo, color: B.text2)
                .lineLimit(1)
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(text), \(hotovo ? "hotovo" : "nesplněno")")
    }
}

/// Teď probíhající (nebo nejbližší) část dne s jejími úkoly.
struct TedBlok: View {
    var z: Zaznam
    var maxUkolu: Int

    /// Popisek nad názvem a název: „Teď · do 22:00“ + „Odpoledne“, ve škole
    /// „Teď · do 9:35“ + „2. hodina“, o přestávce „Přestávka · do 9:45“ + „Škola“.
    func popis(_ b: Blok) -> (String, String) {
        guard z.ted != nil else { return ("Další · od \(cas(b.od))", b.nazev) }
        let t = Zaznam.hhmm(z.date)
        let hodiny = b.hodiny ?? []
        if let h = hodiny.first(where: { $0.od <= t && t < $0.do }) { return ("Teď · do \(cas(h.do))", "\(h.cislo). hodina") }
        if let dalsi = hodiny.first(where: { $0.od > t }) { return ("Přestávka · do \(cas(dalsi.od))", b.nazev) }
        return ("Teď · do \(cas(b.do))", b.nazev)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            if let b = z.hlavni {
                let (nahore, nazev) = popis(b)
                Label(nahore, systemImage: ikona(b.typ))
                    .font(.system(size: 11, weight: .bold).monospacedDigit())
                    .textCase(.uppercase)
                    .foregroundStyle(B.primarni)
                    .lineLimit(1)
                Text(nazev).font(.system(size: 16, weight: .bold)).foregroundStyle(B.text).lineLimit(1)
                    .minimumScaleFactor(0.8)
                let zbyva = b.ukoly.filter { !$0.hotovo }
                if b.ukoly.isEmpty {
                    Text(b.typ == "vlak" ? "Něco stihni, nebo pokecej s kámoši." : "Žádné úkoly v téhle části dne.")
                        .font(.system(size: 11)).foregroundStyle(B.text2).lineLimit(2)
                } else if zbyva.isEmpty {
                    Label("Všechno hotové", systemImage: "checkmark.seal.fill")
                        .font(.system(size: 12, weight: .semibold)).foregroundStyle(B.hotovo)
                } else {
                    ForEach(Array(zbyva.prefix(maxUkolu)), id: \.self) { RadekUkolu(text: $0.text, hotovo: false) }
                    if zbyva.count > maxUkolu {
                        Text("a \(zbyva.count - maxUkolu) další").font(.system(size: 10)).foregroundStyle(B.text2)
                    }
                }
            } else {
                Text(z.aktualni ? "Dnes nemáš rozvrh" : "Otevři Kubis Productive")
                    .font(.system(size: 13, weight: .semibold)).foregroundStyle(B.text)
                Text(z.aktualni ? "Bloky dne nastavíš v Dnes → Časy." : "Widget se naplní dnešními daty.")
                    .font(.system(size: 11)).foregroundStyle(B.text2)
            }
        }
    }
}

struct AktivitySouhrn: View {
    var z: Zaznam
    var seznam: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack {
                Nadpis(text: "Každý den", symbol: "repeat")
                Spacer()
                Text("\(z.hotoveAktivity)/\(z.aktivity.count)")
                    .font(.system(size: 12, weight: .bold, design: .rounded).monospacedDigit())
                    .foregroundStyle(B.text)
            }
            Pruh(hotovo: z.hotoveAktivity, celkem: z.aktivity.count)
            if seznam {
                let serazene = z.aktivity.filter { !$0.hotovo } + z.aktivity.filter(\.hotovo)
                ForEach(Array(serazene.prefix(4)), id: \.self) { RadekUkolu(text: $0.nazev, hotovo: $0.hotovo, velikost: 11) }
            }
        }
        .accessibilityElement(children: seznam ? .contain : .combine)
    }
}

struct JidloRadek: View {
    var z: Zaznam
    var kratce = false
    var body: some View {
        let j = z.aktualni ? z.souhrn?.jidla : nil
        HStack(spacing: 6) {
            Image(systemName: "fork.knife").font(.system(size: 11)).foregroundStyle(B.primarni)
            Text("\(j?.snezeno ?? 0) ze 4 jídel").font(.system(size: 11, weight: .semibold)).foregroundStyle(B.text)
            Spacer(minLength: 2)
            Text(kratce ? "\(j?.kcal ?? 0) kcal" : "\(j?.kcal ?? 0) / \(j?.cil ?? 2500) kcal")
                .font(.system(size: 11).monospacedDigit()).foregroundStyle(B.text2)
                .lineLimit(1).fixedSize()
        }
    }
}

struct PlanyPripominka: View {
    var z: Zaznam
    var pocet: Int
    var body: some View {
        let plany = z.souhrn?.plany ?? []
        VStack(alignment: .leading, spacing: 4) {
            Nadpis(text: "Plány", symbol: "scope")
            if plany.isEmpty {
                Text("Žádné dlouhodobé plány.").font(.system(size: 11)).foregroundStyle(B.text2)
            }
            ForEach(Array(plany.prefix(pocet)), id: \.self) { p in
                HStack(spacing: 6) {
                    Capsule().fill(B.primarni).frame(width: 3, height: 13)
                    Text(p.nazev).font(.system(size: 12, weight: .medium)).foregroundStyle(B.text).lineLimit(1)
                    Spacer(minLength: 2)
                    if let t = doTerminu(p.termin, od: z.date) {
                        Text(t).font(.system(size: 10, weight: .semibold)).foregroundStyle(B.text2)
                    }
                }
            }
        }
    }
}

struct ObsahWidgetu: View {
    @Environment(\.widgetFamily) var rodina
    var z: Zaznam

    var body: some View {
        switch rodina {
        case .systemSmall:
            VStack(alignment: .leading, spacing: 6) {
                TedBlok(z: z, maxUkolu: 2)
                Spacer(minLength: 0)
                AktivitySouhrn(z: z, seznam: false)
            }
        case .systemMedium:
            HStack(alignment: .top, spacing: 14) {
                VStack(alignment: .leading, spacing: 6) {
                    TedBlok(z: z, maxUkolu: 3)
                    Spacer(minLength: 0)
                    JidloRadek(z: z, kratce: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                VStack(alignment: .leading, spacing: 6) {
                    AktivitySouhrn(z: z, seznam: true)
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        default:
            VStack(alignment: .leading, spacing: 10) {
                PlanyPripominka(z: z, pocet: 3)
                Divider().overlay(B.draha)
                TedBlok(z: z, maxUkolu: 4)
                if let d = z.dalsi, z.ted != nil {
                    HStack(spacing: 6) {
                        Text("Potom").font(.system(size: 10, weight: .bold)).textCase(.uppercase).foregroundStyle(B.text2)
                        Image(systemName: ikona(d.typ)).font(.system(size: 10)).foregroundStyle(B.text2)
                        Text("\(d.nazev) \(cas(d.od))").font(.system(size: 11)).foregroundStyle(B.text2).lineLimit(1)
                    }
                }
                Spacer(minLength: 0)
                Divider().overlay(B.draha)
                AktivitySouhrn(z: z, seznam: true)
                JidloRadek(z: z)
            }
        }
    }
}

struct DenWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "KubisProductiveDen", provider: Poskytovatel()) { z in
            ObsahWidgetu(z: z)
                .containerBackground(for: .widget) {
                    LinearGradient(colors: [B.pozadiHorni, B.pozadi], startPoint: .top, endPoint: .bottom)
                }
        }
        .configurationDisplayName("Kubis Productive")
        .description("Teď probíhající část dne s úkoly, plány, každodenní aktivity a jídlo.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

@main
struct KubisWidgety: WidgetBundle {
    var body: some Widget { DenWidget() }
}
