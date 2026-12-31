import SwiftUI

// MARK: - Stoff-Tab

struct StoffRootView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        Group {
            switch app.ui.stoffMode {
            case "cloze": ClozeView()
            case "glossar": GlossaryView()
            default:
                if let ru = app.ui.readUnit, app.byId[app.ui.stoffSub]?.units.contains(where: { $0.id == ru }) == true {
                    ReaderView(subject: app.ui.stoffSub, unit: ru)
                } else {
                    StoffListView()
                }
            }
        }
    }
}

struct StoffModePicker: View {
    @Environment(AppState.self) private var app
    var body: some View {
        HStack(spacing: 8) {
            PickChip(title: "Lesen & Aufdecken", on: app.ui.stoffMode == "lesen", color: nil) {
                app.ui.stoffMode = "lesen"; app.ui.readUnit = nil
            }
            PickChip(title: "Lückentext", on: app.ui.stoffMode == "cloze", color: nil) {
                app.ui.stoffMode = "cloze"; app.ui.readUnit = nil
            }
            PickChip(title: "Glossar & Begriffe", on: app.ui.stoffMode == "glossar", color: nil) {
                app.ui.stoffMode = "glossar"; app.ui.readUnit = nil
            }
        }
    }
}

/// Einheitenliste (StoffList).
struct StoffListView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SubjectChips(current: app.ui.stoffSub) {
                    app.ui.stoffSub = $0; app.ui.readUnit = nil; app.ui.cloze = nil; app.ui.mc = nil
                }
                StoffModePicker().padding(.top, 10)
                let s = app.byId[app.ui.stoffSub] ?? app.subjects.first!
                let readCount = s.units.filter { app.sDict("read")[$0.id] != nil }.count
                HStack {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(s.name).font(.ui(16, .semibold)).foregroundStyle(Color.subjectInk(s.color))
                        Text("\(readCount)/\(s.units.count) Einheiten gelesen · \(s.glossary.count) Begriffe im Glossar · \(s.clozes.count) Lückentexte")
                            .font(.ui(12)).foregroundStyle(Theme.mute)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 6) {
                        Button("Nächste ungelesene Einheit") {
                            let n = s.units.first { app.sDict("read")[$0.id] == nil } ?? s.units[0]
                            app.ui.readUnit = n.id
                        }.btn(small: true)
                        Button("Spickzettel") { app.go(.learn, .sheet(subject: app.ui.stoffSub)) }.btn(small: true)
                    }
                }
                .padding(14).panel().padding(.top, 10)

                LazyVStack(spacing: 8) {
                    ForEach(Array(s.units.enumerated()), id: \.element.id) { i, u in
                        Button {
                            app.ui.readUnit = u.id
                        } label: {
                            HStack(spacing: 10) {
                                Text(String(format: "%02d", i + 1)).font(.ui(13)).foregroundStyle(Theme.dim).monospacedDigit()
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(u.title).font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                                    let stars = app.unitStars(u.id)
                                    Text("\(fmtH(u.hoursDouble)) h · \(u.nuggets?.count ?? 0) Kernpunkte · \(u.qs?.count ?? 0) Aufgaben" + (stars > 0 ? " · \(String(repeating: "★", count: stars))" : ""))
                                        .font(.ui(11.5)).foregroundStyle(Theme.mute)
                                }
                                Spacer()
                                Image(systemName: app.sDict("read")[u.id] != nil ? "checkmark.circle.fill" : "circle")
                                    .foregroundStyle(app.sDict("read")[u.id] != nil ? Theme.ok : Theme.dim)
                            }
                            .padding(.horizontal, 14).padding(.vertical, 10)
                            .panel()
                        }
                        .buttonStyle(.plain)
                    }
                }.padding(.top, 10)
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Stoff")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { app.searchSheet = true } label: { Image(systemName: "magnifyingglass") }
            }
        }
    }
}

// MARK: - Leser (Reader.jsx): Kernpunkte, Klausurfallen, Erklärung (WKWebView), Selbstkontrolle

struct ReaderView: View {
    @Environment(AppState.self) private var app
    let subject: String
    let unit: String
    @State private var nugOpen = Set<String>()
    @State private var rev = [false, false, false]

