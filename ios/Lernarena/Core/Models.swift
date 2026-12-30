import Foundation

// MARK: - API-Modelle (Feldnamen exakt wie in app/openapi.json / API.md)

struct ExamInfo: Codable, Hashable {
    var time: String?
    var duration_min: Int?
    var points: Int?
    var format: String?
    var aids: String?
    var notes: String?
}

struct SubjectSummary: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var short: String
    var color: String
    var exam_date: String
    var exam: ExamInfo?
    var unitCount: Int?
    var questionCount: Int?
    var cardCount: Int?
    var clozeCount: Int?
    var glossaryCount: Int?
    var hours: Double?

    enum CodingKeys: String, CodingKey {
        case id, name, short, color, exam_date, exam, unitCount, questionCount, cardCount, clozeCount, glossaryCount, hours
    }
    init(id: String, name: String, short: String, color: String, exam_date: String, exam: ExamInfo? = nil,
         unitCount: Int? = nil, questionCount: Int? = nil, cardCount: Int? = nil, clozeCount: Int? = nil,
         glossaryCount: Int? = nil, hours: Double? = nil) {
        self.id = id; self.name = name; self.short = short; self.color = color; self.exam_date = exam_date; self.exam = exam
        self.unitCount = unitCount; self.questionCount = questionCount; self.cardCount = cardCount
        self.clozeCount = clozeCount; self.glossaryCount = glossaryCount; self.hours = hours
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        name = try c.decode(String.self, forKey: .name)
        short = try c.decode(String.self, forKey: .short)
        color = try c.decodeIfPresent(String.self, forKey: .color) ?? "#888888"
        exam_date = try c.decode(String.self, forKey: .exam_date)
        exam = try c.decodeIfPresent(ExamInfo.self, forKey: .exam)
        unitCount = try c.decodeIfPresent(Int.self, forKey: .unitCount)
        questionCount = try c.decodeIfPresent(Int.self, forKey: .questionCount)
        cardCount = try c.decodeIfPresent(Int.self, forKey: .cardCount)
        clozeCount = try c.decodeIfPresent(Int.self, forKey: .clozeCount)
        glossaryCount = try c.decodeIfPresent(Int.self, forKey: .glossaryCount)
        hours = try c.decodeIfPresent(Double.self, forKey: .hours)
    }
}

struct Nugget: Codable, Hashable, Identifiable {
    var id: String { title }
    var title: String
    var text: String
    init(title: String, text: String) { self.title = title; self.text = text }
    init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if let arr = try? c.decode([String].self), arr.count >= 2 {
            title = arr[0]; text = arr[1]
        } else {
            let o = try c.decode([String: String].self)
            title = o["title"] ?? o["t"] ?? ""
            text = o["text"] ?? o["x"] ?? ""
        }
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        try c.encode([title, text])
    }
}

struct UnitSlide: Codable, Hashable {
    var deck: String
    var page: Int
    var title: String?
    var kind: String?
    var score: Double?
}

struct Unit: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var hours: String?          // kommt teils als String, teils als Zahl
    var goals: [String]?
    var nuggets: [Nugget]?
    var md: String?
    var risks: [String]?
    var slides: [UnitSlide]?
    var cards: [Card]?
    var qs: [Question]?
    var index: String?

    var hoursDouble: Double { Double(hours ?? "1") ?? 1 }

    enum CodingKeys: String, CodingKey { case id, title, hours, goals, nuggets, md, risks, slides, cards, qs, index }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        title = try c.decode(String.self, forKey: .title)
        let hNum: Double? = try? c.decodeIfPresent(Double.self, forKey: .hours)
        if let h = hNum { hours = String(h) }
        else { hours = try c.decodeIfPresent(String.self, forKey: .hours) }
        let iNum: Int? = try? c.decodeIfPresent(Int.self, forKey: .index)
        if let i = iNum { index = String(i) }
        else { index = try c.decodeIfPresent(String.self, forKey: .index) }
        goals = try c.decodeIfPresent([String].self, forKey: .goals)
        nuggets = try c.decodeIfPresent([Nugget].self, forKey: .nuggets)
        md = try c.decodeIfPresent(String.self, forKey: .md)
        risks = try c.decodeIfPresent([String].self, forKey: .risks)
        slides = try c.decodeIfPresent([UnitSlide].self, forKey: .slides)
        cards = try c.decodeIfPresent([Card].self, forKey: .cards)
        qs = try c.decodeIfPresent([Question].self, forKey: .qs)
    }
}

