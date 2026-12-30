# Lernarena React-Port — Vertrag für die View-Komponenten

Quelle: `/home/service/uni/_lernmaterial/app/app.html` (Original, Vanilla JS, eine Datei).
Ziel: `/home/service/uni/_lernmaterial/react/` (Vite + React 19, JSX, plain JS).

Die Ansichten werden 1:1 portiert: **gleiche Texte, gleiche CSS-Klassen, gleiche DOM-Struktur**.
Das CSS (`src/styles/app.css`) ist unverändert aus dem Original übernommen — es greift nur, wenn
die Klassennamen exakt stimmen. Keine neuen Styles erfinden, keine Inline-Styles weglassen,
die im Original stehen (sie tragen teils Layout).

## Was schon existiert (nicht ändern!)

| Datei | Inhalt |
|---|---|
| `src/lib/store.js` | `ST` (persistierter Lernstand), `V` (flüchtiger UI-/Session-Zustand, mutierbar), `view`, `OV` (Overlays), `UI`, `save()`, `notify()`, `toast(msg)`, `useApp()`, `setView(v)`, `setV(obj)`, `setFocus(on)`, `cycleRead()`, `READ`, `showBadges(list)`, `resetAll()`, `pullState()`, `pushState()` |
| `src/lib/data.js` | `D` (APP_DATA), `S` (Fächer), `byId` (inkl. `byId.ALL`), `COLORS`, `DECKS` (Foliensätze nach id), `visList()`, `visUnit(v)`, `visForUnit(sub, unit)` |
| `src/lib/util.js` | `today, parseD, fmtD, daysTo, isoLocal, esc, inlineMd, rich, mdToHtml, splitSections, typeset, subInk, norm, nums, localCheck, keyTerms, ansAnalysis, speechText, speak, stopSpeak, micSupported, dictation, fmtClock, fmtWait, normAns` |
| `src/lib/logic.js` | `lvlMin, levelOf, lvlInfo, BADGES, allBadges, checkBadges, QUEST_POOL, ensureQuests, questProgress, claimQuest, logDay, addXp, touchDay, mastery, unitStars, subjectMastery, recordAnswer, qPool, adaptiveDiff, pickWeighted, srDue, dueCardCount, mistakesList, readiness, planDayFor, BLOCK_TYPE, cardPool, dueCards, EXAM_CFG, examCfg, noteFor, buildSearchIndex, seedRand, dailyPool, flow, startSession, nextQuestion, startSR, startMistakes, startSingleQuestion, startDaily, startUnitQuiz, startCards, startExam` |
| `src/lib/ai.js` | `AI` (`AI.ok`, `AI.model`), `aiStatus()`, `ai(kind, payload)` (wirft + Toast), `aiRaw(kind, payload)` (rohes JSON, auch `{error}`) |
| `src/lib/ui.js` | `nav(v)`, `openHelp, openSearch, openFeynman, openConceptMap, openTermPop(term, def, rect), closeMore, toggleMore, baseTitle, openUnitReader(sid, unitId), openFolio(deckId, page)`, Re-Export `toast` |
| `src/components/Html.jsx` | `<Html html={...} tag="div" className="..." style={...} />` — hängt HTML-String ein und ruft `typeset()` für KaTeX. Für alles, was im Original `innerHTML` mit `inlineMd()/rich()/mdToHtml()` war. |
| `src/components/Hearts.jsx` | `<Hearts n={3} />` — Herzen im Fragekopf (ersetzt `heartRow(n)`) |
| `src/components/SubjectChips.jsx` | `<SubjectChips cur={sid} onPick={id => ...} />` — Fach-Chips (`subjectChips`) |
| `src/components/PlanBlock.jsx` | `<PlanBlock b={block} date={iso} i={index} />` — Planblock-Zeile (ersetzt `planBlockHtml`) |
| `src/components/Top.jsx`, `Nav.jsx`, `Toasts.jsx`, `Overlays.jsx` | Kopfzeile, Navigation, Toasts, Hilfe/Suche/Abzeichen/TermPop/Feynman/Konzeptkarte — fertig |
| `src/App.jsx` | Router: `view` → Komponente. Esc / `/` / `?` global. |

## Regeln

1. **Nur die eigene(n) Datei(en) schreiben.** Keine Änderungen an `lib/`, `components/`, `App.jsx`, `app.css`, `package.json`.
   Fehlt etwas im Vertrag, baue es lokal in der View (kleine Helfer in der View-Datei) und melde es im Abschluss.
2. **Zustand**:
   - `ST` wird mutiert und danach `save()` (persistiert + `notify()` → Re-Render).
   - `V` ist ein mutierbares Modul-Objekt (wie das globale `V` im Original). Werte, die nur diese Ansicht
     betreffen (z. B. `V.stoffSub`, `V.folPage`, `V.examSim`), dürfen direkt gesetzt werden.
     Danach `notify()` aufrufen (oder `save()`), damit React neu rendert.
   - Reine Formular-/Eingabezustände (Textarea-Inhalt, offene Dropdowns, Suchfeld) mit `useState`.
   - Beim Betreten der Ansicht nötige Defaults setzen (`if(!V.stoffSub) V.stoffSub='privatrecht'`), wie im Original.
3. **Rendern**: `const { ST, V, view } = useApp();` am Komponentenanfang → Komponente rendert bei jedem `notify()` neu.
   Für HTML-Strings `<Html .../>` benutzen. Für Markdown-Abschnitte: `<Html className="md secbody" html={mdToHtml(sec.body)} />`.
4. **Events**: `onClick={...}` statt `document.getElementById(...).onclick`. Keine `id`-Wiring mehr nötig —
   aber **`id`-Attribute, die im Original stehen, dürfen bleiben** (schadet nicht, CSS/Testbarkeit).
5. **Timer**: `setInterval` in `useEffect` mit Cleanup (`return () => clearInterval(...)`). Der Timer-Zustand
   darf in `V` liegen (z. B. `V.timeLeft`), das Intervall aber im Effect.
6. **Keine Emoji** hinzufügen; alle Texte deutsch wie im Original.
7. **Sprechen/Diktieren**: `dictation(baseText, onText)` aus `util.js` (setzt den Wert über Callback statt DOM-Event).
8. **Syntax prüfen** (nicht bauen, kein npm): `cd /home/service/uni/_lernmaterial/react && ./node_modules/.bin/esbuild src/views/DEINE.jsx --loader:.jsx=jsx --outfile=/dev/null` — muss fehlerfrei durchlaufen.
9. Antworte am Ende mit: geschriebene Dateien, was du bewusst weggelassen hast, was in den Shared-Modulen fehlt.

## Verhalten, das im Original über DOM-IDs lief

- `nav('daily')` gibt es nicht mehr einzeln: `startDaily` aus `logic.js` direkt aufrufen (Nav macht das schon).
- `render()`/`renderX()` gibt es nicht: nach Zustandsänderung `notify()`.
- `openUnitReader`, `openFolio`, `nav` kommen aus `lib/ui.js`.
- `showBadges(got)` (Abzeichen-Popup) kommt aus `store.js`; Aufrufer im Original: `setTimeout(()=>showBadges(got), 350)`.
- `claimQuest(i)` (logic.js) nutzt intern `save()`/`notify()`.
