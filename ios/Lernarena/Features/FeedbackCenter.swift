import Observation
import PencilKit
import SwiftUI
import UIKit

// MARK: - Shake-Erkennung

extension Notification.Name {
    static let deviceDidShake = Notification.Name("LernarenaDeviceDidShake")
}

/// Leitet die Shake-Geste (bzw. Device › Shake im Simulator) an die App weiter.
extension UIWindow {
    open override func motionEnded(_ motion: UIEvent.EventSubtype, with event: UIEvent?) {
        super.motionEnded(motion, with: event)
        if motion == .motionShake {
            NotificationCenter.default.post(name: .deviceDidShake, object: self)
        }
    }
}

// MARK: - Modell

/// Ein gespeicherter Bug-Report: Ordner mit Screenshot, annotierter Kopie und Notiz.
struct BugItem: Identifiable, Codable, Hashable {
    enum Category: String, Codable, CaseIterable, Identifiable {
        case bug, idea, design, content
        var id: String { rawValue }
        var label: String {
            switch self {
            case .bug: "Bug"
            case .idea: "Idee"
            case .design: "Design"
            case .content: "Inhalt"
            }
        }
        var symbol: String {
            switch self {
            case .bug: "ladybug"
            case .idea: "lightbulb"
            case .design: "paintpalette"
            case .content: "text.book.closed"
            }
        }
    }

    var id: String
    var date: Date
    var category: Category
    var note: String
    var context: [String: String]

    var folder: URL { BugCenter.directory.appending(path: id, directoryHint: .isDirectory) }
    var annotatedURL: URL { folder.appending(path: "annotated.png") }
    var screenshotURL: URL { folder.appending(path: "screenshot.png") }
    var markdownURL: URL { folder.appending(path: "report.md") }
}

// MARK: - Zentrale (Capture, Editor, Ablage)

/// Macht beim Shake einen Screenshot, zeigt den Annotations-Editor über allem
/// und speichert Reports in Documents/BugReports (sichtbar in der Dateien-App).
@Observable
final class BugCenter {
    static var directory: URL {
        URL.documentsDirectory.appending(path: "BugReports", directoryHint: .isDirectory)
    }
    static let shakeEnabledKey = "lernarena.shakeBug"

    private(set) var items: [BugItem] = []
    /// Beschreibt, was gerade auf dem Bildschirm war; wird von der RootView gesetzt.
    @ObservationIgnored var contextProvider: () -> [String: String] = { [:] }
    @ObservationIgnored private var isPresenting = false
    @ObservationIgnored private var observer: NSObjectProtocol?

