# Lernarena API v1 (für die native Swift-App)

Backend: `server.py` (systemd `lernarena.service`), Port **8770**.
Die Web-App (React unter `/`) benutzt weiter ihre alten Endpunkte (`/api/state`, `/api/ai/*`);
alle hier beschriebenen Endpunkte liegen unter **`/api/v1/`** und sind die stabile Schnittstelle
für die Swift-App. Maschinenlesbar: [`openapi.json`](./openapi.json).

## Basis-URL & Zugriff

| Umgebung | Base-URL |
|---|---|
| Tailnet (iPhone mit Tailscale) | `http://100.69.66.54:8770` oder `http://hermes.tailebb8ec.ts.net:8770` |
| Lokal auf dem Server | `http://127.0.0.1:8770` |

- **Nur lokal / Tailnet**: der Server erlaubt nur Client-IPs `127.0.0.1`, `::1` und `100.*` (Tailnet).
- **Kein Login/Token** (Vertrauensmodell Tailnet). CORS ist offen (`*`), `PUT`/`DELETE` nicht nötig.
- **gzip**: bei `Accept-Encoding: gzip` werden JSON/HTML-Antworten > 1 KB komprimiert (URLSession macht das automatisch).
- **ETag / If-None-Match**: alle großen GET-Endpunkte liefern ein `ETag`; mit `If-None-Match` antwortet der Server `304 Not Modified` (Body leer, `ETag` bleibt). Ideal für Swift-Cache.
- **Timestamps** sind lokale Serverzeit `YYYY-MM-DDTHH:MM:SS` (Europe/Berlin).
- **Fehlerformat** (v1): `{"ok": false, "error": {"code": "...", "message": "..."}}` mit passendem HTTP-Status (`400`, `404`, `412`, `502`, `503`).

**iOS ATS-Hinweis**: die Tailnet-URL ist `http`. In `Info.plist` entweder
`NSAppTransportSecurity → NSAllowsArbitraryLoads = true` (nur für dieses persönliche Netz ok) oder
`NSExceptionDomains` für `hermes.tailebb8ec.ts.net` (und ggf. `100.69.66.54`) mit `NSExceptionAllowsInsecureHTTPLoads = true`.

---

## Endpunkt-Übersicht

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/v1/health` | Health, AI-Status, Zähler |
| GET | `/api/v1/meta` | App-Metadaten: Fächer-Summaries, Plan, Decks, Visuals, Assets |
| GET | `/api/v1/catalog` | Kompletter Inhalt (alle Fächer inkl. Einheiten/Fragen/Karten/Clozes/Glossar) |
| GET | `/api/v1/subjects` | Liste Fächer (Summaries) |
| GET | `/api/v1/subjects/{subjectId}` | Komplettes Fach (`subject.json`-Modell) |
| GET | `/api/v1/units/{unitId}` | Einheit + Fach-Summary + Glossar + passende Visuals |
| GET | `/api/v1/questions` | Fragenbank, Filter: `subject`, `unit`, `difficulty`, `src`, `limit`, `offset` |
| GET | `/api/v1/cards` | Karteikarten, Filter: `subject`, `unit` |
| GET | `/api/v1/clozes` | Lückentexte, Filter: `subject` |
| GET | `/api/v1/glossary` | Glossar, Filter: `subject` |
| GET | `/api/v1/plan` | Lernplan (`plan.json`-Struktur: today/exams/days) |
| GET | `/api/v1/slides` | Alle Foliensätze (Decks) |
| GET | `/api/v1/slides/{deckId}` | Deck + Seitentexte |
| GET | `/api/v1/slides/{deckId}/pages/{page}/text` | Text einer Folie |
| GET | `/api/v1/slides/{deckId}/pages/{page}/image?dpi=100` | Folie als JPEG (gerendert, gecacht; `dpi` 60–160) |
| GET | `/api/v1/slides/search?q=...` | Volltextsuche im Folientext |
| GET | `/api/v1/visuals` | Alle interaktiven Visuals (Metadaten) |
| GET | `/api/v1/visuals/{visualId}` | Ein Visual (Metadaten + Render-URL) |
| GET | `/api/v1/render/unit/{unitId}?theme=reading&fontSize=17` | **Fertige HTML-Seite** für WKWebView (Markdown + KaTeX + Glossar-Popups) |
| GET | `/api/v1/render/visual/{visualId}?fontSize=14` | Fertige HTML-Seite für WKWebView (interaktives Widget) |
| GET | `/api/v1/render/conceptmap/{unitId}` | Fertige HTML-Seite: Konzeptkarte (SVG) |
| GET | `/api/v1/state` | Lernstand (`{updated, state}`) + `ETag` |
| PUT/POST | `/api/v1/state` | Lernstand speichern (optimistic concurrency via `If-Match` / `base_updated`) |
| GET | `/api/v1/ai/status` | AI-Verfügbarkeit + Task-Liste |
| POST | `/api/v1/ai/{task}` | KI-Aufgaben: `chat`, `hint`, `grade`, `explain`, `feynman`, `slide`, `generate`, `mockgen` |

---

## Datenmodelle

Alle Felder sind so, wie sie auch die Web-App nutzt (deutsch, Markdown + TeX in Strings).

### SubjectSummary (`/api/v1/subjects`, `/api/v1/meta`)
```json
{ "id": "makro", "name": "Makroökonomik", "short": "Makro", "color": "#60a5fa",
  "exam_date": "2027-02-25", "exam": { "time": "11:10", "duration_min": 90, "points": 60, "format": "..." },
  "unitCount": 13, "questionCount": 98, "cardCount": 89,
  "clozeCount": 45, "glossaryCount": 55, "hours": 19.5 }
