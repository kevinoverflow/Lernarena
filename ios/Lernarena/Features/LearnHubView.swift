import SwiftUI

/// Hub-Screen des Tabs „Lernen": alle Lern-Werkzeuge an einer Stelle, statt über Tabs verteilt.
struct LearnHubView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        List {
            Section("Weiterlernen") {
                hubRow("Training starten", "\(app.srDue("ALL").count) fällige Wiederholungen · alle Fächer", "dumbbell.fill", .trainSetup)
                hubRow("Karten üben", "\(app.dueCardCount()) Karten fällig", "rectangle.stack.fill", .cardsSetup)
                hubRow("Klausur-Simulation", "Timer, Punkte, Notenschlüssel", "doc.text.magnifyingglass", .klausurSetup)
                hubRow("Boss-Kampf", "10 schwere Aufgaben, 3 Herzen", "flame.fill", .bossSetup)
            }

            Section("Stoff") {
                hubRow("Lesen & Aufdecken", "\(app.subjects.count) Fächer · Einheiten mit Kernpunkten", "book.fill", .stoffList, setup: { app.ui.stoffMode = "lesen"; app.ui.readUnit = nil })
                hubRow("Lückentext", "\(app.sDict("clozesDone").count) gelöst", "text.badge.checkmark", .cloze, setup: { app.ui.stoffMode = "cloze" })
                hubRow("Glossar & Begriffe", "\(app.sDict("glossaryKnown").count) gewusst", "character.book.closed", .glossary, setup: { app.ui.stoffMode = "glossar" })
                hubRow("Spickzettel", "pro Fach auf einen Blick", "doc.text", .sheet(subject: app.ui.stoffSub))
                hubRow("Vorlesungsfolien & Skripte", "\(app.deckById.count) Dokumente", "doc.on.doc", .folienList)
                hubRow("Visuals", "\(app.visuals.count) interaktive Modelle", "slider.horizontal.3", .visualsList)
                hubRow("KI-Tutor", "freier Chat zum Stoff, mit Formeln", "bubble.left.and.bubble.right", .tutor)
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
        .background(Theme.bg)
        .navigationTitle("Lernen")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { app.searchSheet = true } label: { Image(systemName: "magnifyingglass") }
            }
        }
    }

    private func hubRow(_ title: String, _ sub: String, _ icon: String, _ route: Route, setup: (() -> Void)? = nil) -> some View {
        Button {
            setup?()
            app.go(.learn, route)
        } label: {
            HStack(spacing: 12) {
                Image(systemName: icon).foregroundStyle(Theme.go).frame(width: 22)
                VStack(alignment: .leading, spacing: 1) {
                    Text(title).font(.ui(14, .semibold)).foregroundStyle(Theme.ink)
                    Text(sub).font(.ui(11)).foregroundStyle(Theme.mute)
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