/* Spiel-Logik: Level, Abzeichen, Quests, XP, Mastery, Spaced Repetition, Pools, Pläne, Sessions-Start. */
import { ST, V, save, notify, toast, showBadges, setView, setV } from './store.js';
import { S, byId, D } from './data.js';
import { today, parseD, fmtD, daysTo, isoLocal } from './util.js';

/* ================= levels & badges ================= */
export const lvlMin = L => 75 * L * (L - 1);
export function levelOf(xp) { let L = 1; while (xp >= lvlMin(L + 1)) L++; return L; }
export function lvlInfo() {
  const L = levelOf(ST.xp), a = lvlMin(L), b = lvlMin(L + 1);
  return { L, a, b, pct: Math.min(100, Math.round((ST.xp - a) / (b - a) * 100)), next: b - ST.xp };
}
export const BADGES = [
  { id: 'first', ic: '', name: 'Erster Schritt', desc: 'Erste Frage beantwortet', test: () => Object.keys(ST.seen).length >= 1 },
  { id: 'combo5', ic: '', name: 'Feuerkette', desc: '5 richtig in Folge', test: () => (ST.bestCombo || 0) >= 5 },
  { id: 'combo10', ic: '', name: 'Unaufhaltsam', desc: '10 richtig in Folge', test: () => (ST.bestCombo || 0) >= 10 },
  { id: 'hard10', ic: '', name: 'Schwergewichte', desc: '10 schwere Aufgaben richtig', test: () => (ST.hardCorrect || 0) >= 10 },
  { id: 'boss1', ic: '', name: 'Boss-Bezwinger', desc: 'Einen Boss-Kampf bestanden', test: () => (ST.bossWins || 0) >= 1 },
  { id: 'bossPerf', ic: '', name: 'Ohne Kratzer', desc: 'Boss-Kampf 10/10', test: () => (ST.bossPerfect || 0) >= 1 },
  { id: 'cards50', ic: '', name: 'Kartenriese', desc: '50 Karten gewusst', test: () => (ST.cardsKnown || 0) >= 50 },
  { id: 'str3', ic: '', name: 'Drei am Stück', desc: '3 Tage in Folge gelernt', test: () => ST.streak >= 3 },
  { id: 'str7', ic: '', name: 'Woche voll', desc: '7 Tage in Folge gelernt', test: () => ST.streak >= 7 },
  { id: 'xp500', ic: '', name: 'Fleißig', desc: '500 XP gesammelt', test: () => ST.xp >= 500 },
  { id: 'xp2000', ic: '', name: 'Lernmaschine', desc: '2000 XP gesammelt', test: () => ST.xp >= 2000 },
  { id: 'lvl5', ic: '', name: 'Level 5', desc: 'Level 5 erreicht', test: () => levelOf(ST.xp) >= 5 },
  { id: 'tutor', ic: '', name: 'KI-Flüsterer', desc: '5 Fragen an den KI-Tutor', test: () => (ST.tutorAsked || 0) >= 5 },
  { id: 'reader', ic: '', name: 'Stoff-Leser', desc: '3 Einheiten im Stoff-Modus gelesen', test: () => Object.keys(ST.read || {}).length >= 3 },
  { id: 'cloze10', ic: '', name: 'Lückenfüller', desc: '10 Lückentexte gelöst', test: () => (ST.clozesDone || 0) >= 10 },
  { id: 'glossar25', ic: '', name: 'Glossar-Profi', desc: '25 Begriffe im Glossar gelernt', test: () => Object.keys(ST.glossaryKnown || {}).length >= 25 },
  { id: 'exam1', ic: '', name: 'Probeklausur geschrieben', desc: 'Erste Klausur-Simulation abgegeben', test: () => (ST.exams || []).length >= 1 },
  { id: 'exampass', ic: '', name: 'Simulation bestanden', desc: 'Eine Klausur-Simulation mit ≥ 50 % bestanden', test: () => (ST.exams || []).some(e => e.passed) },
  { id: 'examgood', ic: '', name: 'Note 1-Kandidat', desc: 'Eine Simulation mit ≥ 80 % abgeschlossen', test: () => (ST.exams || []).some(e => e.pct >= 80) },
];
export const SUB_BADGE = s => ({ id: 'sub_' + s.id, ic: '', name: s.short + '-Profi', desc: '60 % der Einheiten von ' + s.short + ' trainiert', test: () => subjectMastery(s).trained >= Math.ceil(s.units.length * 0.6) });
export function allBadges() { return BADGES.concat(S.map(SUB_BADGE)); }
export function checkBadges() {
  const got = [];
  for (const b of allBadges()) {
    if (!ST.badges[b.id]) { try { if (b.test()) { ST.badges[b.id] = 1; got.push(b); } } catch (e) {} }
  }
  if (got.length) save();
  return got;
}