    private var s: Subject { app.byId[subject] ?? app.subjects.first! }
    private var u: Unit { s.units.first { $0.id == unit } ?? s.units[0] }
    private var read: Bool { app.sDict("read")[u.id] != nil }

        private func actBtn(_ title: String, icon: String, kind: BtnKind = .plain, disabled: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Image(systemName: icon).font(.system(size: 11))
                Text(title)
            }
            .frame(maxWidth: .infinity)
        }
        .btn(kind, small: true)
        .disabled(disabled)
    }

    private func linkRow(icon: String, text: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: icon).foregroundStyle(Theme.go).frame(width: 20)
                Text(text).font(.ui(13)).foregroundStyle(Theme.ink).lineLimit(2)
                Spacer()
                Image(systemName: "chevron.right").font(.system(size: 11)).foregroundStyle(Theme.dim)
            }
            .padding(.horizontal, 12).padding(.vertical, 10)
        }
        .buttonStyle(.plain)
    }

var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SubjectChips(current: app.ui.stoffSub) { id in
                    app.ui.stoffSub = id; app.ui.readUnit = nil; app.go(.learn, .stoffList)
                }
                StoffModePicker().padding(.top, 10)

                HStack(spacing: 8) {
                    Button("← Alle Einheiten") { app.ui.readUnit = nil }.btn(small: true)
                    Text("\(s.short) · Einheit \((s.units.firstIndex { $0.id == u.id } ?? 0) + 1)/\(s.units.count) · \(fmtH(u.hoursDouble)) h")
                        .font(.ui(12)).foregroundStyle(Theme.mute)
                    Spacer()
                    Button("Aa \(Int(app.ui.readScale * 100))%") {
                        let pct = app.ui.cycleRead()
                        app.toast("Lesegröße \(pct)%")
                    }.btn(small: true).accessibilityLabel("Lesegröße")
                    Button(read ? "Gelesen" : "+10 XP · als gelesen") { doRead() }
                        .btn(.ok, small: true).disabled(read)
                }.padding(.top, 10)

                // Titel + Ziele + Klausurfallen (Papierkarte)
                VStack(alignment: .leading, spacing: 8) {
                    Text(u.title).font(.display(34)).foregroundStyle(Theme.paperInk)
                    ForEach(u.goals ?? [], id: \.self) { g in
                        HStack(alignment: .top, spacing: 6) {
                            Text("•").foregroundStyle(Theme.go)
                            RichText(text: g, size: 13.5, color: Theme.paperInk)
                        }
                    }
                }
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(alignment: .leading) { Color(hex: s.color).frame(width: 4) }
                .paperCard()
                .padding(.top, 12)

                if let risks = u.risks, !risks.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Klausurfallen").font(.ui(14, .semibold)).foregroundStyle(Color(hex: "6b5310"))
                        ForEach(risks, id: \.self) { r in
                            HStack(alignment: .top, spacing: 6) {
                                Text("•").foregroundStyle(Color(hex: "b98a1f"))
                                RichText(text: r, size: 13, color: Color(hex: "5c4a00"))
                            }
                        }
                    }
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color(hex: "f3ead2"))
                    .overlay(alignment: .leading) { Color(hex: "b98a1f").frame(width: 3) }
                    .padding(.top, 8)
                }

                SectionHeader(title: "Kernpunkte – erst denken, dann aufdecken")
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 160), spacing: 10)], spacing: 10) {
                    ForEach(u.nuggets ?? [], id: \.title) { n in
                        Button {
                            if nugOpen.contains(n.title) { nugOpen.remove(n.title) } else { nugOpen.insert(n.title) }
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(n.title).font(.ui(13.5, .semibold)).foregroundStyle(Theme.ink)
                                if nugOpen.contains(n.title) {
                                    RichText(text: n.text, size: 13, color: Theme.mute)
                                } else {
                                    Text("klicken zum Aufdecken").font(.mono(9)).foregroundStyle(Theme.dim).textCase(.uppercase).tracking(1)
                                }
                            }
                            .padding(11)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .panel()
                            .overlay(RoundedRectangle(cornerRadius: 3).stroke(nugOpen.contains(n.title) ? Theme.go : .clear))
                        }
                        .buttonStyle(.plain)
                    }
                }
                HStack(spacing: 8) {
                    Button("Alle Kernpunkte aufdecken") { nugOpen = Set((u.nuggets ?? []).map { $0.title }) }.btn(small: true)
                    Spacer()
                    Toggle("Abschnitte einzeln aufdecken", isOn: Binding(
                        get: { app.ui.hideSecs },
                        set: { app.ui.hideSecs = $0 }))
                    .font(.ui(12)).foregroundStyle(Theme.mute)
                    .toggleStyle(.switch).tint(Theme.go)
                }.padding(.top, 8)

                SectionHeader(title: "Erklärung")
                ServerDocView(path: "/api/v1/render/unit/\(u.id)?theme=reading", fontSize: app.ui.readFontSize, base: app.api.base)
                    .padding(.top, 4)

                SectionHeader(title: "Selbstkontrolle")
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(Array((u.qs ?? []).prefix(3).enumerated()), id: \.element.id) { i, q in
                        VStack(alignment: .leading, spacing: 6) {
                            HStack(alignment: .top, spacing: 8) {
                                RichText(text: q.q, size: 14, color: Theme.ink)
                                Spacer()
                                Button("Antwort") {
                                    if i < rev.count { rev[i].toggle() }
                                }.btn(small: true)
                            }
                            if i < rev.count && rev[i] {
                                refLine(q.a)
                            }
                        }
                    }
                }
                .padding(14).panel()

                // Aktionen: Primär-CTA vollbreit, Sekundäraktionen als 2er-Grid mit Icons und vollen Labels
                let linkedVisuals = app.visuals.filter { v in v.sub == s.id && (v.match ?? []).contains { m in u.title.lowercased().contains(m.lowercased()) } }
                VStack(alignment: .leading, spacing: 10) {
                    Button("5 Fragen zu dieser Einheit üben") { app.startUnitQuiz(u.id) }
                        .btn(.primary).frame(maxWidth: .infinity)
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                        actBtn(read ? "Gelesen ✓" : "Als gelesen markieren (+10 XP)", icon: "checkmark.book.fill", kind: .ok, disabled: read) { doRead() }
                        actBtn("Konzeptkarte", icon: "point.3.filled.connected.trianglepath.dotted") { app.conceptMapSheet = true }
                        actBtn("Vorlesen", icon: "speaker.wave.2.fill") {
                            Speaker.shared.speak(u.title + ". " + (u.nuggets ?? []).map { "\($0.title): \($0.text)" }.joined(separator: " "))
                            app.toast("liest die Kernpunkte vor")
                        }
                        actBtn("Erklär's mir", icon: "bubble.left.and.bubble.right.fill") { app.feynmanSheet = true }
                    }
                    // Verlinkte Folien/Visuals als saubere Zeilen statt abgeschnittener Chips
                    if !(u.slides ?? []).isEmpty || !linkedVisuals.isEmpty {
                        VStack(spacing: 0) {
                            ForEach(u.slides ?? [], id: \.deck) { sl in
                                linkRow(icon: "doc.on.doc", text: "\(sl.title ?? "Vorlesung") · S. \(sl.page)") {
                                    app.ui.folSub = s.id
                                    app.go(.learn, .folienViewer(deck: sl.deck, page: sl.page))
                                }
                            }
                            ForEach(linkedVisuals, id: \.id) { v in
                                linkRow(icon: "slider.horizontal.3", text: v.title) { app.go(.learn, .visualDetail(id: v.id)) }
                            }
                        }
                        .panel()
                    }
                }.padding(.top, 12)
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle(u.title)
        .navigationBarTitleDisplayMode(.inline)
    }

    private func refLine(_ a: String) -> some View {
        HStack(alignment: .top, spacing: 0) {
            Color(hex: "235c3d").frame(width: 3)
            RichText(text: a, size: 14, color: Theme.ink).padding(10)
        }
        .background(Theme.panel2)
    }

    private func doRead() {
        if app.sDict("read")[u.id] != nil { app.toast("Schon als gelesen markiert."); return }
        app.setSub("read", u.id, 1)
        app.addXp(10)
        app.logDay("read", 1)
        app.questProgress("read", 1)
        app.toast("+10 XP · Einheit als gelesen markiert")
        Feedback.success()
    }
}

