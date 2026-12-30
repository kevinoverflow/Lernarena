import SwiftUI

/// RootView: 5 Tabs (Start, Training, Karten, Stoff, Mehr), je NavigationStack mit Route-Stack,
/// großer Serif-Titel im Inhalt, Tab-Bar dunkel, globale Overlays (Suche, Hilfe, Feynman, Konzeptkarte,
/// Session-Übersicht, Badge-Popup, Toasts, XP-Floats).
struct RootView: View {
    @Environment(AppState.self) private var app
    @Environment(BugCenter.self) private var bugCenter

    var body: some View {
        let bSearch = Binding(get: { app.searchSheet }, set: { app.searchSheet = $0 })
        let bHelp = Binding(get: { app.helpSheet }, set: { app.helpSheet = $0 })
        let bFeyn = Binding(get: { app.feynmanSheet }, set: { app.feynmanSheet = $0 })
        let bMap = Binding(get: { app.conceptMapSheet }, set: { app.conceptMapSheet = $0 })
        let bOverview = Binding(get: { app.sessionOverview }, set: { app.sessionOverview = $0 })
        return tabView
            .tint(Theme.go)
            .background(Theme.bg)
            .preferredColorScheme(.dark)
            .onAppear {
                configureAppearance()
                applyShotHook()
                bugCenter.contextProvider = feedbackContext
            }
            .sheet(isPresented: bSearch) { SearchSheet() }
            .sheet(isPresented: bHelp) { HelpSheet() }
            .sheet(isPresented: bFeyn) { FeynmanSheet() }
            .sheet(isPresented: bMap) { ConceptMapSheet() }
            .sheet(isPresented: bOverview) { SessionOverviewSheet() }
            .overlay(alignment: .top) { badgeOverlay }
            .overlay(alignment: .bottom) { toastOverlay }
    }

    private var tabView: some View {
        let sel = Binding<AppTab>(get: { app.tab }, set: { app.tab = $0 })
        return TabView(selection: sel) {
            ForEach(AppTab.allCases) { tab in
                tabNav(tab)
            }
        }
    }

    private func tabNav(_ tab: AppTab) -> some View {
        NavigationStack(path: Binding(
            get: { app.navPaths[tab] ?? [] },
            set: { app.navPaths[tab] = $0 }))
        {
            TabRoot(tab: tab)
                .navigationDestination(for: Route.self) { route in
                    routeView(route)
                }
        }
        .tabItem { Label(tab.label, systemImage: tab.icon) }
        .tag(tab)
    }

