import Foundation
import AVFoundation
import AVFAudio
import UIKit

/// Haptik + Vorlesen (AVSpeechSynthesizer, Deutsch).
enum Feedback {
    static func success() { UINotificationFeedbackGenerator().notificationOccurred(.success) }
    static func error() { UINotificationFeedbackGenerator().notificationOccurred(.error) }
    static func tap() { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    static func medium() { UIImpactFeedbackGenerator(style: .medium).impactOccurred() }
}

@MainActor
final class Speaker: NSObject, AVSpeechSynthesizerDelegate {
    static let shared = Speaker()
    private let synth = AVSpeechSynthesizer()
    private var lastText = ""

    override init() { super.init(); synth.delegate = self }

    /// $…$ / $$…$$ und LaTeX-Befehle entfernen (speechText aus util.js).
    static func speechText(_ t: String) -> String {
        var s = t.replacingOccurrences(of: #"\$\$[\s\S]*?\$\$"#, with: " (Formel) ", options: .regularExpression)
        s = s.replacingOccurrences(of: #"\$[^$\n]*\$"#, with: " (Formel) ", options: .regularExpression)
        s = s.replacingOccurrences(of: #"\\[a-zA-Z]+"#, with: " ", options: .regularExpression)
        s = s.replacingOccurrences(of: "[*_`#>|]", with: " ", options: .regularExpression)
        return s.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces)
    }

    func speak(_ text: String) {
        synth.stopSpeaking(at: .immediate)
        let u = AVSpeechUtterance(string: Speaker.speechText(text))
        u.voice = AVSpeechSynthesisVoice(language: "de-DE")
        u.rate = 0.5
        lastText = text
        synth.speak(u)
    }

    func stop() { synth.stopSpeaking(at: .immediate) }
    var isSpeaking: Bool { synth.isSpeaking }
}