import Foundation
import Observation

// MARK: - Flüchtiger UI-/Session-Zustand (das „V" der Web-App)

@Observable @MainActor
final class SessionState {
    var mode = "training"            // training | boss
    var subject = "ALL"
    var diff = "adaptiv"
    var pool: [Question] = []
    var order: [String] = []
    var count = 10
    var idx = 0
    var correct = 0; var partial = 0; var wrong = 0
    var combo = 0; var bestCombo = 0
    var hearts = 3
    var xp = 0
    var answered = 0
    var done = false
    var reason: String? = nil         // hearts | time
    var hintsUsed = 0; var hintsCost = 0
    var timeLeft: Int? = nil         // Boss: Sekunden
    var dailyMix = false
    var fixedPool = false
    var unitOnly: String? = nil
    var tStart = Date()
    var results: [String: String] = [:]   // qId → correct|partial|wrong (für Session-Übersicht)
}

@Observable @MainActor
final class CardRunState {
    var subject = "privatrecht"
    var pool: [Card] = []
    var idx = 0
    var known = 0
    var xp = 0
    var flipped = false
}

@Observable @MainActor
final class ClozeState {
    var sid = ""
    var order: [Int] = []
    var i = 0
    var xp = 0; var ok = 0; var total = 0
    var checked = false
}

@Observable @MainActor
final class MCState {
    var active = false
    var sid = ""
    var i = 0; var ok = 0; var xp = 0
    var q: (g: GlossaryEntry, opts: [GlossaryEntry])? = nil
    var answered = false
    var qid = 0
}

@Observable @MainActor
final class ExamItem {
    var q: Question
    var points: Double
    var ans = ""
    var graded: String? = nil        // full | half | zero
    init(q: Question, points: Double) { self.q = q; self.points = points }
}

@Observable @MainActor
final class ExamState {
    var subject: String
    var gen = false
    var phase = "run"                // run | grade | result
    var qs: [ExamItem] = []
    var idx = 0
    var timeLeft: Int
    var totalMin: Int
    var totalPts: Double
    var usedSec = 0
    var showAll = false
    var result: [String: Any]? = nil
    init(subject: String, gen: Bool, qs: [ExamItem], totalMin: Int, totalPts: Double) {
        self.subject = subject; self.gen = gen; self.qs = qs
        self.totalMin = totalMin; self.totalPts = totalPts
        self.timeLeft = totalMin * 60
    }
}

@Observable @MainActor
final class UIState {
    // Setup-Auswahl
    var setupSubject = "privatrecht"
    var setupDiff = "adaptiv"
    var setupMode = "standard"       // standard | sr | mistakes | mixed
    var learnFirst = true
    var bossSubject = "privatrecht"
    var cardSubject = "privatrecht"
    var folSub = "privatrecht"
    var folDeck: String? = nil
    var folPage = 1
    var folDpi = 110
    var visId: String? = nil
    var examSub = "privatrecht"
    var stoffSub = "privatrecht"
    var stoffMode = "lesen"          // lesen | cloze | glossar
    var readUnit: String? = nil
    var gQuery = ""
    var cloze: ClozeState? = nil
    var mc: MCState? = nil
    var tutorSub: String? = nil      // nil = alle Fächer
    var tutorUnit: String? = nil
    var messages: [[String: String]] = []
    var sheetSub: String? = nil
    var hideSecs = false
    var resumeWanted = false
    var resume: SessionState? = nil
    var session: SessionState? = nil
    var cardsRun: CardRunState? = nil
    var examSim: ExamState? = nil

    /// Lesegröße (Aa) – Skala wie READ_STEPS in store.js, persistiert.
    var readScale: Double {
        get { UserDefaults.standard.object(forKey: "lernarena.read") as? Double ?? 1.0 }
        set { UserDefaults.standard.setValue(newValue, forKey: "lernarena.read") }
    }
    let readSteps = [0.92, 1.0, 1.12, 1.26]
    func cycleRead() -> Int {
        let i = readSteps.firstIndex { abs($0 - readScale) < 0.001 } ?? 1
        readScale = readSteps[(i + 1) % readSteps.count]
        return Int(readScale * 100)
    }
    var readFontSize: Int { Int(17 * readScale) }
}
