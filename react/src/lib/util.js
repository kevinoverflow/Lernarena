/* Reine Hilfsfunktionen (Formatierung, Markdown, Mathe, Antwort-Abgleich, Sprache). */
import { toast } from './store.js';

export const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

export function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function parseD(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
export function fmtD(iso) { const d = parseD(iso); return WD[d.getDay()] + ', ' + d.getDate() + '. ' + MON[d.getMonth()]; }
export function daysTo(iso) { return Math.round((parseD(iso) - parseD(today())) / 864e5); }
export function isoLocal(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }

export function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function wrapTok(t) {
  return String(t).split(/(\$\$[\s\S]*?\$\$|\$[^$\n]*\$)/).map((p, i) => i % 2 ? p : p.replace(/(^|[^\w$])([A-Za-zÄÖÜα-ω][A-Za-z]?(?:(?:_(?:\{[^{}\s]{1,14}\}|[A-Za-z0-9]))|(?:\^(?:\{[^{}\s]{1,14}\}|[A-Za-z0-9])))+)/g, (m, pre, tok) => pre + '$' + tok + '$')).join('');
}
export function inlineMd(t) {
  t = esc(t);
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  return wrapTok(t);
}
export function rich(t) {
  return esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
}
export function typeset(node) {
  if (window.renderMathInElement) {
    try {
      window.renderMathInElement(node, {
        delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false },
          { left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
        throwOnError: false, ignoredTags: ['script', 'style', 'textarea', 'code', 'pre'],
      });
    } catch (e) {}
  }
}

/* ---------- full markdown renderer (for reader) ---------- */
export function mdToHtml(src) {
  const lines = String(src || '').replace(/\r/g, '').split('\n');
  let out = [], i = 0, para = [];
  const flush = () => { if (para.length) { out.push('<p>' + inlineMd(para.join(' ')) + '</p>'); para = []; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { flush(); let buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; } i++; out.push('<pre>' + esc(buf.join('\n')) + '</pre>'); continue; }
    if (/^\s*$/.test(l)) { flush(); i++; continue; }
    let m = l.match(/^(#{1,4})\s+(.*)$/);
    if (m) { flush(); const lvl = Math.min(m[1].length + 1, 4); out.push('<h' + lvl + '>' + inlineMd(m[2]) + '</h' + lvl + '>'); i++; continue; }
    if (/^\s*([-*_])\s*\1\s*\1/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      flush(); const split = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = split(l); i += 2; let rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(split(lines[i])); i++; }
      out.push('<table><thead><tr>' + head.map(h => '<th>' + inlineMd(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>'); continue;
    }
    if (/^\s*>\s?/.test(l)) { flush(); let buf = []; while (i < lines.length && /^\s*>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, '')); i++; } out.push('<blockquote>' + buf.map(b => '<p>' + inlineMd(b) + '</p>').join('') + '</blockquote>'); continue; }
    if (/^\s*[-*]\s+/.test(l)) { flush(); let items = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; } out.push('<ul>' + items.map(x => '<li>' + inlineMd(x) + '</li>').join('') + '</ul>'); continue; }
    if (/^\s*\d+[.)]\s+/.test(l)) { flush(); let items = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; } out.push('<ol>' + items.map(x => '<li>' + inlineMd(x) + '</li>').join('') + '</ol>'); continue; }
    para.push(l); i++;
  }
  flush();
  return out.join('\n');
}

