import Foundation

// MARK: - Spiel-Logik (1:1-Port aus react/src/lib/logic.js)

struct BadgeDef: Identifiable {
    var id: String
    var name: String
    var desc: String
    var test: (AppState) -> Bool
}

extension AppState {
    // MARK: Level
    static func lvlMin(_ L: Int) -> Int { 75 * L * (L - 1) }
    func levelOf(_ xp: Double) -> Int {
        var L = 1
        while xp >= Double(AppState.lvlMin(L + 1)) { L += 1 }
        return L
    }
    func lvlInfo() -> (L: Int, a: Int, b: Int, pct: Int, next: Int) {
        let L = levelOf(sNum("xp"))
        let a = AppState.lvlMin(L), b = AppState.lvlMin(L + 1)
        return (L, a, b, min(100, Int(round((sNum("xp") - Double(a)) / Double(b - a) * 100))), b - Int(sNum("xp")))
    }

    // MARK: Abzeichen
    var allBadges: [BadgeDef] {
        let base: [BadgeDef] = [
            BadgeDef(id: "first", name: "Erster Schritt", desc: "Erste Frage beantwortet", test: { !$0.sDict("seen").isEmpty }),
            BadgeDef(id: "combo5", name: "Feuerkette", desc: "5 richtig in Folge", test: { $0.sNum("bestCombo") >= 5 }),
            BadgeDef(id: "combo10", name: "Unaufhaltsam", desc: "10 richtig in Folge", test: { $0.sNum("bestCombo") >= 10 }),
            BadgeDef(id: "hard10", name: "Schwergewichte", desc: "10 schwere Aufgaben richtig", test: { $0.sNum("hardCorrect") >= 10 }),
            BadgeDef(id: "boss1", name: "Boss-Bezwinger", desc: "Einen Boss-Kampf bestanden", test: { $0.sNum("bossWins") >= 1 }),
            BadgeDef(id: "bossPerf", name: "Ohne Kratzer", desc: "Boss-Kampf 10/10", test: { $0.sNum("bossPerfect") >= 1 }),
            BadgeDef(id: "cards50", name: "Kartenriese", desc: "50 Karten gewusst", test: { $0.sNum("cardsKnown") >= 50 }),
            BadgeDef(id: "str3", name: "Drei am Stück", desc: "3 Tage in Folge gelernt", test: { $0.sNum("streak") >= 3 }),
            BadgeDef(id: "str7", name: "Woche voll", desc: "7 Tage in Folge gelernt", test: { $0.sNum("streak") >= 7 }),
            BadgeDef(id: "xp500", name: "Fleißig", desc: "500 XP gesammelt", test: { $0.sNum("xp") >= 500 }),
            BadgeDef(id: "xp2000", name: "Lernmaschine", desc: "2000 XP gesammelt", test: { $0.sNum("xp") >= 2000 }),
            BadgeDef(id: "lvl5", name: "Level 5", desc: "Level 5 erreicht", test: { $0.levelOf($0.sNum("xp")) >= 5 }),
            BadgeDef(id: "tutor", name: "KI-Flüsterer", desc: "5 Fragen an den KI-Tutor", test: { $0.sNum("tutorAsked") >= 5 }),
            BadgeDef(id: "reader", name: "Stoff-Leser", desc: "3 Einheiten im Stoff-Modus gelesen", test: { $0.sDict("read").count >= 3 }),
            BadgeDef(id: "cloze10", name: "Lückenfüller", desc: "10 Lückentexte gelöst", test: { $0.sNum("clozesDone") >= 10 }),
            BadgeDef(id: "glossar25", name: "Glossar-Profi", desc: "25 Begriffe im Glossar gelernt", test: { $0.sDict("glossaryKnown").count >= 25 }),
            BadgeDef(id: "exam1", name: "Probeklausur geschrieben", desc: "Erste Klausur-Simulation abgegeben", test: { ($0.state["exams"] as? [Any])?.count ?? 0 >= 1 }),
            BadgeDef(id: "exampass", name: "Simulation bestanden", desc: "Eine Klausur-Simulation mit ≥ 50 % bestanden", test: {
                (($0.state["exams"] as? [Any]) ?? []).compactMap { ($0 as? [String: Any])?["passed"] as? Bool }.contains(true)
            }),
            BadgeDef(id: "examgood", name: "Note 1-Kandidat", desc: "Eine Simulation mit ≥ 80 % abgeschlossen", test: {
                (($0.state["exams"] as? [Any]) ?? []).contains { (($0 as? [String: Any])?["pct"] as? NSNumber)?.doubleValue ?? 0 >= 80 }
            }),
        ]
        let subs = subjects.map { s in
            BadgeDef(id: "sub_" + s.id, name: "\(s.short)-Profi", desc: "60 % der Einheiten von \(s.short) trainiert", test: { app in
                app.subjectMastery(s).trained >= Int(ceil(Double(s.units.count) * 0.6))
            })
        }
        return base + subs
    }

