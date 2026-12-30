/* KI-Backend (server.py proxyt GWDG). */
import { toast, notify } from './store.js';

export const AI = { ok: false };

export async function aiStatus() {
  try {
    const r = await fetch('/api/ai/status');
    const j = await r.json();
    AI.ok = !!j.ok; AI.model = j.model;
  } catch (e) { AI.ok = false; }
  notify();
}

/* wirft bei {error} und zeigt Toast (hint, explain, grade, generate) */
export async function ai(kind, payload) {
  try {
    const r = await fetch('/api/ai/' + kind, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j;
  } catch (e) { toast('KI nicht verfügbar: ' + e.message); throw e; }
}

/* roher Aufruf ohne Toast: liefert das JSON (auch {error}) – für chat, slide, feynman, mockgen */
export async function aiRaw(kind, payload) {
  const r = await fetch('/api/ai/' + kind, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  return r.json();
}