    init() {
        reload()
        observer = NotificationCenter.default.addObserver(forName: .deviceDidShake, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self, UserDefaults.standard.object(forKey: Self.shakeEnabledKey) as? Bool ?? true else { return }
                self.begin()
            }
        }
    }

    // MARK: Capture & Editor

    /// Screenshot vom Key-Window und Editor über der obersten View öffnen.
    func begin() {
        guard !isPresenting, let window = Self.keyWindow, let top = Self.topViewController(from: window.rootViewController) else { return }
        let screenshot = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
        }
        let context = contextProvider()
        isPresenting = true
        UINotificationFeedbackGenerator().notificationOccurred(.success)

        let editor = BugEditorView(screenshot: screenshot, context: context) { [weak self] in
            top.presentedViewController?.dismiss(animated: true)
            self?.isPresenting = false
        }
        .environment(self)
        let host = UIHostingController(rootView: editor)
        host.modalPresentationStyle = .fullScreen
        top.present(host, animated: true)
    }

    private static var keyWindow: UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first { $0.isKeyWindow }
    }

    private static func topViewController(from root: UIViewController?) -> UIViewController? {
        var top = root
        while let presented = top?.presentedViewController, !presented.isBeingDismissed { top = presented }
        return top
    }

    // MARK: Ablage

    func reload() {
        let folders = (try? FileManager.default.contentsOfDirectory(at: Self.directory, includingPropertiesForKeys: nil)) ?? []
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        items = folders.compactMap { folder in
            guard let data = try? Data(contentsOf: folder.appending(path: "report.json")) else { return nil }
            return try? decoder.decode(BugItem.self, from: data)
        }
        .sorted { $0.date > $1.date }
    }

    @discardableResult
    func save(screenshot: UIImage, annotated: UIImage, category: BugItem.Category, note: String,
              context: [String: String], date: Date = .now) throws -> BugItem {
        // Ganze Sekunden, damit das Item exakt dem report.json (ISO 8601) entspricht.
        let date = Date(timeIntervalSince1970: date.timeIntervalSince1970.rounded(.down))
        let stamp = Self.folderFormatter.string(from: date)
        let item = BugItem(id: "\(stamp)-\(category.rawValue)", date: date, category: category,
                           note: note.trimmingCharacters(in: .whitespacesAndNewlines), context: context)
        try FileManager.default.createDirectory(at: item.folder, withIntermediateDirectories: true)
        try screenshot.pngData()?.write(to: item.screenshotURL, options: .atomic)
        try annotated.pngData()?.write(to: item.annotatedURL, options: .atomic)

        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        encoder.dateEncodingStrategy = .iso8601
        try encoder.encode(item).write(to: item.folder.appending(path: "report.json"), options: .atomic)
        try Data(Self.markdown(for: item).utf8).write(to: item.markdownURL, options: .atomic)
        reload()
        return item
    }

    func delete(_ item: BugItem) {
        try? FileManager.default.removeItem(at: item.folder)
        reload()
    }

    /// Lesbare Zusammenfassung, die mit den Bildern reist (z. B. zum Einfügen in einen Chat).
    static func markdown(for item: BugItem) -> String {
        var lines = [
            "# Lernarena Bug-Report: \(item.category.rawValue)",
            "",
            "- Datum: \(ISO8601DateFormatter().string(from: item.date))",
            "- Screenshot: screenshot.png (annotiert: annotated.png)",
            "",
            "## Notiz",
            "",
            item.note.isEmpty ? "_(keine Notiz)_" : item.note,
            "",
            "## Kontext",
            "",
        ]
        lines += item.context.keys.sorted().map { "- \($0): \(item.context[$0] ?? "")" }
        return lines.joined(separator: "\n") + "\n"
    }

    private static let folderFormatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd_HHmmss"
        return f
    }()

    /// Fakten zu Gerät und Build, die beim Reproduzieren helfen.
    static func baseContext() -> [String: String] {
        let info = Bundle.main.infoDictionary ?? [:]
        let device = UIDevice.current
        var context = [
            "app.version": "\(info["CFBundleShortVersionString"] as? String ?? "?") (\(info["CFBundleVersion"] as? String ?? "?"))",
            "device.model": device.model,
            "device.system": "\(device.systemName) \(device.systemVersion)",
            "screen.size": keyWindow.map { "\(Int($0.bounds.width))×\(Int($0.bounds.height)) pt" } ?? "?",
            "appearance": UITraitCollection.current.userInterfaceStyle == .dark ? "dark" : "light",
            "text.size": UITraitCollection.current.preferredContentSizeCategory.rawValue,
        ]
        #if targetEnvironment(simulator)
        context["device.model"] = "Simulator (\(ProcessInfo.processInfo.environment["SIMULATOR_DEVICE_NAME"] ?? device.model))"
        #endif
        return context
    }
}

// MARK: - Editor (Screenshot annotieren + Notiz)

struct BugEditorView: View {
    let screenshot: UIImage
    let context: [String: String]
    var onClose: () -> Void

    @Environment(BugCenter.self) private var center

    private enum Tool: Hashable { case pen(Int), marker, eraser }
    private static let inks: [UIColor] = [.systemRed, .systemBlue, .black, .white]

