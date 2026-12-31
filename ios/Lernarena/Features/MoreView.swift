import SwiftUI

// MARK: - Mehr-Tab

struct MoreRootView: View {
    @Environment(AppState.self) private var app

    private var tools: [(String, String, String, Route?)] {
        [
            ("Bug-Reports", bugCount > 0 ? "\(bugCount) gespeichert · schütteln zum Melden" : "schütteln zum Melden", "ladybug", .bugList),
            ("Server & Sync", "API-URL, Verbindung, Fortschritt synchronisieren", "server.rack", .server),
            ("Hilfe", "Übersicht, Rechenregeln, Daten & Sync", "questionmark.circle", nil),
            ("Suche", "Einheiten, Glossar, Karten, Fragen, Folien", "magnifyingglass", nil),
        ]
    }

    private var bugCount: Int {
        (try? FileManager.default.contentsOfDirectory(atPath: BugCenter.directory.path))?.count ?? 0
    }

    var body: some View {
        List {
            Section {
                // Profil-Karte
                HStack(spacing: 12) {
                    ZStack {
                        Circle().fill(Theme.go).frame(width: 46, height: 46)
                        Text("K").font(.display(22)).foregroundStyle(Color(hex: "14100d"))
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Kevin · WiWi TU Dresden").font(.ui(15, .semibold))
                        let li = app.lvlInfo()
                        Text("Level \(li.L) · \(Int(app.sNum("xp"))) XP · Streak \(Int(app.sNum("streak"))) · nächste Klausur: \(app.subjects.sorted { $0.exam_date < $1.exam_date }.first?.short ?? "–") \(fmtD(app.subjects.sorted { $0.exam_date < $1.exam_date }.first?.exam_date ?? today()))")
                            .font(.ui(11.5)).foregroundStyle(Theme.mute)
                    }
                    Spacer()
                    HStack(spacing: 4) {
                        Image(systemName: app.syncStatus.contains("gesichert") || app.syncStatus.contains("abgeglichen") ? "checkmark.circle.fill" : "exclamationmark.triangle.fill")
                            .foregroundStyle(app.syncStatus.contains("gesichert") || app.syncStatus.contains("abgeglichen") ? Theme.ok : Theme.warn)
                        Text(app.syncStatus).font(.mono(9.5)).foregroundStyle(Theme.mute).lineLimit(1)
                    }
                }
                .listRowBackground(Theme.panel)
            }

            Section("Werkzeuge") {
                ForEach(Array(tools.enumerated()), id: \.offset) { _, t in
                    Button {
                        if t.0 == "Suche" { app.searchSheet = true }
                        else if t.0 == "Hilfe" { app.helpSheet = true }
                        else if let r = t.3 { app.go(.more, r) }
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: t.2).foregroundStyle(Theme.go).frame(width: 22)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(t.0).font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                                Text(t.1).font(.ui(11)).foregroundStyle(Theme.mute)
                            }
                            Spacer()
                            Image(systemName: "chevron.right").foregroundStyle(Theme.dim).font(.system(size: 12))
                        }
                        .padding(.vertical, 4)
                    }
                    .buttonStyle(.plain)
                    .listRowBackground(Theme.panel)
                }
            }

            Section("Aktionen") {
                Button {
                    app.startDaily()
                } label: { row("Tagesmix starten", "10 gemischte Fragen, +20 XP Bonus", "sparkles") }
                .buttonStyle(.plain).listRowBackground(Theme.panel)
                Button {
                    app.go(.learn, .bossSetup)
                } label: { row("Boss-Kampf", "10 schwere Aufgaben, 3 Herzen, 15:00", "flame") }
                .buttonStyle(.plain).listRowBackground(Theme.panel)
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
        .background(Theme.bg)
        .navigationTitle("Mehr")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func row(_ t: String, _ s: String, _ icon: String) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon).foregroundStyle(Theme.go).frame(width: 22)
            VStack(alignment: .leading, spacing: 1) {
                Text(t).font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                Text(s).font(.ui(11)).foregroundStyle(Theme.mute)
            }
        }
    }
}

