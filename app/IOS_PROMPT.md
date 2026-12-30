# Prompt: Native iOS-App „Lernarena" (SwiftUI) auf dem Mac bauen

Du baust auf diesem Mac eine native iOS-App **„Lernarena"** in SwiftUI (Xcode, iPhone, Portrait, Dark). Sie ist die native Swift-Fassung einer bestehenden Lern-Web-App und ersetzt eine stillgelegte Expo-App. Die App nutzt den bestehenden Server als Backend (API v1) und teilt den Lernfortschritt mit der Web-App. Es ist ein persönliches Lernwerkzeug (kein App-Store-Release), ein Nutzer: Kevin, WiWi-Student TU Dresden, 8 Klausuren Februar/März 2027.

## 1. Deine Quellen (in dieser Reihenfolge lesen)

0. **Der Code** — `https://github.com/kevinoverflow/Lernarena` (privat; klonen mit
   `git clone git@github.com:kevinoverflow/Lernarena.git` oder HTTPS mit deinem GitHub-Account; Zweig `main`).
   Dort liegen Backend **und** Web-App-Quellcode – du kannst also alles nachlesen statt nur zu beobachten:
   - `app/server.py` — API v1, State-Handling (Lock, `state.json`, ETag/Body-Format), KI-Prompts/Prompt-Texte,
     Folien-/Visual-Endpunkte. `app/API.md` + `app/openapi.json` — vollständige API-Doku.
   - `react/src/lib/logic.js` — **exakte Spielregeln** (Level, XP, Streak, Mastery, Spaced Repetition, Quests,
     Readiness, Notenschlüssel, Sessions-Start/Pools, Badges, Suche). `react/src/lib/store.js` (State-Form,
     Sync-Logik, `save()`), `react/src/lib/util.js` (`localCheck`, `ansAnalysis`, `fmtClock`, `fmtWait`, …),
     `react/src/lib/ai.js` (AI-Aufrufe), `react/src/lib/data.js` (Daten-Enrichment, byId, DECKS).
   - `react/src/views/*.jsx` — **alle Screens mit Original-Texten, Zustandslogik und Interaktionen**
     (Home, TrainSetup, Boss, Session, Summary, Cards, CardsRun, Stoff, Folien, Visuals, Klausur, Stats,
     Sheet, Week, Tutor) und `react/src/components/*.jsx` (Nav, Top, Overlays: Hilfe, Suche, Feynman,
     Konzeptkarte, Badges, Begriff-Popup, Toasts) + `react/src/styles/app.css` (Design-Tokens/CSS).
   - `app/app_data.js` — kompletter Inhalt (Fächer, Einheiten, Fragen, Karten, Clozes, Glossar, Plan, Decks)
     im JSON-Format; `app/render.js` — der HTML-Renderer hinter `/render.js` (Quelltext: `react`-unabhängig,
     gebündelt aus dem früheren Renderer); `subjects/*/subject.json` — Rohdaten.
   - Das Backend ist lokal startbar (`python3 app/server.py 8770`), die Web-App mit `cd react && npm ci && bash release.sh`
     baubar – du kannst also eine eigene Instanz zum Debuggen/Vergleichen hochziehen (eigener Port, eigener
     `LERN_STATE_FILE`, damit du Kevins echten Lernstand nicht anfasst; KI braucht einen Key, sonst 503).
   - **Arbeitsstand:** `main` enthält API v1, Web-App-Quellcode, Daten und Doku. `ios/` ist noch leer und
     **dein Zielordner**: Xcode-Projekt als `ios/Lernarena.xcodeproj` (Quellen `ios/Lernarena/…`, siehe Abschnitt 2),
     eigener Branch `ios` (`git checkout -b ios`), Commits mit deiner Git-Identität, am Ende `git push -u origin ios`.
     `main` nicht überschreiben; Kevin merged `ios` selbst. Dieses Dokument liegt auch im Repo unter `app/IOS_PROMPT.md`
     (dort gilt der Stand im Repo, falls du es lokal änderst: nach dem Klonen ist deine Kopie die aktuelle).

1. **Die Live-Website** — `http://100.69.66.54:8770` (alternativ `http://hermes.tailebb8ec.ts.net:8770`).
   Öffne sie im Browser (Mac, Fenster ca. 390×844, Dark Mode). **Schau sie dir wirklich an und klicke dich durch alle Bereiche und Dialoge**, bevor du baust: Start, Training, Karten, Stoff (Leser, Kernpunkte, Erklärung, Glossar, Lückentext, Spickzettel, Konzeptkarte, Feynman), Folien, Visuals, Klausur, Statistik, Wochenplan, KI-Tutor, Suche, Hilfe, Mehr. Mach Screenshots pro Screen als Referenz für Optik, Texte, Abstände und Interaktionen. Die Texte der Web-App (Deutsch) sind 1:1 zu übernehmen – erfinde keine neuen Formulierungen, wo die Website welche hat.
   Voraussetzung: Tailscale läuft auf dem Mac (Server ist nur im Tailnet erreichbar, `100.*`/`127.0.0.1`).
2. **API-Doku** — `http://100.69.66.54:8770/API.md` und `http://100.69.66.54:8770/openapi.json` (OpenAPI 3.1). Kurzreferenz steht unten in Abschnitt 4; bei Unklarheiten gilt die Doku auf dem Server.
3. **Vavy** — `https://github.com/kevinoverflow/Vavy` (klonen, nicht pushen). Das ist Kevins eigene native iOS-App (SwiftUI, strenger Aussprache-Tutor). Nimm sie als **Vorbild für Struktur, SwiftUI-Handwerk und UX-Muster** (Liste in Abschnitt 6). Übernimm keine vietnamesisch-spezifische Fachlogik und nicht das helle System-Look-and-feel – die visuelle Identität der Lernarena bleibt (Abschnitt 5).

