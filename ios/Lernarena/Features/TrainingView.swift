import SwiftUI

// MARK: - Training-Tab-Root

struct TrainingRootView: View {
    var body: some View { TrainSetupView() }
}

// MARK: - Setup (TrainSetup.jsx)

struct TrainSetupView: View {
    @Environment(AppState.self) private var app
    private let diffs: [(String, String)] = [("adaptiv", "Adaptiv"), ("leicht", "Leicht"), ("mittel", "Mittel"), ("schwer", "Schwer")]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                if let res = app.ui.resume, !res.done, res.answered < res.count {
                    HStack {
                        Text("Unterbrochene Session: \(app.byId[res.subject]?.short ?? res.subject) · Frage \(min(res.answered + 1, res.count))/\(res.count) · Reihe \(res.correct) richtig")
                            .font(.ui(13))
                        Spacer()
                        Button("Weiter") { app.ui.session = res; app.ui.resume = nil; app.go(.learn, .session) }.btn(.primary, small: true)
                        Button("verwerfen") { app.ui.resume = nil }.btn(.ghost, small: true)
                    }
                    .padding(12).panel().padding(.bottom, 10)
                }

                SectionHeader(title: "Fach")
                SubjectChips(current: app.ui.setupSubject) { app.ui.setupSubject = $0 }

                let s = app.byId[app.ui.setupSubject] ?? app.subjects.first!
                let sm = app.subjectMastery(s)
                let nSR = app.srDue(app.ui.setupSubject).count
                let nM = app.mistakesList(app.ui.setupSubject).count
                let readCount = s.units.filter { app.sDict("read")[$0.id] != nil }.count
                let firstUnread = s.units.first { app.sDict("read")[$0.id] == nil }

                SectionHeader(title: "Lernreihenfolge")
                HStack(spacing: 8) {
                    PickChip(title: "Erst lesen, dann abfragen", on: app.ui.learnFirst, color: nil) { app.ui.learnFirst = true }
                    PickChip(title: "Frei – alle Einheiten", on: !app.ui.learnFirst, color: nil) { app.ui.learnFirst = false }
                }
                Text("\(readCount) von \(s.units.count) Einheiten gelesen. " +
                     (app.ui.learnFirst
                        ? (readCount > 0 ? "Es kommen nur Fragen aus gelesenen Einheiten dran (reicht der Vorrat nicht, wird mit ungelesenen aufgefüllt)."
                                       : "Noch keine Einheit gelesen – starte am besten mit der ersten:")
                        : "Alle Einheiten sind erlaubt – bei ungelesenen Einheiten erscheinen die Kernpunkte als Lernkarte über der Frage."))
                .font(.ui(12.5)).foregroundStyle(Theme.mute).padding(.top, 6)
                if app.ui.learnFirst && readCount == 0, let f = firstUnread ?? s.units.first {
                    Button("Erste Einheit lesen") {
                        app.ui.resumeWanted = true
                        app.ui.stoffSub = s.id
                        app.go(.learn, .reader(subject: s.id, unit: f.id))
                    }.btn(small: true).padding(.top, 6)
                }

                SectionHeader(title: "Modus")
                HStack(spacing: 8) {
                    PickChip(title: "Standard", on: app.ui.setupMode == "standard", color: nil) { app.ui.setupMode = "standard" }
                    PickChip(title: "Fällig · \(nSR)", on: app.ui.setupMode == "sr", color: nil) { app.ui.setupMode = "sr" }
                        .disabled(nSR == 0)
                    PickChip(title: "Fehler · \(nM)", on: app.ui.setupMode == "mistakes", color: nil) { app.ui.setupMode = "mistakes" }
                        .disabled(nM == 0)
                    PickChip(title: "Alle Fächer gemischt", on: app.ui.setupMode == "mixed", color: nil) { app.ui.setupMode = "mixed" }
                }