/* ================= quests ================= */
export const QUEST_POOL = [
  { id: 'q12', text: 'Beantworte 12 Fragen', key: 'answers', target: 12, xp: 60 },
  { id: 'xp250', text: 'Sammle 250 XP', key: 'xp', target: 250, xp: 80 },
  { id: 'boss1', text: 'Bestreite einen Boss-Kampf', key: 'boss', target: 1, xp: 70 },
  { id: 'cards15', text: 'Wiederhole 15 Karten', key: 'cards', target: 15, xp: 50 },
  { id: 'hard3', text: 'Löse 3 schwere Aufgaben', key: 'hard', target: 3, xp: 70 },
  { id: 'combo5', text: 'Erreiche eine 5er-Combo', key: 'combo', target: 5, xp: 60 },
  { id: 'read1', text: 'Lies eine Einheit im Stoff-Modus', key: 'read', target: 1, xp: 40 },
  { id: 'cloze5', text: 'Löse 5 Lückentexte', key: 'cloze', target: 5, xp: 60 },
  { id: 'exam1', text: 'Schreibe eine Klausur-Simulation', key: 'exam', target: 1, xp: 90 },
  { id: 'daily1', text: 'Bestreite den Tagesmix (10 Fragen)', key: 'daily', target: 1, xp: 50 },
];
export function ensureQuests() {
  const d = today();
  if (ST.quests.date !== d) {
    const seed = d.split('-').join('') | 0;
    const idx = [...QUEST_POOL.keys()].sort((a, b) => ((seed * (a + 7)) % 13) - ((seed * (b + 7)) % 13)).slice(0, 3);
    ST.quests = { date: d, items: idx.map(i => ({ ...QUEST_POOL[i], p: 0, claimed: false })) };
    ST.qday = { answers: 0, xp: 0, boss: 0, cards: 0, hard: 0, combo: 0, read: 0, cloze: 0, exam: 0, daily: 0 };
    save();
  }
  if (!ST.qday) ST.qday = { answers: 0, xp: 0, boss: 0, cards: 0, hard: 0, combo: 0, read: 0, cloze: 0, exam: 0, daily: 0 };
}
export function questProgress(key, add) {
  ensureQuests();
  ST.qday[key] = Math.max(ST.qday[key] || 0, 0) + add;
  for (const q of ST.quests.items) { if (q.key === key) q.p = Math.min(q.target, ST.qday[key]); }
  save();
}
export function claimQuest(i) {
  const q = ST.quests.items[i];
  if (q.claimed || q.p < q.target) return;
  q.claimed = true; addXp(q.xp, true); save();
}

/* ================= xp & streak ================= */
export function logDay(key, n) {
  if (!ST.days) ST.days = {};
  const dk = today();
  const d = ST.days[dk] || (ST.days[dk] = { xp: 0, q: 0, cards: 0, read: 0 });
  d[key] = (d[key] || 0) + (n === undefined ? 1 : n);
}
export function addXp(n, silent) {
  ST.xp += n;
  logDay('xp', n);
  ensureQuests();
  ST.qday.xp += n;
  for (const q of ST.quests.items) { if (q.key === 'xp') q.p = Math.min(q.target, ST.qday.xp); }
  save();
  if (!silent) notify();
}
export function touchDay() {
  const d = today();
  if (ST.lastDay === d) return;
  const y = ST.lastDay ? isoLocal(new Date(parseD(ST.lastDay).getTime() + 864e5)) : '';
  ST.streak = (d === y) ? (ST.streak || 0) + 1 : 1;
  ST.lastDay = d; save();
}

