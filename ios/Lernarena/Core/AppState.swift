import Foundation
import Observation
import SwiftUI

struct ToastItem: Identifiable { let id = UUID(); let msg: String }
struct FlyItem: Identifiable { let id = UUID(); let n: Int }

/// Zentraler App-Zustand: Katalog-Daten, Lernstand (State-Sync mit dem Server), UI-Zustand, Toasts.
@Observable @MainActor
final class AppState {
    static let shared = AppState()

    let api = APIClient.shared
    let ui = UIState()

    // MARK: Katalog / Server-Daten
    var subjects: [Subject] = []
    var byId: [String: Subject] = [:]
    var summaries: [SubjectSummary] = []
    var plan: Plan? = nil
    var decksBySubject: [String: [Deck]] = [:]
    var deckById: [String: Deck] = [:]
    var visuals: [Visual] = []
    var counts: [String: Int] = [:]
    var aiOK = false
    var aiModel = ""
    var aiGenModel = ""
    var serverTime: String? = nil

    var loading = true
    var loadError: String? = nil
    var offline = false

    // MARK: Lernstand (freies JSON, wird mit der Web-App geteilt)
    var state: [String: Any] = [:]
    var etag: String? = nil
    var stateUpdated: String? = nil
    var syncStatus = ""
    var pushTask: Task<Void, Never>? = nil
    var pullTask: Task<Void, Never>? = nil

    // MARK: Globales UI
    var tab: AppTab = .home
    var navPaths: [AppTab: [Route]] = [.home: [], .training: [], .cards: [], .stoff: [], .more: []]
    var toasts: [ToastItem] = []
    var flies: [FlyItem] = []
    var badgePopup: [BadgeDef]? = nil
    var searchSheet = false
    var helpSheet = false
    var feynmanSheet = false
    var conceptMapSheet = false
    var sessionOverview = false

    private let catalogCacheFile: URL

    init() {
        catalogCacheFile = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("lernarena-catalog.json")
    }

    // MARK: Boot

    func boot() async {
        loadCachedCatalog()
        await pullState()
        await refreshAll()
        await aiStatusRefresh()
    }

    func refreshAll() async {
        loading = subjects.isEmpty
        do {
            async let metaT = api.getDecodable("/api/v1/meta", as: Meta.self, useEtag: true)
            async let catT = api.getDecodable("/api/v1/catalog", as: Catalog.self, useEtag: true)
            let (meta, catalog) = try await (metaT, catT)
            applyMeta(meta)
            applyCatalog(catalog)
            try? JSONEncoder().encode(catalog).write(to: catalogCacheFile)
            loadError = nil
            offline = false
        } catch {
            loadError = error.localizedDescription
            offline = subjects.isEmpty ? true : offline
        }
        loading = false
    }

    func aiStatusRefresh() async {
        do {
            let s = try await api.aiStatus()
            aiOK = s.ok ?? false
            aiModel = s.model ?? ""
            aiGenModel = s.genModel ?? ""
        } catch { aiOK = false }
    }

    private func applyMeta(_ m: Meta) {
        if let s = m.subjects { summaries = s }
        if let p = m.plan { plan = p }
        if let d = m.decks {
            var map: [String: [Deck]] = [:]
            for deck in d { map[deck.subject ?? "", default: []].append(deck) }
            // auch aus meta.slides-Mapping übernehmen, falls vorhanden
            decksBySubject = map.isEmpty ? decksBySubject : map
        }
        if let v = m.visuals { visuals = v }
        if let c = m.counts { counts = c }
        serverTime = m.serverTime
        if let a = m.ai { aiOK = a.ok ?? aiOK; aiModel = a.model ?? aiModel; aiGenModel = a.genModel ?? "" }
    }

