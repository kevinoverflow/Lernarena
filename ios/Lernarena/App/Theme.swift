import SwiftUI

/// Design-Tokens der Web-App (aktives dunkles Editorial-Theme aus react/src/styles/app.css, letzter :root-Block).
enum Theme {
    static let bg = Color(hex: "0b0d0c")
    static let panel = Color(hex: "121513")
    static let panel2 = Color(hex: "171b19")
    static let line = Color(hex: "252b27")
    static let line2 = Color(hex: "3a423d")
    static let track = Color(hex: "232a26")
    static let ink = Color(hex: "e8e5da")
    static let inkBright = Color(hex: "f1ede1")
    static let mute = Color(hex: "a1aca3")
    static let dim = Color(hex: "8a958c")
    static let go = Color(hex: "ff5b23")
    static let goLip = Color(hex: "ff7a4c")
    static let goSoft = Color(hex: "241611")
    static let label = Color(hex: "ffb08a")
    static let ok = Color(hex: "7fc396")
    static let warn = Color(hex: "e2b25a")
    static let bad = Color(hex: "ff8a7c")
    // helles „Papier" für Frage-/Ergebnis-/Leser-Karten (qcard, result, sheet, secbox, kcard)
    static let paper = Color(hex: "f1ede1")
    static let paper2 = Color(hex: "e8e3d3")
    static let paperInk = Color(hex: "191916")
    static let paperDim = Color(hex: "67645a")
    static let paperRule = Color(hex: "d5cfbe")
    static let inkOk = Color(hex: "235c3d")
    static let inkBad = Color(hex: "a52a1e")
}

extension Color {
    init(hex: String) {
        let h = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
        var rgb: UInt64 = 0
        Scanner(string: h).scanHexInt64(&rgb)
        let r = Double((rgb >> 16) & 0xff) / 255
        let g = Double((rgb >> 8) & 0xff) / 255
        let b = Double(rgb & 0xff) / 255
        self.init(red: r, green: g, blue: b)
    }
    /// Fachfarbe für Text auf dunklem Grund aufhellen (subInk aus util.js: 32 % Weiß mischen).
    static func subjectInk(_ hex: String?) -> Color {
        let h = (hex ?? "#555555").trimmingCharacters(in: CharacterSet(charactersIn: "#"))
        var rgb: UInt64 = 0
        Scanner(string: h.count == 3 ? String(h.flatMap { [$0, $0] }) : h).scanHexInt64(&rgb)
        let k = 0.32
        let r = (rgb >> 16) & 0xff, g = (rgb >> 8) & 0xff, b = rgb & 0xff
        return Color(red: (Double(r) + (255 - Double(r)) * k) / 255,
                     green: (Double(g) + (255 - Double(g)) * k) / 255,
                     blue: (Double(b) + (255 - Double(b)) * k) / 255)
    }
}

enum UiWeight { case regular, medium, semibold, bold
    var ps: String {
        switch self {
        case .regular: return "SpaceGrotesk-Regular"
        case .medium: return "SpaceGrotesk-Medium"
        case .semibold: return "SpaceGrotesk-SemiBold"
        case .bold: return "SpaceGrotesk-Bold"
        }
    }
}
enum MonoWeight { case regular, medium, bold
    var ps: String {
        switch self {
        case .regular: return "JetBrainsMono-Regular"
        case .medium: return "JetBrainsMono-Medium"
        case .bold: return "JetBrainsMono-Bold"
        }
    }
}

extension Font {
    static func ui(_ size: CGFloat, _ w: UiWeight = .regular) -> Font { .custom(w.ps, size: size) }
    static func display(_ size: CGFloat, italic: Bool = false) -> Font {
        .custom(italic ? "InstrumentSerif-Italic" : "InstrumentSerif-Regular", size: size)
    }
    static func mono(_ size: CGFloat, _ w: MonoWeight = .medium) -> Font { .custom(w.ps, size: size) }
    static func serif(_ size: CGFloat, semibold: Bool = false) -> Font {
        .custom(semibold ? "SourceSerif4-SemiBold" : "SourceSerif4-Regular", size: size)
    }
}

// MARK: - View-Modifikatoren (Buttons eckig, Mono-Caps – wie im aktiven Theme)

enum BtnKind { case plain, primary, ghost, ok, bad }

