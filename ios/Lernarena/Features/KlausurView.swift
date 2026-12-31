import SwiftUI

// MARK: - Klausur-Simulation (Klausur.jsx): Setup · Lauf · Bewertung · Ergebnis

struct KlausurSetupView: View {
    @Environment(AppState.self) private var app
    @State private var genState = "idle"   // idle | busy | error
    @State private var genMsg = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                let s = app.byId[app.ui.examSub] ?? app.subjects.first!
                let cfg = app.examCfg(s)
                let rd = app.readiness(s)
                Text("Echte Prüfungssituation: \(cfg.min) Minuten, \(cfg.pts) Punkte, gemischte Aufgaben (leicht/mittel/schwer), keine Hinweise, keine Auflösung während der Bearbeitung. Danach bewertest du kurz selbst (Vorschlag vom Auto-Abgleich), und du bekommst Punkte, Note und eine Auswertung nach Einheiten.")
                    .font(.ui(13)).foregroundStyle(Theme.mute)
                    .padding(12).panel().padding(.bottom, 10)
                if !cfg.known {
                    Text("Dauer/Punkte für dieses Fach sind in den Unterlagen nicht belegt – Standardannahme 90 Min / 60 P.")
                        .font(.ui(12)).foregroundStyle(Theme.warn).padding(.horizontal, 4).padding(.bottom, 8)
                }
                SubjectChips(current: app.ui.examSub) { app.ui.examSub = $0; app.ui.examSim = nil }
                Text("\(s.name) · \(fmtD(s.exam_date)) · \(cfg.min) Min · \(cfg.pts) P · Prüfungsreife \(rd.pct)%")
                    .font(.ui(13)).foregroundStyle(Theme.mute)
                    .padding(12).panel().padding(.top, 10)
                HStack(spacing: 10) {
                    Button("Simulation starten (8 Aufgaben)") { app.startExam(app.ui.examSub) }.btn(.primary)
                    .frame(maxWidth: .infinity)
                    Button("KI-Übungsklausur (neue Aufgaben)") { Task { await startGen() } }
                        .btn().disabled(genState == "busy")
                        .accessibilityHint("Lässt die KI 8 neue Übungsaufgaben erzeugen – nicht aus deinen Unterlagen, sondern frisch erfunden und stofftreu.")
                }.padding(.top, 16)
                if !genMsg.isEmpty {
                    Text(genMsg).font(.ui(12)).foregroundStyle(genState == "error" ? Theme.bad : Theme.mute).padding(.top, 6)
                }
                let last = (app.state["exams"] as? [[String: Any]] ?? []).filter { ($0["subject"] as? String) == s.id }.prefix(3)
                if !last.isEmpty {
                    SectionHeader(title: "Deine letzten Simulationen")
                    ForEach(Array(last.enumerated()), id: \.offset) { _, e in
                        HStack {
                            Text("\(fmtD(e["date"] as? String ?? ""))\(e["gen"] as? Bool == true ? " 🤖" : "") · \(e["pts"] ?? 0)/\(e["total"] ?? 0) P (\(e["pct"] ?? 0)%)")
                                .font(.ui(13))
                            Spacer()
                            let passed = e["passed"] as? Bool ?? false
                            Text("Note \(e["note"] ?? "")\(passed ? "" : " · nicht bestanden")")
                                .font(.ui(13, .semibold)).foregroundStyle(passed ? Theme.ok : Theme.bad)
                        }
                        .padding(10).panel().padding(.bottom, 6)
                    }
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Klausur-Simulation")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func startGen() async {
        let sid = app.ui.examSub
        genState = "busy"
        genMsg = "Die KI erstellt 8 neue Aufgaben … (kann einen Moment dauern)"
        do {
            let nonce = String(Int(Date().timeIntervalSince1970 / 60))
            let r = try await app.api.aiRaw("mockgen", ["subject": sid, "n": 8, "nonce": nonce])
            if let err = r["error"] as? String { throw APIError.http(502, err) }
            guard let items = r["items"] as? [[String: Any]], let s = app.byId[sid] else { throw APIError.decode("keine items") }
            var qs: [Question] = []
            for (i, it) in items.enumerated() {
                let uIdx = (it["u"] as? NSNumber)?.intValue ?? 0
                let u = s.units[safe: uIdx] ?? s.units[0]
                qs.append(Question(id: "gen-\(sid)-\(Int(Date().timeIntervalSince1970))-\(i)",
                                   d: it["d"] as? String ?? "mittel",
                                   q: it["q"] as? String ?? "",
                                   a: it["a"] as? String ?? "",
                                   src: "ai", unit: u.id, sub: sid, unitTitle: u.title))
            }
            if qs.count < 4 { throw APIError.decode("zu wenige Aufgaben erhalten") }
            genState = "idle"; genMsg = ""
            app.startExam(sid, genQs: qs)
        } catch {
            genState = "error"
            genMsg = "KI-Generierung fehlgeschlagen: \(error.localizedDescription) – bitte nochmal probieren oder normale Simulation starten."
        }
    }
}