    @discardableResult
    func checkBadges() -> [BadgeDef] {
        var got: [BadgeDef] = []
        for b in allBadges {
            if sDict("badges")[b.id] == nil {
                if b.test(self) {
                    setSub("badges", b.id, 1)
                    got.append(b)
                }
            }
        }
        return got
    }

    // MARK: Quests
    static let questPool: [(id: String, text: String, key: String, target: Int, xp: Int)] = [
        ("q12", "Beantworte 12 Fragen", "answers", 12, 60),
        ("xp250", "Sammle 250 XP", "xp", 250, 80),
        ("boss1", "Bestreite einen Boss-Kampf", "boss", 1, 70),
        ("cards15", "Wiederhole 15 Karten", "cards", 15, 50),
        ("hard3", "Löse 3 schwere Aufgaben", "hard", 3, 70),
        ("combo5", "Erreiche eine 5er-Combo", "combo", 5, 60),
        ("read1", "Lies eine Einheit im Stoff-Modus", "read", 1, 40),
        ("cloze5", "Löse 5 Lückentexte", "cloze", 5, 60),
        ("exam1", "Schreibe eine Klausur-Simulation", "exam", 1, 90),
        ("daily1", "Bestreite den Tagesmix (10 Fragen)", "daily", 1, 50),
    ]
    static let qdayKeys = ["answers", "xp", "boss", "cards", "hard", "combo", "read", "cloze", "exam", "daily"]

    func ensureQuests() {
        let d = today()
        var q = sDict("quests")
        if q["date"] as? String != d {
            let seed = Int(d.replacingOccurrences(of: "-", with: "")) ?? 0
            // JS: sort((a,b)=>((seed*(a+7))%13)-((seed*(b+7))%13)) – Swift-% hat dasselbe Vorzeichenverhalten wie JS-%.
            let idx = Array(0..<AppState.questPool.count).sorted { a, b in
                (seed &* (a + 7)) % 13 < (seed &* (b + 7)) % 13
            }
            let picked: [[String: Any]] = idx.prefix(3).map { i in
                ["id": AppState.questPool[i].id, "text": AppState.questPool[i].text,
                 "key": AppState.questPool[i].key, "target": AppState.questPool[i].target,
                 "xp": AppState.questPool[i].xp, "p": 0, "claimed": false]
            }
            state["quests"] = ["date": d, "items": picked]
            state["qday"] = Dictionary(uniqueKeysWithValues: AppState.qdayKeys.map { ($0, 0) })
            mutate()
        }
        if state["qday"] == nil {
            state["qday"] = Dictionary(uniqueKeysWithValues: AppState.qdayKeys.map { ($0, 0) })
            mutate()
        }
    }
    private func jsModJS(_ a: Int, _ b: Int) -> Int { a % b }  // Swift % hat bereits JS-Vorzeichenverhalten

    func questProgress(_ key: String, _ add: Double) {
        ensureQuests()
        var qd = sDict("qday")
        qd[key] = ((qd[key] as? NSNumber)?.doubleValue ?? 0) + add
        state["qday"] = qd
        var q = sDict("quests")
        if var items = q["items"] as? [[String: Any]] {
            for i in items.indices where items[i]["key"] as? String == key {
                let target = (items[i]["target"] as? NSNumber)?.doubleValue ?? 1
                let p = min(target, (qd[key] as? NSNumber)?.doubleValue ?? 0)
                items[i]["p"] = p
            }
            q["items"] = items
            state["quests"] = q
        }
        mutate()
    }

