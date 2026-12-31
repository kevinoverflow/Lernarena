import SwiftUI

// MARK: - Visuals (Visuals.jsx): Liste gruppiert nach Fach + Detail als WKWebView

struct VisualsListView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("Regler schieben, Kurven wandern sehen, Prinzip verstehen. Jedes Modell ist mit der passenden Einheit verlinkt.")
                    .font(.ui(12.5)).foregroundStyle(Theme.mute).padding(.bottom, 4)
                ForEach(app.subjects.sorted { $0.exam_date < $1.exam_date }) { s in
                    let arr = app.visuals.filter { $0.sub == s.id }
                    if !arr.isEmpty {
                        SectionHeader(title: s.short).foregroundStyle(Color.subjectInk(s.color))
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 300), spacing: 10)], spacing: 10) {
                            ForEach(arr) { v in
                                TapPanel {
                                    app.go(.more, .visualDetail(id: v.id))
                                } content: {
                                    Text(v.title).font(.ui(14.5, .bold)).foregroundStyle(Theme.ink)
                                    Text(String(v.blurb.prefix(170)) + "…").font(.ui(12)).foregroundStyle(Theme.mute).lineLimit(3)
                                }
                            }
                        }
                    }
                }
                Text("Konzeptkarte (Mindmap) für jede Einheit: Stoff → Lesen → „Konzeptkarte“ – der Stoff als Mindmap mit klickbaren Kernpunkten.")
                    .font(.ui(12.5)).foregroundStyle(Theme.mute)
                    .padding(14).panel().padding(.top, 14)
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Visuals")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct VisualDetailView: View {
    @Environment(AppState.self) private var app
    let visualId: String
    var body: some View {
        Group {
            if let v = app.visuals.first(where: { $0.id == visualId }) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            let s = app.byId[v.sub]
                            VStack(alignment: .leading, spacing: 4) {
                                Text(v.title).font(.display(26)).foregroundStyle(Theme.ink)
                                Text(v.blurb).font(.ui(12.5)).foregroundStyle(Theme.mute)
                            }
                            Spacer()
                            if let s { Text(s.short).font(.mono(11, .bold)).foregroundStyle(Color.subjectInk(s.color)).pillStyle(Color.subjectInk(s.color)) }
                        }
                        .padding(16)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(alignment: .leading) { Color(hex: app.byId[v.sub]?.color ?? "#888").frame(width: 4) }
                        .panel()

                        // tex-Formeln über Server-Render (KaTeX)
                        if let tex = v.tex, !tex.isEmpty {
                            let md = tex.split(separator: "|||").map { "$$\($0.trimmingCharacters(in: .whitespaces))$$" }.joined(separator: "\n\n")
                            MdDocView(md: md, theme: "dark", fontSize: 15, base: app.api.base)
                                .padding(12).panel()
                        }

                        // interaktives Widget (volle Interaktion in der WebView)
                        ServerDocView(path: "/api/v1/render/visual/\(v.id)", invert: true, fontSize: 14, base: app.api.base)
                            .padding(6).panel()

                        if let u = app.byId[v.sub]?.units.first(where: { u in (v.match ?? []).contains { m in u.title.lowercased().contains(m.lowercased()) } }) {
                            Button("Zur Einheit: \(String(u.title.prefix(60)))") {
                                app.ui.stoffSub = v.sub
                                app.go(.learn, .reader(subject: v.sub, unit: u.id))
                            }.btn(small: true)
                        }
                    }
                    .padding(.horizontal, 16).padding(.bottom, 40)
                }
                .background(Theme.bg)
                .navigationTitle(v.title)
                .navigationBarTitleDisplayMode(.inline)
            } else {
                EmptyBox(title: "Visual nicht gefunden", sub: visualId)
            }
        }
    }
}