/// Lauf-Phase: Timer, eine Aufgabe, Navigation, Übersicht.
struct ExamRunView: View {
    @Environment(AppState.self) private var app
    @State private var ans = ""
    @FocusState private var focused: Bool

    var body: some View {
        Group {
            if let e = app.ui.examSim {
                let s = app.byId[e.subject] ?? app.subjects.first!
                let it = e.qs[min(e.idx, e.qs.count - 1)]
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        HStack(spacing: 10) {
                            Text("KLAUSUR").font(.mono(10, .medium)).foregroundStyle(Theme.paperDim)
                            if e.gen { Text("KI-GENERIERT").pillStyle(Color(hex: "6b4e10")) }
                            Text("· ").foregroundStyle(Theme.paperDim)
                            Text(s.short).font(.mono(10, .bold)).foregroundStyle(Color.subjectInk(s.color))
                            Text("\(it.q.d.uppercased()) · \(fmtPts(it.points)) P").qtag(it.q.d)
                            Spacer()
                            Text(fmtClock(e.timeLeft)).font(.mono(13, .bold)).monospacedDigit()
                                .foregroundStyle(e.timeLeft < 300 ? Color(hex: "a52a1e") : Color(hex: "8a5a00"))
                        }
                        .textCase(.uppercase)
                        GeometryReader { g in
                            ZStack(alignment: .leading) {
                                Color(hex: "e0dac9")
                                Theme.go.frame(width: g.size.width * CGFloat(e.idx + 1) / CGFloat(e.qs.count))
                            }.clipShape(RoundedRectangle(cornerRadius: 2))
                        }.frame(height: 5).padding(.top, 6)
                        Text("Aufgabe \(e.idx + 1) von \(e.qs.count) · \(it.q.unitTitle ?? "")")
                            .font(.ui(12)).foregroundStyle(Theme.paperDim).padding(.top, 6)

                        VStack(alignment: .leading, spacing: 12) {
                            RichText(text: it.q.q, size: 18, color: Theme.paperInk)
                            TextEditor(text: Binding(
                                get: { e.qs[e.idx].ans },
                                set: { e.qs[e.idx].ans = $0 }))
                            .font(.serif(15.5)).foregroundStyle(Theme.paperInk)
                            .frame(minHeight: 110)
                            .padding(10)
                            .background(Color(hex: "faf7ee"))
                            .clipShape(RoundedRectangle(cornerRadius: 2))
                            .overlay(RoundedRectangle(cornerRadius: 2).stroke(focused ? Theme.go : Theme.paperRule))
                            .focused($focused)
                            .onChange(of: e.idx) { _, _ in focused = true }

                            HStack(spacing: 8) {
                                Button("← Zurück") { e.idx = max(0, e.idx - 1) }.btn().disabled(e.idx == 0)
                                Button(e.idx == e.qs.count - 1 ? "Fertig →" : "Weiter →") {
                                    if e.idx < e.qs.count - 1 { e.idx += 1 } else { submit(auto: false) }
                                }.btn(.primary)
                    .frame(maxWidth: .infinity)
                                Spacer()
                                Button("Übersicht") { e.showAll.toggle() }.btn(.ghost)
                                Button("Abgeben") { submit(auto: false) }.btn(.primary)
                    .frame(maxWidth: .infinity)
                            }

                            if e.showAll {
                                Text("Übersicht – beantwortet = grün:").font(.ui(11)).foregroundStyle(Theme.paperDim)
                                FlowLayout(spacing: 6) {
                                    ForEach(Array(e.qs.enumerated()), id: \.element.q.id) { i, x in
                                        Button("\(i + 1)") { e.idx = i }
                                            .font(.mono(11, .bold))
                                            .frame(width: 30, height: 30)
                                            .foregroundStyle(x.ans.trimmingCharacters(in: .whitespaces).isEmpty ? Theme.paperDim : Color(hex: "235c3d"))
                                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(i == e.idx ? Theme.go : (x.ans.trimmingCharacters(in: .whitespaces).isEmpty ? Theme.paperRule : Color(hex: "3c7a55")), lineWidth: i == e.idx ? 2 : 1))
                                    }
                                }
                            }
                        }
                        .padding(20).paperCard().padding(.top, 12)
                    }
                    .padding(.horizontal, 16).padding(.bottom, 40)
                }
                .background(Theme.bg)
                .navigationTitle("Klausur · \(s.short))")
        .navigationBarTitleDisplayMode(.inline)
                .navigationBarTitleDisplayMode(.inline)
                .onAppear {
                    startTimer(e)
                    focused = true
                }
            } else {
                EmptyBox(title: "Keine Simulation aktiv", sub: "Starte eine Klausur-Simulation im Mehr-Tab.")
            }
        }
    }

    @State private var timer: Timer? = nil
    private func startTimer(_ e: ExamState) {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in
            guard let e = app.ui.examSim, e.phase == "run" else { return }
            e.timeLeft -= 1
            if e.timeLeft <= 0 {
                app.toast("Zeit abgelaufen – Abgabe")
                submit(auto: true)
            }
        }
    }

    private func submit(auto: Bool) {
        guard let e = app.ui.examSim else { return }
        let un = e.qs.filter { $0.ans.trimmingCharacters(in: .whitespaces).isEmpty }.count
        if !auto && un > 0 && !pendingSubmit {
            app.toast("\(un) Aufgabe(n) leer – nochmal „Abgeben“ zum Bestätigen")
            pendingSubmit = true
            return
        }
        pendingSubmit = false
        e.phase = "grade"
        e.usedSec = max(0, e.totalMin * 60 - e.timeLeft)
        app.go(.more, .examGrade)
    }
    @State private var pendingSubmit = false

    private func fmtPts(_ p: Double) -> String {
        deNum(p).replacingOccurrences(of: ".", with: ",")
    }
}

