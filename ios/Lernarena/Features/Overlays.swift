import SwiftUI

// MARK: - Globale Suche (SearchOverlay der Web-App)

struct SearchHit: Identifiable {
    let id = UUID()
    var title: String
    var sub: String
    var action: () -> Void
}
struct SearchGroup: Identifiable {
    let id = UUID()
    var label: String
    var items: [SearchHit]
}

extension AppState {
    /// Lokaler Suchindex (buildSearchIndex aus logic.js) + Folien-Volltext über /api/v1/slides/search.
    func searchGroups(_ query: String) -> [SearchGroup] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        guard q.count >= 2 else { return [] }
        var out: [SearchGroup] = []
        let hit: (String) -> Bool = { $0.lowercased().contains(q) }

        var units: [SearchHit] = []
        for s in subjects {
            for u in s.units {
                let txt = (u.title + " " + (u.nuggets ?? []).map { "\($0.title) \($0.text)" }.joined(separator: " ") + " " + (u.md ?? ""))
                if hit(u.title) || hit(txt) {
                    units.append(SearchHit(title: u.title, sub: s.short) { [weak self] in
                        self?.ui.stoffSub = s.id
                        self?.go(.stoff, .reader(subject: s.id, unit: u.id))
                    })
                }
            }
        }
        if !units.isEmpty { out.append(SearchGroup(label: "Einheiten", items: Array(units.prefix(6)))) }

        var seen = Set<String>()
        var gloss: [SearchHit] = []
        for s in subjects {
            for g in s.glossary where hit(g.t) && !seen.contains(g.t.lowercased()) {
                seen.insert(g.t.lowercased())
                gloss.append(SearchHit(title: g.t, sub: String(g.d.prefix(120)) + "…") { [weak self] in
                    self?.ui.stoffSub = s.id
                    self?.ui.stoffMode = "glossar"
                    self?.ui.gQuery = g.t
                    self?.go(.stoff, .glossary)
                })
                if gloss.count >= 6 { break }
            }
        }
        if !gloss.isEmpty { out.append(SearchGroup(label: "Glossar", items: gloss)) }

        var cards: [SearchHit] = []
        for s in subjects {
            for u in s.units {
                for c in u.cards ?? [] where hit(c.f) || hit(c.b) {
                    cards.append(SearchHit(title: String(c.f.prefix(90)), sub: String(c.b.prefix(110))) { [weak self] in
                        self?.ui.cardSubject = s.id
                        self?.go(.cards, .cardsSetup)
                    })
                    if cards.count >= 7 { break }
                }
            }
        }
        if !cards.isEmpty { out.append(SearchGroup(label: "Karten", items: cards)) }

        var qs: [SearchHit] = []
        for s in subjects {
            for u in s.units {
                for q in u.qs ?? [] where hit(q.q) || hit(q.a) {
                    qs.append(SearchHit(title: String(q.q.prefix(95)), sub: String(q.a.prefix(110))) { [weak self] in
                        self?.startSingleQuestion(q)
                    })
                    if qs.count >= 7 { break }
                }
            }
        }
        if !qs.isEmpty { out.append(SearchGroup(label: "Fragen", items: qs)) }

        var decks: [SearchHit] = []
        for (sid, arr) in decksBySubject {
            for d in arr where hit(d.title) {
                decks.append(SearchHit(title: d.title, sub: "\(d.pages) Seiten · \(d.kind ?? "")") { [weak self] in
                    self?.ui.folSub = sid
                    self?.go(.more, .folienViewer(deck: d.id, page: 1))
                })
                if decks.count >= 4 { break }
            }
        }
        if !decks.isEmpty { out.append(SearchGroup(label: "Folien", items: decks)) }
        return out
    }

    func slideSearch(_ q: String) async -> [SearchHit] {
        guard q.trimmingCharacters(in: .whitespaces).count >= 3 else { return [] }
        struct R: Codable { var hits: [H]? }
        struct H: Codable { var deck: String?; var title: String?; var sub: String?; var kind: String?; var page: Int?; var snippet: String? }
        do {
            let r: R = try await api.getDecodable("/api/v1/slides/search?q=\(q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "")", as: R.self, useEtag: false)
            return (r.hits ?? []).map { h in
                SearchHit(title: h.title ?? h.deck ?? "", sub: "\(h.sub ?? "") · S. \(h.page ?? 1) – \(String(h.snippet ?? "").prefix(150))") { [weak self] in
                    if let d = h.deck { self?.ui.folSub = h.sub ?? ""; self?.go(.more, .folienViewer(deck: d, page: h.page ?? 1)) }
                }
            }
        } catch { return [] }
    }
}

