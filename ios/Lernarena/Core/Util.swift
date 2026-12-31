import Foundation

// MARK: - Datums-/Format-Helfer (Port aus react/src/lib/util.js)

let WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"]
let MON = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"]

func today() -> String {
    let d = Date()
    return String(format: "%04d-%02d-%02d", Calendar.current.component(.year, from: d), Calendar.current.component(.month, from: d), Calendar.current.component(.day, from: d))
}
func parseD(_ iso: String) -> Date {
    let p = iso.split(separator: "-").compactMap { Int($0) }
    guard p.count == 3 else { return Date() }
    return Calendar.current.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) ?? Date()
}
func isoLocal(_ d: Date) -> String {
    let c = Calendar.current
    return String(format: "%04d-%02d-%02d", c.component(.year, from: d), c.component(.month, from: d), c.component(.day, from: d))
}
func fmtD(_ iso: String) -> String {
    let d = parseD(iso)
    let c = Calendar.current
    return "\(WD[c.component(.weekday, from: d) - 1]), \(c.component(.day, from: d)). \(MON[c.component(.month, from: d) - 1])"
}
func daysTo(_ iso: String) -> Int {
    Int(round((parseD(iso).timeIntervalSince(parseD(today()))) / 86400))
}
func fmtClock(_ sec: Int) -> String {
    let s = max(0, sec)
    return String(format: "%02d:%02d", s / 60, s % 60)
}
func fmtWait(_ ms: Double) -> String {
    if ms < 3_600_000 { return "in \(max(1, Int(round(ms / 60_000)))) Min" }
    if ms < 86_400_000 { return "in \(Int(round(ms / 3_600_000))) Std" }
    let d = Int(round(ms / 86_400_000))
    return "in \(d) Tag" + (d == 1 ? "" : "en")
}

/// Abschnitte eines Einheiten-Markdown nach #/##/### (splitSections aus util.js).
func splitSections(_ md: String) -> [(h: String, body: String)] {
    var secs: [(h: String, body: [String])] = []
    var cur = (h: "", body: [String]())
    for l in md.replacingOccurrences(of: "\r", with: "").split(separator: "\n", omittingEmptySubsequences: false).map(String.init) {
        if let m = l.range(of: #"^(#{1,3})\s+(.*)$"#, options: .regularExpression) {
            let r = String(l[m])
            let hashes = r.prefix { $0 == "#" }.count
            let title = String(r.dropFirst(hashes).trimmingCharacters(in: .whitespaces))
            if !cur.h.isEmpty || !cur.body.isEmpty { secs.append(cur) }
            cur = (h: title, body: [])
        } else {
            cur.body.append(l)
        }
    }
    if !cur.h.isEmpty || !cur.body.isEmpty { secs.append(cur) }
    return secs.map { ($0.h, $0.body.joined(separator: "\n").trimmingCharacters(in: .whitespaces)) }
        .filter { !$0.h.isEmpty || !$0.body.isEmpty }
}

// MARK: - Antwort-Abgleich (localCheck / ansAnalysis / keyTerms aus util.js)

