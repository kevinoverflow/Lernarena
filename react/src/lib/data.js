/* Daten aus app_data.js (window.APP_DATA) und visuals.js (window.VIS). */
export const D = window.APP_DATA;
export const S = D.subjects;
export const byId = Object.fromEntries(S.map(s => [s.id, s]));
export const COLORS = Object.fromEntries(S.map(s => [s.id, s.color]));

/* Fragen mit Einheit/Fach-Refs anreichern (wie im Original beim Laden) */
for (const s of S) {
  for (const u of s.units) {
    for (const q of u.qs) { q.unit = u.id; q.sub = s.id; q.unitTitle = u.title; }
  }
}

byId['ALL'] = { id: 'ALL', short: 'Gemischt', name: 'Alle Fächer gemischt', color: '#c084fc', exam_date: '2027-02-09', units: [] };

export const DECKS = Object.fromEntries(
  Object.entries(D.slides || {}).flatMap(([sub, arr]) => arr.map(d => [d.id, { ...d, subject: sub }]))
);

export function visList() { return window.VIS || []; }
export function visUnit(v) {
  const s = byId[v.sub]; if (!s) return null;
  return s.units.find(u => (v.match || []).some(m => u.title.toLowerCase().includes(m.toLowerCase()))) || null;
}
export function visForUnit(sub, unit) {
  return (window.VIS || []).filter(v => v.sub === sub && (v.match || []).some(m => unit.title.toLowerCase().includes(m.toLowerCase())));
}