    @State private var canvas = PKCanvasView()
    @State private var tool: Tool = .pen(0)
    @State private var category: BugItem.Category = .bug
    @State private var note = ""
    @State private var saved: BugItem?
    @State private var error: String?
    @FocusState private var noteFocused: Bool

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                if let saved {
                    savedView(saved)
                } else {
                    drawingArea
                    VStack(spacing: 12) {
                        toolbar
                        details
                    }
                    .contentShape(.rect)
                    // Wischen nach unten unter dem Screenshot blendet die Tastatur aus; die Zeichenfläche behält ihre Drags.
                    .simultaneousGesture(DragGesture(minimumDistance: 20).onEnded { drag in
                        if drag.translation.height > 30 && abs(drag.translation.width) < drag.translation.height { noteFocused = false }
                    })
                }
            }
            .padding(.horizontal, 16).padding(.bottom, 12)
            .background(Theme.bg)
            .navigationTitle("Bug-Report")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(saved == nil ? "Abbrechen" : "Fertig", action: onClose)
                }
                if saved == nil {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Sichern", action: save).fontWeight(.bold)
                    }
                }
            }
        }
        .onChange(of: tool, initial: true) { applyTool() }
    }

    // MARK: Zeichenfläche

    private var drawingArea: some View {
        Image(uiImage: screenshot)
            .resizable()
            .scaledToFit()
            .overlay {
                // Die Zeichenfläche arbeitet immer in Screenshot-Punkten und wird nur skaliert,
                // damit Striche trotz schrumpfendem Layout (z. B. Tastatur offen) auf dem Bild bleiben.
                GeometryReader { geo in
                    CanvasRepresentable(canvas: canvas)
                        .frame(width: screenshot.size.width, height: screenshot.size.height)
                        .scaleEffect(geo.size.width / max(screenshot.size.width, 1), anchor: .topLeading)
                }
            }
            .clipShape(.rect(cornerRadius: 3))
            .overlay(RoundedRectangle(cornerRadius: 3).strokeBorder(Theme.line2))
            .shadow(color: .black.opacity(0.4), radius: 8, y: 2)
            .frame(maxHeight: .infinity)
            .accessibilityLabel("Screenshot. Darauf zeichnen, um zu markieren, was gemeint ist.")
    }

    private var toolbar: some View {
        HStack(spacing: 10) {
            ForEach(Self.inks.indices, id: \.self) { i in
                Button { tool = .pen(i) } label: {
                    Circle().fill(Color(uiColor: Self.inks[i]))
                        .frame(width: 26, height: 26)
                        .overlay(Circle().strokeBorder(Theme.line2))
                        .padding(3)
                        .overlay(Circle().strokeBorder(tool == .pen(i) ? Theme.go : .clear, lineWidth: 2.5))
                }
                .accessibilityLabel("Stift \(["rot", "blau", "schwarz", "weiß"][i])")
            }
            toolButton("highlighter", label: "Marker", isOn: tool == .marker) { tool = .marker }
            toolButton("eraser", label: "Radierer", isOn: tool == .eraser) { tool = .eraser }
            Spacer(minLength: 0)
            toolButton("arrow.uturn.backward", label: "Rückgängig", isOn: false) { canvas.undoManager?.undo() }
            toolButton("trash", label: "Zeichnung löschen", isOn: false) { canvas.drawing = PKDrawing() }
        }
        .buttonStyle(.plain)
    }

    private func toolButton(_ symbol: String, label: String, isOn: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 17, weight: .semibold))
                .frame(width: 36, height: 36)
                .foregroundStyle(isOn ? .white : Theme.mute)
                .background(isOn ? Theme.go : Theme.panel, in: .circle)
                .overlay(Circle().strokeBorder(Theme.line))
        }
        .accessibilityLabel(label)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private func applyTool() {
        switch tool {
        case .pen(let i): canvas.tool = PKInkingTool(.pen, color: Self.inks[i], width: 5)
        case .marker: canvas.tool = PKInkingTool(.marker, color: UIColor.systemYellow.withAlphaComponent(0.5), width: 22)
        case .eraser: canvas.tool = PKEraserTool(.vector)
        }
    }

    // MARK: Details

    private var details: some View {
        VStack(spacing: 10) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(BugItem.Category.allCases) { c in
                        Button { category = c } label: {
                            Label(c.label, systemImage: c.symbol)
                                .font(.ui(13, .bold))
                                .padding(.horizontal, 11).frame(minHeight: 36)
                                .foregroundStyle(category == c ? .white : Theme.mute)
                                .background(category == c ? Theme.go : Theme.panel, in: .capsule)
                                .overlay(Capsule().strokeBorder(category == c ? Theme.go : Theme.line))
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(category == c ? .isSelected : [])
                    }
                }
            }
            TextField("Was ist passiert / was sollte sich ändern?", text: $note, axis: .vertical)
                .font(.ui(15))
                .lineLimit(2...5)
                .focused($noteFocused)
                .padding(12)
                .padding(.trailing, noteFocused ? 36 : 0)
                .panel()
                .overlay(alignment: .topTrailing) {
                    if noteFocused {
                        Button { noteFocused = false } label: {
                            Image(systemName: "keyboard.chevron.compact.down").font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(Theme.mute)
                                .frame(width: 44, height: 44)
                        }
                        .accessibilityLabel("Tastatur ausblenden")
                    }
                }
            if let error {
                Text(error).font(.ui(13)).foregroundStyle(Theme.bad)
            }
        }
    }

    // MARK: Sichern

    private func save() {
        noteFocused = false
        do {
            saved = try center.save(screenshot: screenshot, annotated: composite(), category: category, note: note, context: context)
        } catch {
            self.error = "Konnte nicht sichern: \(error.localizedDescription)"
        }
    }

    /// Screenshot mit eingebrannter Zeichnung in voller Auflösung.
    private func composite() -> UIImage {
        let size = screenshot.size
        guard !canvas.drawing.strokes.isEmpty else { return screenshot }
        let ink = canvas.drawing.image(from: CGRect(origin: .zero, size: size), scale: screenshot.scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = screenshot.scale
        return UIGraphicsImageRenderer(size: size, format: format).image { _ in
            screenshot.draw(in: CGRect(origin: .zero, size: size))
            ink.draw(in: CGRect(origin: .zero, size: size))
        }
    }

    private func savedView(_ item: BugItem) -> some View {
        VStack(spacing: 16) {
            if let image = UIImage(contentsOfFile: item.annotatedURL.path) {
                Image(uiImage: image).resizable().scaledToFit()
                    .clipShape(.rect(cornerRadius: 3))
                    .frame(maxHeight: .infinity)
            }
            Label("Gesichert · Dateien › BugReports", systemImage: "checkmark.circle.fill")
                .font(.ui(15, .bold)).foregroundStyle(Theme.ok)
            ShareLink(items: [item.annotatedURL, item.markdownURL]) {
                Label("Teilen", systemImage: "square.and.arrow.up")
            }
            .btn(.primary)
        }
    }
}