    private var badgeOverlay: some View {
        VStack(spacing: 8) {
            if let badges = app.badgePopup, !badges.isEmpty {
                ForEach(badges) { b in
                    HStack(spacing: 10) {
                        Image(systemName: "rosette").font(.system(size: 20)).foregroundStyle(Theme.go)
                        VStack(alignment: .leading, spacing: 1) {
                            Text("Abzeichen freigeschaltet").font(.mono(8.5)).textCase(.uppercase).tracking(1.2).foregroundStyle(Theme.mute)
                            Text(b.name).font(.ui(14, .bold)).foregroundStyle(Theme.ink)
                            Text(b.desc).font(.ui(11)).foregroundStyle(Theme.mute).lineLimit(2)
                        }
                    }
                    .padding(12)
                    .background(Theme.panel2.opacity(0.97))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.go.opacity(0.6)))
                    .padding(.horizontal, 16)
                    .transition(.move(edge: .top).combined(with: .opacity))
                    .onAppear {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 2.6) {
                            withAnimation { app.badgePopup = nil }
                        }
                    }
                }
            }
        }
        .padding(.top, 8)
        .animation(.spring(response: 0.35), value: app.badgePopup?.count)
    }

    private var toastOverlay: some View {
        VStack(spacing: 6) {
            ForEach(app.toasts) { t in
                Text(t.msg).font(.ui(12.5, .medium)).foregroundStyle(Theme.ink)
                    .padding(.horizontal, 14).padding(.vertical, 9)
                    .background(Theme.panel2.opacity(0.97))
                    .overlay(RoundedRectangle(cornerRadius: 999).stroke(Theme.line2))
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
            ForEach(app.flies) { f in
                Text("+\(f.n) XP").font(.mono(13, .bold)).foregroundStyle(Theme.go)
                    .padding(.horizontal, 12).padding(.vertical, 6)
                    .background(Theme.go.opacity(0.15))
                    .clipShape(Capsule())
                    .transition(.opacity)
            }
        }
        .padding(.bottom, 70)
        .animation(.easeOut(duration: 0.25), value: app.toasts.count)
    }


    /// Was beim Shake auf dem Screen war, damit sich der Report reproduzieren lässt.
    private func feedbackContext() -> [String: String] {
        var context = BugCenter.baseContext()
        context["screen.tab"] = app.tab.rawValue
        context["screen.route"] = app.navPaths[app.tab]?.last?.id ?? "-"
        context["server"] = app.api.baseString
        context["state.xp"] = "\(Int(app.sNum("xp")))"
        context["state.level"] = "\(app.lvlInfo().L)"
        context["sync.status"] = app.syncStatus
        return context
    }

    /// Dev-Hook (nur Simulator/Screenshots): Tab/Route über UserDefaults setzen,
    /// z. B. `xcrun simctl spawn booted defaults write de.kevin.lernarena lernarena.shotTab Training`.
    private func applyShotHook() {
        let ud = UserDefaults.standard
        guard ud.string(forKey: "lernarena.shot") != nil else { return }
        // warten, bis der Katalog vom Server geladen ist (boot läuft parallel)
        Task {
            for _ in 0..<60 where app.loading || app.subjects.isEmpty {
                try? await Task.sleep(nanoseconds: 250_000_000)
            }
            try? await Task.sleep(nanoseconds: 400_000_000)
            await MainActor.run { applyShotRoute() }
        }
    }

    private func applyShotRoute() {
        let ud = UserDefaults.standard
        if let t = ud.string(forKey: "lernarena.shotTab"), let tab = AppTab(rawValue: t) { app.tab = tab }
        switch ud.string(forKey: "lernarena.shotRoute") {
        case "trainSetup": app.go(.learn, .trainSetup)
        case "bossSetup": app.go(.learn, .bossSetup)
        case "session": app.startSession(mode: "training", count: 5, subject: app.ui.setupSubject, diff: "adaptiv")
        case "cardsSetup": app.go(.learn, .cardsSetup)
        case "cardsRun": app.startCards(5)
        case "stoffList": app.go(.learn, .stoffList)
        case "reader": app.ui.stoffSub = "makro"; app.go(.learn, .reader(subject: "makro", unit: "makro-u01"))
        case "cloze": app.ui.stoffSub = "makro"; app.ui.stoffMode = "cloze"; app.go(.learn, .cloze)
        case "glossary": app.ui.stoffMode = "glossar"; app.go(.learn, .glossary)
        case "folienList": app.go(.learn, .folienList)
        case "folien": app.go(.learn, .folienViewer(deck: "makro-10", page: 1))
        case "visuals": app.go(.learn, .visualsList)
        case "visual": app.go(.learn, .visualDetail(id: "islm"))
        case "klausur": app.go(.learn, .klausurSetup)
        case "examRun": app.startExam("makro")
        case "stats": app.go(.stats, .stats)
        case "week": app.go(.stats, .week)
        case "tutor": app.go(.learn, .tutor)
        case "server": app.go(.more, .server)
        case "sheet": app.go(.learn, .sheet(subject: "makro"))
        case "funcTest":
            // Schreibt eine echte Antwort in den State (Test → wird danach per Backup wiederhergestellt)
            if let q = app.qPool("makro", nil).first {
                app.recordAnswer(q, "correct")
                app.addXp(10)
                app.toast("funcTest: \(q.id) beantwortet")
            }
        case "shake": NotificationCenter.default.post(name: .deviceDidShake, object: nil)
        case "bugList": app.go(.more, .bugList)
        case "bugSaveBuglist":
            if let w = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: { $0.isKeyWindow }) {
                let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in w.drawHierarchy(in: w.bounds, afterScreenUpdates: false) }
                var ctx = BugCenter.baseContext(); ctx["screen.tab"] = app.tab.rawValue
                _ = try? bugCenter.save(screenshot: img, annotated: img, category: .bug, note: "Navigation checkt sich komisch an", context: ctx)
            }
            app.go(.more, .bugList)
        case "bugDetail":
            app.go(.more, .bugList)
            if let first = bugCenter.items.first { app.go(.more, .bugDetail(first.id)) }
        case "bugSave":
            // Test: echten Screenshot sichern, damit der Ablagepfad geprüft werden kann
            if let w = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).flatMap(\.windows).first(where: { $0.isKeyWindow }) {
                let img = UIGraphicsImageRenderer(bounds: w.bounds).image { _ in w.drawHierarchy(in: w.bounds, afterScreenUpdates: false) }
                var ctx = BugCenter.baseContext(); ctx["screen.tab"] = app.tab.rawValue
                _ = try? bugCenter.save(screenshot: img, annotated: img, category: .bug, note: "Test-Report (automatisch)", context: ctx)
            }
        case "search": app.searchSheet = true
        case "help": app.helpSheet = true
        default: break
        }
    }

    private func configureAppearance() {
        let appearance = UITabBarAppearance()
        appearance.configureWithOpaqueBackground()
        appearance.backgroundColor = UIColor(Theme.panel)
        appearance.stackedLayoutAppearance.selected.iconColor = UIColor(Theme.go)
        appearance.stackedLayoutAppearance.selected.titleTextAttributes = [.foregroundColor: UIColor(Theme.go), .font: UIFont(name: "SpaceGrotesk-Medium", size: 10) ?? .systemFont(ofSize: 10)]
        appearance.stackedLayoutAppearance.normal.iconColor = UIColor(Theme.dim)
        appearance.stackedLayoutAppearance.normal.titleTextAttributes = [.foregroundColor: UIColor(Theme.dim), .font: UIFont(name: "SpaceGrotesk-Regular", size: 10) ?? .systemFont(ofSize: 10)]
        UITabBar.appearance().standardAppearance = appearance
        UITabBar.appearance().scrollEdgeAppearance = appearance
        let nav = UINavigationBarAppearance()
        nav.configureWithOpaqueBackground()
        nav.backgroundColor = UIColor(Theme.bg)
        nav.titleTextAttributes = [.foregroundColor: UIColor(Theme.ink), .font: UIFont(name: "SpaceGrotesk-SemiBold", size: 17) ?? .systemFont(ofSize: 17, weight: .semibold)]
        nav.largeTitleTextAttributes = [.foregroundColor: UIColor(Theme.ink), .font: UIFont(name: "InstrumentSerif-Regular", size: 38) ?? .systemFont(ofSize: 38)]
        UINavigationBar.appearance().standardAppearance = nav
        UINavigationBar.appearance().scrollEdgeAppearance = nav
    }

    @ViewBuilder
    private func TabRoot(tab: AppTab) -> some View {
        switch tab {
        case .home: HomeView()
        case .learn: LearnHubView()
        case .stats: StatsView()
        case .more: MoreRootView()
        }
    }

    @ViewBuilder
    private func routeView(_ r: Route) -> some View {
        switch r {
        case .trainSetup: TrainSetupView()
        case .bossSetup: BossSetupView()
        case .session: SessionView()
        case .summary: SummaryView()
        case .cardsSetup: CardsSetupView()
        case .cardsRun: CardsRunView()
        case .stoffList: StoffListView()
        case .reader(let subject, let unit): ReaderView(subject: subject, unit: unit)
        case .cloze: ClozeView()
        case .glossary: GlossaryView()
        case .folienList: FolienListView()
        case .folienViewer(let deck, let page): FolienViewerView(deckId: deck, startPage: page)
        case .visualsList: VisualsListView()
        case .visualDetail(let id): VisualDetailView(visualId: id)
        case .klausurSetup: KlausurSetupView()
        case .examRun: ExamRunView()
        case .examGrade: ExamGradeView()
        case .examResult: ExamResultView()
        case .stats: StatsView()
        case .week: WeekView()
        case .tutor: TutorView()
        case .sheet(let subject): SheetView(subject: subject)
        case .server: ServerView()
        case .bugList: BugListView()
        case .bugDetail(let id): BugDetailView(id: id)
        case .__none, .__none2: EmptyView()
        }
    }
}