/* ================= mastery ================= */
export function mastery(uid) { return ST.mastery[uid] || { c: 0, a: 0 }; }
export function unitStars(uid) { const m = mastery(uid); if (m.a < 2) return 0; const r = m.c / m.a; return r >= 0.8 ? 3 : r >= 0.6 ? 2 : r >= 0.4 ? 1 : 0; }
export function subjectMastery(s) {
  let stars = 0, trained = 0, total = s.units.length;
  for (const u of s.units) { const st = unitStars(u.id); stars += st; if (mastery(u.id).a > 0 || (ST.read && ST.read[u.id])) trained++; }
  return { pct: Math.round(stars / (total * 3) * 100), stars, total, trained };
}
export function recordAnswer(q, verdict) {
  const m = mastery(q.unit);
  m.a++; if (verdict === 'correct') m.c++; else if (verdict === 'partial') m.c += 0.5;
  ST.mastery[q.unit] = m;
  ST.seen[q.id] = Date.now();
  const sr = ST.sr[q.id] || { box: 0 };
  if (verdict === 'correct') { sr.box = Math.min(5, (sr.box || 0) + 1); sr.due = Date.now() + [0, 1, 3, 7, 14, 30][sr.box] * 864e5; delete ST.mistakes[q.id]; }
  else { sr.box = 0; sr.due = Date.now() + 10 * 60000; ST.mistakes[q.id] = 1; }
  ST.sr[q.id] = sr;
  logDay('q', 1);
  ST.qday && questProgress('answers', 1);
  if (q.d === 'schwer' && verdict === 'correct') { ST.hardCorrect = (ST.hardCorrect || 0) + 1; questProgress('hard', 1); }
  save();
}
export function qPool(sid, diff, excludeSet) {
  const out = [];
  const subs = sid === 'ALL' ? S : [byId[sid]];
  for (const s of subs) for (const u of s.units) for (const q of u.qs) {
    if (diff && diff !== 'adaptiv' && q.d !== diff) continue;
    if (excludeSet && excludeSet.has(q.id)) continue;
    out.push(q);
  }
  return out;
}
export function adaptiveDiff(q) {
  const st = unitStars(q.unit), m = mastery(q.unit);
  if (m.a === 0) return 'mittel';
  return st >= 2 ? 'schwer' : (st <= 0 ? 'leicht' : 'mittel');
}
export function pickWeighted(pool, n, sid) {
  const scored = pool.map(q => {
    const m = mastery(q.unit); const r = m.a ? m.c / m.a : 0.5;
    const unseen = ST.seen[q.id] ? 0 : 1.2;
    const age = ST.seen[q.id] ? Math.min(1, (Date.now() - ST.seen[q.id]) / (3 * 864e5)) : 0;
    const weak = (1 - r) * 1.6;
    return [q, weak + unseen + age * 0.4 + Math.random() * 1.1];
  });
  scored.sort((a, b) => b[1] - a[1]);
  return scored.slice(0, n).map(x => x[0]);
}