    func claimQuest(_ i: Int) {
        var q = sDict("quests")
        guard var items = q["items"] as? [[String: Any]], i < items.count else { return }
        let it = items[i]
        let claimed = it["claimed"] as? Bool ?? false
        let p = (it["p"] as? NSNumber)?.doubleValue ?? 0
        let target = (it["target"] as? NSNumber)?.doubleValue ?? 1
        if claimed || p < target { return }
        items[i]["claimed"] = true
        q["items"] = items
        state["quests"] = q
        let xp = (it["xp"] as? NSNumber)?.intValue ?? 0
        addXp(Double(xp), silent: true)
        mutate()
    }

    // MARK: XP / Streak / Tageslog
    func logDay(_ key: String, _ n: Double = 1) {
        var days = sDict("days")
        let dk = today()
        var d = (days[dk] as? [String: Any]) ?? ["xp": 0, "q": 0, "cards": 0, "read": 0]
        d[key] = ((d[key] as? NSNumber)?.doubleValue ?? 0) + n
        days[dk] = d
        state["days"] = days
    }

    func addXp(_ n: Double, silent: Bool = false) {
        state["xp"] = sNum("xp") + n
        logDay("xp", n)
        ensureQuests()
        var qd = sDict("qday")
        qd["xp"] = (qd["xp"] as? NSNumber)?.doubleValue ?? 0 + n
        state["qday"] = qd
        var q = sDict("quests")
        if var items = q["items"] as? [[String: Any]] {
            for i in items.indices where items[i]["key"] as? String == "xp" {
                let target = (items[i]["target"] as? NSNumber)?.doubleValue ?? 1
                items[i]["p"] = min(target, (qd["xp"] as? NSNumber)?.doubleValue ?? 0)
            }
            q["items"] = items
            state["quests"] = q
        }
        mutate()
    }

    func touchDay() {
        let d = today()
        if sStr("lastDay") == d { return }
        let y = sStr("lastDay").isEmpty ? "" : isoLocal(parseD(sStr("lastDay")).addingTimeInterval(86400))
        state["streak"] = (d == y) ? sNum("streak") + 1 : 1
        state["lastDay"] = d
        mutate()
    }

    /// Streak-Pflege beim Boot (boot.js): lastDay älter als gestern → Serie 0.
    func decayStreakIfStale() {
        let ld = sStr("lastDay")
        guard !ld.isEmpty else { return }
        let t = today()
        let y = isoLocal(parseD(t).addingTimeInterval(-86400))
        if ld != t && ld != y {
            state["streak"] = 0
            mutate()
        }
    }

    // MARK: Mastery / SR
    func mastery(_ uid: String) -> (c: Double, a: Double) {
        let m = sDict("mastery")[uid] as? [String: Any]
        return ((m?["c"] as? NSNumber)?.doubleValue ?? 0, (m?["a"] as? NSNumber)?.doubleValue ?? 0)
    }
    func unitStars(_ uid: String) -> Int {
        let m = mastery(uid)
        if m.a < 2 { return 0 }
        let r = m.c / m.a
        return r >= 0.8 ? 3 : r >= 0.6 ? 2 : r >= 0.4 ? 1 : 0
    }
    func subjectMastery(_ s: Subject) -> (pct: Int, stars: Int, total: Int, trained: Int) {
        var stars = 0, trained = 0
        let total = s.units.count
        let read = sDict("read")
        for u in s.units {
            stars += unitStars(u.id)
            if mastery(u.id).a > 0 || read[u.id] != nil { trained += 1 }
        }
        return (total > 0 ? Int(round(Double(stars) / Double(total * 3) * 100)) : 0, stars, total, trained)
    }