```

### Subject (komplett, `/api/v1/subjects/{id}` → `subject`)
```
id, name, short, color, exam_date, exam{}, overview, risks[],
units[]:
  id, index, title, hours, goals[], nuggets[[titel, text], ...], md (Markdown mit $…$),
  risks[], slides[], cards[]: {id, f, b, unit, sub, unitTitle},
  qs[]: {id, d ("leicht"|"mittel"|"schwer"), q, a, src, unit, sub, unitTitle}
glossary[]: {id, t (Begriff), d (Definition), u (unitId), sub}
clozes[]:   {id, q (Text mit ___ Lücken), a [Lösungen], sub}
```
Die IDs sind stabil und global eindeutig (z. B. `privatrecht-u01`, `makro-u07-c03`, `makro-u07-k05`, `gbas-cz03`).

### Question
```json
{ "id": "makro-u07-c03", "d": "schwer", "q": "Aufgabentext …", "a": "Musterlösung …",
  "src": "check", "unit": "makro-u07", "sub": "makro", "unitTitle": "IS-LM-Modell" }
```
`questionCount` gesamt: 678. Filter z. B. `/api/v1/questions?subject=makro&difficulty=schwer`.

### Card (Karteikarte)
```json
{ "id": "makro-u07-k05", "f": "Vorderseite (Frage)", "b": "Rückseite (Antwort)",
  "unit": "makro-u07", "sub": "makro", "unitTitle": "IS-LM-Modell" }
```
### Cloze
```json
{ "id": "gbas-cz03", "q": "Global Bike … (___ US00, Werk Dallas) …", "a": ["Buchungskreis"], "sub": "gbas" }
```
### GlossaryEntry
```json
{ "id": "gbas-g012", "t": "Abstimmkonten", "d": "Definition …", "u": "gbas-u03", "sub": "gbas" }
```
### Visual
```json
{ "id": "islm", "sub": "makro", "title": "IS-LM: Gütermarkt trifft Geldmarkt",
  "blurb": "Regler schieben: …", "match": ["IS-Kurve", "LM-Kurve"],
  "tex": "IS:\\; Y=… ||| LM:\\; i=…", "units": ["makro-u07", "makro-u08"],
  "renderHtml": "/api/v1/render/visual/islm" }
```
### Deck / SlidePage
```json
// /api/v1/slides → decks[]
{ "id": "privatrecht-01", "subject": "privatrecht", "title": "VL 9", "kind": "Vorlesung",
  "pages": 27, "path": "Privatrecht/VL 9.pdf", "textpages": 26 }