    private func applyCatalog(_ c: Catalog) {
        subjects = c.subjects
        byId = Dictionary(uniqueKeysWithValues: c.subjects.map { ($0.id, $0) })
        byId["ALL"] = Subject(id: "ALL", name: "Alle Fächer gemischt", short: "Gemischt", color: "#c084fc",
                              exam_date: summaries.sorted { $0.exam_date < $1.exam_date }.first?.exam_date ?? "2027-02-09",
                              exam: nil, overview: nil, risks: nil, units: [], glossary: [], clozes: [])
        plan = c.plan ?? plan
        var map: [String: [Deck]] = [:]
        var all: [String: Deck] = [:]
        for (sid, arr) in c.slides ?? [:] {
            for var d in arr { d.subject = d.subject ?? sid; map[sid, default: []].append(d); all[d.id] = d }
        }
        if !map.isEmpty { decksBySubject = map }
        deckById = all.isEmpty ? deckById : all
        if let v = c.visuals { visuals = v }
        // Summaries aus vollen Fächern ableiten, falls meta nicht geliefert hat
        if summaries.isEmpty {
            summaries = subjects.map { s in
                SubjectSummary(id: s.id, name: s.name, short: s.short, color: s.color, exam_date: s.exam_date, exam: s.exam,
                               unitCount: s.units.count,
                               questionCount: s.units.reduce(0) { $0 + ($1.qs?.count ?? 0) },
                               cardCount: s.units.reduce(0) { $0 + ($1.cards?.count ?? 0) },
                               clozeCount: s.clozes.count, glossaryCount: s.glossary.count,
                               hours: s.units.reduce(0) { $0 + $1.hoursDouble })
            }
        }
        ensureQuests()
    }

    private func loadCachedCatalog() {
        guard let data = try? Data(contentsOf: catalogCacheFile),
              let c = try? JSONDecoder().decode(Catalog.self, from: data) else { return }
        applyCatalog(c)
    }

    // MARK: State: typisierte Zugriffe auf das freie JSON-Objekt

    func sNum(_ k: String, _ def: Double = 0) -> Double { (state[k] as? NSNumber)?.doubleValue ?? def }
    func sStr(_ k: String, _ def: String = "") -> String { state[k] as? String ?? def }
    func sDict(_ k: String) -> [String: Any] {
        if let d = state[k] as? [String: Any] { return d }
        return [:]
    }
    func sDictRef(_ k: String) -> [String: Any] {
        if var d = state[k] as? [String: Any] { return d }
        return [:]
    }
    @discardableResult
    func setState(_ k: String, _ v: Any) -> [String: Any] {
        state[k] = v
        mutate()
        return state
    }
    func setSub(_ parent: String, _ key: String, _ v: Any) {
        var d = sDict(parent)
        d[key] = v
        state[parent] = d
        mutate()
    }
    func delSub(_ parent: String, _ key: String) {
        var d = sDict(parent)
        d.removeValue(forKey: key)
        state[parent] = d
        mutate()
    }
    func bump(_ k: String, _ by: Double = 1) {
        state[k] = sNum(k) + by
        mutate()
    }
    /// Nach jeder State-Änderung: UI aktualisieren + Push debounced (~0,8 s) planen.
    func mutate() {
        schedulePush()
    }

    // MARK: State-Sync (ETag + If-Match, 412 → mergen + retry)