struct SearchSheet: View {
    @Environment(AppState.self) private var app
    @State private var q = ""
    @State private var slideHits: [SearchHit] = []
    @State private var slideTask: Task<Void, Never>? = nil
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                HStack(spacing: 8) {
                    Image(systemName: "magnifyingglass").foregroundStyle(Theme.mute)
                    TextField("Suchen: Begriff, Einheit, Karte, Frage, Folien …", text: $q)
                        .font(.ui(15))
                        .focused($focused)
                        .foregroundStyle(Theme.ink)
                        .onChange(of: q) { _, nq in
                            slideTask?.cancel()
                            let query = nq
                            slideTask = Task {
                                try? await Task.sleep(nanoseconds: 250_000_000)
                                let hits = await app.slideSearch(query)
                                if query == q { slideHits = hits }
                            }
                        }
                    Button("ESC") { app.searchSheet = false }.btn(small: true)
                }
                .padding(12)
                .panel()
                .padding()

                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 4) {
                        if q.trimmingCharacters(in: .whitespaces).count < 2 {
                            Text("Mindestens 2 Zeichen tippen.").font(.ui(13)).foregroundStyle(Theme.mute).padding()
                        }
                        let groups = app.searchGroups(q)
                        if q.trimmingCharacters(in: .whitespaces).count >= 2 && groups.isEmpty && slideHits.isEmpty {
                            Text("Kein Treffer.").font(.ui(13)).foregroundStyle(Theme.mute).padding()
                        }
                        ForEach(groups) { g in
                            Text(g.label).secTitle().padding(.top, 10).padding(.horizontal)
                            ForEach(g.items) { item in
                                Button {
                                    app.searchSheet = false
                                    item.action()
                                } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(item.title).font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                                        Text(item.sub).font(.ui(12)).foregroundStyle(Theme.mute)
                                            .lineLimit(2)
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .padding(.horizontal, 14).padding(.vertical, 8)
                                }
                                .buttonStyle(.plain)
                                .background(Theme.panel2)
                                .clipShape(RoundedRectangle(cornerRadius: 6))
                                .padding(.horizontal)
                            }
                        }
                        if !slideHits.isEmpty {
                            Text("Folien (Volltext)").secTitle().padding(.top, 10).padding(.horizontal)
                            ForEach(slideHits) { item in
                                Button {
                                    app.searchSheet = false
                                    item.action()
                                } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(item.title).font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                                        Text(item.sub).font(.ui(12)).foregroundStyle(Theme.mute).lineLimit(2)
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .padding(.horizontal, 14).padding(.vertical, 8)
                                }
                                .buttonStyle(.plain)
                                .background(Theme.panel2)
                                .clipShape(RoundedRectangle(cornerRadius: 6))
                                .padding(.horizontal)
                            }
                        }
                    }
                }
            }
            .background(Theme.bg)
            .navigationTitle("Suche")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Fertig") { app.searchSheet = false }
                }
            }
            .onAppear { focused = true }
        }
    }
}

// MARK: - Hilfe (Texte 1:1 aus HelpOverlay der Web-App)

