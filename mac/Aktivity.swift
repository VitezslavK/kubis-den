// Každodenní aktivity pro hlídač: převod záznamů aplikace ({_t, v}) na seznam na dnešek.
// Klíč „navyky“ = definice, „den:RRRR-MM-DD“ → navyky = splněné, navykyCas = naplánovaný čas.
// Hlídač je jen čte; odškrtává se v okně aplikace.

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
