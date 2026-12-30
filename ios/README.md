# Lernarena iOS (SwiftUI)

Native iOS-App (SwiftUI, iOS 17+, iPhone, Portrait, Dark) als Swift-Fassung der Web-App. Teilt Backend (API v1) und Lernfortschritt (`/api/v1/state` mit ETag/`If-Match`, 412 → Merge) mit der Web-App.

## Projekt

- Xcode-Projekt: `ios/Lernarena.xcodeproj` (via [xcodegen](https://github.com/yonaskolb/XcodeGen), Spec: `ios/project.yml` → `xcodegen generate`)
- Quellen: `ios/Lernarena/App` (Entry, RootView/TabView, Theme, Router), `Core` (Models, APIClient, AppState/State-Sync, Logic, WebDoc/WKWebView, Feedback/Speech, Util), `Features` (Home, Training/Session, Karten, Stoff/Reader/Cloze/Glossar, Folien, Visuals, Klausur, Stats, Week, Tutor, Mehr/Server, Overlays, Components)
- Bundle-ID `de.kevin.lernarena`, kein Signing nötig (Simulator), SwiftUI + `@Observable`, keine Third-Party-Pakete
- Branch: `ios` (main bleibt unangetastet)

## Build & Start

```bash
cd ios
xcodegen generate                       # nur nach Änderungen an project.yml nötig
xcodebuild -project Lernarena.xcodeproj -scheme Lernarena \
  -destination 'platform=iOS Simulator,name=iPhone 17' build
xcrun simctl boot "iPhone 17"
xcrun simctl install "iPhone 17" <build>/Lernarena.app
xcrun simctl launch "iPhone 17" de.kevin.lernarena
```

## Server-URL

Default `http://100.69.66.54:8770` (Tailnet; alternativ `http://hermes.tailebb8ec.ts.net:8770`). Änderbar in der App unter **Mehr → Server & Sync** (wird in `UserDefaults` gespeichert). Lokal zum Testen: `LERN_STATE_FILE=/tmp/le-state.json python3 app/server.py 8780 127.0.0.1` und in der App `http://127.0.0.1:8780` eintragen (KI antwortet ohne Key mit 503). Der Simulator nutzt das Mac-Netz – Tailscale auf dem Mac genügt.

## aufs echte iPhone (Signing)

Device-Install braucht ein Provisioning Profile → in Xcode einmalig die Apple-ID hinterlegen (Xcode → Settings → Accounts, kevinoverflow@icloud.com); das vorhandene Zertifikat „Apple Development" (Personal Team `N5Y8ATPCRD`) wird in `project.yml` per Automatic Signing gesetzt, Xcode legt das Profil automatisch an (`-allowProvisioningUpdates` am CLI). Auf dem iPhone dann „diesem Computer vertrauen" bestätigen und die App in Einstellungen → Allgemein → VPN & Geräteverwaltung freigeben. Tailscale-App auf dem iPhone aktivieren, damit `http://100.69.66.54:8770` erreichbar ist.

**ATS**: Server ist plain HTTP im Tailnet. `NSExceptionDomains` akzeptiert keine IP-Literal-Keys (`100.69.66.54` wird von ATS ignoriert), deshalb `NSAllowsArbitraryLoads` in `Config/Lernarena-Info.plist` (persönliche App, nur Tailnet-Traffic) plus Exception für `hermes.tailebb8ec.ts.net`. **Achtung:** `xcodegen generate` überschreibt ein Info.plist unter `info.path` – deshalb liegt die Datei in `Config/Lernarena-Info.plist` und wird nur per `INFOPLIST_FILE` referenziert (`GENERATE_INFOPLIST_FILE=NO`).

## Navigation

4 Tabs (statt 5 wie im Web-Layout): **Start** (Dashboard: nächste Klausur, Empfehlung, Heute laut Plan, Quests, Fortschritt), **Lernen** (Hub `LearnHubView` mit allen Werkzeugen: Training, Karten, Klausur, Boss, Stoff/Lesen/Lückentext/Glossar/Spickzettel, Folien, Visuals, KI-Tutor), **Statistik** (KPIs, Heatmap, Readiness; Wochenplan in der Toolbar), **Mehr** (Profilkarte, Bug-Reports, Server & Sync, Hilfe, Suche). Suche/Hilfe bleiben Sheets, erreichbar über die Toolbar-Icons auf Start und Lernen. Jede Tab hat eigene NavigationStack (`navPaths`); Session-Routen (session/cardsRun/exam…) werden beim Tab-Wechsel aus dem Stack entfernt.

## Bug-Reports per Shake (Port aus Vavy)

`Features/FeedbackCenter.swift`: Shake-Geste (Simulator: Device › Shake) → Screenshot des Key-Window → Vollbild-Editor mit PencilKit-Annotation (Stift/Marker/Radierer/Undo), Kategorie (Bug/Idee/Design/Inhalt), Notiz. Ablage in `Documents/BugReports/<id>/` (screenshot.png, annotated.png, report.json, report.md – in der Dateien-App sichtbar und per ShareLink teilbar). Toggle + Liste unter **Mehr → Bug-Reports** (`lernarena.shakeBug`, default an), „+“ in der Toolbar für manuelle Reports. Tippen auf einen Report öffnet `BugDetailView` (annotiertes Bild, Notiz, Kontext, Teilen/Löschen). Kontext (Tab/Route, Server, XP, Gerät) kommt aus `RootView.feedbackContext()`.

## Schriften

Die 11 TTFs aus `../fonts-ttf/` werden als Bundle-Resources kopiert und stehen in `Info.plist` unter `UIAppFonts` (PostScript-Namen siehe `fonts-ttf/README.md`), geladen via `Font.custom("SpaceGrotesk-SemiBold", size:)` etc. In den WKWebViews (Reader, Visuals, Konzeptkarten, Folien) gelten die Server-Webfonts (`/fonts/*.woff2`).

## Rendering serverseitiger Inhalte

Einheiten-Reader, Visuals und Konzeptkarten werden als fertige HTML-Seiten vom Server geladen (`/api/v1/render/unit/{id}?theme=reading&fontSize=…`, `/render/visual/{id}`, `/render/conceptmap/{id}`) und in einer nicht scrollenden WKWebView angezeigt; die Höhe meldet die Seite per `postMessage({__lernH,h})` (plus `scrollHeight`-Polling nach `didFinish`). Markdown+LaTeX-Fragmente (Fragen, Musterlösungen, Tutor-Antworten, Feynman-Feedback, Spickzettel) rendert der Server-Renderer: `MdDocView` lädt `BASE/render.js` und baut das Dokument mit `LernHtml.fragmentDoc({html: LernHtml.mdToHtml(md), …})`.

## State-Sync

Freies JSON (`[String: Any]`, exakt die Web-App-Keys) wird beim Start gepullt (ETag-Cache), Änderungen debounced (0,8 s) per `PUT /api/v1/state` mit `If-Match` gepusht; bei `412` wird der Serverstand gemergt (max/Union-Regeln wie `store.js mergeRemote`) und erneut gesendet. Reine Lesezugriffe ändern nichts am Server.

## Screenshots / Dev-Hook

`ios/docs/screenshots/` enthält Simulator-Screenshots aller Screens (`ios/docs/shoot.sh` erzeugt sie). Dev-Hook (nur Simulator): `xcrun simctl spawn booted defaults write de.kevin.lernarena lernarena.shot -string 1` + `lernarena.shotTab` (`Start|Training|Karten|Stoff|Mehr`) bzw. `lernarena.shotRoute` (`session`, `reader`, `folien`, `visual`, `examRun`, `stats`, …), dann App neu starten.

## Produktiv-State

`state.json` auf dem Server enthält den echten Lernstand. Schreibende Tests: vorher `GET /api/v1/state` sichern und danach mit aktuellem `If-Match` zurückspielen (siehe Session-Log; im Simulator wird nur auf explizite Aktionen hin geschrieben).
