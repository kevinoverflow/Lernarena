# Lernarena

Persönliche Klausur-Lernplattform (8 WiWi-Fächer, TU Dresden, Klausuren Feb/Mär 2027): **Web-App in React** + **JSON-API v1** für eine **native iOS-App in SwiftUI** (in Arbeit, siehe `app/IOS_PROMPT.md`).

## Struktur

```
app/        Backend + API v1 (Python stdlib, keine Abhängigkeiten)
  server.py        HTTP-Server: Web-App-Auslieferung, /api/v1/*, KI-Proxy (GWDG LLM), Folien-Rendering
  API.md           vollständige API-Dokumentation (Deutsch, inkl. Swift-/WKWebView-Hinweise)
  openapi.json     OpenAPI 3.1 (31 Pfade)
  IOS_PROMPT.md    Bauauftrag/Prompt für die native Swift-iOS-App
  render.js        gebündelter HTML-Renderer (Markdown→HTML, KaTeX, Reader/Visual/Konzeptkarte) für WKWebView
  visuals.js       interaktive Widgets (19 Stück, SVG/Canvas + KaTeX) + Konzeptkarte
  visuals_meta.json Metadaten der Widgets (ohne Render-Funktionen)
  app_data.js      generierter Inhalt: 8 Fächer, 89 Einheiten, 678 Fragen, 574 Karten, 392 Clozes, 431 Glossarbegriffe, Plan, Folien-Metadaten
  slides_index.json / slides_text.json.gz / slides_text/   Folien-Metadaten, Volltextindex, Seitentexte
  katex/ fonts/    KaTeX-Distribution und Web-Fonts (Space Grotesk, Instrument Serif, JetBrains Mono, Source Serif 4)
  react_dist/      Produktions-Build der Web-App (wird von server.py unter / ausgeliefert)
  lernarena.service  systemd-Unit (Referenz)
react/      Web-App (Vite + React 19)
  src/lib/         store.js (State), logic.js (XP/Level/Mastery/SR/Quests/Readiness), data.js, util.js, ai.js, ui.js
  src/views/       Home, TrainSetup, Boss, Session, Summary, Cards, CardsRun, Stoff, Folien, Visuals, Klausur, Stats, Sheet, Week, Tutor
  src/components/  Nav, Top, Overlays (Help/Search/Feynman/ConceptMap/Badge/TermPop), Html, Toasts, …
  src/styles/app.css   Design-Tokens & Styles (Dunkel-Theme, Orange-Akzent, Typografie)
  public/          app_data.js, visuals.js, fonts (Build-Inputs)
subjects/   Rohdaten subject.json je Fach (Einheiten mit content_md/nuggets/check, Prüfungsdaten)
fonts-ttf/  statische TTF-Instanzen der Web-Fonts für die native SwiftUI-App (Namen/Tabelle in fonts-ttf/README.md)
```

## Backend starten

```bash
python3 app/server.py 8770 0.0.0.0
# → http://127.0.0.1:8770/         Web-App (app/react_dist)
# → http://127.0.0.1:8770/api/v1/health   API v1
# → http://127.0.0.1:8770/API.md   API-Doku
# → http://127.0.0.1:8770/openapi.json
```

- Nur Python-3-Stdlib. `pdftoppm` (poppler) wird nur für `/api/v1/slides/{deck}/pages/{n}/image` gebraucht.
- Lernstand: `app/state.json` (per Env `LERN_STATE_FILE` änderbar); wird mit der Web-App geteilt.
- KI: OpenAI-kompatibler Endpunkt (GWDG `chat-ai.academiccloud.de/v1`); Key aus `HERMES_CUSTOM_GWDG_API_KEY` oder `~/.hermes/.env`. Ohne Key laufen alle nicht-KI-Funktionen, AI-Tasks antworten `503`.
- **Keine Secrets im Repo** (Key, State, AI-Cache, `.pagecache` sind ausgeschlossen).

## Web-App bauen

```bash
cd react
npm ci
bash build.sh      # Testbuild (dist/)
bash release.sh    # Produktionsbuild → ../app/react_dist
```

## API (Kurzfassung)

Alles unter `/api/v1/*`, kein Login (nur lokales Netz/Tailnet), gzip + ETag/304:

- Inhalte: `/meta`, `/catalog`, `/subjects`, `/subjects/{id}`, `/units/{id}`, `/questions`, `/cards`, `/clozes`, `/glossary`, `/plan`
- Folien: `/slides`, `/slides/{deck}`, `/slides/{deck}/pages/{n}/image|text`, `/slides/search?q=`
- Visuals: `/visuals`, `/visuals/{id}`; **WKWebView-fertige HTML-Seiten**: `/render/unit/{unitId}`, `/render/visual/{id}`, `/render/conceptmap/{unitId}`
- State-Sync: `GET/PUT /state` mit `ETag` + `If-Match` (412-Konflikt mit Serverstand)
- KI: `POST /ai/{chat,hint,grade,explain,feynman,slide,generate,mockgen}`

Vollständig: [`app/API.md`](app/API.md) · [`app/openapi.json`](app/openapi.json).

## Native iOS-App (SwiftUI)

Bauauftrag: [`app/IOS_PROMPT.md`](app/IOS_PROMPT.md). Die Swift-App liegt später unter `ios/` (Xcode-Projekt) in diesem Repo und nutzt dieselbe API v1 wie die Web-App; der Lernstand wird über `/api/v1/state` mit der Web-App synchronisiert.

## Hinweise

- Die Expo-App (`mobile/`) war ein Zwischenschritt und ist stillgelegt (nicht in diesem Repo).
- Inhalte stammen aus eigenen Lernunterlagen/Kursmaterialien; Repo ist privat, keine Weitergabe.
- Folien-PDFs sind nicht enthalten (nur extrahierte Seitentexte + Metadaten); Folienbilder brauchen die PDFs auf dem Server.
