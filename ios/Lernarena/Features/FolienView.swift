import SwiftUI

// MARK: - Folien: Liste + Viewer (Folien.jsx)

struct FolienListView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SubjectChips(current: app.ui.folSub) { app.ui.folSub = $0 }
                let arr = app.decksBySubject[app.ui.folSub] ?? []
                let kinds = Array(Set(arr.map { $0.kind ?? "" })).sorted()
                Text("\(arr.count) Dokumente · \(arr.reduce(0) { $0 + $1.pages }) Seiten. Blättern mit ← →, Zoom, Suche im Folientext, „KI erklärt Folie“.")
                    .font(.ui(12)).foregroundStyle(Theme.mute).padding(.top, 8).padding(.bottom, 4)
                ForEach(kinds, id: \.self) { k in
                    SectionHeader(title: k)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 220), spacing: 10)], spacing: 10) {
                        ForEach(arr.filter { ($0.kind ?? "") == k }) { d in
                            TapPanel {
                                app.ui.folDeck = d.id
                                app.go(.more, .folienViewer(deck: d.id, page: 1))
                            } content: {
                                Text(d.title).font(.ui(13.5, .semibold)).foregroundStyle(Theme.ink).lineLimit(2)
                                Text("\(d.pages) S.\(d.textpages != nil && d.textpages! < d.pages ? " · \(d.textpages!) mit Text" : "")")
                                    .font(.ui(11.5)).foregroundStyle(Theme.mute)
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Vorlesungsfolien & Skripte")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct FolienViewerView: View {
    @Environment(AppState.self) private var app
    let deckId: String
    var startPage: Int
    @State private var page: Int = 1
    @State private var dpi = 110
    @State private var note = ""
    @State private var q = ""
    @State private var searchQ = ""
    @State private var aiState: (busy: Bool, text: String?, err: String?) = (false, nil, nil)
    @State private var hits: [(p: Int, snip: String)] = []
    @State private var searching = false
    @State private var deckPages: [SlidePage]? = nil
    @State private var zoom: CGFloat = 1.0

    private var deck: Deck { app.deckById[deckId] ?? Deck(id: deckId, subject: nil, title: deckId, kind: nil, pages: 1, path: nil, textpages: nil) }
    private var subject: Subject? { deck.subject.flatMap { app.byId[$0] } }
    private var noteKey: String { "\(deckId)#\(page)" }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 8) {
                    Button("←" ) { go(page - 1) }.btn(small: true).disabled(page <= 1)
                    TextField("Seite", value: $page, format: .number)
                        .font(.mono(12)).foregroundStyle(Theme.ink)
                        .frame(width: 56)
                        .padding(6)
                        .background(Theme.panel)
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Theme.line))
                        .onSubmit { go(page) }
                    Text("/ \(deck.pages)").font(.mono(11)).foregroundStyle(Theme.mute)
                    Button("→") { go(page + 1) }.btn(small: true).disabled(page >= deck.pages)
                    Picker("Auflösung", selection: $dpi) {
                        Text("klein").tag(90); Text("normal").tag(110); Text("groß").tag(140)
                    }
                    .pickerStyle(.segmented).frame(width: 170)
                    Spacer()
                    Button("−") { zoom = max(0.5, zoom - 0.25) }.btn(small: true)
                    Text("\(Int(zoom * 100))%").font(.mono(10)).foregroundStyle(Theme.mute)
                    Button("+") { zoom = min(2.5, zoom + 0.25) }.btn(small: true)
                }

                // Folienbild
                ScrollView([.horizontal, .vertical], showsIndicators: true) {
                    AsyncImage(url: app.api.url("/api/v1/slides/\(deckId)/pages/\(page)/image?dpi=\(dpi)")) { img in
                        img.resizable().scaledToFit().frame(width: 390 * zoom - 32)
                    } placeholder: {
                        VStack { ProgressView().tint(Theme.go); Text("Folie lädt …").font(.mono(10)).foregroundStyle(Theme.mute) }
                            .frame(height: 300)
                    }
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 6))
                }
                .frame(maxHeight: 560)
                .padding(8)
                .panel()

                // KI zur Folie
                VStack(alignment: .leading, spacing: 8) {
                    Button("KI erklärt diese Folie") { askAI("") }.btn(.primary, small: true)
                        .disabled(aiState.busy)
                    HStack(spacing: 6) {
                        TextField("Frage zu dieser Folie …", text: $q)
                            .font(.ui(13)).foregroundStyle(Theme.ink)
                            .padding(8)
                            .background(Theme.panel2)
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Theme.line))
                            .onSubmit { askAI(q) }
                        Button("→") { askAI(q) }.btn(small: true).disabled(q.trimmingCharacters(in: .whitespaces).isEmpty || aiState.busy)
                    }
                    if aiState.busy { Text("KI denkt …").font(.ui(12)).foregroundStyle(Theme.mute) }
                    if let t = aiState.text { MdDocView(md: t, theme: "dark", fontSize: 14, base: app.api.base) }
                    if let e = aiState.err { Text("KI-Fehler: \(e)").font(.ui(12)).foregroundStyle(Theme.bad) }
                }
                .padding(12).panel()

                // Notiz + Suche im Dokument
                VStack(alignment: .leading, spacing: 8) {
                    Text("Eigene Notiz zu dieser Folie (gespeichert in deinen Fortschritt):").font(.ui(11)).foregroundStyle(Theme.dim).textCase(.uppercase).tracking(0.8)
                    TextEditor(text: $note)
                        .font(.ui(14)).foregroundStyle(Theme.ink)
                        .frame(minHeight: 90)
                        .padding(8)
                        .background(Theme.panel2)
                        .clipShape(RoundedRectangle(cornerRadius: 8))
                        .onChange(of: note) { _, v in
                            if v != (app.sDict("notes")[noteKey] as? String ?? "") {
                                app.setSub("notes", noteKey, v)
                            }
                        }
                    HStack(spacing: 6) {
                        TextField("In diesem Dokument suchen …", text: $searchQ)
                            .font(.ui(13)).foregroundStyle(Theme.ink)
                            .padding(8)
                            .background(Theme.panel2)
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Theme.line))
                            .onSubmit { doSearch() }
                        Button("Suchen") { doSearch() }.btn(small: true).disabled(searching)
                    }
                    if searching { Text("suche …").font(.ui(12)).foregroundStyle(Theme.mute) }
                    ForEach(hits.prefix(20), id: \.p) { h in
                        Button {
                            go(h.p)
                        } label: {
                            HStack(alignment: .top, spacing: 6) {
                                Text("S. \(h.p)").font(.mono(11, .bold)).foregroundStyle(Theme.go)
                                Text(h.snip).font(.ui(12)).foregroundStyle(Theme.mute).lineLimit(2)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.vertical, 5)
                            .overlay(Divider().foregroundStyle(Theme.line), alignment: .bottom)
                        }
                        .buttonStyle(.plain)
                    }
                    if !hits.isEmpty { Text("Seite x/y – tippen zum Springen").font(.ui(10)).foregroundStyle(Theme.dim) }
                }
                .padding(12).panel()
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle(deck.title)
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            page = min(max(1, startPage), deck.pages)
            note = app.sDict("notes")[noteKey] as? String ?? ""
            loadPages()
        }
        .onChange(of: page) { _, _ in
            note = app.sDict("notes")[noteKey] as? String ?? ""
            aiState = (false, nil, nil); hits = []; searchQ = ""
        }
    }

    private func go(_ p: Int) { page = min(deck.pages, max(1, p)) }

    private func loadPages() {
        Task {
            struct R: Codable { var pages: [SlidePage]? }
            if let r = try? await app.api.getDecodable("/api/v1/slides/\(deckId)", as: R.self, useEtag: true) {
                deckPages = r.pages
            }
        }
    }

    private func askAI(_ question: String) {
        aiState = (true, nil, nil)
        let curPage = page
        Task {
            do {
                let r = try await app.api.aiRaw("slide", ["id": deckId, "page": curPage, "question": question])
                if let err = r["error"] as? String { throw APIError.http(502, err) }
                if page == curPage { aiState = (false, r["text"] as? String, nil) }
            } catch {
                if page == curPage { aiState = (false, nil, error.localizedDescription) }
            }
        }
    }

    private func doSearch() {
        let qq = searchQ.trimmingCharacters(in: .whitespaces).lowercased()
        guard !qq.isEmpty else { hits = []; return }
        searching = true
        Task {
            if deckPages == nil { loadPages(); try? await Task.sleep(nanoseconds: 300_000_000) }
            var out: [(Int, String)] = []
            for (i, sp) in (deckPages ?? []).enumerated() {
                let t = sp.text ?? ""
                if let r = t.lowercased().range(of: qq) {
                    let lo = t.lowercased().index(r.lowerBound, offsetBy: -60, limitedBy: t.lowercased().startIndex) ?? t.lowercased().startIndex
                    let hi = t.lowercased().index(r.upperBound, offsetBy: 90, limitedBy: t.lowercased().endIndex) ?? t.lowercased().endIndex
                    out.append((i + 1, String(t[lo..<hi]).replacingOccurrences(of: "\n", with: " ").replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)))
                }
            }
            hits = out
            searching = false
        }
    }
}