Ändere nichts am Server; die API ist fertig. Keine API-Keys in die App (KI läuft serverseitig über `/api/v1/ai/*`).

## 2. Technischer Rahmen

- Xcode-Projekt **Lernarena** im Repo unter `ios/` (`ios/Lernarena.xcodeproj`, Quellen `ios/Lernarena/App|Core|Features`), SwiftUI-App-Lifecycle, Bundle-ID `de.kevin.lernarena`, Deployment Target iOS 17.0 (iPhone, nur Hochformat), Appearance dark (erzwungen), Signing „Team: None / Automatically“ ist ok (nur Simulator nötig).
- Swift 5.9+/6-tauglich, keine Third-Party-Pakete nötig (SwiftUI, Combine/async-await, Observation/`@Observable`, URLSession, WKWebView, AVSpeechSynthesizer, CoreHaptics/UIImpactFeedbackGenerator). Wenn du JSON-Codable-Typen aus `openapi.json` generieren willst, ist das okay; sonst handgeschriebene `Codable`-Structs.
- **ATS**: Server ist HTTP im Tailnet. In `Info.plist` `NSAppTransportSecurity` → `NSExceptionDomains` für `hermes.tailebb8ec.ts.net` und `100.69.66.54` mit `NSExceptionAllowsInsecureHTTPLoads = true` (oder `NSAllowsArbitraryLoads`). Server-URL in der App änderbar halten (Server-Screen, Standard `http://100.69.66.54:8770`).
- Projektstruktur analog Vavy: `Lernarena/App/` (App-Einstieg, Router/TabView, Theme), `Lernarena/Core/` (API-Client, Models, Store/Observable AppState, State-Sync, Logic: XP/Level/Mastery/SR/Quests/Readiness, Haptik, Speech, WebDoc-View), `Lernarena/Features/<Bereich>/…` (Start, Training, Session, Karten, Stoff, Folien, Visuals, Klausur, Stats, Week, Tutor, Suche, Mehr, Komponenten).
- **Assets/Schriften**: iOS liest kein woff2. Die fertigen **statischen TTFs liegen im Repo unter `fonts-ttf/`**
  (11 Dateien: Space Grotesk 400/500/600/700, Instrument Serif Regular+Italic, JetBrains Mono 400/500/700,
  Source Serif 4 400/600 – Latin-Subset inkl. Deutsch, OFL). Einfach ins Xcode-Target ziehen (Copy Bundle Resources),
  in `Info.plist` unter `UIAppFonts` eintragen und per PostScript-Namen laden – die Tabelle mit allen Namen und
  `Info.plist`-Snippet steht in `fonts-ttf/README.md` (z. B. `Font.custom("SpaceGrotesk-SemiBold", size: 17)`,
  `Font.custom("InstrumentSerif-Regular", size: 38)`). Source Serif 4 nur als natives Fallback – Lesetext läuft
  ohnehin in der WKWebView mit den Server-Fonts (`/fonts/*.woff2`). Selbst erzeugen (falls nötig):
  `fonttools ttLib.woff2 decompress app/fonts/…woff2 -o x.ttf` + `fonttools varLib.instancer x.ttf wght=400 -o y.ttf`
  (fonttools + brotli), danach Namenseinträge mit fontTools setzen. Zusätzliche Sonderzeichen außerhalb Latin-1
  (z. B. Griechisch in Formeln) kommen aus der WebView bzw. System-Fallback.
- Keine Platzhalter-Screens abliefern: jeder Screen ist funktional und gegen die API/den State getestet (Simulator bauen, starten, Screenshots).
- **Netzwerk**: Der Simulator nutzt das Netz des Macs – Tailscale auf dem Mac reicht für Website/API (`http://100.69.66.54:8770`).
  Auf einem echten iPhone zusätzlich die Tailscale-App (gleicher Account) aktivieren. Für Entwicklung ohne Tailnet:
  Repo klonen und lokal starten (`cd Lernarena && LERN_STATE_FILE=/tmp/le-state.json python3 app/server.py 8780 127.0.0.1`),
  Server-URL in der App auf `http://127.0.0.1:8780` zeigen (KI-Tasks antworten dort ohne API-Key mit 503; für KI-Tests den echten Server nutzen).

## 3. Arbeitsweise

1. **Repo klonen** (`Lernarena`, Branch `main`), Branch `ios` anlegen. Lies zuerst `README.md`, `app/API.md` und die Logik-Quellen `react/src/lib/logic.js`, `util.js`, `store.js` sowie `react/src/styles/app.css` (`:root`-Tokens). Vavy-Repo klonen und dessen Struktur ansehen (`Vavy/App`, `Features/Lesson`, `Features/Evaluation`, `Features/Components`).
2. **Website im Browser erkunden** (alle Screens, Dialoge, Screenshots, Texte notieren; ca. 390×844, Dark Mode).
3. API mit `curl` prüfen (`/api/v1/health`, `/api/v1/meta`, `/api/v1/units/makro-u01`, `/api/v1/render/unit/makro-u01`).
4. Projekt aufsetzen, Theme/Fonts/Komponenten-Kit zuerst, dann Screen für Screen mit Parität zur Website (Texte/Logik aus `react/src/views/*.jsx` und `lib/logic.js` übernehmen); nach jedem Bereich im Simulator gegen die Website vergleichen (Layout, Farben, Texte, Zustände). Die Spielregeln in Abschnitt 7 sind eine Zusammenfassung – bei Abweichungen gilt der Code in `react/src/lib/logic.js`.