// /api/v1/slides/privatrecht-01 → { deck, pages: [{page, text}], imageBase }
```
### Plan (`/api/v1/plan` → `plan`)
Struktur aus `plan.json`: `{ "today": "...", "exams": [...], "days": [...] }` (Blöcke mit Fach, Einheit, Dauer, Datum).

---

## 1. Meta & Katalog

`GET /api/v1/meta` (ca. 16 KB gzip) – Einstiegspunkt der App:

```json
{
  "apiVersion": "1", "app": "lernarena", "serverTime": "2026-12-30T18:44:13",
  "generated": "auto",
  "counts": { "subjects": 8, "units": 89, "questions": 678, "cards": 574,
              "clozes": 392, "glossary": 431, "decks": 158, "visuals": 19 },
  "subjects": [ SubjectSummary… ],
  "plan": { … },
  "decks": [ {"id":"gbas-01","subject":"gbas","title":"…","kind":"…","pages":42,"textpages":42} ],
  "visuals": [ Visual… ],
  "ai": { "ok": true, "model": "deepseek-v4.1-flash-1017", "genModel": "qwen3-30b-a3b-instruct-2507",
          "tasks": ["chat","hint","grade","explain","feynman","slide","generate","mockgen"] },
  "assets": { "css": "/lernarena.css", "katexBase": "/katex/", "fontsBase": "/fonts/",
              "visualsJs": "/visuals.js", "renderJs": "/render.js" },
  "endpoints": { "state": "/api/v1/state", "ai": "/api/v1/ai/{task}",
                 "render": "/api/v1/render/{unit|visual|conceptmap}/{id}" }
}
```

`GET /api/v1/catalog` – alles auf einmal (Fächer vollständig, Slides-Mapping, Plan, Visuals; ca. 265 KB gzip, mit ETag). Für „Offline-Kopie beim ersten Start“ geeignet.

## 2. Fächer & Einheiten

- `GET /api/v1/subjects` → `{ "subjects": [SubjectSummary…] }`
- `GET /api/v1/subjects/{subjectId}` → `{ "subject": Subject, "summary": SubjectSummary }`
- `GET /api/v1/units/{unitId}` → `{ "subject": SubjectSummary, "unit": Unit (inkl. md, nuggets, qs, cards), "glossary": [GlossaryEntry…], "visuals": [Visual…] }`
  – ideal für den Leser-Screen: ein Request liefert alles zur Einheit.

## 3. Übungsdaten

- `GET /api/v1/questions?subject=makro&difficulty=schwer&src=check&unit=…&limit=50&offset=0`
  → `{ "total": 49, "offset": 0, "questions": [Question…] }`
- `GET /api/v1/cards?subject=makro&unit=…` → `{ "total": 89, "cards": [Card…] }`
- `GET /api/v1/clozes?subject=gbas` → `{ "total": 53, "clozes": [Cloze…] }`
- `GET /api/v1/glossary?subject=gbas` → `{ "total": 51, "entries": [GlossaryEntry…] }`

## 4. Folien

- `GET /api/v1/slides` → `{ "decks": [Deck…] }` (158 Decks, 3466 Seiten)
- `GET /api/v1/slides/{deckId}` → `{ "deck": Deck, "pages": [{"page":1,"text":"…"}], "imageBase": "/api/v1/slides/privatrecht-01/pages/{page}/image" }`
- `GET /api/v1/slides/{deckId}/pages/{page}/image?dpi=100` → JPEG (Größe ~80 KB bei dpi=100; `dpi` 60–160)
- `GET /api/v1/slides/{deckId}/pages/{page}/text` → `{ "text": "…", "page": 1, "deck": "makro-01" }`
- `GET /api/v1/slides/search?q=IS-LM` → `{ "q": "IS-LM", "hits": [{"deck","title","sub","kind","page","snippet"}…] }`

## 5. Visuals & HTML-Rendering für WKWebView

`GET /api/v1/visuals` liefert die 19 Widgets als JSON. Das eigentliche Widget ist JavaScript
(`/visuals.js`), das mit KaTeX und `/lernarena.css` im WebView läuft. Damit Swift nichts davon
nachbauen muss, liefert der Server **fertige HTML-Dokumente**, die direkt in eine `WKWebView`
geladen werden können (dunkles Design, KaTeX, Glossar-Popups, Konzeptkarte, Höhenmeldung):

| URL | Inhalt |
|---|---|
| `/api/v1/render/unit/{unitId}?theme=reading&fontSize=17` | Einheit als Lesetext (Markdown → HTML, KaTeX, antippbare Glossarbegriffe) |
| `/api/v1/render/visual/{visualId}?fontSize=14` | Interaktives Visual (z. B. `islm` mit 6 Reglern) |
| `/api/v1/render/conceptmap/{unitId}` | Konzeptkarte aus den Kernpunkten (SVG) |

`theme` ∈ `reading` (dunkel, Serif – Standard), `dark` (UI-Schrift), `paper` (hell).
Das Dokument schickt seine Höhe per `postMessage({__lernH, id, h})` an das Parents-Fenster
(falls eingebettet) – in Swift reicht `webView.evaluateJavaScript("document.body.scrollHeight")`
oder ein `WKScriptMessageHandler` auf `window.webkit.messageHandlers`.

**Swift-Snippet**
```swift
let url = URL(string: "\(base)/api/v1/render/unit/makro-u01?theme=reading&fontSize=17")!
webView.load(URLRequest(url: url))
```

## 6. Lernstand (State-Sync)

Der Lernstand ist ein freies JSON-Objekt (`state`) mit `updated`-Zeitstempel – dieselbe Datei, die
auch die Web-App über `/api/state` liest/schreibt (Standard: `app/state.json`). Aktuelle Schlüssel:
`xp, streak, lastDay, badges{}, mastery{unitId:{c,a}}, cards{}, history{}, quests{}, seen{},
tutor[], sessions, bossWins, read{unitId:1}, notes{}, glossaryKnown{}, sr{questionId:{box,due}},
mistakes{}, planDone{}, days{"YYYY-MM-DD":{r,q,c}}, exams[]`.

- `GET /api/v1/state` → `{ "updated": "2026-12-30T18:44:22", "state": { … } }` + `ETag: W/"…"`
  (leerer Stand: `{ "updated": null, "state": null }`)
- `PUT /api/v1/state` (oder `POST`) mit Body `{ "state": { … } }`:
  - Header `If-Match: <ETag>` **oder** Body-Feld `"base_updated": "<updated>"` → optimistische Sperre.
    Passt der Wert nicht zum aktuellen Stand: **`412`** mit `{ ok:false, error:{code:"conflict"},
    updated, etag, state }` (aktueller Serverstand inklusive – Client kann mergen und erneut senden).
  - Ohne `If-Match`/`base_updated`: Last-Write-Wins (wie Web-App).
  - Antwort: `{ "ok": true, "updated": "…", "etag": "W/\"…\"", "bytes": 1234 }`.

```bash
curl -X PUT http://127.0.0.1:8770/api/v1/state \
  -H 'Content-Type: application/json' -H 'If-Match: W/"6cb962800070e354a1e5"' \
  -d '{"state":{"xp":20,"read":{"makro-u01":1}}}'