struct Question: Codable, Identifiable, Hashable {
    var id: String
    var d: String               // leicht | mittel | schwer
    var q: String
    var a: String
    var src: String?            // "check" | "ai"
    var unit: String?
    var sub: String?
    var unitTitle: String?
}

struct Card: Codable, Identifiable, Hashable {
    var id: String
    var f: String
    var b: String
    var t: String?
    var unit: String?
    var sub: String?
    var unitTitle: String?
    /// Schlüssel im State: "unitId|f" (wie cardPool in logic.js).
    var k: String { "\(unit ?? "") | \(f)" }
    // Achtung: k als Property kollidiert mit Codable – daher computed ohne CodingKey.
    enum CodingKeys: String, CodingKey { case id, f, b, t, unit, sub, unitTitle }
}

struct Cloze: Codable, Identifiable, Hashable {
    var id: String
    var q: String
    var a: [String]
    var u: String?
    var d: String?
    var sub: String?
}

struct GlossaryEntry: Codable, Identifiable, Hashable {
    var id: String?
    var t: String
    var d: String
    var u: String?
    var sub: String?
    var idOrT: String { id ?? t }
}

struct Subject: Codable, Identifiable {
    var id: String
    var name: String
    var short: String
    var color: String
    var exam_date: String
    var exam: ExamInfo?
    var overview: String?
    var risks: [String]?
    var units: [Unit]
    var glossary: [GlossaryEntry]
    var clozes: [Cloze]
}

struct Deck: Codable, Identifiable, Hashable {
    var id: String
    var subject: String?
    var title: String
    var kind: String?
    var pages: Int
    var path: String?
    var textpages: Int?
}

struct SlidePage: Codable { var page: Int; var text: String? }

struct Visual: Codable, Identifiable, Hashable {
    var id: String
    var sub: String
    var title: String
    var blurb: String
    var match: [String]?
    var tex: String?
    var units: [String]?
    var renderHtml: String?
}

struct PlanBlock: Codable, Hashable {
    var k: String?      // unit | overflow_unit | review | cards | buffer | exam | rest | mock
    var s: String?      // Fach
    var l: String?      // Label
    var h: Double?      // Stunden
    var r: String?      // unitId
}

struct PlanDay: Codable, Identifiable, Hashable {
    var date: String
    var phase: String?
    var hours: Double?
    var exam: [String]?        // Server liefert teils String, teils Array
    var fixed: [String]?
    var blocks: [PlanBlock]?
    var id: String { date }

    enum CodingKeys: String, CodingKey { case date, phase, hours, exam, fixed, blocks }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        date = try c.decode(String.self, forKey: .date)
        phase = try c.decodeIfPresent(String.self, forKey: .phase)
        hours = try c.decodeIfPresent(Double.self, forKey: .hours)
        let sOpt: String? = try? c.decodeIfPresent(String.self, forKey: .exam)
        if let s = sOpt {
            exam = [s]
        } else {
            exam = try c.decodeIfPresent([String].self, forKey: .exam)
        }
        fixed = try c.decodeIfPresent([String].self, forKey: .fixed)
        blocks = try c.decodeIfPresent([PlanBlock].self, forKey: .blocks)
    }
    init(date: String, phase: String? = nil, hours: Double? = nil, exam: [String]? = nil, fixed: [String]? = nil, blocks: [PlanBlock]? = nil) {
        self.date = date; self.phase = phase; self.hours = hours; self.exam = exam; self.fixed = fixed; self.blocks = blocks
    }
}

struct Plan: Codable {
    var today: String?
    var exams: [String: String]?
    var days: [PlanDay]?
}

struct Catalog: Codable {
    var apiVersion: String?
    var generated: String?
    var subjects: [Subject]
    var plan: Plan?
    var slides: [String: [Deck]]?
    var visuals: [Visual]?
}

struct Meta: Codable {
    var apiVersion: String?
    var serverTime: String?
    var counts: [String: Int]?
    var subjects: [SubjectSummary]?
    var plan: Plan?
    var decks: [Deck]?
    var visuals: [Visual]?
    var ai: AIStatus?
    var assets: [String: String]?
    struct AIStatus: Codable { var ok: Bool?; var model: String?; var genModel: String?; var tasks: [String]? }
}

struct AIStatusPayload: Codable {
    var ok: Bool?
    var model: String?
    var genModel: String?
    var tasks: [String]?
}

struct Health: Codable {
    var ok: Bool?
    var service: String?
    var api: String?
    var time: String?
    var uptime_s: Double?
    var ai: Meta.AIStatus?
    var counts: [String: Int]?
}