                SectionHeader(title: "Schwierigkeit")
                HStack(spacing: 8) {
                    ForEach(diffs, id: \.0) { k, lab in
                        let n = k == "adaptiv" ? s.units.reduce(0) { $0 + ($1.qs?.count ?? 0) }
                                               : s.units.reduce(0) { $0 + ($1.qs?.filter { $0.d == k }.count ?? 0) }
                        PickChip(title: "\(lab) · \(n)", on: app.ui.setupDiff == k, color: Color(hex: s.color)) { app.ui.setupDiff = k }
                    }
                }

                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        Text(s.name).font(.ui(15, .semibold)).foregroundStyle(Color.subjectInk(s.color))
                        Spacer()
                        Text((s.overview ?? "").prefix(220) + "…").font(.ui(12)).foregroundStyle(Theme.mute).lineLimit(3)
                            .frame(maxWidth: 240, alignment: .trailing)
                    }
                    Text("\(fmtD(s.exam_date)) · \(daysTo(s.exam_date) > 0 ? "in \(daysTo(s.exam_date)) Tagen" : "heute") · \(sm.pct)% gemeistert")
                        .font(.mono(10)).foregroundStyle(Theme.mute).textCase(.uppercase).tracking(0.8)
                }
                .padding(14).panel().padding(.top, 14)

                HStack(spacing: 10) {
                    Button("Session starten (10 Fragen)") { go(10) }.btn(.primary)
                    .frame(maxWidth: .infinity)
                    Button("Quickie (5 Fragen)") { go(5) }.btn()
                }.padding(.top, 18)
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Training")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func go(_ n: Int) {
        switch app.ui.setupMode {
        case "sr": app.startSR(n, app.ui.setupSubject)
        case "mistakes": app.startMistakes(n, app.ui.setupSubject)
        case "mixed": app.startSession(mode: "training", count: n, subject: "ALL", diff: "gemischt")
        default:
            let s = app.byId[app.ui.setupSubject]!
            let readCount = s.units.filter { app.sDict("read")[$0.id] != nil }.count
            if app.ui.learnFirst && readCount == 0 {
                let first = s.units.first { app.sDict("read")[$0.id] == nil } ?? s.units[0]
                app.toast("Lies zuerst eine Einheit – wir öffnen \(s.short) E1.")
                app.ui.stoffSub = s.id
                app.go(.learn, .reader(subject: s.id, unit: first.id))
                return
            }
            app.startSession(mode: "training", count: n)
        }
    }
}

// MARK: - Boss-Setup (Boss.jsx)

struct BossSetupView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("10 gemischte Aufgaben, 15:00 Minuten, 3 Herzen. Bestehen ab 60 % (6/10). Kein Nachschlagen – Hinweise kosten 10 XP. Danach gibt es XP und Abzeichen.")
                    .font(.ui(13.5)).foregroundStyle(Theme.mute)
                    .padding(12).panel().padding(.bottom, 12)
                SubjectChips(current: app.ui.bossSubject) { app.ui.bossSubject = $0 }
                Button("Boss starten") { app.startSession(mode: "boss", count: 10, subject: app.ui.bossSubject, diff: "gemischt") }
                    .btn(.primary).padding(.top, 14)
                let s = app.byId[app.ui.bossSubject] ?? app.subjects.first!
                let sm = app.subjectMastery(s)
                Text("\(s.name) · \(s.units.reduce(0) { $0 + ($1.qs?.count ?? 0) }) Aufgaben im Pool · \(sm.pct)% gemeistert · bisher \(Int(app.sNum("bossWins"))) Siege")
                    .font(.ui(13)).foregroundStyle(Theme.mute)
                    .padding(14).panel().padding(.top, 14)
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Boss-Kampf")
        .navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: - Session (Session.jsx): Fragekarte + Bewertung + XP

struct SessionView: View {
    @Environment(AppState.self) private var app
    @State private var cur: Question? = nil
    @State private var timeLeft: Int = 0

    var body: some View {
        Group {
            if let s = app.ui.session {
                if s.done || cur == nil && app.nextQuestionPeek(s) == nil {
                    SummaryView()
                } else {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 0) {
                            if cur == nil { Color.clear.onAppear { cur = app.nextQuestion(s) } }
                            if let q = cur {
                                QuestionCardView(session: s, question: q, go: {
                                    if s.hearts <= 0 { s.done = true; s.reason = "hearts"; return }
                                    if s.answered >= (s.mode == "boss" ? 10 : s.count) { s.done = true; return }
                                    cur = app.nextQuestion(s)
                                })
                            }
                        }
                        .padding(.horizontal, 16).padding(.bottom, 40)
                    }
                    .background(Theme.bg)
                    .navigationTitle(s.mode == "boss" ? "Boss-Kampf" : "Training")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button { app.sessionOverview = true } label: { Image(systemName: "list.bullet") }
                                .accessibilityLabel("Übersicht der Fragen")
                        }
                    }
                    .onAppear {
                        if s.mode == "boss" { timeLeft = s.timeLeft ?? 900 }
                        startTimer(s)
                    }
                }
            } else {
                EmptyBox(title: "Keine Session aktiv", sub: "Starte im Training-Tab eine Session.") {
                    app.ui.session = nil
                }
            }
        }
    }

    private func startTimer(_ s: SessionState) {
        guard s.mode == "boss" else { return }
        Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in
            guard let s = app.ui.session, s.mode == "boss", !s.done else { return }
            timeLeft = max(0, timeLeft - 1)
            s.timeLeft = timeLeft
            if timeLeft <= 0 { s.done = true; s.reason = "time" }
        }
    }
}