struct HelpSheet: View {
    @Environment(AppState.self) private var app
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Group {
                        Text("Die Tabs").font(.mono(9.5, .medium)).tracking(1.6).textCase(.uppercase).foregroundStyle(Theme.mute)
                        VStack(alignment: .leading, spacing: 6) {
                            help("Start", "Klausurmodus-Banner (letzte 10 Tage), Empfehlung, Heute laut Plan, Wiederholen, Rückstand, Quests, Fächer.")
                            help("Training", "Fragen mit Schwierigkeit; Standard, fällige SR-Fragen, gespeicherte Fehler, alle Fächer gemischt; Auflösen, Tipp, KI-Tutor, KI-Bewertung. Lernreihenfolge: Standard ist „Erst lesen, dann abfragen“ (nur gelesene Einheiten; ungelesene zeigen die Kernpunkte als Lernkarte über der Frage), umschaltbar auf „Frei“; unterbrochene Sessions lassen sich fortsetzen.")
                            help("Boss-Kampf", "10 schwere Fragen, nur 3 Herzen, doppelte Beute bei Sieg.")
                            help("Karten", "Karteikarten mit Leitner-Boxen (Spaced Repetition).")
                            help("Stoff", "Einheiten lesen (Kernpunkte, Erklärung, Glossar, Lückentext, Konzeptkarte, Erklär's mir, Vorlesen, Spickzettel).")
                            help("Folien", "Original-Foliensätze der Vorlesung, mit Frage an die KI zur aktuellen Seite.")
                            help("Visuals", "19 interaktive Modelle/Spiele mit Reglern und Schritt-für-Schritt.")
                            help("Klausur", "Simulation mit Timer und Notenschlüssel; auch KI-Übungsklausur (neue Aufgaben).")
                            help("Statistik", "Heatmap, Prüfungsreife, Pensum & Prognose, Schwächen-Radar, Simulationsverlauf.")
                            help("KI-Tutor", "freier Chat zum Stoff, mit Einheitenbezug.")
                        }
                    }
                    Group {
                        Text("So wird's gerechnet").font(.mono(9.5, .medium)).tracking(1.6).textCase(.uppercase).foregroundStyle(Theme.mute)
                        VStack(alignment: .leading, spacing: 6) {
                            help("Prüfungsreife", "= 45 % Abdeckung (Einheiten mit Antwort oder gelesen) + 35 % Trefferquote + 20 % Karten gewusst. Ab 65 % grün.")
                            help("Mastery je Einheit", "richtig = 1, halb = 0,5; Sterne ab 2 Antworten (≥40 %, ≥60 %, ≥80 %).")
                            help("Spaced Repetition", "richtig → nächste Wiederholung in 1, 3, 7, 14, 30 Tagen; falsch → in die Fehlerliste.")
                            help("XP & Level", "XP aus Antworten (Combo-Multiplikator ab 5er-Serie), Bossen, Simulationen, Quests; bei Fehlern, zurück bei 5er-Combo.")
                        }
                    }
                    Group {
                        Text("Daten").font(.mono(9.5, .medium)).tracking(1.6).textCase(.uppercase).foregroundStyle(Theme.mute)
                        VStack(alignment: .leading, spacing: 6) {
                            help("Sync", "Fortschritt liegt lokal und wird auf dem Server gespiegelt (/api/v1/state mit ETag) – gleiche URL auf einem anderen Gerät holt den Stand automatisch. Konflikte (412) werden gemergt.")
                            help("Klausur-Datum/-Punkte", "belegt sind Makro 90/90, InFi 60/60, Statistik II 120 Min, Logistik 45/30, GBAS 60/60; wo nichts belegt ist, gilt die Annahme 90 Min / 60 P (im Klausur-Tab gekennzeichnet).")
                            help("KI-Aufgaben", "KI-Übungsklausur ist stofftreu generiert, aber nicht aus deinen Unterlagen – zählt für Note/Statistik, nicht für Mastery.")
                        }
                    }
                    Text("Alles basiert auf deinen Unterlagen · erreichbar unter http://100.69.66.54:8770 (Tailnet) oder per SSH-Tunnel ssh -N -L 8770:localhost:8770 service@100.69.66.54 → http://localhost:8770.")
                        .font(.ui(12)).foregroundStyle(Theme.dim)
                }
                .padding()
            }
            .background(Theme.bg)
            .navigationTitle("Hilfe & Übersicht")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) { Button("Fertig") { app.helpSheet = false } }
            }
        }
    }

    private func help(_ b: String, _ t: String) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Text("•").foregroundStyle(Theme.go)
            (Text("\(b) – ").font(.ui(13, .semibold)) + Text(t).font(.ui(13)))
                .foregroundStyle(Theme.mute)
        }
    }
}

// MARK: - Feynman („Erklär's mir“)

struct FeynmanSheet: View {
    @Environment(AppState.self) private var app
    @State private var text = ""
    @State private var busy = false
    @State private var out: [String: Any]? = nil
    @State private var error: String? = nil

