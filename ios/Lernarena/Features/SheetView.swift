import SwiftUI

/// Spickzettel (Sheet.jsx): clientseitig aus den Fachdaten gebautes Markdown+TeX-Dokument,
/// als WKWebView gerendert (theme reading), mit Teilen-Funktion.
struct SheetView: View {
    @Environment(AppState.self) private var app
    let subject: String

    var body: some View {
        Group {
            if let s = app.byId[subject] {
                ScrollView {
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Button("← Zurück") { app.go(.learn, .stoffList) }.btn(small: true)
                            Spacer()
                            Text("Spickzettel \(s.short) · Stand \(fmtD(today()))")
                                .font(.mono(10)).foregroundStyle(Theme.mute).textCase(.uppercase)
                            ShareLink(item: shareText(s)) {
                                Label("Teilen", systemImage: "square.and.arrow.up")
                                    .font(.mono(10, .medium)).textCase(.uppercase).tracking(1)
                            }
                            .btn(.primary, small: true)
                        }
                        MdDocView(md: buildMd(s), theme: "reading", fontSize: 16, base: app.api.base, transparent: false)
                    }
                    .padding(.horizontal, 12).padding(.bottom, 40)
                }
                .background(Theme.bg)
                .navigationTitle("Spickzettel \(s.short))")
        .navigationBarTitleDisplayMode(.inline)
                .navigationBarTitleDisplayMode(.inline)
            } else {
                EmptyBox(title: "Fach nicht gefunden", sub: subject)
            }
        }
    }

    /// Baut das Spickzettel-Markdown wie Sheet.jsx (Kopf, Hilfsmittel, Stolpersteine, Klausurfallen, Kernpunkte, Formeln, Glossar, Simulationen).
    private func buildMd(_ s: Subject) -> String {
        let cfg = app.examCfg(s)
        let rd = app.readiness(s)
        var out = ""
        out += "# \(s.name)\n\n"
        out += "**Spickzettel · Stand \(fmtD(today())) · \(rd.pct)% Prüfungsreife**\n\n"
        out += "> **Klausur:** \(fmtD(s.exam_date)) · \(cfg.min) Min · \(cfg.pts) P\n\n"
        if let aids = s.exam?.aids, !aids.isEmpty {
            out += "**Hilfsmittel:** \(aids)\n\n"
        }
        if let risks = s.risks, !risks.isEmpty {
            out += "**Stolpersteine:**\n\n"
            for r in risks { out += "- \(r)\n" }
            out += "\n"
        }
        var rl: [(u: Int, r: String)] = []
        for (i, u) in s.units.enumerated() { for r in u.risks ?? [] { rl.append((i + 1, r)) } }
        if !rl.isEmpty {
            out += "**Klausurfallen je Einheit (\(rl.count)):**\n\n"
            for x in rl { out += "- \(x.r) [E\(x.u)]\n" }
            out += "\n"
        }
        var allNug: [(u: Int, t: String, x: String)] = []
        for (i, u) in s.units.enumerated() { for n in u.nuggets ?? [] { allNug.append((i + 1, n.title, n.text)) } }
        out += "## Kernpunkte (\(allNug.count))\n\n"
        for n in allNug { out += "\(n.u). **\(n.t):** \(n.x) [E\(n.u)]\n\n" }

        var formulas: [(t: String, m: [String])] = []
        for u in s.units {
            for n in u.nuggets ?? [] {
                let ms = n.text.matches(#"\$\$[\s\S]*?\$\$|\$[^$\n]*\$"#)
                if !ms.isEmpty { formulas.append((n.title, Array(ms.prefix(2)))) }
            }
        }
        if !formulas.isEmpty {
            out += "## Formeln & Merksätze mit Math (\(formulas.count))\n\n"
            for f in formulas {
                out += "**\(f.t)** — \(f.m.joined(separator: " "))\n\n"
            }
        }
        let gloss = Array(s.glossary.prefix(60))
        out += "## Glossar (\(gloss.count) von \(s.glossary.count) Begriffen)\n\n"
        for g in gloss { out += "- **\(g.t)** – \(g.d)\n" }
        out += "\n"

        let exs = (app.state["exams"] as? [[String: Any]] ?? []).filter { ($0["subject"] as? String) == s.id }
        if !exs.isEmpty {
            out += "## Deine Simulationen\n\n"
            for e in exs.prefix(5) {
                out += "- \(fmtD(e["date"] as? String ?? ""))\(e["gen"] as? Bool == true ? " 🤖" : ""): \(e["pts"] ?? 0)/\(e["total"] ?? 0) P (\(e["pct"] ?? 0)%) · Note \(e["note"] ?? "")\n"
            }
            out += "\n"
        }
        out += "---\n\n*Quelle: eigene Lernunterlagen (Foliensatz/Übungen) · Lernarena · Einheitennummern in [E…]*\n"
        return out
    }

    private func shareText(_ s: Subject) -> String { buildMd(s) }
}