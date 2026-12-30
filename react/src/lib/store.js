/* Zentraler Zustand: Lernstand (ST, persistiert), UI-Zustand (V, OV), Toast, Server-Sync.
   Muster: ST/V werden wie im Original mutiert, danach save()/notify() → React rendert neu. */
import { useSyncExternalStore } from 'react';

const LS = 'lernarena:v1';
const blank = () => ({xp:0, streak:0, lastDay:'', badges:{}, mastery:{}, cards:{}, history:{},
  quests:{date:'', items:[]}, seen:{}, tutor:[], sessions:0, bossWins:0,
  read:{}, notes:{}, glossaryKnown:{}, sr:{}, mistakes:{}, planDone:{}, days:{}, exams:[], feyn:{}, daily:{}, lastAns:{}});

export const ST = Object.assign(blank(), (() => {
  try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; }
})());

export const V = {};                      // Session-/Ansichtszustand (flüchtig, wie im Original)
export let view = 'home';
export const OV = { badges: null, help: false, search: null, term: null, feynman: false, conceptMap: false };
export const toasts = [];
export const UI = { moreOpen: false };

export const READ_STEPS = [0.92, 1, 1.12, 1.26];
const READ_KEY = 'lernarena:read', FOCUS_KEY = 'lernarena:focus';
export let READ = 1;
try { const v = parseFloat(localStorage.getItem(READ_KEY)); if (v >= 0.8 && v <= 1.5) READ = v; } catch (e) {}
export let focusMode = false;

let version = 0;
const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function notify() { version++; listeners.forEach(l => l()); }
export function useApp() {
  useSyncExternalStore(subscribe, () => version, () => version);
  return { ST, V, view, OV };
}

/* V komplett ersetzen, ohne die Objekt-Referenz zu verlieren (wie „V = {...}" im Original) */
export function setV(obj) {
  for (const k of Object.keys(V)) delete V[k];
  if (obj) Object.assign(V, obj);
}

export function setView(v) {
  view = v;
  if (V && V.timer) { clearInterval(V.timer); V.timer = null; }
  notify();
}

export function setFocus(on) {
  focusMode = !!on;
  document.body.classList.toggle('focus', !!on);
  try { localStorage.setItem(FOCUS_KEY, on ? '1' : '0'); } catch (e) {}
  notify();
}
export function cycleRead() {
  const i = READ_STEPS.findIndex(v => Math.abs(v - READ) < 0.001);
  READ = READ_STEPS[(i + 1 + READ_STEPS.length) % READ_STEPS.length];
  try { localStorage.setItem(READ_KEY, String(READ)); } catch (e) {}
  document.documentElement.style.setProperty('--read', READ);
  toast('Lesegröße ' + Math.round(READ * 100) + '%');
  notify();
}
export function applyReadCss() { document.documentElement.style.setProperty('--read', READ); }
export function resetAll() {
  try { localStorage.removeItem(LS); } catch (e) {}
  location.reload();
}

let toastId = 0;
export function toast(msg, ms = 2400) {
  const id = ++toastId;
  toasts.push({ id, msg });
  notify();
  setTimeout(() => {
    const i = toasts.findIndex(t => t.id === id);
    if (i >= 0) { toasts.splice(i, 1); notify(); }
  }, ms);
}

export function showBadges(list) {
  if (!list || !list.length) return;
  OV.badges = { first: list[0], more: list.length - 1 };
  notify();
}

/* aufsteigendes „+N XP“ in der Bildschirmmitte (xpfly) */
export const flies = [];
let flyId = 0;
export function floatXp(n) {
  if (n <= 0) return;
  const id = ++flyId;
  flies.push({ id, n });
  notify();
  setTimeout(() => {
    const i = flies.findIndex(f => f.id === id);
    if (i >= 0) { flies.splice(i, 1); notify(); }
  }, 1100);
}

/* ---- server state sync ---- */
let pushTimer = null;
export function schedulePush() { if (pushTimer) clearTimeout(pushTimer); pushTimer = setTimeout(pushState, 2500); }
export function save() {
  try { localStorage.setItem(LS, JSON.stringify(ST)); } catch (e) {}
  schedulePush();
  notify();
}
export function pushState() {
  try {
    fetch('/api/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: ST }) }).catch(() => {});
  } catch (e) {}
}
export function mergeRemote(remote) {
  const base = (remote.xp || 0) > (ST.xp || 0) ? remote : ST;
  const other = base === remote ? ST : remote;
  const out = Object.assign(blank(), base);
  for (const k of ['badges','mastery','cards','read','glossaryKnown','sr','mistakes','planDone','notes','seen','feyn','daily','lastAns']) {
    out[k] = Object.assign({}, other[k] || {}, base[k] || {});
  }
  {
    const dd = {};
    for (const src of [other.days || {}, base.days || {}]) {
      for (const [k, v] of Object.entries(src)) {
        if (!dd[k]) dd[k] = Object.assign({}, v);
        else for (const f of Object.keys(v)) dd[k][f] = (typeof v[f] === 'number' && typeof dd[k][f] === 'number') ? Math.max(dd[k][f], v[f]) : (dd[k][f] !== undefined ? dd[k][f] : v[f]);
      }
    }
    out.days = dd;
  }
  for (const k of ['xp','bestCombo','bossWins','cardsKnown','sessions','hardCorrect','clozesDone','tutorAsked','bossPerfect']) {
    out[k] = Math.max(base[k] || 0, other[k] || 0);
  }
  if ((other.streak || 0) > (out.streak || 0)) { out.streak = other.streak; out.lastDay = other.lastDay; }
  return out;
}
export async function pullState() {
  try {
    const r = await fetch('/api/state'); const j = await r.json();
    if (j && j.state) {
      const before = ST.xp || 0;
      const merged = mergeRemote(j.state);
      for (const k of Object.keys(ST)) delete ST[k];
      Object.assign(ST, merged);
      try { localStorage.setItem(LS, JSON.stringify(ST)); } catch (e) {}
      if ((ST.xp || 0) > before) { toast('Fortschritt vom Server geladen (' + ST.xp + ' XP)'); notify(); }
    }
  } catch (e) {}
  pushState();
}