/// Bewertungs-Phase: Auto-Abgleich-Vorschlag, voll/halb/0 pro Aufgabe.
struct ExamGradeView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        Group {
            if let e = app.ui.examSim {
                let s = app.byId[e.subject] ?? app.subjects.first!
                ScrollView {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Bewertung · \(s.short)").font(.ui(17, .bold))
                        if e.gen {
                            Text("Diese Aufgaben hat die KI neu formuliert (nicht aus deinen Unterlagen). Musterlösungen bitte mitdenken – sie zählen nicht für Mastery/Fehlerliste, wohl aber für das Klausur-Ergebnis.")
                                .font(.ui(12)).foregroundStyle(Theme.mute).padding(10).panel()
                        }
                        Text("Vergleiche deine Antwort mit der Musterlösung. Der Auto-Abgleich macht einen Vorschlag (gelb umrandet) – korrigiere ihn, wo nötig. „Halb“ gibt halbe Punkte.")
                            .font(.ui(12)).foregroundStyle(Theme.mute).padding(10).panel()
                        ForEach(Array(e.qs.enumerated()), id: \.element.q.id) { i, it in
                            ExamGradeRow(i: i, it: it)
                        }
                        Button("Auswertung anzeigen") { finish() }.btn(.primary)
                    .frame(maxWidth: .infinity)
                    }
                    .padding(.horizontal, 16).padding(.bottom, 40)
                }
                .background(Theme.bg)
                .navigationTitle("Bewertung")
                .navigationBarTitleDisplayMode(.inline)
            } else {
                EmptyBox(title: "Keine Simulation aktiv", sub: "")
            }
        }
    }

    private func finish() {
        guard let e = app.ui.examSim else { return }
        let s = app.byId[e.subject]!
        var pts = 0.0
        var byUnit: [String: [String: Double]] = [:]
        for it in e.qs {
            let f = it.graded == "full" ? 1.0 : it.graded == "half" ? 0.5 : 0.0
            pts += f * it.points
            let u = it.q.unit ?? ""
            var bu = byUnit[u] ?? ["get": 0, "tot": 0]
            bu["get"]! += f * it.points
            bu["tot"]! += it.points
            byUnit[u] = bu
            if !e.gen {
                app.recordAnswer(it.q, it.graded == "full" ? "correct" : it.graded == "half" ? "partial" : "wrong")
            }
        }
        let total = e.totalPts
        let pct = total > 0 ? Int(round(pts / total * 100)) : 0
        let note = AppState.noteFor(pct)
        let passed = pct >= 50
        let gain = Int(round(Double(pct) / 100 * 60)) + (passed ? 40 : 0)
        app.addXp(Double(gain))
        app.questProgress("exam", 1)
        var exams = (app.state["exams"] as? [[String: Any]]) ?? []
        exams.insert(["date": today(), "subject": s.id, "pts": round(pts * 10) / 10, "total": total, "pct": pct, "note": note, "passed": passed, "dur": e.usedSec, "gen": e.gen], at: 0)
        if exams.count > 40 { exams = Array(exams.prefix(40)) }
        app.state["exams"] = exams
        app.mutate()
        e.phase = "result"
        e.result = ["pts": pts, "total": total, "pct": pct, "note": note, "passed": passed, "gain": gain, "byUnit": byUnit]
        let got = app.checkBadges()
        if !got.isEmpty { DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { app.showBadges(got) } }
        app.go(.more, .examResult)
    }
}