/* ================= HEUTE, SR, FEHLER ================= */
export const SR_DAYS = [0, 1, 3, 7, 14, 30];
export function allQ() { const out = []; for (const s of S) for (const u of s.units) out.push(...u.qs.map(q => ({ q, s: s.id }))); return out; }
export function srDue(sid) {
  const now = Date.now(); const subs = (!sid || sid === 'ALL') ? S : [byId[sid]];
  const out = [];
  for (const s of subs) for (const u of s.units) for (const q of u.qs) {
    const sr = ST.sr[q.id]; if (sr && sr.due <= now) out.push(q);
  }
  return out.sort((a, b) => ((ST.sr[a.id] || {}).due || 0) - ((ST.sr[b.id] || {}).due || 0));
}
export function dueCardCount() {
  let n = 0; const now = Date.now();
  for (const s of S) for (const u of s.units) for (const c of u.cards) {
    const st = ST.cards[u.id + '|' + c.f]; if (!st || st.due <= now) n++;
  }
  return n;
}
export function mistakesList(sid) {
  const subs = (!sid || sid === 'ALL') ? S : [byId[sid]];
  const out = [];
  for (const s of subs) for (const u of s.units) for (const q of u.qs) if (ST.mistakes[q.id]) out.push(q);
  return out;
}
export function readiness(s) {
  const sm = subjectMastery(s);
  let c = 0, a = 0; for (const u of s.units) { const m = mastery(u.id); c += m.c; a += m.a; }
  const acc = a ? c / a : 0;
  const cov = sm.total ? sm.trained / sm.total : 0;
  const allCards = s.units.reduce((x, u) => x + u.cards.length, 0);
  const known = s.units.reduce((x, u) => x + u.cards.filter(c => (ST.cards[u.id + '|' + c.f] || {}).box > 0).length, 0);
  const cardsPct = allCards ? known / allCards : 0;
  const pct = Math.round(100 * (0.45 * cov + 0.35 * acc + 0.20 * cardsPct));
  const lvl = pct >= 65 ? 'good' : pct >= 35 ? 'mid' : 'low';
  return { pct, lvl, acc, cov, cardsPct };
}
export function planDayFor(iso) {
  const days = (D.plan && D.plan.days) || [];
  return days.find(d => d.date === iso) || null;
}
export const BLOCK_TYPE = { unit: 'Lesen', review: 'Wiederholung', cards: 'Karten', buffer: 'Puffer', exam: 'Probeklausur', rest: 'Pause', overflow_unit: 'Lesen', mock: 'Probeklausur' };

/* ================= Karten ================= */
export function cardPool(sid) {
  const out = [];
  const subs = sid === 'ALL' ? S : [byId[sid]];
  for (const s of subs) for (const u of s.units) for (const c of u.cards) out.push({ ...c, unit: u.id, sub: s.id, k: u.id + '|' + c.f });
  return out;
}
export function dueCards(sid) {
  const now = Date.now(); const all = cardPool(sid).map(c => ({ ...c, st: ST.cards[c.k] || { box: 0, due: 0 } }));
  const due = all.filter(c => c.st.due <= now);
  return due.length ? due.sort((a, b) => a.st.box - b.st.box || Math.random() - 0.5) : all.sort(() => Math.random() - 0.5).slice(0, 10);
}

/* ================= Klausur-Konfiguration ================= */
export const EXAM_CFG = {
  makro: { min: 90, pts: 90 }, infi: { min: 60, pts: 60 }, statistik2: { min: 120, pts: 60 },
  jahresabschluss: { min: 90, pts: 60 }, privatrecht: { min: 90, pts: 60 },
  produktion: { min: 90, pts: 60 }, logistik: { min: 45, pts: 30 }, gbas: { min: 60, pts: 60 },
};
export function examCfg(s) {
  const e = s.exam || {}, c = EXAM_CFG[s.id] || { min: 90, pts: 60 };
  return { min: e.duration_min || c.min, pts: e.points || c.pts, known: !!(e.duration_min || e.points) };
}
export function noteFor(pct) {
  if (pct >= 90) return '1,0'; if (pct >= 85) return '1,3'; if (pct >= 80) return '1,7'; if (pct >= 75) return '2,0';
  if (pct >= 70) return '2,3'; if (pct >= 65) return '2,7'; if (pct >= 60) return '3,0'; if (pct >= 55) return '3,3';
  if (pct >= 50) return '3,7'; if (pct >= 45) return '4,0'; return '5,0';
}

