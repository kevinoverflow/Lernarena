import SwiftUI

enum AppTab: String, Hashable, CaseIterable, Identifiable {
    case home = "Start", learn = "Lernen", stats = "Statistik", more = "Mehr"
    var id: String { rawValue }
    var label: String { rawValue }
    var title: String { rawValue }
    var icon: String {
        switch self {
        case .home: return "house.fill"
        case .learn: return "graduationcap.fill"
        case .stats: return "chart.bar"
        case .more: return "ellipsis"
        }
    }
}

/// Gepushte Screens innerhalb der Tab-NavigationStacks (das „view" der Web-App).
enum Route: Hashable, Identifiable {
    case trainSetup
    case bossSetup
    case session
    case summary
    case cardsSetup
    case cardsRun
    case stoffList
    case reader(subject: String, unit: String)
    case cloze
    case glossary
    case sheet(subject: String)
    case folienList
    case folienViewer(deck: String, page: Int)
    case visualsList
    case visualDetail(id: String)
    case klausurSetup
    case examRun
    case examGrade
    case examResult
    case stats
    case week
    case tutor
    case server
    case bugList
    case bugDetail(String)
    case __none, __none2   // Platzhalter für Suche/Hilfe (werden als Sheets geöffnet)

    var id: String {
        switch self {
        case .trainSetup: return "trainSetup"
        case .bossSetup: return "bossSetup"
        case .session: return "session"
        case .summary: return "summary"
        case .cardsSetup: return "cardsSetup"
        case .cardsRun: return "cardsRun"
        case .stoffList: return "stoffList"
        case .reader(let s, let u): return "reader-\(s)-\(u)"
        case .cloze: return "cloze"
        case .glossary: return "glossary"
        case .sheet(let s): return "sheet-\(s)"
        case .folienList: return "folienList"
        case .folienViewer(let d, let p): return "folien-\(d)-\(p)"
        case .visualsList: return "visualsList"
        case .visualDetail(let id): return "visual-\(id)"
        case .klausurSetup: return "klausurSetup"
        case .examRun: return "examRun"
        case .examGrade: return "examGrade"
        case .examResult: return "examResult"
        case .stats: return "stats"
        case .week: return "week"
        case .tutor: return "tutor"
        case .server: return "server"
        case .bugList: return "bugList"
        case .bugDetail(let id): return "bugDetail-\(id)"
        case .__none: return "none"
        case .__none2: return "none2"
        }
    }
}