/// Nur lesender Peek, ob noch Fragen übrig sind (ohne order zu mutieren).
extension AppState {
    func nextQuestionPeek(_ s: SessionState) -> Question? {
        for q in s.pool where !s.order.contains(q.id) {
            if s.fixedPool { return q }
            if s.diff == "adaptiv" && s.mode != "boss" && q.d != adaptiveDiff(q) { continue }
            return q
        }
        return s.pool.first { !s.order.contains($0.id) }
    }
}

struct QuestionCardView: View {
    @Environment(AppState.self) private var app
    @Bindable var session: SessionState
    let question: Question
    let go: () -> Void

    @State private var ans = ""
    @State private var revealed = false
    @State private var skipped = false
    @State private var ua = ""
    @State private var lc: LocalCheckResult? = nil
    @State private var an: AnsAnalysis? = nil
    @State private var prevAns: String? = nil
    @State private var sug: String? = nil          // correct | wrong
    @State private var sugLabel = "Vorschlag"
    @State private var hints: [String] = []
    @State private var hintBusy = false
    @State private var explains: [String] = []
    @State private var explainBusy = false
    @State private var aiLoading = false
    @State private var aiRes: [String: Any]? = nil
    @State private var aiError = false
    @State private var gradedInfo: (verdict: String, gain: Int)? = nil
    @State private var hideLf = false
    @State private var lfOpen = false
    @FocusState private var ansFocused: Bool