    func recordAnswer(_ q: Question, _ verdict: String) {
        let uid = q.unit ?? ""
        var m = mastery(uid)
        m.a += 1
        if verdict == "correct" { m.c += 1 } else if verdict == "partial" { m.c += 0.5 }
        setSub("mastery", uid, ["c": m.c, "a": m.a])
        setSub("seen", q.id, Date().timeIntervalSince1970 * 1000)
        var sr = sDict("sr")
        var e = (sr[q.id] as? [String: Any]) ?? ["box": 0]
        let now = Date().timeIntervalSince1970 * 1000
        if verdict == "correct" {
            let box = min(5, ((e["box"] as? NSNumber)?.intValue ?? 0) + 1)
            e["box"] = box
            e["due"] = now + Double([0, 1, 3, 7, 14, 30][box]) * 86_400_000
            delSub("mistakes", q.id)
        } else {
            e["box"] = 0
            e["due"] = now + 10 * 60_000
            setSub("mistakes", q.id, 1)
        }
        sr[q.id] = e
        state["sr"] = sr
        logDay("q", 1)
        questProgress("answers", 1)
        if q.d == "schwer" && verdict == "correct" {
            bump("hardCorrect", 1)
            questProgress("hard", 1)
        }
        mutate()
    }

    // MARK: Pools
    func allQuestions(_ sid: String) -> [Question] {
        let subs = sid == "ALL" ? subjects : [byId[sid]].compactMap { $0 }
        return subs.flatMap { s in s.units.flatMap { u in (u.qs ?? []).map { q in var q = q; q.sub = q.sub ?? s.id; q.unit = q.unit ?? u.id; q.unitTitle = q.unitTitle ?? u.title; return q } } }
    }
    func qPool(_ sid: String, _ diff: String?, exclude: Set<String>? = nil) -> [Question] {
        allQuestions(sid).filter { q in
            if let diff, diff != "adaptiv", q.d != diff { return false }
            if let exclude, exclude.contains(q.id) { return false }
            return true
        }
    }
    func adaptiveDiff(_ q: Question) -> String {
        let m = mastery(q.unit ?? "")
        if m.a == 0 { return "mittel" }
        let st = unitStars(q.unit ?? "")
        return st >= 2 ? "schwer" : (st <= 0 ? "leicht" : "mittel")
    }
    func pickWeighted(_ pool: [Question], _ n: Int) -> [Question] {
        let now = Date().timeIntervalSince1970 * 1000
        let scored = pool.map { q -> (Question, Double) in
            let m = mastery(q.unit ?? "")
            let r = m.a > 0 ? m.c / m.a : 0.5
            let seenTs = (sDict("seen")[q.id] as? NSNumber)?.doubleValue
            let unseen: Double = seenTs == nil ? 1.2 : 0
            let age: Double = seenTs.map { min(1, (now - $0) / (3 * 86_400_000)) } ?? 0
            let weak = (1 - r) * 1.6
            return (q, weak + unseen + age * 0.4 + Double.random(in: 0..<1.1))
        }
        return scored.sorted { $0.1 > $1.1 }.prefix(n).map { $0.0 }
    }

    static let SR_DAYS = [0, 1, 3, 7, 14, 30]

    func srDue(_ sid: String) -> [Question] {
        let now = Date().timeIntervalSince1970 * 1000
        let subs = (sid == "ALL" || sid.isEmpty) ? subjects : [byId[sid]].compactMap { $0 }
        var out: [Question] = []
        for s in subs {
            for u in s.units {
                for q in u.qs ?? [] {
                    if let sr = sDict("sr")[q.id] as? [String: Any], let due = (sr["due"] as? NSNumber)?.doubleValue, due <= now {
                        out.append(q)
                    }
                }
            }
        }
        let sr = sDict("sr")
        return out.sorted { a, b in
            ((sr[a.id] as? [String: Any])?["due"] as? NSNumber)?.doubleValue ?? 0 <
            ((sr[b.id] as? [String: Any])?["due"] as? NSNumber)?.doubleValue ?? 0
        }
    }
    func dueCardCount() -> Int {
        let now = Date().timeIntervalSince1970 * 1000
        var n = 0
        for s in subjects {
            for u in s.units {
                for c in u.cards ?? [] {
                    let st = sDict("cards")[c.k] as? [String: Any]
                    if st == nil || ((st?["due"] as? NSNumber)?.doubleValue ?? 0) <= now { n += 1 }
                }
            }
        }
        return n
    }
    func mistakesList(_ sid: String) -> [Question] {
        let subs = (sid == "ALL" || sid.isEmpty) ? subjects : [byId[sid]].compactMap { $0 }
        let mistakes = sDict("mistakes")
        var out: [Question] = []
        for s in subs {
            for u in s.units {
                for q in u.qs ?? [] where mistakes[q.id] != nil { out.append(q) }
            }
        }
        return out
    }

