import SwiftUI

// MARK: - Kleine wiederverwendete Komponenten

/// Fach-Chips (SubjectChips der Web-App), sortiert nach Klausurdatum.
struct SubjectChips: View {
    @Environment(AppState.self) private var app
    var current: String
    var onPick: (String) -> Void

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(app.subjects.sorted { $0.exam_date < $1.exam_date }) { s in
                    PickChip(title: s.short, on: s.id == current, color: Color(hex: s.color)) { onPick(s.id) }
                }
            }
            .padding(.vertical, 2)
        }
    }
}

/// Planblock-Zeile (Home „Heute laut Lernplan“, Rückstand, Week).
struct PlanBlockRow: View {
    @Environment(AppState.self) private var app
    let block: PlanBlock
    let date: String
    let index: Int

    private var key: String { "\(date)#\(index)" }
    private var done: Bool { app.sDict("planDone")[key] != nil }
    private var subject: Subject? { block.s.flatMap { app.byId[$0] } }

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Button {
                if done { app.delSub("planDone", key) } else { app.setSub("planDone", key, 1) }
            } label: {
                Image(systemName: done ? "checkmark.circle.fill" : "circle")
                    .foregroundStyle(done ? Theme.ok : Theme.dim)
                    .font(.system(size: 17))
            }
            .buttonStyle(.plain)

            Circle().fill(subject.map { Color(hex: $0.color) } ?? Theme.dim)
                .frame(width: 8, height: 8).padding(.top, 6)

            VStack(alignment: .leading, spacing: 2) {
                Text((AppState.blockType[block.k ?? "unit"] ?? "Block") + " " + (block.l ?? ""))
                    .font(.ui(14, .medium))
                    .foregroundStyle(done ? Theme.dim : Theme.ink)
                    .strikethrough(done)
                Text((subject?.short ?? "") + (block.h.map { " · \($0)h".replacingOccurrences(of: ".", with: ",") } ?? ""))
                    .font(.mono(10)).foregroundStyle(Theme.dim)
            }
            Spacer()
            HStack(spacing: 6) {
                if block.k == "unit" || block.k == "overflow_unit" {
                    if let r = block.r, let s = block.s {
                        Button("Lesen") { app.ui.stoffSub = s; app.go(.learn, .reader(subject: s, unit: r)) }
                            .btn(small: true).frame(width: 64)
                        Button("5 Fragen") { app.ui.stoffSub = s; app.startUnitQuiz(r) }
                            .btn(small: true).frame(width: 72)
                    }
                } else if block.k == "cards" {
                    Button("Karten") { app.ui.cardSubject = block.s ?? "privatrecht"; app.go(.learn, .cardsSetup) }
                        .btn(small: true).frame(width: 72)
                } else if block.k == "review" || block.k == "mock" {
                    Button("Trainieren") { app.ui.setupSubject = block.s ?? "privatrecht"; app.ui.setupMode = "standard"; app.go(.learn, .trainSetup) }
                        .btn(small: true).frame(width: 88)
                }
            }
        }
        .padding(.vertical, 6)
        .contentShape(Rectangle())
    }
}

/// 3 Herzen (Boss/Session).
struct HeartsView: View {
    let n: Int
    var body: some View {
        HStack(spacing: 2) {
            ForEach(0..<3) { i in
                Image(systemName: "heart.fill")
                    .foregroundStyle(i < n ? Theme.bad : Theme.line2)
                    .font(.system(size: 14))
            }
        }
    }
}

/// Abschnitts-Überschrift (h2.sec: Mono, uppercase, letterSpacing).
struct SectionHeader: View {
    let title: String
    var body: some View {
        Text(title).secTitle()
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 22).padding(.bottom, 8)
    }
}

/// Inline-Markdown nativ (ohne Mathe): **fett**, `code` – Math-Strings laufen über MdDocView.
struct RichText: View {
    let text: String
    var size: CGFloat = 15
    var color: Color = Theme.ink
    var mono: Bool = false

    var body: some View {
        if text.contains("$") {
            MdDocView(md: text, theme: "dark", fontSize: Int(size), base: APIClient.shared.base, transparent: true)
        } else {
            Text(attributed)
                .font(mono ? .mono(size) : .ui(size))
                .foregroundStyle(color)
        }
    }

