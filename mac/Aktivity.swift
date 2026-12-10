// Každodenní aktivity pro pomocníka: jen čtení z datového repa Kubis Productive.
// Aplikace je ukládá do data/zaklad.json (klíč „navyky“ = definice) a do
// data/RRRR-MM.json (klíč „den:RRRR-MM-DD“ → navyky = splněné, navykyCas = naplánovaný čas).
// Odškrtává se jen v aplikaci: kdyby pomocník přepsal záznam dne, mohl by smazat
// neodeslané změny z iPhonu.

import Foundation

struct Aktivita: Equatable {
    let id: String
    let nazev: String
    let min: Int
    let cas: String // "HH:MM" nebo ""
    let hotovo: Bool
}

// Hodnota záznamu {_t, v} ze souboru aplikace.
private func hodnota(_ soubor: [String: Any], _ klic: String) -> Any? {
    (soubor[klic] as? [String: Any])?["v"]
}

private func casOk(_ s: String) -> String {
    let casti = s.split(separator: ":")
    guard casti.count == 2, let h = Int(casti[0]), let m = Int(casti[1]), (0..<24).contains(h), (0..<60).contains(m) else { return "" }
    return String(format: "%02d:%02d", h, m)
}

/// Aktivity platné pro `datum` (stejné pravidlo jako navykyDne v aplikaci: od ≤ datum < do),
/// seřazené podle naplánovaného času, bez času na konci.
func aktivityDne(zaklad: Data, mesic: Data?, datum: String) -> [Aktivita] {
    guard let z = try? JSONSerialization.jsonObject(with: zaklad) as? [String: Any],
          let definice = hodnota(z, "navyky") as? [[String: Any]] else { return [] }
    var den: [String: Any] = [:]
    if let mesic, let m = try? JSONSerialization.jsonObject(with: mesic) as? [String: Any] {
        den = hodnota(m, "den:\(datum)") as? [String: Any] ?? [:]
    }
    let splnene = den["navyky"] as? [String: Any] ?? [:]
    let casy = den["navykyCas"] as? [String: Any] ?? [:]
    let vysledek: [Aktivita] = definice.compactMap { n in
        guard let id = n["id"] as? String, !id.isEmpty else { return nil }
        let od = n["od"] as? String ?? ""
        if od > datum { return nil }
        if let konec = n["do"] as? String, !konec.isEmpty, datum >= konec { return nil }
        let nazev = (n["nazev"] as? String)?.trimmingCharacters(in: .whitespaces) ?? ""
        return Aktivita(
            id: id,
            nazev: nazev.isEmpty ? "Bez názvu" : nazev,
            min: (n["min"] as? NSNumber)?.intValue ?? 0,
            cas: casOk(casy[id] as? String ?? ""),
            hotovo: (splnene[id] as? Bool) == true
        )
    }
    return vysledek.enumerated().sorted { a, b in
        let ka = a.element.cas.isEmpty ? "99:99" : a.element.cas
        let kb = b.element.cas.isEmpty ? "99:99" : b.element.cas
        return ka == kb ? a.offset < b.offset : ka < kb
    }.map { $0.element }
}

/// Stáhne soubor z data/ v repu jako surová data (funguje i pro soubory nad 1 MB).
/// 404 vrací prázdný výsledek bez chyby (měsíc ještě nemá žádný den).
func stahniSoubor(repo: String, token: String, nazev: String, hotovo: @escaping (Result<Data?, Error>) -> Void) {
    guard let url = URL(string: "https://api.github.com/repos/\(repo)/contents/data/\(nazev)") else { return }
    var r = URLRequest(url: url)
    r.cachePolicy = .reloadIgnoringLocalCacheData
    r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    r.setValue("application/vnd.github.raw+json", forHTTPHeaderField: "Accept")
    r.setValue("2022-11-28", forHTTPHeaderField: "X-GitHub-Api-Version")
    r.setValue("kubis-pomocnik", forHTTPHeaderField: "User-Agent")
    URLSession.shared.dataTask(with: r) { data, odpoved, chyba in
        let kod = (odpoved as? HTTPURLResponse)?.statusCode ?? 0
        if let chyba { return hotovo(.failure(chyba)) }
        if kod == 404 { return hotovo(.success(nil)) }
        guard (200..<300).contains(kod) else {
            let text = kod == 401 ? "token neplatí" : kod == 403 ? "token nemá přístup k repu" : "GitHub odpověděl \(kod)"
            return hotovo(.failure(NSError(domain: "kubis", code: kod, userInfo: [NSLocalizedDescriptionKey: text])))
        }
        hotovo(.success(data))
    }.resume()
}

/// Načte aktivity na `datum`: zaklad.json a soubor měsíce zároveň.
func nactiAktivity(repo: String, token: String, datum: String, hotovo: @escaping (Result<[Aktivita], Error>) -> Void) {
    let skupina = DispatchGroup()
    var zaklad: Result<Data?, Error> = .success(nil)
    var mesic: Result<Data?, Error> = .success(nil)
    skupina.enter()
    stahniSoubor(repo: repo, token: token, nazev: "zaklad.json") { zaklad = $0; skupina.leave() }
    skupina.enter()
    stahniSoubor(repo: repo, token: token, nazev: "\(datum.prefix(7)).json") { mesic = $0; skupina.leave() }
    skupina.notify(queue: .main) {
        switch (zaklad, mesic) {
        case (.failure(let e), _), (_, .failure(let e)):
            hotovo(.failure(e))
        case (.success(let z), .success(let m)):
            guard let z else { return hotovo(.success([])) }
            hotovo(.success(aktivityDne(zaklad: z, mesic: m, datum: datum)))
        }
    }
}