    func readiness(_ s: Subject) -> (pct: Int, lvl: String, acc: Double, cov: Double, cardsPct: Double) {
        let sm = subjectMastery(s)
        var c = 0.0, a = 0.0
        for u in s.units { let m = mastery(u.id); c += m.c; a += m.a }
        let acc = a > 0 ? c / a : 0
        let cov = sm.total > 0 ? Double(sm.trained) / Double(sm.total) : 0
        let allCards = s.units.reduce(0) { $0 + ($1.cards?.count ?? 0) }
        let cards = sDict("cards")
        let known = s.units.reduce(0) { acc, u in
            acc + (u.cards ?? []).filter { ((cards[u.id + "|" + $0.f] as? [String: Any])?["box"] as? NSNumber)?.doubleValue ?? 0 > 0 }.count
        }
        let cardsPct = allCards > 0 ? Double(known) / Double(allCards) : 0
        let pct = Int(round(100 * (0.45 * cov + 0.35 * acc + 0.20 * cardsPct)))
        let lvl = pct >= 65 ? "good" : pct >= 35 ? "mid" : "low"
        return (pct, lvl, acc, cov, cardsPct)
    }

    /// Ø Simulations-Prozent eines Fachs (nil wenn keine Simulationen).
    func examAverage(_ sid: String) -> Int? {
        let exs = (state["exams"] as? [[String: Any]] ?? []).filter { ($0["subject"] as? String) == sid }
        guard !exs.isEmpty else { return nil }
        let sum = exs.reduce(0) { $0 + (($1["pct"] as? NSNumber)?.intValue ?? 0) }
        return sum / exs.count
    }

    func planDayFor(_ iso: String) -> PlanDay? { plan?.days?.first { $0.date == iso } }

    static let blockType: [String: String] = [
        "unit": "Lesen", "review": "Wiederholung", "cards": "Karten", "buffer": "Puffer",
        "exam": "Probeklausur", "rest": "Pause", "overflow_unit": "Lesen", "mock": "Probeklausur",
    ]

    // MARK: Karten
    func cardPool(_ sid: String) -> [Card] {
        let subs = sid == "ALL" ? subjects : [byId[sid]].compactMap { $0 }
        return subs.flatMap { s in s.units.flatMap { u in (u.cards ?? []).map { c in var c = c; c.unit = c.unit ?? u.id; c.sub = c.sub ?? s.id; return c } } }
    }
    func dueCards(_ sid: String) -> [Card] {
        let now = Date().timeIntervalSince1970 * 1000
        let all = cardPool(sid).map { c -> (Card, [String: Any]) in (c, sDict("cards")[c.k] as? [String: Any] ?? ["box": 0, "due": 0]) }
        let due = all.filter { ($0.1["due"] as? NSNumber)?.doubleValue ?? 0 <= now }
        if !due.isEmpty {
            return due.sorted { a, b in
                let ba = (a.1["box"] as? NSNumber)?.intValue ?? 0, bb = (b.1["box"] as? NSNumber)?.intValue ?? 0
                return ba == bb ? Double.random(in: 0..<1) < 0.5 : ba < bb
            }.map { $0.0 }
        }
        return all.shuffled().prefix(10).map { $0.0 }
    }