struct ExamGradeRow: View {
    @Environment(AppState.self) private var app
    let i: Int
    let it: ExamItem
    var body: some View {
        let lc = localCheck(it.ans, it.q.a)
        if it.graded == nil {
            it.graded = it.ans.trimmingCharacters(in: .whitespaces).isEmpty ? "zero" : (lc.verdict == "correct" ? "full" : lc.verdict == "partial" ? "half" : "zero")
        }
        return VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("Aufgabe \(i + 1) · \(fmtPts(it.points)) P").font(.ui(14, .semibold))
                Spacer()
                Text(it.q.d.uppercased()).qtag(it.q.d)
            }
            RichText(text: it.q.q, size: 13, color: Theme.ink).lineLimit(4)
            (Text("Deine Antwort: ").font(.ui(13, .semibold)) + Text(it.ans.trimmingCharacters(in: .whitespaces).isEmpty ? "leer" : it.ans).font(.ui(13))).foregroundStyle(Theme.ink)
            HStack(alignment: .top, spacing: 0) {
                Color(hex: "3c7a55").frame(width: 3)
                (Text("Musterlösung: ").font(.ui(12.5, .semibold)) + Text(it.q.a).font(.ui(12.5)))
                    .foregroundStyle(Theme.ink).padding(8)
            }
            .background(Theme.panel2)
            HStack(spacing: 8) {
                Text("Auto-Abgleich: \(lc.verdict == "correct" ? "richtig" : lc.verdict == "partial" ? "teilweise" : "daneben") (\(lc.why))")
                    .font(.ui(11)).foregroundStyle(Theme.mute)
                Spacer()
                gradeBtn("voll", "full", it)
                gradeBtn("½ halb", "half", it)
                gradeBtn("0 P", "zero", it)
            }
        }
        .padding(12).panel()
    }

    private func gradeBtn(_ label: String, _ g: String, _ it: ExamItem) -> some View {
        Button("\(label)") { it.graded = g }.btn(it.graded == g ? .ok : .plain, small: true)
    }

    private func fmtPts(_ p: Double) -> String { deNum(p).replacingOccurrences(of: ".", with: ",") }
}