/* ================= Globale Suche: Index ================= */
let SEARCH_IDX = null;
export function buildSearchIndex() {
  if (SEARCH_IDX) return SEARCH_IDX;
  const idx = { unit: [], gloss: [], card: [], q: [], deck: [] };
  for (const s of S) {
    for (const u of s.units) {
      idx.unit.push({ s: s.id, u: u.id, t: u.title, x: s.short, txt: (u.title + ' ' + u.nuggets.map(n => n[0] + ' ' + n[1]).join(' ') + ' ' + u.md).toLowerCase() });
      for (const g of (s.glossary || [])) idx.gloss.push({ s: s.id, t: g.t, d: g.d, u: g.u });
      for (const c of u.cards) idx.card.push({ s: s.id, f: c.f, b: c.b, u: u.id });
      for (const q of u.qs) idx.q.push({ s: s.id, q, u: u.id });
    }
    for (const d of (D.slides[s.id] || [])) idx.deck.push({ s: s.id, id: d.id, t: d.title, pages: d.pages, kind: d.kind });
  }
  SEARCH_IDX = idx; return idx;
}

/* ================= Tagesmix ================= */
export function seedRand(seedStr) {
  let h = 2166136261; for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function dailyPool() {
  const rnd = seedRand('mix-' + today());
  const pick = (arr, n) => { const a = [...arr]; const out = []; for (let i = 0; i < n && a.length; i++) { const j = Math.floor(rnd() * a.length); out.push(a.splice(j, 1)[0]); } return out; };
  const all = []; for (const s of S) for (const u of s.units) for (const q of u.qs) all.push(q);
  const L = pick(all.filter(q => q.d === 'leicht'), 3), M = pick(all.filter(q => q.d === 'mittel'), 4), H = pick(all.filter(q => q.d === 'schwer'), 3);
  return pick([...L, ...M, ...H], 10);
}

/* ================= Session-/Flow-Start ================= */
export const flow = { RESUME: null };   // pausierte Trainings-Session (Lesen zwischendurch)

export function startSession(mode, count, opts) {
  opts = opts || {};
  flow.RESUME = null;
  const sid = opts.subject || (mode === 'boss' ? V.bossSubject : V.setupSubject) || 'ALL';
  const diff = opts.diff || (mode === 'boss' ? 'gemischt' : V.setupDiff) || 'adaptiv';
  const lf = (V.learnFirst !== false) && !opts.fixedPool && !opts.daily && mode === 'training';
  const lfPool = (arr) => { if (!lf) return arr; const r = arr.filter(q => ST.read && ST.read[q.unit]); return r.length >= Math.min(count, 4) ? r : arr; };
  let pool = opts.pool || null;
  if (!pool) {
    if (mode === 'boss') {
      const mid = pickWeighted(qPool(sid, 'mittel', null), 5);
      const hard = pickWeighted(qPool(sid, 'schwer', null), 5);
      pool = [...mid, ...hard].sort(() => Math.random() - 0.5);
    } else if (diff === 'adaptiv' && sid !== 'ALL') {
      pool = pickWeighted(lfPool(qPool(sid, null, null)), count * 4).slice(0, count * 3);
    } else if (diff === 'gemischt') {
      pool = pickWeighted(lfPool(qPool(sid, null, null)), count * 2).slice(0, count * 2).sort(() => Math.random() - 0.5);
    } else {
      pool = pickWeighted(lfPool(qPool(sid, diff, null)), count);
    }
  }
  count = opts.pool ? Math.min(count, pool.length) : count;
  setV({ mode, subject: sid, diff, pool, idx: 0, count, correct: 0, partial: 0, wrong: 0, combo: 0, bestCombo: 0,
    hearts: 3, xp: 0, answered: 0, order: [], done: false, hintsUsed: 0, tStart: Date.now() });
  V._sid = Date.now();
  if (mode === 'boss') V.timeLeft = 15 * 60;
  if (opts.fixedPool) V.fixedPool = true;
  if (opts.daily) V.dailyMix = true;
  touchDay();
  setView('session');
}
export function nextQuestion() {
  for (const q of V.pool) {
    if (V.order.includes(q.id)) continue;
    if (V.fixedPool) { V.order.push(q.id); return q; }
    if (V.diff === 'adaptiv' && V.mode !== 'boss' && q.d !== adaptiveDiff(q)) continue;
    V.order.push(q.id); return q;
  }
  for (const q of V.pool) { if (!V.order.includes(q.id)) { V.order.push(q.id); return q; } }
  return null;
}
export function startSR(count, sid) {
  const pool = srDue(sid).slice(0, count);
  if (!pool.length) { toast('Nichts fällig – alles im grünen Bereich.'); return; }
  startSession('training', pool.length, { subject: sid || 'ALL', diff: 'gemischt', pool, fixedPool: true });
}
export function startMistakes(count, sid) {
  const pool = mistakesList(sid).slice(0, count);
  if (!pool.length) { toast('Keine Fehler gespeichert – stark!'); return; }
  startSession('training', pool.length, { subject: sid || 'ALL', diff: 'gemischt', pool, fixedPool: true });
}
export function startSingleQuestion(q) {
  startSession('training', 1, { subject: q.sub || 'ALL', diff: 'gemischt', pool: [q], fixedPool: true });
}
export function startDaily() {
  const done = ST.daily && ST.daily[today()];
  if (done && !confirm('Tagesmix von heute hast du schon gemacht (' + done.c + '/' + done.n + ' richtig). Nochmal?')) return;
  startSession('training', 10, { subject: 'ALL', diff: 'gemischt', pool: dailyPool(), fixedPool: true, daily: true });
}
export function startUnitQuiz(unitId) {
  const u = byId[V.stoffSub].units.find(x => x.id === unitId);
  const pool = [...u.qs].sort(() => Math.random() - 0.5).slice(0, 5);
  setV({ mode: 'training', subject: V.stoffSub, diff: 'gemischt', pool, idx: 0, count: pool.length, correct: 0, partial: 0, wrong: 0, combo: 0, bestCombo: 0,
    hearts: 3, xp: 0, answered: 0, order: [], done: false, hintsUsed: 0, unitOnly: unitId, tStart: Date.now() });
  V._sid = Date.now();
  touchDay();
  setView('session');
}
export function startCards(n) {
  let pool = dueCards(V.cardSubject);
  if (pool.length > n) pool = pool.slice(0, n);
  setV({ mode: 'cards', cardSubject: V.cardSubject, cpool: pool, cidx: 0, known: 0, xp: 0, flipped: false });
  touchDay();
  setView('cards-run');
}
export function startExam(sid, genQs) {
  const s = byId[sid], cfg = examCfg(s);
  const all = qPool(sid, null, null);
  const byDiff = d => pickWeighted(all.filter(q => q.d === d), 6);
  let qs = genQs ? genQs.slice(0, 10) : [...byDiff('leicht').slice(0, 2), ...byDiff('mittel').slice(0, 3), ...byDiff('schwer').slice(0, 3)];
  if (!genQs && qs.length < 8) qs = pickWeighted(all, 8);
  qs = qs.slice(0, genQs ? qs.length : 8);
  const base = q => q.d === 'leicht' ? 5 : q.d === 'mittel' ? 8 : 12;
  const raw = qs.reduce((a, q) => a + base(q), 0);
  let pts = qs.map(q => Math.round(base(q) * (cfg.pts / raw) * 2) / 2);
  const diffP = Math.round((cfg.pts - pts.reduce((a, b) => a + b, 0)) * 2) / 2;
  pts[pts.length - 1] = Math.max(1, pts[pts.length - 1] + diffP);
  V.examSim = { subject: sid, gen: !!genQs, phase: 'run', qs: qs.map((q, i) => ({ q, points: pts[i], ans: '', graded: null })),
    idx: 0, timeLeft: cfg.min * 60, totalMin: cfg.min, totalPts: pts.reduce((a, b) => a + b, 0), startedAt: Date.now(), timer: null, showAll: false };
  touchDay();
  notify();
}