    private var attributed: AttributedString {
        var out = AttributedString()
        var rest = text[...]
        let bold = try! NSRegularExpression(pattern: #"\*\*([^*]+)\*\*"#)
        let code = try! NSRegularExpression(pattern: #"`([^`]+)`"#)
        while !rest.isEmpty {
            let range = NSRange(rest.startIndex..., in: text)
            let cands: [(Bool, NSTextCheckingResult)] = [
                (true, bold.firstMatch(in: text, range: range)),
                (false, code.firstMatch(in: text, range: range))
            ].compactMap { isBold, m in m.map { (isBold, $0) } }
            guard let (isBold, m) = cands.min(by: { $0.1.range.location < $1.1.range.location }),
                  let r = Range(m.range, in: text) else {
                out.append(AttributedString(String(rest)))
                break
            }
            if r.lowerBound > rest.startIndex {
                out.append(AttributedString(String(rest[..<r.lowerBound])))
            }
            let inner = NSRange(location: m.range.location + (isBold ? 2 : 1), length: m.range.length - (isBold ? 4 : 2))
            var a = AttributedString(String(text[Range(inner, in: text) ?? r]))
            if isBold { a.inlinePresentationIntent = .stronglyEmphasized } else { a.font = .mono(size - 1) }
            out.append(a)
            rest = text[r.upperBound...]
        }
        return out
    }
}

// MARK: - Toasts, XP-Float, Badge-Popup

struct ToastHost: View {
    @Environment(AppState.self) private var app
    var body: some View {
        VStack(spacing: 6) {
            ForEach(app.toasts) { t in
                Text(t.msg)
                    .font(.mono(10.5)).tracking(0.5).textCase(.uppercase)
                    .foregroundStyle(Theme.bg)
                    .padding(.horizontal, 14).padding(.vertical, 9)
                    .background(Theme.ink)
                    .clipShape(RoundedRectangle(cornerRadius: 3))
                    .shadow(color: .black.opacity(0.6), radius: 16, y: 8)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .padding(.bottom, 96)
        .animation(.easeOut(duration: 0.2), value: app.toasts.count)
    }
}

struct XpFloatHost: View {
    @Environment(AppState.self) private var app
    var body: some View {
        ForEach(app.flies) { f in
            Text("+\(f.n) XP")
                .font(.display(26))
                .foregroundStyle(Theme.go)
                .shadow(color: Theme.go.opacity(0.5), radius: 10)
                .transition(.opacity)
        }
    }
}

struct BadgePopup: View {
    let badges: [BadgeDef]
    let onClose: () -> Void
    var body: some View {
        ZStack {
            Color.black.opacity(0.55).ignoresSafeArea()
                .onTapGesture { onClose() }
            VStack(spacing: 10) {
                Image(systemName: "rosette")
                    .font(.system(size: 34)).foregroundStyle(Theme.go)
                Text("Abzeichen freigeschaltet!").font(.display(30))
                Text(badges[0].name).font(.ui(17, .semibold))
                Text(badges[0].desc).font(.ui(13)).foregroundStyle(Theme.mute)
                if badges.count > 1 { Text("+ \(badges.count - 1) weitere").font(.ui(12)).foregroundStyle(Theme.dim) }
                Button("Weiter", action: onClose).btn(.primary)
                    .padding(.top, 8)
            }
            .padding(24)
            .frame(maxWidth: 340)
            .panel()
            .padding(18)
        }
    }
}

// MARK: - Lade-/Fehler-/Leer-Zustände

struct LoadingState: View {
    var text = "lädt …"
    var body: some View {
        VStack(spacing: 12) {
            ProgressView().tint(Theme.go)
            Text(text).font(.mono(11)).foregroundStyle(Theme.mute).textCase(.uppercase).tracking(1)
        }
        .frame(maxWidth: .infinity, minHeight: 200)
    }
}

struct ErrorState: View {
    let message: String
    let retry: () -> Void
    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: "wifi.exclamationmark").font(.system(size: 28)).foregroundStyle(Theme.warn)
            Text(message).font(.ui(14)).foregroundStyle(Theme.mute).multilineTextAlignment(.center)
            Button("Erneut versuchen") { retry() }.btn(.primary, small: true)
        }
        .frame(maxWidth: .infinity, minHeight: 200)
        .padding()
    }
}

struct EmptyBox: View {
    let title: String
    let sub: String
    var action: (() -> Void)? = nil
    var actionTitle = "Los geht's"
    var body: some View {
        VStack(spacing: 8) {
            Text(title).font(.ui(16, .semibold))
            Text(sub).font(.ui(13)).foregroundStyle(Theme.mute).multilineTextAlignment(.center)
            if let action { Button(actionTitle, action: action).btn(.primary, small: true).padding(.top, 6) }
        }
        .padding(22)
        .frame(maxWidth: .infinity)
        .panel()
    }
}

/// Klickbarer Panel-Kartenblock.
struct TapPanel<Content: View>: View {
    let action: () -> Void
    @ViewBuilder let content: () -> Content
    var body: some View {
        Button(action: action) {
            content()
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(14)
                .panel()
        }
        .buttonStyle(.plain)
    }
}