func norm(_ t: String) -> String {
    t.lowercased()
        .replacingOccurrences(of: "ä", with: "a").replacingOccurrences(of: "ö", with: "o")
        .replacingOccurrences(of: "ü", with: "u").replacingOccurrences(of: "ß", with: "ss")
        .replacingOccurrences(of: #"[^a-z0-9,.\-\s]"#, with: " ", options: .regularExpression)
        .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
        .trimmingCharacters(in: .whitespaces)
}
func normAns(_ t: String) -> String {
    var x = t.lowercased().trimmingCharacters(in: .whitespaces)
    x = x.replacingOccurrences(of: "ß", with: "ss").replacingOccurrences(of: "ä", with: "a")
        .replacingOccurrences(of: "ö", with: "o").replacingOccurrences(of: "ü", with: "u")
    x = x.replacingOccurrences(of: "ae", with: "a").replacingOccurrences(of: "oe", with: "o").replacingOccurrences(of: "ue", with: "u")
    x = x.replacingOccurrences(of: #"[^a-z0-9\s-]"#, with: " ", options: .regularExpression)
    return x.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces)
}
let NUM_RE = #"-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?"#
func nums(_ t: String) -> [Double] {
    t.matches(NUM_RE).map { parseDeNum($0) }.filter { $0.isFinite }
}
func parseDeNum(_ x: String) -> Double {
    Double(x.replacingOccurrences(of: ".", with: "").replacingOccurrences(of: ",", with: ".")) ?? .nan
}
extension String {
    func matches(_ re: String) -> [String] {
        guard let r = try? NSRegularExpression(pattern: re) else { return [] }
        return r.matches(in: self, range: NSRange(startIndex..., in: self)).map { String(self[Range($0.range, in: self)!]) }
    }
    /// Index des Matches (für Kontext-Prüfung §/Abs. …).
    func matchesWithIndex(_ re: String) -> [(String, Int)] {
        guard let r = try? NSRegularExpression(pattern: re) else { return [] }
        return r.matches(in: self, range: NSRange(startIndex..., in: self)).map { (String(self[Range($0.range, in: self)!]), $0.range.location) }
    }
}

struct LocalCheckResult {
    var verdict: String   // correct | partial | wrong
    var score: Double
    var why: String
}

func localCheck(_ user: String, _ ref: String) -> LocalCheckResult {
    let u = norm(user), r = norm(ref)
    if u.isEmpty { return LocalCheckResult(verdict: "wrong", score: 0, why: "leer") }
    let uw = Set(u.split(separator: " ").filter { $0.count > 3 }.map(String.init))
    let rw = Set(r.split(separator: " ").filter { $0.count > 3 }.map(String.init))
    let hit = rw.filter { uw.contains($0) }.count
    let cov = rw.isEmpty ? 0 : Double(hit) / Double(rw.count)
    let rn = nums(ref), un = nums(user)
    var numOk: Bool? = nil
    if !rn.isEmpty && !un.isEmpty {
        let last = rn[rn.count - 1]
        numOk = un.contains { abs($0 - last) <= max(0.01, abs(last) * 0.01) }
        if numOk == false {
            numOk = rn.contains { t in un.contains { abs($0 - t) <= max(0.01, abs(t) * 0.01) } }
        }
    }
    if numOk == true { return LocalCheckResult(verdict: "correct", score: 1, why: "Zahl stimmt") }
    if numOk == false { return LocalCheckResult(verdict: "partial", score: 0.5, why: "Zahl weicht ab / nicht gefunden") }
    if cov >= 0.45 { return LocalCheckResult(verdict: "correct", score: 1, why: "sinngleich") }
    if cov >= 0.22 { return LocalCheckResult(verdict: "partial", score: 0.5, why: "teilweise") }
    return LocalCheckResult(verdict: "wrong", score: 0, why: "keine Übereinstimmung")
}

let KEYSTOP: Set<String> = Set("aber alle allen aller alles also andere anderen anderer auch beim bereits beschreibt besonders besteht bestimmen betraegt beziehungsweise damit dann daraus dass dazu deine demnach denn diese diesem diesen dieser dieses doch durch einem einen einer eines einfach entsteht entsprechend erhaelt ergibt erste ersten falls folgt folgende fuer ganze gegen genau gerade gibt gleich groesser haben haette hier hohe hoeher immer indem insgesamt kann keine keinen keiner kleiner koennen koennte laesst mehr meist muss muessen nach nicht nichts nimmt noch oder ohne sehr sein seine seinen seiner sich sind soll sollen somit sondern sonst sowie statt steht ueber und unter vom von wird wirkt werden wenn weil weitere weiteren welche welcher wichtig wieder wird wobei wuerde zwischen bedeutet beispiel besagt dabei dafuer dagegen dessen deren ausserdem notamment".split(separator: " ").map(String.init))

func keyTerms(_ t: String) -> [String] {
    let ws = norm(t).replacingOccurrences(of: #"[^a-z0-9 ]"#, with: " ", options: .regularExpression)
        .split(separator: " ").map(String.init)
        .filter { $0.count >= 6 && !KEYSTOP.contains($0) }
    var out: [String] = []
    var seen = Set<String>()
    for w in ws {
        let k = String(w.prefix(5))
        if seen.contains(k) { continue }
        seen.insert(k)
        out.append(w)
        if out.count >= 10 { break }
    }
    return out
}

struct AnsAnalysis {
    var chips: [(term: String, hit: Bool)]
    var numbers: [(raw: String, val: Double, hit: Bool)]
    var userHasNumber: Bool
}

func ansAnalysis(_ ua: String, _ ref: String) -> AnsAnalysis {
    let uw = norm(ua).split(separator: " ").map(String.init).filter { !$0.isEmpty }
    let terms = keyTerms(ref)
    var chips: [(String, Bool)] = []
    if terms.count >= 3 {
        chips = terms.map { t in
            let k = String(t.prefix(5))
            let hit = uw.contains { $0.hasPrefix(k) || ($0.count >= 5 && t.hasPrefix(String($0.prefix(5)))) }
            return (t, hit)
        }
    }
    let uum = nums(ua)
    var ncands: [(String, Double)] = []
    for (raw, idx) in ref.matchesWithIndex(NUM_RE) {
        let val = parseDeNum(raw)
        if !val.isFinite { continue }
        let before = String(ref[ref.index(ref.startIndex, offsetBy: max(0, idx - 8))..<ref.index(ref.startIndex, offsetBy: idx)])
        if before.range(of: #"(§|Abs\.|S\.|Art\.|Nr\.)\s*$"#, options: .regularExpression) != nil { continue }
        let meaningful = (raw.range(of: #"-?\d+[.,]\d+"#, options: .regularExpression) != nil && val != 0) || abs(val) >= 2
        if !meaningful { continue }
        if ncands.contains(where: { abs($0.1 - val) <= 1e-9 }) { continue }
        ncands.append((raw, val))
        if ncands.count >= 6 { break }
    }
    let numbers = ncands.map { c in
        (c.0, c.1, uum.contains { abs($0 - c.1) <= max(0.01, abs(c.1) * 0.01) })
    }
    return AnsAnalysis(chips: chips, numbers: numbers, userHasNumber: !uum.isEmpty)
}

func deNum(_ n: Double) -> String {
    let f = NumberFormatter()
    f.locale = Locale(identifier: "de-DE")
    f.maximumFractionDigits = 4
    return f.string(from: n as NSNumber) ?? "\(n)"
}
extension URL {
    static var documentsDirectory: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    }
}
/// 1.5 -> "1,5", 2.0 -> "2", 10.0 -> "10" (Nachkommastellen sauber trimmen)
func fmtH(_ h: Double) -> String {
    var s = String(format: "%.2f", h).replacingOccurrences(of: ".", with: ",")
    while s.hasSuffix("0") { s.removeLast() }
    if s.hasSuffix(",") { s.removeLast() }
    return s
}
