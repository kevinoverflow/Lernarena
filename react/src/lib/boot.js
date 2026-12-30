import { ST, save, setFocus, pullState } from './store.js';
import { ensureQuests } from './logic.js';
import { aiStatus } from './ai.js';
import { today, parseD, isoLocal } from './util.js';

export function boot() {
  // Streak-Pflege: lastDay älter als gestern → Serie zurücksetzen
  if (ST.lastDay) {
    const t = today(); const y = isoLocal(new Date(parseD(t).getTime() - 864e5));
    if (ST.lastDay !== t && ST.lastDay !== y) { ST.streak = 0; save(); }
  }
  ensureQuests();
  aiStatus();
  pullState();
  try { if (localStorage.getItem('lernarena:focus') === '1') setFocus(true); } catch (e) {}
}