    private var total: Int { session.mode == "boss" ? 10 : session.count }
    private var displayIdx: Int { session.idx - (gradedInfo != nil ? 1 : 0) }
    private var subject: Subject { app.byId[session.subject] ?? app.byId[question.sub ?? ""] ?? app.subjects.first! }
    private var closed: Bool { gradedInfo != nil }
    private var unitObj: Unit? {
        if app.sDict("read")[question.unit ?? ""] != nil { return nil }
        return app.byId[question.sub ?? session.subject]?.units.first { $0.id == question.unit }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Kopf: Modus · Fach, Schwierigkeit, KI-Aufgabe, Frage n/m, Herzen
            HStack(spacing: 10) {
                Text("\(session.mode == "boss" ? "BOSS" : "TRAINING") · ")
                    .font(.mono(10, .medium)).foregroundStyle(Theme.paperDim)
                + Text(subject.short).font(.mono(10, .bold)).foregroundStyle(Color.subjectInk(subject.color))
                Text(question.d.uppercased()).qtag(question.d)
                if question.src == "ai" { Text("KI-Aufgabe").pillStyle(Theme.paperDim) }
                Spacer()
                Text("Frage \(min(displayIdx + 1, total)) / \(total)").font(.mono(10)).foregroundStyle(Theme.paperDim)
                HeartsView(n: session.hearts)
            }
            .textCase(.uppercase).tracking(0.8)

            if session.mode == "boss" {
                HStack(spacing: 10) {
                    Text("Zeit").font(.mono(10)).foregroundStyle(Theme.paperDim).textCase(.uppercase)
                    Text(fmtClock(session.timeLeft ?? 900))
                        .font(.mono(13, .bold)).monospacedDigit()
                        .foregroundStyle((session.timeLeft ?? 900) < 120 ? Color(hex: "a52a1e") : Color(hex: "8a5a00"))
                    Spacer()
                    Text("Boss-Kampf · bestanden ab 6/10").font(.ui(11)).foregroundStyle(Theme.paperDim)
                }.padding(.top, 6)
            }

            Text(question.unitTitle ?? "").font(.ui(12)).foregroundStyle(Theme.paperDim).padding(.top, 6)
            GeometryReader { g in
                ZStack(alignment: .leading) {
                    Color(hex: "e0dac9")
                    Theme.go.frame(width: g.size.width * CGFloat(displayIdx) / CGFloat(total))
                }.clipShape(RoundedRectangle(cornerRadius: 2))
            }.frame(height: 5).padding(.top, 6)

            // Lernhinweis: Einheit noch nicht gelesen
            if let u = unitObj, !hideLf {
                VStack(alignment: .leading, spacing: 8) {
                    DisclosureGroup(isExpanded: $lfOpen) {
                        VStack(alignment: .leading, spacing: 6) {
                            ForEach(u.nuggets ?? [], id: \.title) { n in
                                (Text(n.title + " ").font(.ui(13, .semibold)) + Text(n.text).font(.serif(13)))
                                    .foregroundStyle(Color(hex: "5c4a00"))
                            }
                        }
                    } label: {
                        Text("Diese Einheit hast du noch nicht gelesen – Kernpunkte aufklappen und erst lernen (empfohlen), dann antworten")
                            .font(.ui(12.5, .semibold)).foregroundStyle(Color(hex: "6b5310"))
                    }
                    .tint(Color(hex: "b98a1f"))
                    HStack(spacing: 8) {
                        Button("Als gelesen markieren (+10 XP)") { markRead(u) }.btn(.primary, small: true)
                        Button("Einheit im Stoff öffnen") {
                            app.ui.resume = session
                            app.ui.stoffSub = question.sub ?? session.subject
                            app.go(.learn, .reader(subject: question.sub ?? session.subject, unit: u.id))
                        }.btn(small: true)
                    }
                }
                .padding(12)
                .background(Color(hex: "f3ead2"))
                .overlay(RoundedRectangle(cornerRadius: 2).stroke(Color(hex: "e0cf9f")))
                .overlay(alignment: .leading) { Color(hex: "b98a1f").frame(width: 3) }
                .padding(.top, 10)
            }

            // Frage (Serif auf Papier, Math via WebView)
            RichText(text: question.q, size: 20, color: Theme.paperInk)
                .padding(.top, 12)
            Text(question.unitTitle ?? "").font(.ui(12)).foregroundStyle(Theme.paperDim).padding(.top, 4)

            // Antwortfeld
            TextEditor(text: $ans)
                .font(.serif(15.5))
                .foregroundStyle(Theme.paperInk)
                .frame(minHeight: 84)
                .padding(10)
                .background(Color(hex: "faf7ee"))
                .clipShape(RoundedRectangle(cornerRadius: 2))
                .overlay(RoundedRectangle(cornerRadius: 2).stroke(ansFocused ? Theme.go : Theme.paperRule))
                .focused($ansFocused)
                .disabled(closed)
                .padding(.top, 12)
            HStack {
                let words = ans.trimmingCharacters(in: .whitespaces).isEmpty ? 0 : ans.trimmingCharacters(in: .whitespaces).split(separator: " ").count
                Text("\(words) Wörter · \(ans.count) Zeichen").font(.ui(11)).foregroundStyle(Theme.paperDim)
                Spacer()
                Text("Stichworte genügen").font(.ui(11)).foregroundStyle(Theme.paperDim)
            }.padding(.top, 6)

            // Aktionen: Primär-CTA vollbreit, Sekundäraktionen darunter
            VStack(spacing: 8) {
                Button("Antwort prüfen") { doCheck() }
                    .btn(.primary)
                    .frame(maxWidth: .infinity)
                    .frame(maxWidth: .infinity)
                    .disabled(revealed)
                HStack(spacing: 8) {
                    Button(hintBusy ? "denke …" : (session.hintsUsed > 0 ? "Noch ein Hinweis" : "Hinweis (KI) −\(session.mode == "boss" ? 10 : 5) XP")) {
                        Task { await doHint() }
                    }.btn(.ghost, small: true).disabled(hintBusy || revealed)
                    Button("Weiß nicht →") { if !revealed { reveal(skip: true, uaText: "") } }.btn(.ghost, small: true).disabled(revealed)
                    Button { Speaker.shared.speak(question.q) } label: { Image(systemName: "speaker.wave.2") }
                        .btn(small: true).accessibilityLabel("Vorlesen")
                    Spacer()
                    if session.combo >= 2 {
                        Text("Combo ×\(session.combo)").font(.mono(11, .bold)).foregroundStyle(Theme.go)
                    }
                }
            }.padding(.top, 10)

            // Hinweise (vor dem Reveal)
            if !revealed {
                ForEach(hints, id: \.self) { h in
                    fbBox(h, kind: .ai)
                }
            }

            // Reveal-Bereich
            if revealed && skipped {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Übersprungen").font(.ui(12)).foregroundStyle(Theme.paperDim)
                    refBox(question.a)
                    Button("Weiter") { selfGrade("wrong") }.btn(.primary).disabled(closed)
                }.padding(.top, 14)
            }