    // MARK: Klausur-Konfiguration & Notenschlüssel
    static let examCfgMap: [String: (min: Int, pts: Int)] = [
        "makro": (90, 90), "infi": (60, 60), "statistik2": (120, 60), "jahresabschluss": (90, 60),
        "privatrecht": (90, 60), "produktion": (90, 60), "logistik": (45, 30), "gbas": (60, 60),
    ]
    func examCfg(_ s: Subject) -> (min: Int, pts: Int, known: Bool) {
        let e = s.exam
        let c = AppState.examCfgMap[s.id] ?? (90, 60)
        return (e?.duration_min ?? c.min, e?.points ?? c.pts, e?.duration_min != nil || e?.points != nil)
    }
    static func noteFor(_ pct: Int) -> String {
        switch pct {
        case 90...: return "1,0"; case 85...: return "1,3"; case 80...: return "1,7"; case 75...: return "2,0"
        case 70...: return "2,3"; case 65...: return "2,7"; case 60...: return "3,0"; case 55...: return "3,3"
        case 50...: return "3,7"; case 45...: return "4,0"; default: return "5,0"
        }
    }

    // MARK: Tagesmix (seedRand deterministisch aus Datum)
    static func seedRand(_ seedStr: String) -> () -> Double {
        var h: UInt32 = 2166136261
        for ch in seedStr.utf16 {
            h ^= UInt32(ch)
            h = h &* 16777619
        }
        return {
            h &+= 0x6D2B79F5
            var t = h
            t = (t ^ (t >> 15)) &* (t | 1)
            t ^= t &+ ((t ^ (t >> 7)) &* (t | 61))
            return Double((t ^ (t >> 14)) ) / 4294967296.0
        }
    }
    func dailyPool() -> [Question] {
        let rnd = AppState.seedRand("mix-" + today())
        func pick(_ arr: [Question], _ n: Int) -> [Question] {
            var a = arr
            var out: [Question] = []
            while out.count < n && !a.isEmpty {
                let j = Int(floor(rnd() * Double(a.count))) % a.count
                out.append(a.remove(at: j))
            }
            return out
        }
        let all = allQuestions("ALL")
        let L = pick(all.filter { $0.d == "leicht" }, 3)
        let M = pick(all.filter { $0.d == "mittel" }, 4)
        let H = pick(all.filter { $0.d == "schwer" }, 3)
        return pick(L + M + H, 10)
    }

    // MARK: Session-Start (startSession & Co. aus logic.js)
    @discardableResult
    func startSession(mode: String, count: Int, subject: String? = nil, diff: String? = nil, pool: [Question]? = nil,
                      fixedPool: Bool = false, daily: Bool = false, unitOnly: String? = nil) -> SessionState {
        ui.resume = nil
        let sid = subject ?? (mode == "boss" ? ui.bossSubject : ui.setupSubject)
        let df = diff ?? (mode == "boss" ? "gemischt" : ui.setupDiff)
        let lf = ui.learnFirst && pool == nil && !daily && mode == "training"
        func lfPool(_ arr: [Question]) -> [Question] {
            guard lf else { return arr }
            let read = sDict("read")
            let r = arr.filter { read[$0.unit ?? ""] != nil }
            return r.count >= min(count, 4) ? r : arr
        }
        var pl: [Question]
        if let pool { pl = pool }
        else if mode == "boss" {
            let mid = pickWeighted(qPool(sid, "mittel"), 5)
            let hard = pickWeighted(qPool(sid, "schwer"), 5)
            pl = (mid + hard).shuffled()
        } else if df == "adaptiv" && sid != "ALL" {
            pl = Array(pickWeighted(lfPool(qPool(sid, nil)), count * 4).prefix(count * 3))
        } else if df == "gemischt" {
            pl = pickWeighted(lfPool(qPool(sid, nil)), count * 2).shuffled().prefix(count * 2).map { $0 }
        } else {
            pl = pickWeighted(lfPool(qPool(sid, df)), count)
        }
        let cnt = pool != nil ? min(count, pl.count) : count
        let s = SessionState()
        s.mode = mode; s.subject = sid; s.diff = df
        s.pool = pl; s.order = []
        s.count = cnt
        s.timeLeft = mode == "boss" ? 15 * 60 : nil
        s.dailyMix = daily; s.fixedPool = fixedPool; s.unitOnly = unitOnly
        touchDay()
        ui.session = s
        go(.training, .session)
        return s
    }

