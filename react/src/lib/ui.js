/* Navigation, Overlays, Titel. */
import { ST, V, OV, UI, setView, notify, useApp, toast } from './store.js';
import { startDaily } from './logic.js';
import { S, byId, DECKS } from './data.js';
import { daysTo, stopSpeak } from './util.js';

export { toast, useApp };

export function nav(v) {
  if (v === 'daily') { startDaily(); return; }
  stopSpeak();
  UI.moreOpen = false;
  if (V && V.timer) { clearInterval(V.timer); V.timer = null; }
  setView(v);
}

export function baseTitle() {
  const nx = [...S].sort((a, b) => a.exam_date.localeCompare(b.exam_date)).find(x => daysTo(x.exam_date) >= 0);
  const di = nx ? daysTo(nx.exam_date) : null;
  document.title = nx ? `${di === 0 ? 'Klausur heute' : (di + ' T. bis ' + nx.short)} · Lernarena` : 'Lernarena';
}

export function openHelp() { OV.help = true; notify(); }
export function closeHelp() { OV.help = false; notify(); }
export function openSearch(prefill) { OV.search = { prefill: prefill || '' }; notify(); }
export function closeSearch() { OV.search = null; notify(); }
export function openFeynman() { OV.feynman = true; notify(); }
export function closeFeynman() { OV.feynman = false; notify(); }
export function openConceptMap() { OV.conceptMap = true; notify(); }
export function closeConceptMap() { OV.conceptMap = false; notify(); }
export function closeBadges() { OV.badges = null; notify(); }
export function closeTermPop() { OV.term = null; notify(); }
export function openTermPop(term, def, rect) { OV.term = { term, def, rect }; notify(); }
export function toggleMore() { UI.moreOpen = !UI.moreOpen; notify(); }
export function closeMore() { UI.moreOpen = false; notify(); }

/* Sprung in den Stoff-Leser / Folien-Viewer */
export function openUnitReader(sid, unitId) {
  if (!byId[sid]) return;
  V.stoffSub = sid; V.stoffMode = 'lesen'; V.readUnit = unitId; nav('stoff');
}
export function openFolio(deckId, page) {
  const d = DECKS[deckId]; if (!d) return;
  V.folSub = d.subject; V.folDeck = deckId; V.folPage = page || 1; nav('folien');
}