// MARK: - Lückentext (Cloze.jsx)

struct ClozeView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        Group {
            let s = app.byId[app.ui.stoffSub] ?? app.subjects.first!
            if s.clozes.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    SubjectChips(current: app.ui.stoffSub) { app.ui.stoffSub = $0 }
                    StoffModePicker()
                    Text("Für dieses Fach sind keine Lückentexte vorhanden – nutze Training oder Karten.").font(.ui(13.5)).foregroundStyle(Theme.mute)
                        .padding(14).panel()
                }.padding(.horizontal, 16)
            } else {
                ClozeRunner(subject: s)
            }
        }
        .background(Theme.bg)
        .navigationTitle("Lückentext")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct ClozeRunner: View {
    @Environment(AppState.self) private var app
    let subject: Subject
    @State private var vals: [String] = []
    @State private var res: [Bool]? = nil
    @State private var skipped = false
    @State private var itemId: String = ""

    private var c: ClozeState? { app.ui.cloze?.sid == subject.id ? app.ui.cloze : nil }
    private func item(_ c: ClozeState) -> Cloze {
        let i = c.order[min(c.i, c.order.count - 1)]
        return subject.clozes[i]
    }

    var body: some View {
        if let c = c {
            let it = item(c)
            ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SubjectChips(current: app.ui.stoffSub) { app.ui.stoffSub = $0; app.ui.cloze = nil }
                StoffModePicker().padding(.top, 10)
                HStack {
                    HStack(spacing: 6) {
                        Text("\(subject.short) · Lückentext \(min(c.i + 1, c.order.count))/\(c.order.count)").font(.ui(14, .semibold))
                        Text((it.d ?? "mittel").uppercased()).qtag(it.d ?? "mittel")
                    }
                    Spacer()
                    Text("In dieser Runde: \(c.ok)/\(c.total) richtig · +\(c.xp) XP").font(.mono(10)).foregroundStyle(Theme.mute)
                }
                .padding(12).panel().padding(.top, 10)

                VStack(alignment: .leading, spacing: 12) {
                    Text("Fülle die Lücken aus – Stichwort genügt, Groß/Klein egal.").font(.ui(12.5)).foregroundStyle(Theme.paperDim)
                    clozeText(it)
                    HStack(spacing: 8) {
                        Button("Prüfen") { check(it) }.btn(.primary).disabled(res != nil || skipped)
                        Button("Weiß nicht →") { skip() }.btn(.ghost).disabled(res != nil || skipped)
                    }
                    if let res {
                        let good = res.filter { $0 }.count
                        let all = good == res.count
                        let gain = gainFor(it, all: all, good: good)
                        fb("\(all ? "Richtig! " : good > 0 ? "\(good)/\(res.count) richtig. " : "Noch nicht. ")Lösung: \(it.a.joined(separator: " · "))\(gain > 0 ? " · +\(gain) XP" : "")",
                           ok: all, mid: good > 0 && !all)
                        Button("Weiter →") { nextItem() }.btn(.primary)
                    } else if skipped {
                        fb("Lösung: \(it.a.joined(separator: " · "))", ok: false, mid: false)
                        Button("Weiter →") { nextItem() }.btn(.primary)
                    }
                }
                .padding(18)
                .paperCard()
                .padding(.top, 12)

                Text("Lückentexte entstehen aus den Kernpunkten der Einheiten. Falsch beantwortete kommen später wieder.")
                    .font(.ui(11.5)).foregroundStyle(Theme.dim).padding(.top, 10)
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
            }
            .onChange(of: it.id) { _, nid in
                itemId = nid
                let parts = it.q.split(separator: "___", omittingEmptySubsequences: false)
                vals = Array(repeating: "", count: max(0, parts.count - 1))
                res = nil; skipped = false
            }
        } else {
            Color.clear.onAppear {
                let c = ClozeState()
                c.sid = subject.id
                c.order = Array(subject.clozes.indices).shuffled()
                app.ui.cloze = c
            }
        }
    }

    private func clozeText(_ it: Cloze) -> some View {
        let parts = it.q.split(separator: "___", omittingEmptySubsequences: false)
        let inputs = parts.count - 1
        return AnyView(
            FlowLayout(spacing: 4) {
                ForEach(Array(parts.enumerated()), id: \.offset) { i, p in
                    Group {
                        if !p.isEmpty { RichText(text: String(p), size: 16.5, color: Theme.paperInk) }
                        if i < inputs {
                            TextField("…", text: Binding(
                                get: { i < vals.count ? vals[i] : "" },
                                set: { if i < vals.count { vals[i] = $0 } }))
                            .font(.serif(16.5))
                            .foregroundStyle(res != nil ? (res?[i] == true ? Color(hex: "235c3d") : Color(hex: "a52a1e")) : Theme.paperInk)
                            .padding(.horizontal, 8).padding(.vertical, 3)
                            .frame(width: max(90, CGFloat((it.a[safe: i]?.count ?? 6) * 9)))
                            .background(res != nil ? (res?[i] == true ? Color(hex: "7fc396").opacity(0.15) : Color(hex: "ff8a7c").opacity(0.15)) : .clear)
                            .overlay(RoundedRectangle(cornerRadius: 2).stroke(res != nil ? (res?[i] == true ? Color(hex: "3c7a55") : Color(hex: "a52a1e")) : Theme.line2))
                            .disabled(res != nil || skipped)
                            .onSubmit { check(it) }
                        }
                    }
                }
            }
        )
    }

    private func check(_ it: Cloze) {
        if res != nil || skipped { return }
        let results = vals.enumerated().map { i, v in
            let a = it.a[safe: i] ?? ""
            let nv = normAns(v), na = normAns(a)
            return nv == na || (na.contains(nv) && nv.count >= 4)
        }
        let good = results.filter { $0 }.count
        let all = good == vals.count
        let gain: Int
        if all { gain = it.a.count > 1 ? 12 : 8 } else if good > 0 { gain = 4 } else { gain = 0 }
        if let c = app.ui.cloze {
            c.total += 1
            if all { c.ok += 1 }
            c.xp += gain
        }
        app.addXp(Double(gain))
        app.questProgress("cloze", 1)
        app.bump("clozesDone", 1)
        res = results
        Feedback.tap()
    }

    private func gainFor(_ it: Cloze, all: Bool, good: Int) -> Int {
        if all { return it.a.count > 1 ? 12 : 8 }
        return good > 0 ? 4 : 0
    }

    private func skip() {
        if res != nil || skipped { return }
        if let c = app.ui.cloze { c.total += 1 }
        app.mutate()
        skipped = true
    }

    private func nextItem() {
        if let c = app.ui.cloze { c.i += 1; if c.i >= c.order.count { c.i = 0 } }
        res = nil; skipped = false
    }

    private func fb(_ t: String, ok: Bool, mid: Bool) -> some View {
        Text(t).font(.ui(14))
            .foregroundStyle(ok ? Color(hex: "235c3d") : mid ? Color(hex: "8a6d1f") : Color(hex: "a52a1e"))
            .padding(10).frame(maxWidth: .infinity, alignment: .leading)
            .background((ok ? Color(hex: "7fc396") : mid ? Color(hex: "e2b25a") : Color(hex: "ff8a7c")).opacity(0.12))
            .overlay(RoundedRectangle(cornerRadius: 2).stroke((ok ? Color(hex: "3c7a55") : mid ? Color(hex: "b98a1f") : Color(hex: "a52a1e")).opacity(0.5)))
    }
}