/// PKCanvasView für Fingerzeichnung auf transparentem Hintergrund.
private struct CanvasRepresentable: UIViewRepresentable {
    let canvas: PKCanvasView

    func makeUIView(context: Context) -> PKCanvasView {
        canvas.backgroundColor = .clear
        canvas.isOpaque = false
        canvas.drawingPolicy = .anyInput
        canvas.isScrollEnabled = false
        canvas.overrideUserInterfaceStyle = .light // Tintenfarben bleiben wie gewählt
        return canvas
    }

    func updateUIView(_ uiView: PKCanvasView, context: Context) {}
}

// MARK: - Liste

/// Gespeicherte Bug-Reports, neueste zuerst, mit Teilen und Löschen.
struct BugListView: View {
    @Environment(BugCenter.self) private var center
    @State private var shake = UserDefaults.standard.object(forKey: BugCenter.shakeEnabledKey) as? Bool ?? true

    var body: some View {
        List {
            Section {
                Toggle("Shake für Bug-Report", isOn: $shake)
                    .onChange(of: shake) { UserDefaults.standard.set($0, forKey: BugCenter.shakeEnabledKey) }
                    .font(.ui(14))
                Text("iPhone schütteln (Simulator: Device › Shake) – Screenshot, annotieren, Notiz, landet in Dateien › BugReports.")
                    .font(.ui(11.5)).foregroundStyle(Theme.mute)
            }

            if center.items.isEmpty {
                ContentUnavailableView("Noch keine Reports", systemImage: "iphone.gen3.radiowaves.left.and.right",
                                       description: Text("Schüttel das iPhone auf einem beliebigen Screen, um ihn zu melden."))
            }
            ForEach(center.items) { item in
                NavigationLink(value: Route.bugDetail(item.id)) {
                HStack(spacing: 12) {
                    if let image = UIImage(contentsOfFile: item.annotatedURL.path) {
                        Image(uiImage: image).resizable().scaledToFit()
                            .frame(width: 44, height: 80)
                            .clipShape(.rect(cornerRadius: 2))
                    }
                    VStack(alignment: .leading, spacing: 3) {
                        Label(item.category.label, systemImage: item.category.symbol).font(.ui(13, .bold))
                        Text(item.note.isEmpty ? "Keine Notiz" : item.note).font(.ui(12)).lineLimit(3)
                            .foregroundStyle(item.note.isEmpty ? Theme.dim : Theme.ink)
                        Text(item.date.formatted(date: .abbreviated, time: .shortened)).font(.ui(10.5)).foregroundStyle(Theme.dim)
                    }
                    Spacer(minLength: 0)
                    ShareLink(items: [item.annotatedURL, item.markdownURL]) {
                        Image(systemName: "square.and.arrow.up")
                    }
                    .buttonStyle(.borderless)
                    .accessibilityLabel("Report teilen")
                }
                .swipeActions {
                    Button("Löschen", role: .destructive) { center.delete(item) }
                }
                }
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
        .background(Theme.bg)
        .navigationTitle("Bug-Reports")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { center.begin() } label: { Image(systemName: "plus") }
                    .accessibilityLabel("Neuen Bug-Report erstellen")
            }
        }
        .onAppear { center.reload() }
    }
}