    func nextQuestion(_ s: SessionState) -> Question? {
        for q in s.pool where !s.order.contains(q.id) {
            if s.fixedPool { s.order.append(q.id); return q }
            if s.diff == "adaptiv" && s.mode != "boss" && q.d != adaptiveDiff(q) { continue }
            s.order.append(q.id); return q
        }
        for q in s.pool where !s.order.contains(q.id) { s.order.append(q.id); return q }
        return nil
    }

    func startSR(_ count: Int, _ sid: String) {
        let pool = srDue(sid).prefix(count).map { $0 }
        if pool.isEmpty { toast("Nichts fällig – alles im grünen Bereich."); return }
        startSession(mode: "training", count: pool.count, subject: sid.isEmpty ? "ALL" : sid, diff: "gemischt", pool: pool, fixedPool: true)
    }
    func startMistakes(_ count: Int, _ sid: String) {
        let pool = mistakesList(sid).prefix(count).map { $0 }
        if pool.isEmpty { toast("Keine Fehler gespeichert – stark!"); return }
        startSession(mode: "training", count: pool.count, subject: sid.isEmpty ? "ALL" : sid, diff: "gemischt", pool: pool, fixedPool: true)
    }
    func startSingleQuestion(_ q: Question) {
        startSession(mode: "training", count: 1, subject: q.sub ?? "ALL", diff: "gemischt", pool: [q], fixedPool: true)
    }
    func startDaily() {
        let td = today()
        let done = (sDict("daily")[td] as? [String: Any]) != nil
        if done {
            // Web nutzt confirm(); in der App: zweite Abfrage per Toast – wir starten trotzdem nach Tap (siehe Home)
        }
        startSession(mode: "training", count: 10, subject: "ALL", diff: "gemischt", pool: dailyPool(), fixedPool: true, daily: true)
    }
    func startUnitQuiz(_ unitId: String) {
        guard let s = byId[ui.stoffSub] else { return }
        guard let u = s.units.first(where: { $0.id == unitId }) else { return }
        let pool = (u.qs ?? []).shuffled().prefix(5).map { $0 }
        startSession(mode: "training", count: pool.count, subject: ui.stoffSub, diff: "gemischt", pool: pool, fixedPool: true, unitOnly: unitId)
    }
    func startCards(_ n: Int) {
        var pool = dueCards(ui.cardSubject)
        if pool.count > n { pool = Array(pool.prefix(n)) }
        let r = CardRunState()
        r.subject = ui.cardSubject
        r.pool = pool
        ui.cardsRun = r
        touchDay()
        go(.cards, .cardsRun)
    }

    // MARK: Klausur-Simulation starten
    func startExam(_ sid: String, genQs: [Question]? = nil) -> ExamState {
        guard let s = byId[sid] else { return ExamState(subject: sid, gen: false, qs: [], totalMin: 90, totalPts: 60) }
        let cfg = examCfg(s)
        let all = qPool(sid, nil)
        func byDiff(_ d: String) -> [Question] { pickWeighted(all.filter { $0.d == d }, 6) }
        var qs: [Question]
        if let genQs { qs = Array(genQs.prefix(10)) }
        else {
            qs = Array(byDiff("leicht").prefix(2)) + Array(byDiff("mittel").prefix(3)) + Array(byDiff("schwer").prefix(3))
            if qs.count < 8 { qs = pickWeighted(all, 8) }
            qs = Array(qs.prefix(8))
        }
        func base(_ q: Question) -> Double { q.d == "leicht" ? 5 : q.d == "mittel" ? 8 : 12 }
        let raw = qs.reduce(0) { $0 + base($1) }
        var pts = qs.map { q in round(base(q) * (Double(cfg.pts) / raw) * 2) / 2 }
        let diffP = round((Double(cfg.pts) - pts.reduce(0, +)) * 2) / 2
        if !pts.isEmpty { pts[pts.count - 1] = max(1, pts[pts.count - 1] + diffP) }
        let items = zip(qs, pts).map { ExamItem(q: $0, points: $1) }
        let total = pts.reduce(0, +)
        let e = ExamState(subject: sid, gen: genQs != nil, qs: items, totalMin: cfg.min, totalPts: total)
        touchDay()
        ui.examSim = e
        go(.more, .examRun)
        return e
    }
}