            if revealed && !skipped, let lc, let an {
                VStack(alignment: .leading, spacing: 10) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Deine Antwort").font(.ui(11)).foregroundStyle(Theme.paperDim).textCase(.uppercase)
                        RichText(text: ua, size: 14.5, color: Theme.paperInk)
                    }
                    .padding(10).frame(maxWidth: .infinity, alignment: .leading)
                    .background(Theme.paper2)
                    .overlay(RoundedRectangle(cornerRadius: 2).stroke(Theme.paperRule, style: StrokeStyle(lineWidth: 1, dash: [4])))

                    refBox(question.a)

                    if !an.chips.isEmpty {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Stichworte aus der Musterlösung – grün = in deiner Antwort enthalten:").font(.ui(11)).foregroundStyle(Theme.paperDim)
                            FlowLayout(spacing: 6) {
                                ForEach(an.chips, id: \.term) { c in
                                    Text("\(c.hit ? "✓" : "○") \(c.term)")
                                        .font(.mono(10.5))
                                        .foregroundStyle(c.hit ? Color(hex: "235c3d") : Color(hex: "8a6d1f"))
                                        .padding(.horizontal, 7).padding(.vertical, 3)
                                        .overlay(RoundedRectangle(cornerRadius: 2).stroke(c.hit ? Color(hex: "3c7a55") : Color(hex: "b98a1f")))
                                }
                            }
                        }
                    }
                    if !an.numbers.isEmpty {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Zahlen aus der Musterlösung:").font(.ui(11, .semibold)).foregroundStyle(Theme.paperDim)
                            FlowLayout(spacing: 6) {
                                ForEach(an.numbers, id: \.raw) { n in
                                    Text("\(n.hit ? "✓" : "○") \(deNum(n.val))")
                                        .font(.mono(10.5))
                                        .foregroundStyle(n.hit ? Color(hex: "235c3d") : Color(hex: "8a6d1f"))
                                        .padding(.horizontal, 7).padding(.vertical, 3)
                                        .overlay(RoundedRectangle(cornerRadius: 2).stroke(n.hit ? Color(hex: "3c7a55") : Color(hex: "b98a1f")))
                                }
                            }
                            if !an.userHasNumber {
                                Text("in deiner Antwort keine Zahl gefunden").font(.ui(11)).foregroundStyle(Theme.paperDim)
                            }
                        }
                    }

                    // Auto-Abgleich
                    fbBox("Auto-Abgleich: \(lc.verdict == "correct" ? "Sieht gut aus" : lc.verdict == "partial" ? "Teilweise" : "Weicht ab") · \(lc.why)",
                          kind: lc.verdict == "correct" ? .ok : lc.verdict == "partial" ? .mid : .no, bold: true)

                    Text("War deine Antwort inhaltlich richtig? Sei ehrlich – XP gibt es nur für ehrliche Selbstbewertung.")
                        .font(.ui(12)).foregroundStyle(Theme.paperDim)

                    HStack(spacing: 8) {
                        Button("Richtig\(sug == "correct" ? " · \(sugLabel)" : "")") { selfGrade("correct") }
                            .btn(.ok).disabled(closed)
                            .overlay(RoundedRectangle(cornerRadius: 3).stroke(sug == "correct" ? Theme.go : .clear, lineWidth: 2))
                        Button("Daneben\(sug == "wrong" ? " · \(sugLabel)" : "")") { selfGrade("wrong") }
                            .btn(.bad).disabled(closed)
                            .overlay(RoundedRectangle(cornerRadius: 3).stroke(sug == "wrong" ? Theme.go : .clear, lineWidth: 2))
                        Button(aiLoading ? "prüfe …" : "KI bewerten") { Task { await runAI() } }
                            .btn(small: true).disabled(closed || aiLoading)
                        Button(explainBusy ? "hole Erklärung …" : "KI-Erklärung") { Task { await doExplain() } }
                            .btn(small: true).disabled(closed || explainBusy)
                    }

                    if aiLoading { Text("KI prüft deine Antwort gegen die Musterlösung …").font(.ui(12.5)).foregroundStyle(Theme.paperDim) }
                    if aiError { Text("KI-Bewertung gerade nicht verfügbar – bitte selbst bewerten.").font(.ui(12.5)).foregroundStyle(Theme.paperDim) }
                    if let aiRes {
                        let v = aiRes["verdict"] as? String ?? ""
                        let fb = aiRes["feedback"] as? String ?? ""
                        fbBox("KI-Urteil: \(v == "correct" ? "richtig" : v == "partial" ? "teilweise" : "daneben") · \(fb)", kind: .ai, bold: true)
                    }
                    ForEach(explains, id: \.self) { e in fbBox(e, kind: .ai) }

                    if let prevAns, !prevAns.trimmingCharacters(in: .whitespaces).isEmpty, prevAns != ua {
                        DisclosureGroup {
                            RichText(text: prevAns, size: 13.5, color: Theme.paperInk).padding(.top, 4)
                        } label: {
                            Text("Deine frühere Antwort zu dieser Frage").font(.ui(12.5, .semibold))
                        }
                    }
                }
                .padding(.top, 14)
            }

            // XP-Ergebnis + Weiter
            if let g = gradedInfo {
                VStack(alignment: .leading, spacing: 10) {
                    fbBox(g.verdict == "correct" ? "+\(g.gain) XP\(session.combo >= 2 ? " · Combo ×\(session.combo)" : "")" : "−1 · kein XP",
                          kind: g.verdict == "correct" ? .ok : .no, bold: true)
                    Button("Weiter →") { go() }.btn(.primary)
                    .frame(maxWidth: .infinity)
                }.padding(.top, 12)
            }
        }
        .padding(20)
        .paperCard()
        .padding(.top, 14)
        .onAppear { ansFocused = true }
        .onChange(of: question.id) { _, _ in resetForNewQuestion() }
    }

    private func resetForNewQuestion() {
        ans = ""; revealed = false; skipped = false; ua = ""; lc = nil; an = nil
        prevAns = nil; sug = nil; hints = []; explains = []; aiRes = nil; aiError = false
        gradedInfo = nil; session.hintsUsed = 0; session.hintsCost = 0
    }

    private func refBox(_ a: String) -> some View {
        HStack(alignment: .top, spacing: 0) {
            Color(hex: "235c3d").frame(width: 3)
            HStack(alignment: .top, spacing: 6) {
                Text("Musterlösung:").font(.serif(15.5, semibold: true))
                RichText(text: a, size: 15.5, color: Theme.paperInk)
            }
            .padding(10)
        }
        .background(Theme.paper2)
        .clipShape(RoundedRectangle(cornerRadius: 0))
    }

    enum FbKind2 { case ok, mid, no, ai }
    private func fbBox(_ text: String, kind: FbKind2, bold: Bool = false) -> some View {
        let bg: Color = kind == .ok ? Color(hex: "7fc396").opacity(0.12) : kind == .mid ? Color(hex: "e2b25a").opacity(0.12) : kind == .no ? Color(hex: "ff8a7c").opacity(0.12) : Theme.paper2
        let fg: Color = kind == .ok ? Color(hex: "235c3d") : kind == .mid ? Color(hex: "8a6d1f") : kind == .no ? Color(hex: "a52a1e") : Theme.paperInk
        return Text(text).font(.ui(14, bold ? .semibold : .regular)).foregroundStyle(fg)
            .padding(10).frame(maxWidth: .infinity, alignment: .leading)
            .background(bg)
            .overlay(RoundedRectangle(cornerRadius: 2).stroke(fg.opacity(0.35)))
    }

    private func markRead(_ u: Unit) {
        if app.sDict("read")[u.id] != nil { return }
        app.setSub("read", u.id, 1)
        app.addXp(10)
        app.logDay("read", 1)
        app.questProgress("read", 1)
        app.toast("+10 XP · Einheit als gelesen markiert – jetzt los!")
        hideLf = true
    }

    private func doCheck() {
        if revealed { return }
        let t = ans.trimmingCharacters(in: .whitespaces)
        if t.isEmpty {
            app.toast("Keine Antwort – Musterlösung wird als „nicht gewusst“ gewertet.")
            reveal(skip: true, uaText: "")
            return
        }
        reveal(skip: false, uaText: t)
    }

    private func reveal(skip: Bool, uaText: String) {
        session.hintsUsed = session.hintsUsed // noop
        revealed = true
        if skip { skipped = true; return }
        let lc0 = localCheck(uaText, question.a)
        let an0 = ansAnalysis(uaText, question.a)
        let prev = app.sDict("lastAns")[question.id] as? String
        app.setSub("lastAns", question.id, String(uaText.prefix(600)))
        prevAns = prev
        lc = lc0; an = an0; ua = uaText
        sug = lc0.verdict == "correct" ? "correct" : lc0.verdict == "wrong" ? "wrong" : nil
        sugLabel = "Vorschlag"
        // Auto-KI bei unsicherem Fall (≥12 Zeichen, nicht korrekt)
        if app.aiOK && uaText.count >= 12 && lc0.verdict != "correct" {
            Task { try? await Task.sleep(nanoseconds: 150_000_000); await runAI() }
        }
    }

    private func doHint() async {
        if revealed { return }
        if session.hintsUsed >= 3 { app.toast("Maximal 3 Hinweise pro Frage."); return }
        hintBusy = true
        do {
            let r = try await app.api.ai("hint", ["unit_id": question.unit ?? "", "q": question.q, "a": question.a, "user_answer": ans])
            session.hintsUsed += 1
            session.hintsCost += session.mode == "boss" ? 10 : 5
            if let t = r["text"] as? String { hints.append(t) }
        } catch { app.toast("KI nicht verfügbar: \(error.localizedDescription)") }
        hintBusy = false
    }

    private func runAI() async {
        if aiLoading || ua.trimmingCharacters(in: .whitespaces).isEmpty { return }
        aiLoading = true; aiError = false
        do {
            let r = try await app.api.ai("grade", ["unit_id": question.unit ?? "", "q": question.q, "a": question.a, "user_answer": ua])
            aiRes = r
            let verdict = r["verdict"] as? String ?? ""
            let score = (r["score"] as? NSNumber)?.doubleValue ?? 0
            let sc = (verdict == "correct" && score >= 0.75) ? "correct" : (score >= 0.4 ? "partial" : "wrong")
            if sc == "correct" { sug = "correct"; sugLabel = "KI-Vorschlag" }
            else if sc == "wrong" { sug = "wrong"; sugLabel = "KI-Vorschlag" }
            else { sug = nil }
        } catch { aiError = true }
        aiLoading = false
    }

    private func doExplain() async {
        explainBusy = true
        do {
            let r = try await app.api.ai("explain", ["unit_id": question.unit ?? "", "topic": question.q])
            if let t = r["text"] as? String { explains.append(t) }
        } catch { app.toast("KI nicht verfügbar: \(error.localizedDescription)") }
        explainBusy = false
    }

    private func selfGrade(_ verdict: String) {
        if gradedInfo != nil { return }
        let base = question.d == "leicht" ? 10 : question.d == "mittel" ? 20 : 35
        var gain = 0
        if verdict == "correct" {
            session.combo += 1
            session.bestCombo = max(session.bestCombo, session.combo)
            let mult = 1 + Double(min(session.combo, 10)) * 0.05
            gain = Int(round(Double(base) * mult * (session.mode == "boss" ? 1.15 : 1)))
            session.correct += 1
            if session.combo % 5 == 0 && session.hearts < 3 {
                session.hearts += 1
                app.toast("+1 für deine Combo!")
                Feedback.success()
            } else { Feedback.tap() }
        } else {
            session.combo = 0
            session.wrong += 1
            session.hearts -= 1
            Feedback.error()
        }
        app.setState("bestCombo", max(app.sNum("bestCombo"), Double(session.bestCombo)))
        gain = max(0, gain - session.hintsCost)
        session.hintsCost = 0
        session.xp += gain
        app.addXp(Double(gain))
        app.recordAnswer(question, verdict)
        session.results[question.id] = verdict
        // Combo-Quest aktualisieren
        var q = app.sDict("quests")
        if var items = q["items"] as? [[String: Any]] {
            for i in items.indices where items[i]["key"] as? String == "combo" {
                let target = (items[i]["target"] as? NSNumber)?.doubleValue ?? 1
                items[i]["p"] = min(target, Double(session.bestCombo))
            }
            q["items"] = items
            app.state["quests"] = q
        }
        app.mutate()
        app.floatXp(gain)
        session.answered += 1
        session.idx += 1
        gradedInfo = (verdict, gain)
        if session.hearts <= 0 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.1) {
                if session.hearts <= 0 { session.done = true; session.reason = "hearts" }
            }
        }
    }
}