/* Abschnitte eines Einheiten-Textes nach #/##/### */
export function splitSections(md) {
  const lines = String(md || '').split('\n');
  const secs = []; let cur = { h: '', body: [] };
  for (const l of lines) {
    const m = l.match(/^(#{1,3})\s+(.*)$/);
    if (m) { if (cur.h || cur.body.length) secs.push(cur); cur = { h: m[2], body: [] }; }
    else cur.body.push(l);
  }
  if (cur.h || cur.body.length) secs.push(cur);
  return secs.map(s => ({ h: s.h, body: s.body.join('\n').trim() })).filter(s => s.h || s.body);
}

/* Fachfarben (pastell) für Text auf dunklem Grund aufhellen */
export function subInk(hex) {
  const h = (hex || '#555').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const k = 0.32;
  const r = Math.round(((n >> 16) & 255) + (255 - ((n >> 16) & 255)) * k);
  const g = Math.round(((n >> 8) & 255) + (255 - ((n >> 8) & 255)) * k);
  const b = Math.round((n & 255) + (255 - (n & 255)) * k);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

/* ---- Antwort-Abgleich: Normalform, Zahlen, Stichworte ---- */
export function norm(t) {
  return t.toLowerCase().replace(/[äöüß]/g, c => ({ ä: 'a', ö: 'o', ü: 'u', ß: 'ss' }[c]))
    .replace(/[^a-z0-9,.\-\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function nums(t) {
  return (String(t).match(/-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?/g) || [])
    .map(x => parseFloat(x.replace(/\./g, '').replace(',', '.'))).filter(x => isFinite(x));
}
export function localCheck(user, ref) {
  const u = norm(user), r = norm(ref);
  if (!u) return { verdict: 'wrong', score: 0, why: 'leer' };
  const uw = new Set(u.split(' ').filter(w => w.length > 3)), rw = new Set(r.split(' ').filter(w => w.length > 3));
  let hit = 0; for (const w of rw) { if (uw.has(w)) hit++; }
  const cov = rw.size ? hit / rw.size : 0;
  const rn = nums(ref), un = nums(user);
  let numOk = null;
  if (rn.length && un.length) {
    const last = rn[rn.length - 1];
    numOk = un.some(x => Math.abs(x - last) <= Math.max(0.01, Math.abs(last) * 0.01));
    if (!numOk) numOk = rn.some(t => un.some(x => Math.abs(x - t) <= Math.max(0.01, Math.abs(t) * 0.01)));
  }
  if (numOk === true) return { verdict: 'correct', score: 1, why: 'Zahl stimmt' };
  if (numOk === false) return { verdict: 'partial', score: 0.5, why: 'Zahl weicht ab / nicht gefunden' };
  if (cov >= 0.45) return { verdict: 'correct', score: 1, why: 'sinngleich' };
  if (cov >= 0.22) return { verdict: 'partial', score: 0.5, why: 'teilweise' };
  return { verdict: 'wrong', score: 0, why: 'keine Übereinstimmung' };
}

const KEYSTOP = new Set(('aber alle allen aller alles also andere anderen anderer auch beim bereits beschreibt besonders besteht bestimmen betraegt beziehungsweise damit dann daraus dass dazu deine demnach denn diese diesem diesen dieser dieses doch durch einem einen einer eines einfach entsteht entsprechend erhaelt ergibt erste ersten falls folgt folgende fuer ganze gegen genau gerade gibt gleich groesser haben haette hier hohe hoeher immer indem insgesamt kann keine keinen keiner kleiner koennen koennte laesst mehr meist muss muessen nach nicht nichts nimmt noch oder ohne sehr sein seine seinen seiner sich sind soll sollen somit sondern sonst sowie statt steht ueber und unter vom von wird wirkt werden wenn weil weitere weiteren welche welcher wichtig wieder wird wobei wuerde zwischen bedeutet beispiel besagt dabei dafuer dagegen dessen deren ausserdem notamment').split(' '));
export function keyTerms(t) {
  const ws = norm(t).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(x => x.length >= 6 && !KEYSTOP.has(x));
  const out = []; const seen = new Set();
  for (const w of ws) { const k = w.slice(0, 5); if (seen.has(k)) continue; seen.add(k); out.push(w); if (out.length >= 10) break; }
  return out;
}
export function ansAnalysis(ua, ref) {
  const uw = norm(ua).split(' ').filter(Boolean);
  const terms = keyTerms(ref);
  let chips = '';
  if (terms.length >= 3) {
    chips = terms.map(t => {
      const k = t.slice(0, 5);
      const hit = uw.some(x => x.startsWith(k) || (x.length >= 5 && t.startsWith(x.slice(0, 5))));
      return `<span class="kchip ${hit ? 'hit' : 'miss'}">${hit ? '✓' : '○'} ${esc(t)}</span>`;
    }).join('');
  }
  let numLine = '';
  const uum = nums(ua);
  const lmj = [...String(ref).matchAll(/-?\d{1,3}(?:\.\d{3})+(?:,\d+)?|-?\d+(?:[.,]\d+)?/g)];
  const ncands = [];
  for (const mm of lmj) {
    const raw = mm[0];
    const val = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
    if (!isFinite(val)) continue;
    const before = String(ref).slice(Math.max(0, mm.index - 8), mm.index);
    if (/(§|Abs\.|S\.|Art\.|Nr\.)\s*$/.test(before)) continue;
    const meaningful = (/-?\d+[.,]\d+/.test(raw) && val !== 0) || Math.abs(val) >= 2;
    if (!meaningful) continue;
    if (ncands.some(c => Math.abs(c.val - val) <= 1e-9)) continue;
    ncands.push({ raw, val });
    if (ncands.length >= 6) break;
  }
  if (ncands.length) {
    const fde = n => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 4 });
    const nchips = ncands.map(c => {
      const hit = uum.some(x => Math.abs(x - c.val) <= Math.max(0.01, Math.abs(c.val) * 0.01));
      return `<span class="kchip ${hit ? 'hit' : 'miss'}">${hit ? '✓' : '○'} ${esc(fde(c.val))}</span>`;
    }).join('');
    numLine = `<b>Zahlen aus der Musterlösung:</b> <span class="chiprow" style="display:inline-flex;vertical-align:middle">${nchips}</span>${uum.length ? '' : ' · in deiner Antwort keine Zahl gefunden'}`;
  }
  return { chips, numLine };
}

/* ---- Vorlesen + Diktieren ---- */
export function speechText(t) {
  return String(t).replace(/\$\$[\s\S]*?\$\$/g, ' (Formel) ').replace(/\$[^$\n]*\$/g, ' (Formel) ')
    .replace(/\\[a-zA-Z]+/g, ' ').replace(/[*_`#>|]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function speak(text) {
  if (!('speechSynthesis' in window)) { toast('Vorlesen wird von diesem Browser nicht unterstützt.'); return false; }
  try { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(speechText(text)); u.lang = 'de-DE'; u.rate = 1.0; window.speechSynthesis.speak(u); return true; } catch (e) { return false; }
}
export function stopSpeak() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
export function micSupported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }

let micRec = null;
/* Diktat: base = bisheriger Text, onText(text) bekommt den neuen Wert */
export function dictation(base, onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Spracherkennung gibt es nur in Chrome/Edge – hier bitte tippen.'); return; }
  if (micRec) { try { micRec.stop(); } catch (e) {} micRec = null; return; }
  const rec = new SR(); rec.lang = 'de-DE'; rec.continuous = false; rec.interimResults = true;
  micRec = rec;
  rec.onresult = (ev) => {
    let txt = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) txt += ev.results[i][0].transcript;
    onText((base ? base.trim() + ' ' : '') + txt);
  };
  rec.onerror = () => { toast('Mikrofon nicht verfügbar.'); micRec = null; };
  rec.onend = () => { micRec = null; };
  try { rec.start(); toast('spricht … nochmal klicken zum Beenden'); } catch (e) { micRec = null; }
}

/* ---- kleine Format- und Antworthelfer ---- */
export function fmtClock(sec) { sec = Math.max(0, sec); const m = Math.floor(sec / 60), s = sec % 60; return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
export function fmtWait(ms) {
  return ms == null ? '' : (ms < 36e5 ? 'in ' + Math.max(1, Math.round(ms / 6e4)) + ' Min'
    : ms < 864e5 ? 'in ' + Math.round(ms / 36e5) + ' Std' : 'in ' + Math.round(ms / 864e5) + ' Tag' + ((Math.round(ms / 864e5) === 1) ? '' : 'en'));
}
export function normAns(t) {
  let x = String(t).toLowerCase().trim();
  x = x.replace(/ß/g, 'ss').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u');
  x = x.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  x = x.replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  return x;
}