    private var unit: Unit? {
        guard let s = app.byId[app.ui.stoffSub] else { return nil }
        return s.units.first { $0.id == app.ui.readUnit }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if let u = unit {
                        Text("Erkläre \(u.title) in eigenen Worten (3–6 Sätze). Der Prüfer vergleicht mit dem Stoffauszug und sagt dir, was fehlt.")
                            .font(.ui(13)).foregroundStyle(Theme.mute)
                        TextEditor(text: $text)
                            .font(.serif(15.5))
                            .foregroundStyle(Theme.paperInk)
                            .frame(minHeight: 140)
                            .padding(10)
                            .background(Theme.paper2)
                            .clipShape(RoundedRectangle(cornerRadius: 4))
                            .overlay(RoundedRectangle(cornerRadius: 4).stroke(Theme.paperRule))
                        Button(busy ? "prüft …" : (out != nil ? "Nochmal prüfen" : "Prüfen lassen")) {
                            Task { await send() }
                        }
                        .btn(.primary).disabled(busy || text.trimmingCharacters(in: .whitespaces).count < 30)
                        if text.trimmingCharacters(in: .whitespaces).count < 30 {
                            Text("Schreib mindestens 2–3 Sätze.").font(.ui(12)).foregroundStyle(Theme.dim)
                        }
                    }
                    if busy && out == nil { Text("KI liest deine Erklärung …").font(.ui(13)).foregroundStyle(Theme.mute) }
                    if let error { fb("KI-Fehler: \(error)", kind: .no) }
                    if let out {
                        let sc = (out["score"] as? NSNumber)?.intValue
                        let col: Color = sc == nil ? Color(hex: "7c9cff") : sc! >= 80 ? Theme.ok : sc! >= 50 ? Theme.warn : Theme.bad
                        if let sc {
                            HStack(spacing: 10) {
                                Text("\(sc)/100").font(.ui(20, .bold)).foregroundStyle(col)
                                GeometryReader { g in
                                    ZStack(alignment: .leading) {
                                        Theme.track
                                        col.frame(width: g.size.width * CGFloat(sc) / 100)
                                    }.clipShape(RoundedRectangle(cornerRadius: 2))
                                }.frame(height: 6)
                            }
                        }
                        if let fbText = out["feedback"] as? String {
                            RichText(text: fbText, size: 14)
                        }
                        if let missing = out["missing"] as? [String], !missing.isEmpty {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Das fehlte noch:").font(.ui(13, .semibold))
                                ForEach(missing, id: \.self) { Text("• \($0)").font(.ui(13)).foregroundStyle(Theme.mute) }
                            }
                        }
                    }
                }
                .padding()
            }
            .background(Theme.bg)
            .navigationTitle("Erklär's mir")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) { Button("Fertig") { app.feynmanSheet = false } }
            }
        }
    }

    private func fb(_ t: String, kind: FbKind) -> some View {
        Text(t).font(.ui(14)).foregroundStyle(kind == .no ? Theme.bad : Theme.ink)
            .padding(10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(kind == .no ? Theme.bad.opacity(0.1) : Theme.go.opacity(0.08))
            .clipShape(RoundedRectangle(cornerRadius: 4))
    }
    enum FbKind { case no, ai }

    private func send() async {
        guard let u = unit else { return }
        let txt = text.trimmingCharacters(in: .whitespaces)
        guard txt.count >= 30 else { app.toast("Schreib mindestens 2–3 Sätze."); return }
        busy = true; error = nil; out = nil
        do {
            let r = try await app.api.aiRaw("feynman", ["unit_id": u.id, "text": txt])
            if let err = r["error"] as? String { throw APIError.http(502, err) }
            out = r
            let sc = (r["score"] as? NSNumber)?.intValue
            if app.sDict("feyn")[u.id] == nil, let sc, sc >= 50 {
                app.setSub("feyn", u.id, sc)
                app.addXp(15)
                app.logDay("read", 1)
                app.toast("+15 XP · Erklärung gespeichert")
            }
        } catch {
            self.error = error.localizedDescription
        }
        busy = false
    }
}

// MARK: - Konzeptkarte (Server-Render als Sheet)