extension Array { subscript(safe i: Int) -> Element? { i >= 0 && i < count ? self[i] : nil } }

// MARK: - Glossar + Begriff raten (MC)

struct GlossaryView: View {
    @Environment(AppState.self) private var app
    @State private var q = ""
    @State private var openTerms = Set<String>()

    var body: some View {
        Group {
            let s = app.byId[app.ui.stoffSub] ?? app.subjects.first!
            if let mc = app.ui.mc, mc.active, mc.sid == s.id {
                GlossarMCView(subject: s)
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        SubjectChips(current: app.ui.stoffSub) { app.ui.stoffSub = $0; app.ui.mc = MCState() }
                        StoffModePicker().padding(.top, 10)
                        let known = s.glossary.filter { app.sDict("glossaryKnown")[$0.t] != nil }.count
                        HStack {
                            VStack(alignment: .leading, spacing: 3) {
                                Text("\(s.short) · \(s.glossary.count) Begriffe · \(known) als bekannt markiert")
                                    .font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                            }
                            Spacer()
                            Button("Begriff raten (Multiple Choice)") {
                                let mc = MCState(); mc.active = true; mc.sid = app.ui.stoffSub
                                app.ui.mc = mc
                            }.btn(.primary, small: true)
                        }
                        .padding(12).panel().padding(.top, 10)

                        TextField("Begriff oder Definition suchen …", text: $q)
                            .font(.ui(15)).foregroundStyle(Theme.ink)
                            .padding(10)
                            .background(Theme.panel)
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Theme.line))
                            .padding(.top, 10)

                        let ql = q.trimmingCharacters(in: .whitespaces).lowercased()
                        let list = s.glossary.filter { g in
                            ql.isEmpty || g.t.lowercased().contains(ql) || g.d.lowercased().contains(ql)
                        }
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 300), spacing: 10)], spacing: 10) {
                            ForEach(Array(list.prefix(200)), id: \.idOrT) { g in
                                Button {
                                    let wasOpen = openTerms.contains(g.t)
                                    if !wasOpen && app.sDict("glossaryKnown")[g.t] == nil {
                                        app.setSub("glossaryKnown", g.t, 1)
                                        app.addXp(2)
                                    }
                                    if wasOpen { openTerms.remove(g.t) } else { openTerms.insert(g.t) }
                                } label: {
                                    VStack(alignment: .leading, spacing: 6) {
                                        HStack {
                                            Text(g.t).font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                                            Spacer()
                                            Image(systemName: app.sDict("glossaryKnown")[g.t] != nil ? "checkmark.circle.fill" : "circle")
                                                .foregroundStyle(app.sDict("glossaryKnown")[g.t] != nil ? Theme.ok : Theme.dim)
                                                .font(.system(size: 14))
                                        }
                                        if openTerms.contains(g.t) {
                                            RichText(text: g.d, size: 13, color: Theme.mute)
                                        }
                                    }
                                    .padding(12)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .panel()
                                }
                                .buttonStyle(.plain)
                            }
                        }.padding(.top, 10)
                    }
                    .padding(.horizontal, 16).padding(.bottom, 40)
                }
                .onAppear { q = app.ui.gQuery; app.ui.gQuery = "" }
            }
        }
        .background(Theme.bg)
        .navigationTitle("Glossar")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct GlossarMCView: View {
    @Environment(AppState.self) private var app
    let subject: Subject
    @State private var picked: String? = nil

    private var terms: [GlossaryEntry] { subject.glossary.filter { $0.d.count > 25 } }

    var body: some View {
        Group {
            if let mc = app.ui.mc, mc.i >= 5 {
                VStack(spacing: 14) {
                    Text("Begriffsrunde fertig").font(.display(32))
                    HStack(spacing: 26) {
                        big("\(mc.ok)/5", "richtig")
                        big("+\(mc.xp)", "XP")
                    }
                    HStack(spacing: 10) {
                        Button("Nochmal") {
                            let m = MCState(); m.active = true; m.sid = subject.id
                            app.ui.mc = m
                        }.btn(.primary)
                        Button("Zurück zum Glossar") { app.ui.mc = MCState() }.btn()
                    }
                }
                .padding(24).panel()
                .padding(.horizontal, 16).padding(.top, 24)
                .onAppear {
                    let got = app.checkBadges()
                    if !got.isEmpty { DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { app.showBadges(got) } }
                }
            } else if terms.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Für dieses Fach stehen keine passenden Begriffe bereit.").font(.ui(13.5)).foregroundStyle(Theme.mute).padding(14).panel()
                    Button("Zurück zum Glossar") { app.ui.mc = MCState() }.btn()
                }.padding(.horizontal, 16)
            } else {
                let mc = app.ui.mc
                if let mc, let Q = mc.q {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 0) {
                            HStack {
                                Text(subject.short).font(.ui(14, .semibold)).foregroundStyle(Color.subjectInk(subject.color))
                                Spacer()
                                Text("Begriff raten \(min(mc.i + 1, 5))/5 · \(mc.ok) richtig").font(.mono(10)).foregroundStyle(Theme.mute)
                            }
                            .padding(12).panel().padding(.top, 12)

                            VStack(alignment: .leading, spacing: 12) {
                                Text("Welcher Begriff passt zu dieser Beschreibung?").font(.ui(12.5)).foregroundStyle(Theme.paperDim)
                                RichText(text: Q.g.d, size: 16.5, color: Theme.paperInk)
                                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 8)], spacing: 8) {
                                    ForEach(Q.opts, id: \.t) { o in
                                        Button {
                                            if picked != nil { return }
                                            picked = o.t
                                            let isOk = o.t == Q.g.t
                                            var gain = 0
                                            if isOk { gain = 6; mc.ok += 1 }
                                            mc.xp += gain
                                            mc.i += 1
                                            app.addXp(Double(gain))
                                            Feedback.tap()
                                        } label: {
                                            Text(o.t).font(.ui(14))
                                                .frame(maxWidth: .infinity, alignment: .leading)
                                                .padding(10)
                                                .foregroundStyle(picked == nil ? Theme.ink : (o.t == Q.g.t ? Color(hex: "235c3d") : picked == o.t ? Color(hex: "a52a1e") : Theme.mute))
                                                .overlay(RoundedRectangle(cornerRadius: 3).stroke(
                                                    picked == nil ? Theme.line2 : (o.t == Q.g.t ? Color(hex: "3c7a55") : picked == o.t ? Color(hex: "a52a1e") : Theme.line)))
                                        }
                                        .buttonStyle(.plain).disabled(picked != nil)
                                    }
                                }
                                if let picked {
                                    let ok = picked == Q.g.t
                                    fb(ok ? "Richtig! +6 XP" : "Falsch – richtig wäre: \(Q.g.t)", ok: ok)
                                    Button("Weiter →") { mc.q = nil; self.picked = nil }.btn(.primary)
                                }
                            }
                            .padding(18).paperCard().padding(.top, 12)
                        }
                        .padding(.horizontal, 16).padding(.bottom, 40)
                    }
                } else {
                    Color.clear.onAppear {
                        if let mc = app.ui.mc, mc.q == nil {
                            let g = terms.randomElement()!
                            let others = terms.filter { $0.t != g.t }.shuffled().prefix(3)
                            mc.q = (g, ([g] + others).shuffled())
                            mc.answered = false
                            mc.qid += 1
                        }
                    }
                }
            }
        }
        .navigationTitle("Begriffe")
        .navigationBarTitleDisplayMode(.inline)
        .background(Theme.bg)
        .onAppear { picked = nil }
    }

    private func big(_ v: String, _ label: String) -> some View {
        VStack(spacing: 2) {
            Text(v).font(.display(38)).foregroundStyle(Theme.go)
            Text(label).font(.mono(9)).textCase(.uppercase).tracking(1.2).foregroundStyle(Theme.mute)
        }
    }
    private func fb(_ t: String, ok: Bool) -> some View {
        Text(t).font(.ui(14))
            .foregroundStyle(ok ? Color(hex: "235c3d") : Color(hex: "a52a1e"))
            .padding(10).frame(maxWidth: .infinity, alignment: .leading)
            .background((ok ? Color(hex: "7fc396") : Color(hex: "ff8a7c")).opacity(0.12))
            .overlay(RoundedRectangle(cornerRadius: 2).stroke(ok ? Color(hex: "3c7a55") : Color(hex: "a52a1e")))
    }
}