/// Ergebnis: Punkte, Note, Schwachstellen, nicht volle Punkte.
struct ExamResultView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        Group {
            if let e = app.ui.examSim, let r = e.result {
                let s = app.byId[e.subject] ?? app.subjects.first!
                let pts = (r["pts"] as? NSNumber)?.doubleValue ?? 0
                let total = (r["total"] as? NSNumber)?.doubleValue ?? 1
                let pct = (r["pct"] as? NSNumber)?.intValue ?? 0
                let note = r["note"] as? String ?? ""
                let passed = r["passed"] as? Bool ?? false
                let gain = (r["gain"] as? NSNumber)?.intValue ?? 0
                let byUnit = (r["byUnit"] as? [String: [String: Double]]) ?? [:]
                let units = byUnit.sorted { ($0.value["get"] ?? 0) / max(0.001, $0.value["tot"] ?? 1) < ($1.value["get"] ?? 0) / max(0.001, $1.value["tot"] ?? 1) }
                let wrong = e.qs.filter { $0.graded != "full" }
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(passed ? "Bestanden" : "Nicht bestanden").font(.display(38))
                            Text("\(s.name)\(e.gen ? " · KI-generierte Übungsklausur" : "") · \(fmtClock(e.usedSec)) von \(e.totalMin) Min genutzt")
                                .font(.mono(10)).foregroundStyle(Theme.mute).textCase(.uppercase)
                            HStack(spacing: 22) {
                                big("\(deNum(pts).replacingOccurrences(of: ".", with: ","))/\(Int(total))", "Punkte")
                                big("\(pct)%", "Quote")
                                big(note, "Note")
                                big("+\(gain)", "XP")
                            }
                        }
                        .padding(20).paperCard()

                        SectionHeader(title: "Schwachstellen nach Einheit")
                        VStack(alignment: .leading, spacing: 8) {
                            ForEach(units, id: \.key) { uid, v in
                                let title = e.qs.first { $0.q.unit == uid }?.q.unitTitle ?? uid
                                HStack {
                                    Text(title).font(.ui(13)).lineLimit(1)
                                    Spacer()
                                    Text("\(deNum(v["get"] ?? 0).replacingOccurrences(of: ".", with: ","))/\(Int(v["tot"] ?? 1)) P").font(.mono(10)).foregroundStyle(Theme.mute)
                                }
                                GeometryReader { g in
                                    let ratio = (v["get"] ?? 0) / max(0.001, v["tot"] ?? 1)
                                    ZStack(alignment: .leading) {
                                        Theme.track
                                        (ratio < 0.6 ? Theme.bad : Theme.ok).frame(width: g.size.width * CGFloat(ratio))
                                    }.clipShape(RoundedRectangle(cornerRadius: 2))
                                }.frame(height: 6)
                            }
                        }
                        .padding(14).panel()

                        if !wrong.isEmpty {
                            SectionHeader(title: "Nicht volle Punkte")
                            ForEach(Array(wrong.enumerated()), id: \.offset) { _, it in
                                VStack(alignment: .leading, spacing: 6) {
                                    RichText(text: String(it.q.q.prefix(220)), size: 13, color: Theme.ink)
                                    Text("Musterlösung: ").font(.ui(12, .semibold)) + Text(String(it.q.a.prefix(260))).font(.ui(12))
                                    Button("Einheit öffnen") {
                                        app.ui.stoffSub = it.q.sub ?? e.subject
                                        app.go(.learn, .reader(subject: it.q.sub ?? e.subject, unit: it.q.unit ?? ""))
                                    }.btn(small: true)
                                }
                                .padding(12).panel()
                            }
                        }

                        HStack(spacing: 10) {
                            Button("Neue Simulation") { app.ui.examSim = nil; app.go(.learn, .klausurSetup) }.btn(.primary)
                    .frame(maxWidth: .infinity)
                            Button("Schwachstellen trainieren") {
                                app.ui.examSim = nil
                                app.ui.setupSubject = e.subject
                                app.ui.setupMode = "mistakes"
                                app.go(.learn, .trainSetup)
                            }.btn()
                            Button("Start") { app.ui.examSim = nil; app.navPaths[.more] = []; app.tab = .home }.btn()
                        }
                    }
                    .padding(.horizontal, 16).padding(.bottom, 40)
                }
                .background(Theme.bg)
                .navigationTitle("Ergebnis")
                .navigationBarTitleDisplayMode(.inline)
            } else {
                EmptyBox(title: "Kein Ergebnis", sub: "")
            }
        }
    }

    private func big(_ v: String, _ label: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(v).font(.display(30)).foregroundStyle(Theme.paperInk)
            Text(label).font(.mono(9)).textCase(.uppercase).tracking(1.2).foregroundStyle(Theme.paperDim)
        }
    }
}