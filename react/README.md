# Lernarena — React-Port

Port der Lernarena (`../app/app.html`, Vanilla JS, eine Datei) nach **React 19 + Vite**.
Design, Texte und DOM-Klassen sind 1:1 übernommen; das CSS ist unverändert aus dem
Original extrahiert (`src/styles/app.css`, inkl. der „Wissensarchiv“-Theme-Schicht).

## Struktur

```
src/
  main.jsx            Einstieg (KaTeX, CSS, globale Helfer für visuals.js, Fehlersammler __errs)
  App.jsx             Shell: Top-Zeile, Nav, Router view → Komponente, Overlays, globale Tasten (Esc / ? / )
  styles/app.css      komplettes CSS aus app.html (Zeilen 13–1374)
  lib/
    store.js          ST (Lernstand, localStorage lernarena:v1 + Server-Sync), V (flüchtiger Zustand),
                      OV (Overlays), toast, floatXp, showBadges, save/notify, pullState/pushState
    data.js           APP_DATA/Zugriffe (S, byId, DECKS, visForUnit …), Fragen mit Einheit/Fach-Refs
    util.js           Format/Datum, inlineMd/rich/mdToHtml, KaTeX-typeset, Antwort-Abgleich (localCheck,
                      ansAnalysis), Vorlesen/Diktieren, fmtClock/fmtWait/normAns
    logic.js          Level/Abzeichen/Quests/XP/Streak/Mastery/SR/readiness/Pools, Sessions-Start
                      (startSession, startSR, startMistakes, startDaily, startUnitQuiz, startCards, startExam),
                      Klausur-Konfiguration, Suchindex, flow.RESUME
    ai.js             AI-Status, ai(kind,payload) (wirft+Toast), aiRaw(kind,payload)
    ui.js             nav(), Overlays öffnen/schließen, baseTitle, openUnitReader, openFolio
    boot.js           Streak-Pflege, ensureQuests, aiStatus, pullState, Fokus wiederherstellen
  components/
    Top.jsx Nav.jsx Toasts.jsx PlanBlock.jsx SubjectChips.jsx Hearts.jsx Html.jsx
    Overlays.jsx      BadgePopup, HelpOverlay, TermPop, FeynmanOverlay, ConceptMapOverlay, SearchOverlay
    ErrorBoundary.jsx fängt Renderfehler einer Ansicht ab
  views/
    Home.jsx TrainSetup.jsx Boss.jsx Session.jsx Summary.jsx Cards.jsx CardsRun.jsx Stoff.jsx
    Folien.jsx Visuals.jsx Klausur.jsx Stats.jsx Sheet.jsx Week.jsx Tutor.jsx
```

Daten kommen weiter aus `public/app_data.js` (→ `/app_data.js`) und `public/visuals.js`
(→ `/visuals.js`); Schriften aus `public/fonts/` (→ `/fonts/…`). KaTeX kommt als npm-Paket.

### Zustandsmodell

Wie im Original: `ST` wird mutiert, danach `save()` (persistiert lokal, schiebt auf `/api/state`
und `notify()`). `notify()` triggert React über `useSyncExternalStore` (`useApp()`).
`V` ist das flüchtige UI-/Session-Objekt (wie das globale `V` im Original) — vor einem neuen
Session-Start wird es in-place geleert (`setV()`). Reine Eingaben (Textarea, Suche, Filter)
liegen in `useState`. Timer sind `useEffect`-Intervalle.

`CONTRACT.md` beschreibt die Schnittstelle der Module (war die Vorgabe für die View-Ports).

## Befehle

```bash
npm install                # einmalig

bash build.sh              # Testbuild nach dist/ (base '/', preview auf :8772)
bash preview.sh            # vite preview, Port 8772, /api + /slides → LERN_BACKEND (Default 127.0.0.1:8770)

bash release.sh            # Produktionsbuild nach ../app/react_dist (base '/')
```

Deployment (läuft): `lernarena.service` (Port 8770) liefert die React-App unter **`/`** aus
(`server.py`: `/`, `/index.html`, `/app.html` → `app/react_dist/index.html`; `/assets/*` →
`app/react_dist/assets`; `/react/` funktioniert weiter als Alias). Die alte Vanilla-Fassung
`app/app.html` liegt nur noch als Datei im Verzeichnis (Backup), wird aber nicht mehr geroutet.
Lernstand: `state.json` + `localStorage`-Schlüssel `lernarena:v1`.

`server.py` hat dafür Ergänzungen (Backup des Vorher-Stands: `server.py.bak-react-port`):
`LERN_STATE_FILE`-Env-Override für `STATE_FILE` (Testserver mit eigenem Lernstand), `/react/`-Routen,
Assets-Route und die Root-Route auf den React-Build.

## Geprüft (Desktop 1360 px + Mobil 390 px, Headless-Browser)

- 11 Ansichten: `#main`-Text **identisch** zum Original (Difflib-Ratio 1.0, bis auf ein
  absichtlich entferntes ▶ in zwei Buttons, das das Original per `stripUiEmoji()` entfernt).
  Pixelvergleich der Screenshots: mittlere Abweichung < 0.3/255 (nur Antialiasing).
- Durchgespielt: Session (Antwort prüfen → Auto-Abgleich → Selbstbewertung → Herzen → Summary →
  Nochmal), Skip-Pfad, Boss-Timer + Fokus-Modus, Training-Setup inkl. learn-first-Umleitung in den
  Leser und Resume-Panel, Leser (Kernpunkte, Abschnitte, Begriffs-Popover, als gelesen markieren,
  Konzeptkarte, Erklär's mir), Unit-Quiz, Karteikarten (Umdrehen/Gewusst), Folien-Viewer
  (Bild, Pfeiltasten, Zoom), Klausur-Simulation komplett (Lauf → Bewertung → Ergebnis → Abzeichen),
  Visuals, Lückentext, Glossar + MC, Wochenplan (abhaken), Spickzettel, Suche (Tippen, ↑↓, Enter),
  Hilfe, KI-Tutor-Chat, KI-Hinweis, Lesegröße.
- Keine JS-Fehler (`window.__errs` leer) in allen Läufen.

## Bewusste Abweichungen

- `stripUiEmoji()` / `stripHeadEmoji()` entfallen: die Texte sind ohne Emoji portiert (⏳ im
  Rückstand-Titel, ▶ vor zwei Stoff-Buttons).
- Direkt-Renderer (Summary, Karteikarte, Klausur, Tutor) sind reguläre Komponenten; die
  Tastatur-Shortcuts (1/2/Enter, ←/→ in Folien) hängen jetzt an der jeweiligen Ansicht.
- Fehler einer Ansicht landen in einer ErrorBoundary statt in einer leeren Seite.