```

## 7. KI-Endpunkte

`POST /api/v1/ai/{task}` mit JSON-Body. Antwort bei Erfolg: `{"ok": true, …Ergebnis…}`;
Fehler: HTTP 502 `{"ok": false, "error": {"code": "ai_failed", "message": "…"}}`
(503 `ai_not_configured`, 404 `unknown_task`). Antworten werden serverseitig gecacht
(`app/ai_cache.json`), daher sind Wiederholungen identischer Anfragen schnell und kostenlos.

| Task | Request-Body | Antwort |
|---|---|---|
| `chat` (Alias `tutor`) | `{messages:[{role:"user"\|"assistant", content}], unit_id?, subject_id?}` (letzte 8 Nachrichten) | `{ok, text}` |
| `hint` | `{unit_id, q, a, user_answer?}` | `{ok, text}` (1 Denkanstoß, max 2 Sätze) |
| `grade` | `{unit_id, q, a, user_answer}` | `{ok, verdict:"correct"\|"partial"\|"wrong", score:0–1, feedback}` |
| `explain` | `{unit_id, topic}` | `{ok, text}` |
| `feynman` | `{unit_id, text}` | `{ok, score:0–100\|null, feedback, missing:[…]}` |
| `slide` | `{id:"makro-01", page:3, question?}` | `{ok, text}` (Kernaussage, Punkte, Prüfungsfalle) |
| `generate` | `{unit_id, difficulty, nonce?}` | `{ok, q, a, difficulty}` |
| `mockgen` | `{subject:"makro", n:8, nonce}` | `{ok, items:[{u:unitIndex, d, p:Punkte, q, a}], subject}` |

`GET /api/v1/ai/status` → `{ ok, model, genModel, tasks:[…] }`

---

## 8. Legacy-Endpunkte (Web-App, nicht für Swift nötig)

`/api/state` (GET/POST, altes Format ohne ETag), `/api/ai/{status,hint,grade,explain,chat,feynman,slide,generate,mockgen}`,
`/api/slides`, `/api/slidetext/{deck}[/{page}]`, `/api/slideimg/{deck}/{page}?dpi=`, `/api/findslides?q=`,
`/lernarena.css`, `/katex/*`, `/visuals.js`, `/fonts/*`. Bleiben unverändert, damit die Web-App weiterläuft.

## 9. Swift-Client-Skizze

```swift
struct APIClient {
    let base = URL(string: "http://100.69.66.54:8770")!

    func get<T: Decodable>(_ path: String, as: T.Type) async throws -> T {
        var req = URLRequest(url: URL(string: path, relativeTo: base)!)
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        let (data, _) = try await URLSession.shared.data(for: req)
        return try JSONDecoder().decode(T.self, from: data)
    }
}

// Meta laden
struct Meta: Codable { let apiVersion: String; let subjects: [SubjectSummary]; let counts: Counts }
struct SubjectSummary: Codable, Identifiable {
    let id: String; let name: String; let short: String; let color: String
    let exam_date: String; let unitCount: Int; let questionCount: Int
}
struct Counts: Codable { let subjects: Int; let units: Int; let questions: Int }

// State mit Konfliktprüfung speichern
struct StateEnvelope: Codable { let updated: String?; let state: [String: JSONValue]? }
// PUT /api/v1/state, Header If-Match: etag; 412 → Serverstand aus der Fehlerantwort übernehmen/mergen.
```

Tipp: `openapi.json` lässt sich mit `swift-openapi-generator` direkt in typisierte Swift-Typen
generieren (`swift package plugin generate-code-from-openapi`), oder ihr nehmt die obigen
Structs und ergänzt nur die Felder, die die App wirklich braucht (`JSONDecoder` ignoriert
zusätzliche JSON-Felder automatisch).