struct BtnModifier: ViewModifier {
    let kind: BtnKind
    let small: Bool
    func body(content: Content) -> some View {
        // iOS-nah: Capsule/Continuous-Corner, 44 pt Tap-Ziel, Secondary dezent gefüllt (Identität: Orange + Mono bleibt)
        let h: CGFloat = small ? 34 : 44
        let fs: CGFloat = small ? 9.5 : 10.5
        let pad: CGFloat = small ? 12 : 18
        let r: CGFloat = small ? 10 : 14
        content
            .font(.mono(fs, .medium))
            .tracking(1.0)
            .textCase(.uppercase)
            .lineLimit(2)
            .multilineTextAlignment(.center)
            .frame(minHeight: h)
            .padding(.horizontal, pad)
            .padding(.vertical, 6)
            .foregroundStyle(foreground)
            .background(background)
            .overlay(RoundedRectangle(cornerRadius: r).stroke(border, lineWidth: kind == .ghost ? 0 : 1))
            .clipShape(RoundedRectangle(cornerRadius: r))
    }
    private var foreground: Color {
        switch kind {
        case .plain: return Theme.ink
        case .primary: return Theme.bg
        case .ghost: return Theme.mute
        case .ok: return Color(hex: "8fd3a8")
        case .bad: return Color(hex: "ff8a7c")
        }
    }
    private var background: Color {
        switch kind {
        case .plain: return Theme.panel2
        case .primary: return Theme.go
        case .ghost: return .clear
        case .ok: return .clear
        case .bad: return .clear
        }
    }
    private var border: Color {
        switch kind {
        case .plain: return Theme.line2
        case .primary: return Theme.go
        case .ghost: return .clear
        case .ok: return Color(hex: "3c7a55")
        case .bad: return Color(hex: "7a2a22")
        }
    }
}

extension View {
    func btn(_ kind: BtnKind = .plain, small: Bool = false) -> some View {
        modifier(BtnModifier(kind: kind, small: small))
    }
    /// Panel: dunkle Fläche mit Hairline (radius 3 wie im Theme).
    func panel() -> some View {
        self.background(Theme.panel)
            .overlay(RoundedRectangle(cornerRadius: 3).stroke(Theme.line, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 3))
    }
    /// Helle Papierkarte (Frage, Ergebnis, Leser-Abschnitte, Spickzettel).
    func paperCard() -> some View {
        self.background(Theme.paper)
            .foregroundStyle(Theme.paperInk)
            .clipShape(RoundedRectangle(cornerRadius: 3))
            .shadow(color: .black.opacity(0.55), radius: 30, y: 12)
    }
    /// Mono-Label, UPPERCASE, letterSpacing (h2.sec im Theme).
    func secTitle() -> some View {
        self.font(.mono(10.5, .medium)).tracking(1.9).textCase(.uppercase)
            .foregroundStyle(Theme.mute)
    }
    /// Kleiner Chip/Pill mit 1px-Rahmen (radius 2 im Theme).
    func pillStyle(_ color: Color? = nil) -> some View {
        self.font(.mono(9, .medium)).tracking(0.8).textCase(.uppercase)
            .foregroundStyle(color ?? Theme.mute)
            .padding(.horizontal, 6).padding(.vertical, 2)
            .overlay(RoundedRectangle(cornerRadius: 2).stroke(color ?? Theme.line2, lineWidth: 1))
    }
    /// Dünner Fortschrittsbalken (6 pt, track #232a26, fill orange).
    func bar(_ pct: Double, color: Color = Theme.go) -> some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Theme.track
                color.frame(width: g.size.width * CGFloat(min(1, max(0, pct / 100))))
            }
            .clipShape(RoundedRectangle(cornerRadius: 2))
        }
        .frame(height: 6)
    }
    /// Schwierigkeits-Tag (qtag leicht/mittel/schwer).
    func qtag(_ d: String) -> some View {
        let c: Color = d == "leicht" ? Color(hex: "6ee7b7") : d == "mittel" ? Color(hex: "fcd34d") : Color(hex: "fda4af")
        let b: Color = d == "leicht" ? Color(hex: "1e4a3a") : d == "mittel" ? Color(hex: "52441a") : Color(hex: "58293a")
        return self.font(.mono(11, .bold)).padding(.horizontal, 9).padding(.vertical, 2)
            .foregroundStyle(c).background(b.opacity(0.25))
            .overlay(RoundedRectangle(cornerRadius: 99).stroke(b, lineWidth: 1))
    }
}

/// Selektions-Chip für Fach-/Modus-Auswahl (.pick button im Theme).
struct PickChip: View {
    let title: String
    let on: Bool
    let color: Color?
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.mono(10, .medium)).tracking(0.8).textCase(.uppercase)
                .padding(.horizontal, 12).padding(.vertical, 7)
                .foregroundStyle(on ? Theme.bg : Theme.mute)
                .background(on ? (color ?? Theme.go) : .clear)
                .overlay(RoundedRectangle(cornerRadius: 3).stroke(on ? (color ?? Theme.go) : Theme.line, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 3))
        }
        .buttonStyle(.plain)
    }
}