// MARK: - Report-Detail

/// Ein gespeicherter Report in voller Größe: annotiertes Bild, Notiz, Kontext, Teilen/Löschen.
struct BugDetailView: View {
    let id: String
    @Environment(BugCenter.self) private var center
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss

    private var item: BugItem? { center.items.first { $0.id == id } }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if let item, let image = UIImage(contentsOfFile: item.annotatedURL.path) {
                    Image(uiImage: image).resizable().scaledToFit()
                        .clipShape(.rect(cornerRadius: 3))
                        .overlay(RoundedRectangle(cornerRadius: 3).strokeBorder(Theme.line2))
                }
                if let item {
                    HStack(spacing: 8) {
                        Label(item.category.label, systemImage: item.category.symbol)
                            .font(.ui(12, .bold)).foregroundStyle(.white)
                            .padding(.horizontal, 10).frame(minHeight: 28)
                            .background(Theme.go, in: .capsule)
                        Text(item.date.formatted(date: .abbreviated, time: .shortened))
                            .font(.ui(11.5)).foregroundStyle(Theme.dim)
                        Spacer()
                    }
                    if !item.note.isEmpty {
                        Text(item.note).font(.ui(15)).foregroundStyle(Theme.ink)
                    }
                    if !item.context.isEmpty {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Kontext").secTitle()
                            ForEach(item.context.keys.sorted(), id: \.self) { k in
                                HStack {
                                    Text(k).font(.mono(10.5)).foregroundStyle(Theme.mute)
                                    Spacer()
                                    Text(item.context[k] ?? "").font(.mono(10.5)).foregroundStyle(Theme.ink)
                                }
                            }
                        }
                        .padding(12).panel()
                    }
                    HStack(spacing: 10) {
                        ShareLink(items: [item.annotatedURL, item.markdownURL]) {
                            Label("Teilen", systemImage: "square.and.arrow.up").btn(.primary)
                        }
                        Button(role: .destructive) {
                            center.delete(item)
                            dismiss()
                        } label: {
                            Label("Löschen", systemImage: "trash").btn(.ghost)
                        }
                    }
                } else {
                    ContentUnavailableView("Report nicht gefunden", systemImage: "ladybug")
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 30)
        }
        .background(Theme.bg)
        .navigationTitle("Bug-Report")
        .navigationBarTitleDisplayMode(.inline)
    }
}