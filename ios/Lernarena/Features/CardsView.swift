import SwiftUI

// MARK: - Karten-Tab

struct CardsRootView: View {
    var body: some View { CardsSetupView() }
}

/// Karten-Setup (Cards.jsx).
struct CardsSetupView: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                SubjectChips(current: app.ui.cardSubject) { app.ui.cardSubject = $0 }
                let s = app.byId[app.ui.cardSubject] ?? app.subjects.first!
                let all = app.cardPool(s.id)
                let now = Date().timeIntervalSince1970 * 1000
                let cards = app.sDict("cards")
                let due = all.filter { c in
                    let st = cards[c.k] as? [String: Any]
                    return st == nil || ((st?["due"] as? NSNumber)?.doubleValue ?? 0) <= now
                }.count
                let byBox = [0, 1, 2, 3].map { b in all.filter { ((cards[$0.k] as? [String: Any])?["box"] as? NSNumber)?.intValue ?? 0 == b }.count }
                let nextIn = all.compactMap { c -> Double? in
                    guard let st = cards[c.k] as? [String: Any], let d = (st["due"] as? NSNumber)?.doubleValue, d > now else { return nil }
                    return d
                }.min().map { $0 - now }

                HStack {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(s.name).font(.ui(16, .semibold)).foregroundStyle(Color.subjectInk(s.color))
                        Text("\(all.count) Karten · fällig jetzt: \(due)").font(.ui(12.5)).foregroundStyle(Theme.mute)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 3) {
                        Text("Boxen: \(byBox.map { String($0) }.joined(separator: " / ")) (neu / 1 / 2 / 3)").font(.mono(10)).foregroundStyle(Theme.mute)
                        if due == 0, let ni = nextIn {
                            Text("nächste Wiederholung \(fmtWait(ni))").font(.mono(10)).foregroundStyle(Theme.dim)
                        }
                    }
                }
                .padding(14).panel().padding(.top, 12)

                HStack(spacing: 10) {
                    Button("Kartenrunde starten (10)") { app.startCards(10) }.btn(.primary)
                    .frame(maxWidth: .infinity)
                    Button("Alle fälligen") { app.startCards(min(40, max(10, due))) }.btn()
                }.padding(.top, 16)
            }
            .padding(.horizontal, 16).padding(.bottom, 40)
        }
        .background(Theme.bg)
        .navigationTitle("Karteikarten")
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// Laufende Kartenrunde (CardsRun.jsx) mit Flip.
struct CardsRunView: View {
    @Environment(AppState.self) private var app
    @State private var flipped = false

    var body: some View {
        Group {
            if let r = app.ui.cardsRun {
                if r.idx >= r.pool.count {
                    VStack(spacing: 14) {
                        Text("Kartenrunde fertig").font(.display(34))
                        HStack(spacing: 26) {
                            big("+\(r.xp)", "XP")
                            big("\(r.known)/\(r.pool.count)", "gewusst")
                        }
                        HStack(spacing: 10) {
                            Button("Neue Runde") { app.startCards(10) }.btn(.primary)
                    .frame(maxWidth: .infinity)
                            Button("Start") { app.ui.cardsRun = nil; app.navPaths[.learn] = []; app.tab = .home }.btn()
                        }
                    }
                    .padding(26).panel()
                    .padding(.horizontal, 16).padding(.top, 24)
                    .onAppear {
                        let got = app.checkBadges()
                        if !got.isEmpty { DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { app.showBadges(got) } }
                    }
                } else {
                    let c = r.pool[r.idx]
                    let s = app.byId[r.subject] ?? app.subjects.first!
                    let box = (app.sDict("cards")[c.k] as? [String: Any])?["box"] as? NSNumber
                    ScrollView {
                        VStack(alignment: .leading, spacing: 12) {
                            HStack {
                                Text("\(s.short) · Karte \(r.idx + 1)/\(r.pool.count)").font(.ui(12.5)).foregroundStyle(Theme.mute)
                                Spacer()
                                Text("Box \(box?.intValue ?? 0)").font(.mono(10)).foregroundStyle(Theme.dim).textCase(.uppercase)
                            }
                            Button {
                                withAnimation(.easeInOut(duration: 0.25)) { flipped = true }
                            } label: {
                                VStack(spacing: 0) {
                                    Text("FRAGE").font(.mono(9)).tracking(1.6).textCase(.uppercase).foregroundStyle(Theme.paperDim).padding(.bottom, 8)
                                    RichText(text: c.f, size: 20, color: Theme.paperInk)
                                    if flipped {
                                        Divider().foregroundStyle(Theme.paperRule).padding(.vertical, 14)
                                        Text("ANTWORT").font(.mono(9)).tracking(1.6).textCase(.uppercase).foregroundStyle(Theme.paperDim).padding(.bottom, 6)
                                        RichText(text: c.b, size: 17, color: Theme.paperInk)
                                    } else {
                                        Text("Klicken zum Umdrehen").font(.ui(12)).foregroundStyle(Theme.paperDim).padding(.top, 18)
                                    }
                                }
                                .frame(maxWidth: .infinity)
                                .padding(28)
                                .paperCard()
                                .frame(minHeight: 240)
                            }
                            .buttonStyle(.plain)

                            HStack(spacing: 10) {
                                if flipped {
                                    Button("Nochmal") { onAgain(c) }.btn(.bad)
                                    Button("Gewusst (+5 XP)") { onKnown(c) }.btn(.ok)
                                } else {
                                    Button("Umdrehen") { withAnimation { flipped = true } }.btn(.primary)
                    .frame(maxWidth: .infinity)
                                }
                            }
                        }
                        .padding(.horizontal, 16).padding(.bottom, 40)
                    }
                    .background(Theme.bg)
                    .onChange(of: r.idx) { _, _ in withAnimation { flipped = false } }
                }
            } else {
                EmptyBox(title: "Keine Runde aktiv", sub: "Starte eine Kartenrunde im Karten-Tab.")
            }
        }
        .background(Theme.bg)
        .navigationTitle("Kartenrunde")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func big(_ v: String, _ label: String) -> some View {
        VStack(spacing: 2) {
            Text(v).font(.display(38)).foregroundStyle(Theme.go)
            Text(label).font(.mono(9)).textCase(.uppercase).tracking(1.2).foregroundStyle(Theme.mute)
        }
    }

    private func onKnown(_ c: Card) {
        var st = (app.sDict("cards")[c.k] as? [String: Any]) ?? ["box": 0, "due": 0]
        let box = min(3, ((st["box"] as? NSNumber)?.intValue ?? 0) + 1)
        st["box"] = box
        st["due"] = Date().timeIntervalSince1970 * 1000 + Double([0, 1, 3, 7][box]) * 86_400_000
        app.setSub("cards", c.k, st)
        app.bump("cardsKnown", 1)
        if let r = app.ui.cardsRun { r.known += 1; r.xp += 5; r.idx += 1 }
        app.addXp(5)
        app.logDay("cards", 1)
        app.questProgress("cards", 1)
        Feedback.success()
    }

    private func onAgain(_ c: Card) {
        var st = (app.sDict("cards")[c.k] as? [String: Any]) ?? ["box": 0, "due": 0]
        st["box"] = 0
        st["due"] = Date().timeIntervalSince1970 * 1000 + 10 * 60_000
        app.setSub("cards", c.k, st)
        if let r = app.ui.cardsRun { r.idx += 1 }
        Feedback.error()
    }
}