## 4. API-Kurzreferenz (API v1)

Basis-URL `BASE = http://100.69.66.54:8770`. Nur Tailnet/lokal, **kein Login**. JSON UTF-8. `Accept-Encoding: gzip` wird unterstützt (URLSession automatisch). Alle großen GET-Antworten liefern `ETag`; `If-None-Match` → `304` (cachen!). Fehler: `{"ok":false,"error":{"code":"…","message":"…"}}` mit HTTP 400/404/412/502/503.

**Endpunkte**

| Methode | Pfad | Inhalt |
|---|---|---|
| GET | `/api/v1/health` | `{ok, service, api, time, uptime_s, ai:{ok,model}, counts:{subjects:8,units:89,questions:678,cards:574,clozes:392,glossary:431,decks:158,visuals:19}}` |
| GET | `/api/v1/meta` | Einstieg: `apiVersion, app, serverTime, counts, subjects[SubjectSummary], plan, decks[], visuals[], ai{ok,model,genModel,tasks}, assets{css,katexBase,fontsBase,visualsJs,renderJs}, endpoints` |
| GET | `/api/v1/catalog` | alles auf einmal (`subjects` vollständig, `plan`, `slides`, `visuals`), ~265 KB gzip, ETag – für Offline-Erstsync |
| GET | `/api/v1/subjects` | `{subjects:[SubjectSummary]}` |
| GET | `/api/v1/subjects/{subjectId}` | `{subject: Subject, summary}` |
| GET | `/api/v1/units/{unitId}` | `{subject: SubjectSummary, unit: Unit (md, nuggets, qs, cards, …), glossary:[GlossaryEntry], visuals:[Visual]}` |
| GET | `/api/v1/questions?subject=&unit=&difficulty=&src=&limit=&offset=` | `{total, offset, questions:[Question]}` (`difficulty` ∈ leicht/mittel/schwer) |
| GET | `/api/v1/cards?subject=&unit=` | `{total, cards:[Card]}` |
| GET | `/api/v1/clozes?subject=` | `{total, clozes:[Cloze]}` |
| GET | `/api/v1/glossary?subject=` | `{total, entries:[GlossaryEntry]}` |
| GET | `/api/v1/plan` | `{plan:{today, exams[], days[]}}` (Lernplan) |
| GET | `/api/v1/slides` | `{decks:[Deck]}` |
| GET | `/api/v1/slides/{deckId}` | `{deck, pages:[{page,text}], imageBase}` |
| GET | `/api/v1/slides/{deckId}/pages/{page}/image?dpi=100` | JPEG (`dpi` 60–160) |
| GET | `/api/v1/slides/{deckId}/pages/{page}/text` | `{text, page, deck}` |
| GET | `/api/v1/slides/search?q=…` | `{q, hits:[{deck,title,sub,kind,page,snippet}]}` |
| GET | `/api/v1/visuals`, `/api/v1/visuals/{visualId}` | `{visuals:[Visual]}` / `{visual: Visual}` |
| GET | `/api/v1/render/unit/{unitId}?theme=reading&fontSize=17` | **fertiges HTML** für WKWebView (Markdown+KaTeX+Glossar-Popups, dunkel) |
| GET | `/api/v1/render/visual/{visualId}?fontSize=14` | **fertiges HTML** für WKWebView (interaktives Widget) |
| GET | `/api/v1/render/conceptmap/{unitId}` | **fertiges HTML** für WKWebView (Konzeptkarte SVG) |
| GET | `/api/v1/state` | `{updated, state}` + `ETag` (leer: `{updated:null,state:null}`) |
| PUT/POST | `/api/v1/state` | Body `{state:{…}}`; Header `If-Match:<ETag>` oder Body `base_updated`; Konflikt → `412` mit `{error:{code:"conflict"}, updated, etag, state}`; Erfolg `{ok:true, updated, etag, bytes}` |
| GET | `/api/v1/ai/status` | `{ok, model, genModel, tasks[]}` |
| POST | `/api/v1/ai/{task}` | siehe KI-Tasks unten; Antwort `{ok:true, …}`, Fehler HTTP 502 `{ok:false,error:{…}}` |

**Datenmodelle (Feldnamen exakt so dekodieren)**

- `SubjectSummary`: `id, name, short, color, exam_date, exam{time,duration_min,points,format}, unitCount, questionCount, cardCount, clozeCount, glossaryCount, hours`.
- `Subject`: `id, name, short, color, exam_date, exam{}, overview, risks[], units[], glossary[], clozes[]`.
- `Unit`: `id, index, title, hours, goals[String], nuggets[[titel, text]], md (Markdown mit $…$ / $$…$$), risks[], slides[], cards[Card], qs[Question]`.
- `Question`: `id, d ("leicht"|"mittel"|"schwer"), q, a, src, unit, sub, unitTitle`.
- `Card`: `id, f (Vorderseite), b (Rückseite), unit, sub, unitTitle`.
- `Cloze`: `id, q (Text mit ___ Lücken), a [Lösungen], sub`.
- `GlossaryEntry`: `id, t (Begriff), d (Definition), u (unitId), sub`.
- `Deck`: `id, subject, title, kind, pages, path, textpages`. `SlidePage`: `{page, text}`.
- `Visual`: `id, sub, title, blurb, match[], tex (LaTeX-String, Teile mit " ||| " getrennt, oder null), units[], renderHtml`.
- `plan`: `{today, exams[], days[{date, blocks[…]}]}` – Struktur wie auf der Website (Wochenplan) verwendet.
- IDs sind stabil und global eindeutig (`privatrecht-u01`, `makro-u07-c03`, `makro-u07-k05`, `gbas-cz03`, `gbas-g012`).

