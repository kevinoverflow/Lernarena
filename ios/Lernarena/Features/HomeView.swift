import SwiftUI

/// Startseite (Home.jsx 1:1): Hero mit nächster Klausur, Klausurmodus, Heute laut Plan, Wiederholen,
/// Rückstand, Tagesquests, Fächer-Fortschritt, Abzeichen, Trainingsdaten.
struct HomeView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                if app.loading && app.subjects.isEmpty {
                    LoadingState(text: "Katalog wird geladen …")
                } else if let err = app.loadError, app.subjects.isEmpty {
                    ErrorState(message: err) { Task { await app.refreshAll() } }
                } else {
                    content
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Start")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { app.searchSheet = true } label: { Image(systemName: "magnifyingglass") }
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button { app.helpSheet = true } label: { Image(systemName: "questionmark.circle") }
            }
        }
        .onAppear { app.ensureQuests(); app.decayStreakIfStale() }
    }

    private var nextExam: Subject {
        app.subjects.sorted { $0.exam_date < $1.exam_date }.first { daysTo($0.exam_date) >= 0 } ?? app.subjects.first!
    }

    @ViewBuilder
    private var content: some View {
        let nx = nextExam
        let di = daysTo(nx.exam_date)
        let dq = app.srDue("ALL").count
        let dm = app.mistakesList("ALL").count
        let dcNow = app.dueCardCount()
        let td = today()
        let p0 = app.planDayFor(td)
        let nextUnit: PlanBlock? = {
            guard let p0 = p0 else { return nil }
            for (i, b) in (p0.blocks ?? []).enumerated() {
                if (b.k == "unit" || b.k == "overflow_unit"), b.r != nil, app.sDict("planDone")["\(td)#\(i)"] == nil { return b }
            }
            return nil
        }()
        let dailyDone = app.sDict("daily")[td] != nil

        // Empfehlung (Primär-CTA im Hero)
        let rec: (t: String, b: String, a: () -> Void) = {
            if dm > 0 { return ("\(dm) gespeicherte Fehler warten – die jetzt zu wiederholen bringt am meisten.", "Fehler üben", { app.startMistakes(10, "ALL") }) }
            if dq > 0 { return ("\(dq) Fragen sind heute zur Wiederholung fällig (Spaced Repetition).", "Fällig üben", { app.startSR(10, "ALL") }) }
            if let nu = nextUnit, let r = nu.r, let s = nu.s {
                return ("Nächster Planblock heute: \(nu.l ?? "").", "Jetzt lesen", { app.ui.stoffSub = s; app.go(.learn, .reader(subject: s, unit: r)) })
            }
            if !dailyDone { return ("Heute noch kein Tagesmix – 10 gemischte Fragen als Aufwärmen.", "Tagesmix", { app.startDaily() }) }
            if dcNow > 0 && app.sNum("cardsKnown") > 0 {
                return ("\(dcNow) Karten sind fällig – kurz durchgehen hält den Stoff frisch.", "Karten", { app.ui.cardSubject = "privatrecht"; app.go(.learn, .cardsSetup) })
            }
            return ("Alles im grünen Bereich – starte einen Boss-Kampf oder eine neue Einheit.", "Boss-Kampf", { app.go(.learn, .bossSetup) })
        }()

        // Hero
        VStack(alignment: .leading, spacing: 0) {
            Text("Nächste Klausur").font(.mono(10, .medium)).tracking(2).textCase(.uppercase).foregroundStyle(Theme.go)
            Text(nx.short).font(.display(56)).foregroundStyle(Theme.ink).lineLimit(1).minimumScaleFactor(0.6)
            Text(fmtD(nx.exam_date)).font(.mono(10.5)).tracking(1.2).textCase(.uppercase).foregroundStyle(Theme.mute).padding(.top, 6)
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(di > 0 ? "\(di)" : (di == 0 ? "0" : "—")).font(.display(52)).foregroundStyle(Theme.go)
                Text(di > 0 ? (di == 1 ? "Tag" : "Tage") : (di == 0 ? "heute" : "vorbei"))
                    .font(.mono(10)).textCase(.uppercase).tracking(1.4).foregroundStyle(Theme.mute)
            }
            HStack(spacing: 16) {
                meta("fällig", dq); meta("Fehler", dm); meta("Karten", dcNow)
            }.padding(.top, 22)
        Text(rec.t).font(.ui(13)).foregroundStyle(Theme.mute)
            .overlay(alignment: .leading) { Theme.go.frame(width: 2) }
            .padding(.leading, 12).padding(.top, 18)
            Button(rec.b, action: rec.a).btn(.primary).padding(.top, 16)
            // Schnellaktionen
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    quick("Boss") { app.go(.learn, .bossSetup) }
                    quick("Stoff") { app.go(.learn, .stoffList) }
                    quick("Visuals") { app.go(.learn, .visualsList) }
                    quick("Tagesmix\(dailyDone ? " ✓" : "")") { app.startDaily() }
                    quick("Folien") { app.go(.learn, .folienList) }
                    quick("Plan") { app.go(.stats, .week) }
                }
            }.padding(.top, 18).padding(.bottom, 8)
        }
        .padding(.vertical, 14)
        .overlay(Divider().foregroundStyle(Theme.line), alignment: .bottom)

        // Klausurmodus (letzte 10 Tage)
        if di >= 0 && di <= 10 {
            let c2 = app.examCfg(nx)
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text("Klausurmodus").pillStyle(Theme.go)
                    Text("\(nx.short) \(di == 0 ? "heute" : "in \(di) Tag\(di == 1 ? "" : "en")")").font(.ui(15, .semibold))
                }
                Text("\(fmtD(nx.exam_date)) · \(c2.min) Min · \(c2.pts) Punkte · Prüfungsreife \(app.readiness(nx).pct)%")
                    .font(.mono(10)).foregroundStyle(Theme.mute).textCase(.uppercase).tracking(0.8)
                HStack(spacing: 8) {
                    Button("Simulation starten") { app.ui.examSub = nx.id; app.go(.learn, .klausurSetup) }.btn(.primary, small: true)
                    Button("Kernpunkte") { app.ui.stoffSub = nx.id; app.ui.stoffMode = "lesen"; app.ui.readUnit = nil; app.go(.learn, .stoffList) }.btn(small: true)
                    Button("Spickzettel") { app.go(.learn, .sheet(subject: nx.id)) }.btn(small: true)
                    Button("Karten") { app.ui.cardSubject = nx.id; app.go(.learn, .cardsSetup) }.btn(small: true)
                }
            }
            .padding(14).panel().padding(.top, 14)
        }

        // Heute laut Plan + Wiederholen
        SectionHeader(title: "Heute laut Lernplan")
        HStack {
            Spacer()
            Text(p0 != nil ? "\(fmtD(td)) · Phase \(p0?.phase ?? "")" : fmtD(td))
                .font(.mono(10)).foregroundStyle(Theme.mute)
        }.padding(.top, -8)
        VStack(alignment: .leading, spacing: 0) {
            if let pday = p0, let blocks = pday.blocks, !blocks.isEmpty {
                ForEach(Array(blocks.enumerated()), id: \.offset) { i, b in
                    PlanBlockRow(block: b, date: pday.date, index: i)
                    if i < blocks.count - 1 { Divider().foregroundStyle(Theme.line) }
                }
            } else {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Heute frei").font(.ui(15, .semibold))
                    Text("Keine Blöcke im Plan. Die Wiederholungen stehen unten.").font(.ui(12.5)).foregroundStyle(Theme.mute)
                    Button("Wochenplan öffnen") { app.go(.stats, .week) }.btn(small: true).padding(.top, 4)
                }
            }
        }
        .padding(14).panel()

        SectionHeader(title: "Wiederholen")
        VStack(alignment: .leading, spacing: 10) {
            if dq > 0 || dm > 0 || dcNow > 0 {
                dueRow("Fällige Fragen (Spaced Repetition): \(dq)", disabled: dq == 0, btn: "Start") { app.startSR(10, "ALL") }
                dueRow("Gespeicherte Fehler: \(dm)", disabled: dm == 0, btn: "Üben") { app.startMistakes(10, "ALL") }
                dueRow("Fällige Karten: \(dcNow)", disabled: dcNow == 0, btn: "Karten") { app.ui.cardSubject = "privatrecht"; app.go(.learn, .cardsSetup) }
                Text("Richtig beantwortet → nächste Wiederholung in 1, 3, 7, 14, 30 Tagen. Falsch → nach 10 Minuten und in die Fehlerliste.")
                    .font(.ui(12)).foregroundStyle(Theme.dim)
            } else {
                EmptyBox(title: "Nichts fällig.", sub: "Kein Rückstand bei Fragen, Fehlern und Karten. Gute Zeit für eine neue Einheit oder einen Tagesmix.",
                         action: { app.startDaily() }, actionTitle: "Tagesmix starten")
            }
        }
        .padding(14).panel()

        // Rückstand
        backlog

        // Tagesquests
        SectionHeader(title: "Tagesquests")
        VStack(alignment: .leading, spacing: 0) {
            let quests = (app.sDict("quests")["items"] as? [[String: Any]]) ?? []
            ForEach(Array(quests.enumerated()), id: \.offset) { i, q in
                let p = (q["p"] as? NSNumber)?.doubleValue ?? 0
                let target = (q["target"] as? NSNumber)?.doubleValue ?? 1
                let xp = (q["xp"] as? NSNumber)?.intValue ?? 0
                let claimed = q["claimed"] as? Bool ?? false
                let pct = min(100, p / target * 100)
                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text(q["text"] as? String ?? "").font(.ui(14))
                            Text("+\(xp) XP").pillStyle(Theme.go)
                        }
                        GeometryReader { g in
                            ZStack(alignment: .leading) {
                                Theme.track
                                Theme.ok.frame(width: g.size.width * CGFloat(pct / 100))
                            }.clipShape(RoundedRectangle(cornerRadius: 2))
                        }.frame(height: 6)
                        Text("\(Int(p))/\(Int(target))").font(.mono(10)).foregroundStyle(Theme.dim)
                    }
                    Button(claimed ? "✓" : "+\(xp)") { app.claimQuest(i) }
                        .btn(claimed ? .plain : .primary, small: true)
                        .disabled(claimed || p < target)
                }
                .padding(.vertical, 8)
                if i < quests.count - 1 { Divider().foregroundStyle(Theme.line) }
            }
        }
        .padding(14).panel()

        // Fächer
        SectionHeader(title: "Fächer · Fortschritt")
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 300), spacing: 12)], spacing: 12) {
            ForEach(app.subjects.sorted { $0.exam_date < $1.exam_date }) { s in
                let sm = app.subjectMastery(s)
                let rd = app.readiness(s)
                let d = daysTo(s.exam_date)
                let qs = s.units.reduce(0) { $0 + ($1.qs?.count ?? 0) }
                let cards = s.units.reduce(0) { $0 + ($1.cards?.count ?? 0) }
                TapPanel {
                    app.ui.setupSubject = s.id
                    app.go(.learn, .trainSetup)
                } content: {
                    HStack(spacing: 0) {
                        Color(hex: s.color).frame(width: 3)
                        VStack(alignment: .leading, spacing: 0) {
                            HStack {
                                Text(s.short).font(.ui(15, .bold)).foregroundStyle(Theme.ink)
                                Spacer()
                                Text(d > 0 ? "\(d) Tage" : (d == 0 ? "heute" : ""))
                                    .pillStyle(d <= 14 ? Theme.go : nil)
                            }
                            Text("\(s.units.count) Einheiten · \(qs) Aufgaben · \(cards) Karten")
                                .font(.ui(12)).foregroundStyle(Theme.mute).padding(.top, 2)
                            GeometryReader { g in
                                ZStack(alignment: .leading) {
                                    Theme.track
                                    Color(hex: s.color).frame(width: g.size.width * CGFloat(sm.pct) / 100)
                                }.clipShape(RoundedRectangle(cornerRadius: 2))
                            }.frame(height: 5).padding(.top, 8)
                            Text("\(sm.stars)/\(sm.total * 3) · \(sm.trained)/\(sm.total) Einheiten trainiert")
                                .font(.ui(12)).foregroundStyle(Theme.mute).padding(.top, 4)
                            HStack(spacing: 6) {
                                Circle().fill(rdotColor(rd.lvl)).frame(width: 9, height: 9)
                                Text("Prüfungsreife \(rd.pct)%").font(.ui(12)).foregroundStyle(Theme.mute)
                            }.padding(.top, 2)
                        }
                        .padding(14)
                    }
                }
            }
        }

        // Abzeichen
        SectionHeader(title: "Abzeichen")
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                let badges = app.allBadges
                let on = badges.filter { app.sDict("badges")[$0.id] != nil }.count
                ForEach(badges.filter { app.sDict("badges")[$0.id] != nil || $0.id.hasPrefix("sub_") }) { b in
                    let got = app.sDict("badges")[b.id] != nil
                    VStack(alignment: .leading, spacing: 3) {
                        Image(systemName: got ? "rosette" : "rosette")
                            .font(.system(size: 18)).foregroundStyle(got ? Theme.go : Theme.dim)
                        Text(b.name).font(.ui(12.5, .semibold)).foregroundStyle(got ? Theme.ink : Theme.dim)
                        Text(b.desc).font(.ui(11)).foregroundStyle(Theme.mute).lineLimit(2)
                    }
                    .padding(10)
                    .frame(width: 150, alignment: .leading)
                    .opacity(got ? 1 : 0.45)
                    .overlay(RoundedRectangle(cornerRadius: 3).stroke(Theme.line))
                }
                Text("\(on) / \(badges.count) freigeschaltet").font(.ui(12)).foregroundStyle(Theme.mute)
                    .frame(width: 110)
            }
        }

        // Trainingsdaten
        SectionHeader(title: "Trainingsdaten")
        let answered = app.sDict("seen").count
        let totalQ = app.subjects.reduce(0) { $0 + $1.units.reduce(0) { $0 + ($1.qs?.count ?? 0) } }
        let totalC = app.subjects.reduce(0) { $0 + $1.units.reduce(0) { $0 + ($1.cards?.count ?? 0) } }
        let totalCz = app.subjects.reduce(0) { $0 + $1.clozes.count }
        let totalG = app.subjects.reduce(0) { $0 + $1.glossary.count }
        let totalDecks = app.deckById.count
        let totalPages = app.deckById.values.reduce(0) { $0 + $1.pages }
        Text("Beantwortete Fragen: \(answered) · Sessions: \(Int(app.sNum("sessions"))) · Beste Combo: \(Int(app.sNum("bestCombo"))) · Boss-Siege: \(Int(app.sNum("bossWins"))) · Karten gewusst: \(Int(app.sNum("cardsKnown"))) · Gelesene Einheiten: \(app.sDict("read").count) · Begriffe gelernt: \(app.sDict("glossaryKnown").count)")
            .font(.ui(12.5)).foregroundStyle(Theme.mute)
        Text("Pool: \(totalQ) Aufgaben, \(totalC) Karteikarten, \(totalCz) Lückentexte, \(totalG) Glossarbegriffe, \(totalDecks) PDFs (\(totalPages) Folien).")
            .font(.ui(12.5)).foregroundStyle(Theme.mute).padding(.top, 4)
    }

    private func meta(_ label: String, _ v: Int) -> some View {
        HStack(spacing: 4) {
            Text(label).font(.mono(10)).textCase(.uppercase).tracking(0.8).foregroundStyle(Theme.mute)
            Text("\(v)").font(.mono(10, .medium)).foregroundStyle(Theme.ink)
        }
    }

    private func quick(_ title: String, _ action: @escaping () -> Void) -> some View {
        Button(title, action: action).btn(small: true)
    }

    private func dueRow(_ text: String, disabled: Bool, btn: String, action: @escaping () -> Void) -> some View {
        HStack {
            Text(text).font(.ui(13.5))
            Spacer()
            Button(btn, action: action).btn(small: true).disabled(disabled)
        }
    }

    private func rdotColor(_ lvl: String) -> Color {
        lvl == "good" ? Theme.ok : lvl == "mid" ? Theme.warn : Theme.bad
    }

    private var backlog: some View {
        let td = today()
        var missed: [(b: PlanBlock, date: String, i: Int)] = []
        for d in app.plan?.days ?? [] where d.date < td {
            for (i, b) in (d.blocks ?? []).enumerated() where (b.k == "unit" || b.k == "overflow_unit") && b.r != nil && app.sDict("planDone")["\(d.date)#\(i)"] == nil {
                missed.append((b, d.date, i))
            }
        }
        let started = app.sNum("xp") > 0 || !app.sDict("read").isEmpty || !app.sDict("planDone").isEmpty
        let earliest = missed.map { $0.date }.min() ?? td
        let ageDays = Int((parseD(td).timeIntervalSince(parseD(earliest))) / 86400)
        let show = !missed.isEmpty && (started || ageDays >= 2)
        let mh = missed.reduce(0) { $0 + ($1.b.h ?? 1) }
        let lateDays = Set(missed.map { $0.date }).count

        return Group {
            if show {
                SectionHeader(title: "Rückstand · \(missed.count) offene Blöcke aus \(lateDays) Tag\(lateDays == 1 ? "" : "en") (\(String(format: "%.1f", mh).replacingOccurrences(of: ".", with: ",")) h)")
                VStack(alignment: .leading, spacing: 6) {
                    Text("Blöcke aus vergangenen Tagen, die noch nicht abgehakt sind. Du musst nicht alles nachholen – aber je früher, desto entspannter die Wochen vor der Klausur. Die ältesten fünf:")
                        .font(.ui(12)).foregroundStyle(Theme.mute)
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(Array(missed.prefix(5).enumerated()), id: \.offset) { _, m in
                            PlanBlockRow(block: m.b, date: m.date, index: m.i)
                        }
                    }
                }
                .padding(14).panel()
            }
        }
    }
}