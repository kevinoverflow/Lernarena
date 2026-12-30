# Schriften für die iOS-App (fertig als statische TTF)

Aus den Web-Fonts in `app/fonts/*.woff2` erzeugt (Latin-Subset, deckt Deutsch inkl. äöüß€ ab; alle SIL Open Font License).
Direkt in Xcode ins Target ziehen („Copy Bundle Resources"), in `Info.plist` unter `UIAppFonts` eintragen, dann per PostScript-Namen laden:

```swift
extension Font {
    static func ui(_ size: CGFloat, _ weight: UiWeight = .regular) -> Font { .custom(weight.ps, size: size) }
    static func display(_ size: CGFloat, italic: Bool = false) -> Font { .custom(italic ? "InstrumentSerif-Italic" : "InstrumentSerif-Regular", size: size) }
    static func mono(_ size: CGFloat, _ weight: MonoWeight = .regular) -> Font { .custom(weight.ps, size: size) }
}
```

| Datei | PostScript-Name | Familie / Stil | Einsatz |
|---|---|---|---|
| `SpaceGrotesk-Regular.ttf` | `SpaceGrotesk-Regular` | Space Grotesk 400 | UI-Text, Fließtext |
| `SpaceGrotesk-Medium.ttf` | `SpaceGrotesk-Medium` | Space Grotesk 500 | UI-Betonung |
| `SpaceGrotesk-SemiBold.ttf` | `SpaceGrotesk-SemiBold` | Space Grotesk 600 | Buttons, Nav-Titel, Labels |
| `SpaceGrotesk-Bold.ttf` | `SpaceGrotesk-Bold` | Space Grotesk 700 | Überschriften klein |
| `InstrumentSerif-Regular.ttf` | `InstrumentSerif-Regular` | Instrument Serif 400 | Display: große Titel, Kennzahlen (78 %, „Session geschafft") |
| `InstrumentSerif-Italic.ttf` | `InstrumentSerif-Italic` | Instrument Serif 400 Italic | Zitate/Akzente |
| `JetBrainsMono-Regular.ttf` | `JetBrainsMono-Regular` | JetBrains Mono 400 | Meta-Labels, Code |
| `JetBrainsMono-Medium.ttf` | `JetBrainsMono-Medium` | JetBrains Mono 500 | Labels UPPERCASE (letterSpacing ~1.5) |
| `JetBrainsMono-Bold.ttf` | `JetBrainsMono-Bold` | JetBrains Mono 700 | Timer, Zahlen, Chips |
| `SourceSerif4-Regular.ttf` | `SourceSerif4-Regular` | Source Serif 4 400 | nur natives Fallback für Lesetext (WebView nutzt Server-Fonts) |
| `SourceSerif4-SemiBold.ttf` | `SourceSerif4-SemiBold` | Source Serif 4 600 | dito Strong |

`UIAppFonts` (Info.plist):
```xml
<array>
  <string>SpaceGrotesk-Regular.ttf</string>
  <string>SpaceGrotesk-Medium.ttf</string>
  <string>SpaceGrotesk-SemiBold.ttf</string>
  <string>SpaceGrotesk-Bold.ttf</string>
  <string>InstrumentSerif-Regular.ttf</string>
  <string>InstrumentSerif-Italic.ttf</string>
  <string>JetBrainsMono-Regular.ttf</string>
  <string>JetBrainsMono-Medium.ttf</string>
  <string>JetBrainsMono-Bold.ttf</string>
  <string>SourceSerif4-Regular.ttf</string>
  <string>SourceSerif4-SemiBold.ttf</string>
</array>
```

Hinweis: In `WKWebView` gelten weiter die Web-Fonts vom Server (`/fonts/*.woff2`); die TTF werden nur für native SwiftUI-Texte gebraucht.
Neu erzeugen (falls sich Web-Fonts ändern): `fonttools ttLib.woff2 decompress` + `fonttools varLib.instancer … wght=…` (Namen danach mit `fontTools` setzen; siehe Commit-Historie/`IOS_PROMPT.md`).