// MARK: - Server & Sync (Mehr → Server)

struct ServerView: View {
    @Environment(AppState.self) private var app
    @State private var url = ""
    @State private var health: [String: Any]? = nil
    @State private var checking = false
    @State private var msg = ""

    var body: some View {
        Form {
            Section("API-Server") {
                TextField("Basis-URL", text: $url)
                    .font(.mono(13)).foregroundStyle(Theme.ink)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .onSubmit { save() }
                Text("Standard: http://100.69.66.54:8770 (Tailnet). Lokal zum Testen: http://127.0.0.1:8780. Die Adresse wird lokal gespeichert und beim nächsten Start genutzt.")
                    .font(.ui(11.5)).foregroundStyle(Theme.mute)
                Button("Übernehmen & Verbindung testen") { save(); check() }.btn(.primary)
                Button(checking ? "teste …" : "Verbindung testen") { check() }.btn()
            }

            Section("Verbindung") {
                if let h = health {
                    row("Status", "OK · API v\(h["api"] ?? "?")")
                    row("Uptime", "\(h["uptime_s"] ?? "?") s")
                    if let ai = h["ai"] as? [String: Any] {
                        row("KI", (ai["ok"] as? Bool ?? false) ? "aktiv (\(ai["model"] ?? ""))" : "nicht konfiguriert (503)")
                    }
                    if let c = h["counts"] as? [String: Any] {
                        row("Inhalte", "\(c["subjects"] ?? 8) Fächer · \(c["units"] ?? 89) Einheiten · \(c["questions"] ?? 678) Fragen · \(c["cards"] ?? 574) Karten · \(c["clozes"] ?? 392) Lückentexte · \(c["decks"] ?? 158) PDFs · \(c["visuals"] ?? 19) Visuals")
                    }
                    row("Serverzeit", (h["time"] as? String ?? "").replacingOccurrences(of: "T", with: " ").prefix(19).description)
                } else {
                    Text("Noch nicht getestet.").font(.ui(12.5)).foregroundStyle(Theme.mute)
                }
                if !msg.isEmpty { Text(msg).font(.ui(12)).foregroundStyle(Theme.warn) }
            }

            Section("Fortschritt-Sync") {
                row("XP gesamt", "\(Int(app.sNum("xp")))")
                row("Status", app.syncStatus.isEmpty ? "unbekannt" : app.syncStatus)
                Button("Jetzt synchronisieren") { Task { await app.syncNow() } }.btn(.primary)
                Button("Vom Server laden (überschreibt lokal nur per Merge)") {
                    Task { await app.pullOnly() }
                }.btn()
                Text("Der Fortschritt wird mit der Web-App geteilt (gleicher Server-State). Konflikte (412) werden automatisch gemergt. Reine Lesezugriffe ändern nichts am Server.")
                    .font(.ui(11.5)).foregroundStyle(Theme.mute)
            }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.bg)
        .navigationTitle("Server & Sync")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            url = app.api.baseString
            check()
        }
    }

    private func row(_ k: String, _ v: String) -> some View {
        HStack {
            Text(k).font(.ui(13)).foregroundStyle(Theme.mute)
            Spacer()
            Text(v).font(.mono(11)).foregroundStyle(Theme.ink).multilineTextAlignment(.trailing)
        }
        .listRowBackground(Theme.panel)
    }

    private func save() {
        let u = url.trimmingCharacters(in: .whitespaces)
        guard u.hasPrefix("http") else { msg = "URL muss mit http:// oder https:// beginnen"; return }
        app.api.baseString = u
        UserDefaults.standard.set(u, forKey: "lernarena:baseURL")
        msg = "Gespeichert: \(u)"
    }

    private func check() {
        checking = true; health = nil; msg = ""
        Task {
            do {
                // freie JSON-Antwort, daher roh via getJSON:
                let r = try await app.api.get("/api/v1/health", useEtag: false)
                health = r
                msg = "Verbunden mit \(app.api.baseString)"
            } catch {
                msg = "Nicht erreichbar: \(error.localizedDescription)"
            }
            checking = false
        }
    }
}