**KI-Tasks** (`POST /api/v1/ai/{task}`; Antworten serverseitig gecacht, identische Requests kosten nichts):

| task | Request | Antwort (zusätzlich zu `ok:true`) |
|---|---|---|
| `chat` (Alias `tutor`) | `{messages:[{role:"user"\|"assistant",content}], unit_id?, subject_id?}` | `text` |
| `hint` | `{unit_id, q, a, user_answer?}` | `text` |
| `grade` | `{unit_id, q, a, user_answer}` | `verdict: "correct"\|"partial"\|"wrong", score: 0–1, feedback` |
| `explain` | `{unit_id, topic}` | `text` |
| `feynman` | `{unit_id, text}` | `score: 0–100\|null, feedback, missing[]` |
| `slide` | `{id:"makro-01", page:3, question?}` | `text` |
| `generate` | `{unit_id, difficulty, nonce?}` | `q, a, difficulty` |
| `mockgen` | `{subject:"makro", n:8, nonce}` | `items:[{u:unitIndex, d, p:Punkte, q, a}], subject` |

**State-Sync (Pflicht, „progress synchronisiert")**

- `GET /api/v1/state` beim Start; `ETag` merken. Änderungen gebündelt (debounced ~0,8 s) per `PUT` mit `If-Match` (und `base_updated`).
- `412` → Antwort enthält den aktuellen Serverstand (`state`, `updated`, `etag`): mergen statt überschreiben. Merge-Regeln: unbekannte Schlüssel beibehalten; pro Schlüssel das neuere/vereinigte Ergebnis (z. B. `read`, `mastery`, `seen`, `sr`, `mistakes`, `days`, `badges`, `notes`, `tutor`, `exams`), Server-`etag` übernehmen und erneut senden.
- **Der State ist ein freies JSON-Objekt und wird mit der Web-App geteilt.** Speichere ihn als `[String: JSONValue]` (Round-Trip ohne Feldverlust!); nicht modellierte Felder niemals wegwerfen.
- Bekannte Schlüssel: `xp, streak, lastDay, badges{}, mastery{unitId:{c,a}}, cards{"unitId|f":{box,due}}, history{}, quests{date,items[]}, qday{}, seen{qId:ts}, tutor[], sessions, bossWins, bossPerfect, hardCorrect, bestCombo, read{unitId:1}, notes{}, glossaryKnown{}, clozeDone, clozeKnown{}, sr{qId:{box,due}}, mistakes{qId:1}, planDone{}, days{"YYYY-MM-DD":{r,q,c,xp,read,…}}, exams[]`.
- **Achtung Produktivstand**: `state.json` enthält Kevins echten Fortschritt. Für Tests, die schreiben, vorher `GET /api/v1/state` sichern (Datei auf dem Mac) und danach exakt zurückschreiben; keine Testdaten dauerhaft hinterlassen. Reine Leseaufrufe sind unkritisch.

**HTML-Rendering in WKWebView**

- Lese-Erklärung, Visuals, Konzeptkarte: einfach `webView.load(URLRequest(url: URL(string: BASE + "/api/v1/render/…")!))` – die Seiten sind fertig gestyled (dunkel, KaTeX, Glossar-Popups, Fonts vom Server).
- Höhe messen: `evaluateJavaScript("document.body.scrollHeight")` (nach `didFinish` und bei Änderungen; alternativ ResizeObserver-Message), dann `webView` ohne eigenes Scrollen (`isScrollEnabled=false`) auf die Höhe setzen; Hintergrund transparent/dunkel (`isOpaque=false`, `backgroundColor` = Surface-Farbe), Zoom/Bounce aus, Textauswahl optional.
- Für **beliebige Markdown+TeX-Strings** (Frage `q`, Musterlösung `a`, Tutor-Antworten, KI-Feedback, Kernpunkte): Lade in der WKWebView ein Mini-HTML mit `<script src="BASE/render.js"></script>` und rufe
  `LernHtml.fragmentDoc({ html: LernHtml.mdToHtml(md), theme: "reading", fontSize: 17 })` auf; das Ergebnis ist ein vollständiges HTML-Dokument (per `loadHTMLString(_:baseURL: URL(string: BASE))` laden oder in ein iframe srcdoc). `LernHtml` bietet außerdem `readerSectionDoc({md, glossary, theme, fontSize})`, `visualDoc({visualId})`, `conceptMapDoc({title, nuggets})`. Strings ohne Mathe dürfen nativ als `Text` gerendert werden.
- Theme-Varianten: `reading` (Standard, dunkles Papier, Source Serif 4), `dark` (Space Grotesk), `paper` (hell) – für die App: `reading` bzw. `dark`.

## 5. Visuelle Identität (von der Website übernehmen, nicht neu erfinden)

Tokens (aus `react/src/styles/app.css` / Theme der Website; im Browser mit DevTools prüfen und abgleichen):

- **Flächen** (verifiziert an der Live-Seite / `react/src/styles/app.css` `:root`): App-Hintergrund `#0b0d0c`; Panels/Karten `#121513` (panel), `#171b19` (panel2), `#1a1f1c` (erhaben/hover); Hairlines `#252b27` (bzw. rgba(235,233,225,0.09)); Track `#232a26`.
- **Akzent**: Orange `#ff5b23` (go), heller Rand `#ff7a4c`, Soft `rgba(255,91,35,0.16)`.
- **Text**: Ink hell `#e8e5da` / `#f1ede1`; muted `#a1aca3`; dim `#8a958c`; Labels/Code warm `#ffb08a`; Status: ok `#7fc396` (soft 14 %), warn `#e2b25a`, bad `#ff8a7c`. Lesepapier (WebView): Text `#e8e5da`, Strong `#f1ede1`, Akzente orange. Maße/Typo-Details (Radii, Font-Größen, Abstände) direkt aus `app.css` bzw. per DevTools an der Live-Seite ablesen.
- **Schriften**: Space Grotesk = UI-Texte, Buttons, Labels; Instrument Serif = Display (große Titel, Kennzahlen wie „78 %"); JetBrains Mono = Meta-Labels (UPPERCASE, letterSpacing), Timer, Zahlen; Source Serif 4 = Lesetext (via WKWebView, `theme: reading`). In Swift: als Custom-Fonts bündeln; Serif-Titel 34–38 pt, große Kennzahlen in Instrument Serif 60–80 pt.
- **Form**: Karten mit `cornerRadius` ~14–18, Hairline-Ränder statt Schatten, großzügige Abstände (16–20 pt horizontal), Buttons mit abgerundeter Kapsel/Pill-Form, Primärbutton orange mit dunklem Text, Sekundär tinted/ghost; Chips klein mit 1-px-Rahmen und Soft-Background; Fortschrittsbalken dünn (6 pt), abgerundet.
- **Navigation** (Website-Optik + iOS-nativ): 5 Tabs **Start, Training, Karten, Stoff, Mehr** (Ionicons der Website → SF Symbols: house, dumbbell, rectangle.stack, books.vertical, ellipsis; gefüllt wenn aktiv, orange). Tab-Roots mit **großem kollabierenden Titel** (Instrument Serif, ~38 pt, links im Scrollinhalt) der beim Scrollen durch eine kompakte Blur-Leiste (44 pt, Space Grotesk semibold 17 pt, **zentriert**) mit Hairline ersetzt wird; Header-Icons rechts (z. B. Suche). Gepushte Screens mit nativem Stack (`NavigationStack`, Zurück-Pfeil, Swipe-Back, klarer Titel). Sheets als `.sheet` mit großem Serif-Titel links + „Fertig" rechts (wie Website-Sheets/Übersicht).
- **Bewegung & Haptik**: native Übergänge, sanftes Einblenden/Stagger von Karten beim Screen-Aufbau, Button-Press-Scale, Erfolgs-/Fehler-Haptik bei Selbstbewertung, Toast-Einblendungen, XP-Float. Keine übertriebenen Animationen.

## 6. UX-Vorbild Vavy – was du übernimmst

Vavy (SwiftUI, `Vavy/App`, `Features/Lesson`, `Features/Evaluation`, `Features/Components`, `Features/Recording`) ist ein schlankes, diszipliniertes SwiftUI-Projekt. Übernimm:

- **Klare Ordnerstruktur** `App/Core/Features/<Bereich>/Components` und kleine, fokussierte Views; `@Observable`/`@MainActor` ViewModels pro Feature; Zustand/Logik sauber getrennt von Views.
- **Strikte, spezifische Rückmeldung statt mutmachender Allgemeinplätze**: In der Session-Bewertung sag konkret, was fehlte (Stichwort-Chips „✓/○", Zahlen-Chips, Auto-Abgleich „Sieht gut aus / Teilweise / Weicht ab · Begründung", KI-Urteil), plus Musterlösung und Selbstbewertung. Gleiche Semantik wie die Website.
- **Fortschrittsliste als Sheet** (Vavy `LessonProgressView`: Zeile mit Status-Icon + Titel + Zähler): In der Session öffnet das Listen-Icon im Header die **Übersicht** aller Fragen der Session mit 4 Kennzahlen (Beantwortet / Richtig / Halb / Daneben), Fortschrittsbalken und Zeilen `FRAGE n · EINHEIT`, Kurztext, Statuswort (✓ grün, ◐ gelb, ✕ rot, ○ orange „offen"), Footer „x von n beantwortet · noch m offen". Auf der Fragekarte selbst ein **Verlaufs-Badge** („zuletzt richtig" grün / „zuletzt daneben" rot, aus `ST.mistakes`/`ST.seen`).
- **Statusfarben-Icons**: checkmark.circle.fill (grün), contrast/„◐" (gelb), xmark.circle.fill (rot), circle.dashed/ellipse (neutral/offen); konsistent in Liste, Sheet, Karten, Stats.
- **Primär-/Sekundär-Hierarchie** großer Buttons (ein voller Primärbutton, darunter sekundär/tinted/ghost), **Loading-/Error-/Empty-Zustände mit Retry**, **monospacedDigit** für Timer, Scores, Zähler, **Accessibility-Labels** auf Icon-Buttons.
- **Ruhige, große Prompt-Karte** als Blickfang (Fragekarte mit Einheit-Label + Verlaufs-Badge + Frage in 19–22 pt), **Expected-vs-Actual-Vergleich** als Kartenblock (bei uns: Deine Antwort vs. Musterlösung + Chips, Diagramm-Idee für Stats/Heatmap).
- **Keine Overengineering-Fallen**: keine Azure-/Netzwerk-Auth, keine Fälle; kleines Starter-Set reicht, solange die Kernschleife (fragen → antworten → bewerten → wiederholen) exzellent ist.

Nicht übernehmen: helles System-Design, SF-System-Color-Look, kleine Standard-List-Optik (Lernarena hat eigenes dunkles Editorial-Design mit Serif-Displays und Orange).

## 7. Funktionsumfang – volle Parität zur Website (Checkliste, nichts weglassen)

**Start (Home)**: Nächste Klausur (Fach, Datum, Tage) · Kennzahlen Fällig (SR), Fehler, Karten fällig, Prüfungsreife % · Schnellaktionen Boss, Stoff, Visuals, Tagesmix, Folien, Plan · Empfehlungskarte („…wartet – das jetzt zu wiederholen bringt am meisten" / „Fehler üben") · „Heute laut Lernplan" mit Einheiten-Karten (LESEN / 5 FRAGEN) · Rückstand (überfällige Blöcke) · Tagesquests (3, mit Fortschritt, +XP, einlösbar) · Fächer-Fortschritt (Sterne, gelesen/trainiert, Reife %) · Abzeichen (5/27 sichtbar, Popup) · Trainingsdaten (Fragen, Sessions, Combo, Boss, Karten, gelesen) · Footer mit Pool-Infos.

**Training**: Setup mit Fächer-Pills (8 Fächer), Lernreihenfolge „Erst lesen / Frei" (learnFirst; bei „Erst lesen" und 0 gelesenen Einheiten öffnet Starten den Leser der ersten Einheit mit Hinweis), Modus (Standard / Fällige Wiederholung + Anzahl / Meine Fehler + Anzahl / Alle Fächer gemischt), Schwierigkeit (Adaptiv / Leicht / Mittel / Schwer), Prüfungsmodus (Boss-Kampf: 10 schwere Aufgaben, 3 Herzen, 15:00; Tagesmix: 10 Fragen aus allen Fächern), Buttons „Session starten (10 Fragen)" und „Quickie (5 Fragen)".

**Session/Boss-Ablauf** (Website exakt nachbilden): Fragekarte mit Meta-Zeile (`TRAINING/BOSS · Fach`, Schwierigkeit, `KI-Aufgabe` falls src=ai, `Frage n / m`), Herzen ♥♥♥ rechts, Fortschrittsbalken, Fragekarte (Einheit, Verlaufs-Chip, Frage), ggf. Hinweis „Einheit noch nicht gelesen" mit aufklappbaren Kernpunkten + „Als gelesen markieren (+10 XP)" + „Einheit im Stoff öffnen", Antwort-Textfeld (mehrzeilig, Wort-/Zeichenzähler, „Stichworte genügen"), „Prüfen", „Hinweis (KI) −5 XP (Boss −10)" max 3, „Weiß nicht", „Vorlesen" (AVSpeechSynthesizer, Deutsch-Stimme) · Nach Prüfen: „Deine Antwort", „Musterlösung", Stichwort-Chips, Zahlen-Chips, „Auto-Abgleich" (lokal: Stichwortdeckung ≥45 % = gut / ≥22 % = teilweise / sonst weicht ab; Zahl muss ±1 % passen), frühere Antwort, Selbstbewertung „Richtig / Halb / Daneben" mit Vorschlags-Markierung (lokal bzw. KI), KI-Aktionen „KI bewerten" (auto bei ≥12 Zeichen und nicht korrekt) und „KI-Erklärung", Hinweis-Boxen streamen nicht nötig; danach XP-Box (+XP, Combo) und „Weiter".

**Bewertung/XP/Level/Streak** (identisch zur Website, im Browser prüfen):
- XP pro richtiger Antwort: Basis 10 (leicht) / 20 (mittel) / 35 (schwer) × Combo-Multiplikator `1 + min(combo,10)*0.05` (Boss ×1.15); halb = Basis ×0.5; daneben 0; Hinweiskosten −5 (−10 im Boss) werden abgezogen (min 0). Combo bricht bei Halb/Daneben; jede 5er-Combo gibt +1 Herz (max 3).
- Level: `lvlMin(L) = 75·L·(L−1)`; `levelOf(xp)`: höchstes L mit `xp >= lvlMin(L+1)`. Anzeige „noch n XP bis Level L+1".
- Streak/Tageslog: `touchDay()` beim Sessionstart – `lastDay` = heute; war gestern → Streak+1, sonst 1; `ST.days[heute]` zählt `q` (Fragen), `r` (gelesen), `c` (Karten), `xp`.
- Mastery/Einheit: `recordAnswer`: `c += 1` (richtig) / `0.5` (halb), `a += 1`; `seen[q.id]=now`; `sr`: richtig → `box = min(5, box+1)`, `due = now + [0,1,3,7,14,30][box]·864e5`, `mistakes[q.id]` löschen; sonst `box=0`, `due = now+10min`, `mistakes[q.id]=1`. Einheiten-Sterne: `a<2` → 0, sonst `c/a ≥0.8→3, ≥0.6→2, ≥0.4→1`; `subjectMastery`: Sterne/ (3·Einheiten) %, „trainiert" = `mastery.a>0 || read`.
- Readiness (`readiness(s)`): `0.45·cov + 0.35·acc + 0.20·cardsPct` (cov = trainierte Einheiten/Einheiten, acc = mastery.c/a, cardsPct = Karten mit box>0 / alle Karten des Fachs), gerundet; Stufe good ≥65, mid ≥35.
- Quests: `ensureQuests()` täglich 3 aus Pool (12 Fragen/60 XP, 250 XP/80, Boss/70, 15 Karten/50, 3 schwere/70, 5er-Combo/60, Einheit lesen/40, 5 Lückentexte/60, Klausur-Sim/90, Tagesmix/50), Auswahl deterministisch aus Datum (`seed = yyyymmdd; sort((a,b)=>((seed*(a+7))%13)-((seed*(b+7))%13))` erste 3), Fortschritt in `qday`; einlösen wenn `p>=target`.
- XP-Regeln: Einheit als gelesen +10, Karte gewusst +5, Glossarbegriff neu geöffnet +2, Lückentext-Runde: XP nach Trefferquote (Website ansehen), Tagesmix +20 Bonus bei ≥10 Fragen, Klausur-Simulation XP + `questProgress('exam')`. `recordAnswer` zählt `questProgress('answers')` und bei schwer-richtig `hardCorrect`/`hard`.
- Badges: Liste wie Website (27 Stück, u. a. Erster Schritt, Feuerkette, Schwergewichte, Boss-Bezwinger, Kartenriese, 3/7 Tage, 500 XP, Fach-Profi, Probeklausur, Note-1-Kandidat …) – Texte/Test-Bedingungen aus der Website-Hilfe/Abzeichenliste übernehmen, Popup beim Freischalten.

**Abschluss (Summary)**: großer Prozentwert (Instrument Serif), „richtig: x von n", Balken, Richtig/Halb/Falsch + XP/Combo/Level, Level-Fortschritt, Tagesmix-Bonus, Boss-Ergebnis (bestanden ab 6/10) mit „Boss besiegt/nicht besiegt", Buttons „Nochmal"/„Fertig", Badge-Popup.

**Karten**: Setup (Fach, Anzahl/Boxen), Run: Karte vorn/hinten mit Flip-Animation, „Kenne ich / Nochmal" (Leitner-Boxen, XP +5 bei gewusst, `cards["unitId|f"]={box,due}`, `logDay('cards')`), Fortschritt, Abschluss; fällige Karten auf Start. Texte/Verhalten der Website ansehen.

**Stoff**: Fächer-/Einheitenliste (gelesen ✓, Sterne, Dauer, Anzahl Fragen/Karten) · **Leser**: Titel, Meta (Fach, Einheit i/n, Dauer, Sterne), Kernpunkte-Liste „Erst denken, dann aufdecken" (Zeile tippen → Kurztext + „zeigen"/verbergen, Auge, „Alle aufdecken"), Erklärung als WKWebView-Dokument (`/api/v1/render/unit/...`, theme reading; Textgröße-Steuerung Aa/100 % als `fontSize` übergeben – pro Fach/Einheit merken), Glossar-Bereich (Begriffe antippen → Definition), „Konzeptkarte" (Sheet mit `/render/conceptmap`), „Spickzettel" (Sheet: Dokument wird wie auf der Website **clientseitig aus den Fachdaten** gebaut und als Markdown+TeX-HtmlBlock (`render.js`/`LernHtml.fragmentDoc`, theme reading) gerendert: Kopf mit Fachname, Datum, Prüfungsreife %, Klausurdatum/Minuten/Punkten, Hilfsmittel, Stolpersteine, Klausurfallen je Einheit [E1…], Kernpunkte aller Einheiten, Formelsammlung (aus den `$…$`-Formeln der Kernpunkte), Glossar, letzte Simulationen; Teilen-Funktion), „Lückentext" (Cloze-Screen: Sätze mit Eingabefeldern, prüfen, XP, Runde ok/total), „Als gelesen markieren (+10 XP)", „Erklär's mir (Feynman)" (Modal: eigener Text → `/ai/feynman` → Score, Feedback, fehlende Punkte, XP), Quellen/Unit-Slides-Links zu Folien.
**Glossar-Screen** (Filter, Suche, aufklappbar; `glossaryKnown` +2 XP beim ersten Öffnen) · **Cloze-Screen** · **Sheet/Schickzettel** (Teilen möglich).

**Folien**: Liste nach Fach (Deck-Titel, Art, Seiten), Viewer: Seitenbild (`/api/v1/slides/{id}/pages/{n}/image?dpi=…`), Zoom (Pinch/Buttons), Text der Folie, eigene Notiz pro Folie (gespeichert in `ST.notes[deckId#page]`), „KI erklärt diese Folie" (`/ai/slide`), Blättern (← → / Wischen, Seite n/m), Textsuche „In diesem Dokument suchen" mit Treffern (springt zur Seite, Angabe „Seite x/y"), Volltextsuche über alle Decks (`/api/v1/slides/search`). Verhalten der Website (Viewer-Layout, Zoom?) ansehen.

**Visuals**: Liste (nach Fach/Unit gruppiert, 19 Widgets mit Titel + Blurb) · Detail: WKWebView mit `/api/v1/render/visual/{id}` (volle Interaktion!), darüber/unter dem Widget `tex`-Formel gerendert, Blurb; ggf. Konzeptkarte-Link.

**Klausur**: Setup (Fach, Dauer/Punkte aus `examCfg`: Fach-`exam` oder Defaults 90 min/60 P, Modus mit/ohne KI-Generierung `mockgen`, bestehende Simulation laden), Run: Timer, Fragen mit Punkten, Antwortfelder, Navigation zwischen Aufgaben (Übersicht), Abgeben, Ergebnis: Punkte, Note über Notenschlüssel (`noteFor(pct)`: ≥90→1,0; ≥85→1,3; ≥80→1,7; ≥75→2,0; ≥70→2,3; ≥65→2,7; ≥60→3,0; ≥55→3,3; ≥50→3,7; ≥45→4,0; sonst 5,0), Auswertung nach Einheiten/Schwachstellen, Musterlösungen, XP/Quest, Verlauf in `ST.exams`.

**Statistik (Stats)**: KPIs (Level/XP, Streak, Fragen beantwortet, Genauigkeit, Karten, Sessions, Boss-Siege, gelesene Einheiten), 12-Wochen-Heatmap aus `ST.days`, Prüfungsreife pro Fach (readiness), Fächer-Fortschritt, Exam-Countdowns, Simulationsergebnisse, Recommendations. Website als Referenz.

**Wochenplan (Week)**: Mo–So (Datum, Heute markiert), Blöcke des Tages aus `/api/v1/plan` (Fach, Einheit, Dauer, Typ) mit Abhaken (`planDone[blockId]=1`), Starten öffnet Leser/Session direkt, Tagesfortschritt.

**KI-Tutor**: Chat-Screen, Fach-/Einheitenkontext wählbar, Nachrichtenverlauf in `ST.tutor` gespeichert, Vorschlags-Chips (wie Website), Senden → `/api/v1/ai/chat` mit `messages` (+`unit_id`/`subject_id`), Antwort mit Markdown+LaTeX-Rendering (WKWebView / `render.js`), Ladeindikator, Fehler-Toast. Optional TTS.

**Suche**: globale Suche (Overlay/Screen) über Units, Glossar, Karten, Fragen, Folien (Volltext via `/api/v1/slides/search`), Treffergruppen mit Sprung zum Ziel.

**Hilfe**: Inhalte der Website-Hilfe (Übersicht, Rechenregeln/Spielregeln, Tipps, Daten & Sync) 1:1 übernehmen (als scrollbare Seite).

**Mehr**: Fächer-Liste/Profil oben, Werkzeuge (Klausur, Folien, Visuals, KI-Tutor, Statistik, Wochenplan, Spickzettel, Suche, Hilfe, Server), Aktionen (Tagesmix, u. a.), Server-Screen (API-URL änderbar, Health/Verbindung, „Fortschritt vom Server geladen (XP)", Sync-Status/letzter Abgleich, manuell synchronisieren, Server-Info counts).

**Overlays/global**: Toast-Host unten, XP-Float, Badge-Popup, Begriff-Popup (im Reader via WebView), Feynman-Modal, Konzeptkarte-Sheet, Session-Übersicht-Sheet, Lade-/Fehlerzustände mit Retry, Offline-Hinweis (API nicht erreichbar → gecachte Daten/State anzeigen, Schreibvorgänge puffern und später syncen).

## 8. Definition of Done (prüfen, nicht behaupten)

- Xcode-Build (`xcodebuild -scheme Lernarena -destination 'platform=iOS Simulator,name=iPhone 16' build`) ohne Fehler; App startet im Simulator.
- Screenshots aus dem Simulator für Start, Training-Setup, Session (Frage + Feedback + Übersicht-Sheet), Summary, Karten, Stoff-Liste, Leser (mit KaTeX + Glossar), Visual-Detail (interaktiv), Folien-Viewer, Klausur-Ergebnis, Stats, Wochenplan, Tutor, Suche, Hilfe, Mehr/Server — visuell gegen die Website-Screenshots geprüft (Farben, Fonts, Texte, Abstände, Dark-Theme).
- Funktionstests im Simulator: Einheit lesen (Markierung +10 XP), Quickie-Session mit einer Frage beantworten (Prüfen → Auto-Abgleich → Selbstbewertung → XP) und prüfen, dass `GET /api/v1/state` die Änderung enthält (gleiche Schlüssel wie Web); danach Produktiv-State aus dem Backup wiederherstellen.
- KI-Tutor antwortet mit gerendertem LaTeX; Visual `islm` zeigt 6 Regler und reagiert; Folienbild lädt; Konzeptkarte rendert; Glossarbegriff im Leser zeigt Popup.
- Konfliktfall getestet: PUT mit falschem `If-Match` → 412 → Merge + Retry.
- Kein Screen ist ein Platzhalter; alle Texte deutsch wie Website; keine Secrets im Repo; Projekt auf Branch `ios` gepusht, Screenshots in `ios/docs/screenshots/`.

## 9. Liefern

Xcode-Projekt + Quellcode unter `ios/` im Lernarena-Repo, gepusht auf Branch `ios` (`git push -u origin ios`; `main` nicht anfassen), `ios/README.md` der App (Start, Struktur, API-URL, Hinweise zu Schriften/ATS, wie man den Simulator gegen den Tailnet-Server bzw. eine lokale Instanz laufen lässt), Screenshots unter `ios/docs/screenshots/`. Commits mit klaren Nachrichten und deiner Git-Identität (auf dem Mac konfiguriert; falls nicht: `git -c user.name=… -c user.email=…`). Kein Push in fremde Repos (Vavy nicht pushen), keine Änderungen am Server oder an der Web-App.