    func schedulePush() {
        pushTask?.cancel()
        pushTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 800_000_000)
            await self?.pushState()
        }
    }

    func pushState() async {
        guard !state.isEmpty else { return }
        let snapshot = state
        let e = etag
        syncStatus = "sende …"
        do {
            let r = try await api.putState(snapshot, ifMatch: e)
            etag = r.etag ?? e
            stateUpdated = r.updated
            syncStatus = "gesichert"
        } catch let err as APIError {
            if case .conflict(let upd, let et, let st) = err {
                if let st { mergeRemote(st) }
                etag = et ?? e
                stateUpdated = upd
                syncStatus = "Konflikt gemergt, sende erneut …"
                await pushState()   // mit neuem ETag erneut senden
            } else {
                syncStatus = "offline – Änderungen werden später gesendet"
            }
        } catch {
            syncStatus = "offline – Änderungen werden später gesendet"
        }
    }

    /// Manueller Sync (Server-Screen): sofortiger Push + Pull.
    func syncNow() async {
        await pullState()
        await pushState()
    }
    /// Nur vom Server laden (Merge), ohne zu pushen.
    func pullOnly() async { await pullState() }

    func pullState() async {
        do {
            let r = try await api.getState()
            etag = r.etag
            stateUpdated = r.updated
            if let remote = r.state, !remote.isEmpty {
                let before = sNum("xp")
                mergeRemote(remote)
                if sNum("xp") > before {
                    toast("Fortschritt vom Server geladen (\(Int(sNum("xp"))) XP)")
                }
            }
            syncStatus = "abgeglichen"
        } catch {
            syncStatus = "Server nicht erreichbar"
        }
    }

    /// Merge-Regeln 1:1 aus store.js mergeRemote(): Basis = höherer XP, Dict-Keys vereinigen, Tage/Feld = max, Skalare = max.
    func mergeRemote(_ remote: [String: Any]) {
        let remoteXp = (remote["xp"] as? NSNumber)?.doubleValue ?? 0
        let localXp = sNum("xp")
        let base: [String: Any] = remoteXp > localXp ? remote : state
        let other: [String: Any] = remoteXp > localXp ? state : remote
        let blank: [String: Any] = [
            "xp": 0, "streak": 0, "lastDay": "", "badges": [String: Any](), "mastery": [String: Any](),
            "cards": [String: Any](), "history": [String: Any](), "quests": ["date": "", "items": [Any]()],
            "seen": [String: Any](), "tutor": [Any](), "sessions": 0, "bossWins": 0, "read": [String: Any](),
            "notes": [String: Any](), "glossaryKnown": [String: Any](), "sr": [String: Any](),
            "mistakes": [String: Any](), "planDone": [String: Any](), "days": [String: Any](),
            "exams": [Any](), "feyn": [String: Any](), "daily": [String: Any](), "lastAns": [String: Any](),
        ]
        var out = blank.merging(base) { $1 }
        for k in ["badges", "mastery", "cards", "read", "glossaryKnown", "sr", "mistakes", "planDone", "notes", "seen", "feyn", "daily", "lastAns"] {
            let a = other[k] as? [String: Any] ?? [:]
            let b = base[k] as? [String: Any] ?? [:]
            out[k] = a.merging(b) { $1 }
        }
        var dd: [String: Any] = [:]
        for src in [other["days"], base["days"]] {
            guard let src = src as? [String: Any] else { continue }
            for (dk, dv) in src {
                guard let dv = dv as? [String: Any] else { continue }
                if var cur = dd[dk] as? [String: Any] {
                    for (f, v) in dv {
                        if let vn = v as? NSNumber, let cn = cur[f] as? NSNumber {
                            cur[f] = max(cn.doubleValue, vn.doubleValue)
                        } else if cur[f] == nil {
                            cur[f] = v
                        }
                    }
                    dd[dk] = cur
                } else {
                    dd[dk] = dv
                }
            }
        }
        out["days"] = dd
        for k in ["xp", "bestCombo", "bossWins", "cardsKnown", "sessions", "hardCorrect", "clozesDone", "tutorAsked", "bossPerfect"] {
            let a = (base[k] as? NSNumber)?.doubleValue ?? 0
            let b = (other[k] as? NSNumber)?.doubleValue ?? 0
            out[k] = max(a, b)
        }
        let oStreak = (other["streak"] as? NSNumber)?.doubleValue ?? 0
        if oStreak > (out["streak"] as? NSNumber)?.doubleValue ?? 0 {
            out["streak"] = other["streak"] ?? 0
            out["lastDay"] = other["lastDay"] ?? ""
        }
        state = out
        mutate()
    }

    // MARK: Toasts / XP-Float / Badges

    func toast(_ msg: String, ms: Double = 2.4) {
        let t = ToastItem(msg: msg)
        toasts.append(t)
        Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(ms * 1_000_000_000))
            self?.toasts.removeAll { $0.id == t.id }
        }
    }

    func floatXp(_ n: Int) {
        guard n > 0 else { return }
        let f = FlyItem(n: n)
        flies.append(f)
        Task { [weak self] in
            try? await Task.sleep(nanoseconds: 1_100_000_000)
            self?.flies.removeAll { $0.id == f.id }
        }
    }

    func showBadges(_ list: [BadgeDef]) {
        guard !list.isEmpty else { return }
        badgePopup = list
    }

    // MARK: Navigation (Tabs + Routen)

    func go(_ tab: AppTab, _ route: Route? = nil) {
        self.tab = tab
        if let route {
            // Flow-Routen (.session/.summary/…) ersetzen eine evtl. laufende – kein doppelter Stack-Eintrag.
            if ["session", "summary", "cardsRun", "examRun", "examGrade", "examResult"].contains(route.id) {
                navPaths[tab, default: []].removeAll { ["session", "summary", "cardsRun", "examRun", "examGrade", "examResult"].contains($0.id) }
            }
            navPaths[tab, default: []].append(route)
        }
    }

    func pathBinding(_ t: AppTab) -> Binding<[Route]> {
        Binding(get: { self.navPaths[t] ?? [] }, set: { self.navPaths[t] = $0 })
    }
}