struct ConceptMapSheet: View {
    @Environment(AppState.self) private var app
    var body: some View {
        NavigationStack {
            Group {
                if let u = app.byId[app.ui.stoffSub]?.units.first(where: { $0.id == app.ui.readUnit }) {
                    ScrollView {
                        ServerDocView(path: "/api/v1/render/conceptmap/\(u.id)", base: app.api.base)
                            .padding()
                    }
                } else {
                    EmptyBox(title: "Keine Einheit ausgewählt", sub: "Öffne zuerst eine Einheit im Stoff-Tab.")
                }
            }
            .background(Theme.bg)
            .navigationTitle("Konzeptkarte")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) { Button("Fertig") { app.conceptMapSheet = false } }
            }
        }
    }
}

// MARK: - Session-Übersicht (Vavy-LessonProgress-Stil)

struct SessionOverviewSheet: View {
    @Environment(AppState.self) private var app
    var body: some View {
        NavigationStack {
            Group {
                if let s = app.ui.session {
                    let total = s.mode == "boss" ? 10 : s.count
                    let answered = s.results.count
                    let c = s.results.values.filter { $0 == "correct" }.count
                    let p = s.results.values.filter { $0 == "partial" }.count
                    let w = s.results.values.filter { $0 == "wrong" }.count
                    List {
                        Section {
                            HStack(spacing: 14) {
                                kpi("Beantwortet", "\(answered)")
                                kpi("Richtig", "\(c)", Theme.ok)
                                kpi("Halb", "\(p)", Theme.warn)
                                kpi("Daneben", "\(w)", Theme.bad)
                            }
                            .listRowBackground(Color.clear)
                            VStack(alignment: .leading, spacing: 6) {
                                HStack {
                                    Text("Fortschritt").font(.mono(10)).foregroundStyle(Theme.mute).textCase(.uppercase)
                                    Spacer()
                                    Text("\(answered) von \(total) beantwortet · noch \(max(0, total - answered)) offen").font(.mono(10)).foregroundStyle(Theme.dim)
                                }
                                GeometryReader { g in
                                    ZStack(alignment: .leading) {
                                        Theme.track
                                        Theme.go.frame(width: g.size.width * CGFloat(answered) / CGFloat(max(1, total)))
                                    }.clipShape(RoundedRectangle(cornerRadius: 2))
                                }.frame(height: 6)
                            }
                            .listRowBackground(Color.clear)
                        }
                        Section("Fragen") {
                            ForEach(Array(s.pool.enumerated()), id: \.element.id) { i, q in
                                let v = s.results[q.id]
                                HStack(spacing: 10) {
                                    Image(systemName: v == "correct" ? "checkmark.circle.fill" : v == "partial" ? "circle.lefthalf.filled" : v == "wrong" ? "xmark.circle.fill" : "circle.dashed")
                                        .foregroundStyle(v == "correct" ? Theme.ok : v == "partial" ? Theme.warn : v == "wrong" ? Theme.bad : Theme.go)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text("FRAGE \(i + 1) · \(q.unitTitle ?? q.unit ?? "")")
                                            .font(.mono(9)).foregroundStyle(Theme.dim).textCase(.uppercase).tracking(0.8)
                                        Text(q.q).font(.ui(13)).lineLimit(2).foregroundStyle(Theme.ink)
                                    }
                                    Spacer()
                                    Text(v == "correct" ? "richtig" : v == "partial" ? "halb" : v == "wrong" ? "daneben" : "offen")
                                        .font(.mono(9, .medium)).textCase(.uppercase)
                                        .foregroundStyle(v == "correct" ? Theme.ok : v == "partial" ? Theme.warn : v == "wrong" ? Theme.bad : Theme.go)
                                }
                            }
                        }
                    }
                    .listStyle(.insetGrouped)
                    .scrollContentBackground(.hidden)
                    .background(Theme.bg)
                } else {
                    EmptyBox(title: "Keine Session aktiv", sub: "Starte zuerst ein Training.")
                }
            }
            .navigationTitle("Übersicht")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) { Button("Fertig") { app.sessionOverview = false } }
            }
        }
    }

    private func kpi(_ label: String, _ val: String, _ color: Color = Theme.ink) -> some View {
        VStack(spacing: 2) {
            Text(val).font(.display(24)).foregroundStyle(color)
            Text(label).font(.mono(8.5)).foregroundStyle(Theme.dim).textCase(.uppercase).tracking(1)
        }
        .frame(maxWidth: .infinity)
    }
}