/// FlowLayout für Chips.
struct FlowLayout: Layout {
    var spacing: CGFloat = 6
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let w = proposal.width ?? 0
        var x: CGFloat = 0, y: CGFloat = 0, h: CGFloat = 0
        for sv in subviews {
            let s = sv.sizeThatFits(.unspecified)
            if x + s.width > w && x > 0 { x = 0; y += h + spacing; h = 0 }
            x += s.width + spacing
            h = max(h, s.height)
        }
        return CGSize(width: w, height: y + h)
    }
    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX, y = bounds.minY, h: CGFloat = 0
        for sv in subviews {
            let s = sv.sizeThatFits(.unspecified)
            if x + s.width > bounds.maxX && x > bounds.minX { x = bounds.minX; y += h + spacing; h = 0 }
            sv.place(at: CGPoint(x: x, y: y), proposal: .unspecified)
            x += s.width + spacing
            h = max(h, s.height)
        }
    }
}

// MARK: - Summary (Summary.jsx)

struct SummaryView: View {
    @Environment(AppState.self) private var app
    @State private var ran = false
    @State private var res: (modeTxt: String, head: String, total: Int, acc: Int)? = nil

    var body: some View {
        Group {
            if let s = app.ui.session, let r = res {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        Text(r.modeTxt).font(.display(42)).foregroundStyle(Theme.paperInk)
                        Text("\(app.byId[s.subject]?.name ?? s.subject) · \(r.head)")
                            .font(.mono(10)).tracking(1.2).textCase(.uppercase).foregroundStyle(Theme.paperDim)
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text("\(r.acc)%").font(.display(76)).foregroundStyle(Theme.paperInk)
                            Text("richtig\n\(s.correct) von \(s.answered > 0 ? s.answered : r.total)")
                                .font(.mono(9.5)).textCase(.uppercase).foregroundStyle(Theme.paperDim)
                        }
                        GeometryReader { g in
                            ZStack(alignment: .leading) {
                                Color(hex: "ddd7c6")
                                Theme.go.frame(width: g.size.width * CGFloat(min(100, r.acc)) / 100)
                            }.clipShape(RoundedRectangle(cornerRadius: 2))
                        }.frame(height: 6)
                        HStack(spacing: 10) {
                            tile("+\(s.xp)", "XP")
                            tile("\(s.bestCombo)", "beste Combo")
                            tile("L\(app.lvlInfo().L)", "Level")
                        }
                        let li = app.lvlInfo()
                        Text("noch \(li.next) XP bis Level \(li.L + 1) · \(Int(app.sNum("xp"))) XP gesamt")
                            .font(.ui(12.5)).foregroundStyle(Theme.paperDim)
                        HStack(spacing: 10) {
                            Button("Nochmal") {
                                app.startSession(mode: s.mode, count: r.total, subject: s.subject, diff: s.diff)
                            }.btn(.primary)
                    .frame(maxWidth: .infinity)
                            Button("Start") { app.ui.session = nil; app.navPaths[.learn] = []; app.tab = .home }.btn()
                        }.padding(.top, 8)
                    }
                    .padding(24)
                    .paperCard()
                    .padding(.horizontal, 16)
                    .padding(.top, 20)
                    .padding(.bottom, 40)
                }
                .navigationTitle("Zusammenfassung")
        .navigationBarTitleDisplayMode(.inline)
        .background(Theme.bg)
            } else {
                LoadingState()
                    .onAppear { runOnce() }
                    .background(Theme.bg)
            }
        }
    }

    private func tile(_ v: String, _ label: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(v).font(.display(28)).foregroundStyle(Theme.paperInk)
            Text(label).font(.mono(8.5)).tracking(1.2).textCase(.uppercase).foregroundStyle(Theme.paperDim)
        }
        .padding(10)
        .overlay(RoundedRectangle(cornerRadius: 2).stroke(Theme.paperRule))
    }

    private func runOnce() {
        guard !ran, let s = app.ui.session else { return }
        ran = true
        let total = s.mode == "boss" ? 10 : s.count
        app.bump("sessions", 1)
        if s.dailyMix && s.answered >= 10 {
            var daily = app.sDict("daily")
            daily[today()] = ["c": s.correct, "n": s.answered]
            app.state["daily"] = daily
            app.addXp(20)
            app.questProgress("daily", 1)
            app.toast("Tagesmix erledigt: +20 Bonus-XP")
        }
        var pass: Bool? = nil
        if s.mode == "boss" {
            app.questProgress("boss", 1)
            let score = Double(s.correct) + Double(s.partial) * 0.5
            pass = score >= Double(total) * 0.6
            if pass == true {
                app.bump("bossWins", 1)
                if s.correct == total { app.bump("bossPerfect", 1) }
            }
        }
        app.mutate()
        let got = app.checkBadges()
        let acc = s.answered > 0 ? Int(round(Double(s.correct) / Double(s.answered) * 100)) : 0
        let modeTxt = s.mode == "boss" ? (pass == true ? "Boss besiegt" : "Boss nicht besiegt") : "Session geschafft"
        let head = s.reason == "hearts" ? "Herzen leer" : (s.reason == "time" ? "Zeit abgelaufen" : "\(s.answered) von \(total) bearbeitet")
        res = (modeTxt, head, total, acc)
        if !got.isEmpty {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { app.showBadges(got) }
        }
    }
}