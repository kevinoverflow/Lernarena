import { useEffect, useMemo, useRef, useState } from 'react';
import { ST, V, OV, save, toast, notify } from '../lib/store.js';
import { byId, D } from '../lib/data.js';
import { buildSearchIndex, addXp, logDay, startSingleQuestion } from '../lib/logic.js';
import { AI, aiStatus, aiRaw } from '../lib/ai.js';
import { rich } from '../lib/util.js';
import { nav, openUnitReader, openFolio, closeBadges, closeTermPop, closeFeynman, closeConceptMap, closeSearch } from '../lib/ui.js';
import Html from './Html.jsx';

/* ---------- Abzeichen freigeschaltet ---------- */
export function BadgePopup() {
  if (!OV.badges) return null;
  const { first, more } = OV.badges;
  return (
    <div className="pop">
      <div className="box">
        <div className="bmark ok" style={{ margin: '0 auto 10px', width: 34, height: 34 }}></div>
        <h3>Abzeichen freigeschaltet!</h3>
        <div style={{ fontWeight: 700, fontSize: 17 }}>{first.name}</div>
        <div className="small">{first.desc}</div>
        {more > 0 && <div className="small mt">+ {more} weitere</div>}
        <div className="mt"><button className="btn primary" onClick={closeBadges}>Weiter</button></div>
      </div>
    </div>
  );
}

/* ---------- Hilfe & Übersicht: Backdrop-Klick oder Esc (App.jsx) schließt ---------- */
export function HelpOverlay() {
  const stop = e => e.stopPropagation();
  const close = () => { OV.help = false; notify(); };
  return (
    <div className="pop" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="box" style={{ maxWidth: 760, width: '96%', textAlign: 'left', maxHeight: '86vh', overflow: 'auto', padding: '18px 20px' }} onClick={stop}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <b style={{ fontSize: 18 }}>Lernarena – Hilfe & Übersicht</b>
          <button className="btn small" onClick={close}>schließen (ESC)</button>
        </div>
        <div className="hpGrid">
          <div><b>Die Tabs</b>
            <ul>
              <li><b>Start</b> – Klausurmodus-Banner (letzte 10 Tage), Empfehlung, Heute laut Plan, Wiederholen, Rückstand, Quests, Fächer.</li>
              <li><b>Training</b> – Fragen mit Schwierigkeit; Standard, fällige SR-Fragen, gespeicherte Fehler, alle Fächer gemischt; Auflösen, Tipp, KI-Tutor, KI-Bewertung. <b>Lernreihenfolge:</b> Standard ist „Erst lesen, dann abfragen“ (nur gelesene Einheiten; ungelesene zeigen die Kernpunkte als Lernkarte über der Frage), umschaltbar auf „Frei“; unterbrochene Sessions lassen sich fortsetzen.</li>
              <li><b>Boss-Kampf</b> – 10 schwere Fragen, nur 3 Herzen, doppelte Beute bei Sieg.</li>
              <li><b>Karten</b> – Karteikarten mit Leitner-Boxen (Spaced Repetition).</li>
              <li><b>Stoff</b> – Einheiten lesen (Kernpunkte, Erklärung, Glossar, Lückentext, Konzeptkarte, Erklär's mir, Vorlesen, Spickzettel).</li>
              <li><b>Folien</b> – Original-Foliensätze der Vorlesung, mit Frage an die KI zur aktuellen Seite.</li>
              <li><b>Visuals</b> – 19 interaktive Modelle/Spiele mit Reglern und Schritt-für-Schritt.</li>
              <li><b>Klausur</b> – Simulation mit Timer und Notenschlüssel; auch KI-Übungsklausur (neue Aufgaben).</li>
              <li><b>Statistik</b> – Heatmap, Prüfungsreife, Pensum & Prognose, Schwächen-Radar, Simulationsverlauf.</li>
              <li><b>KI-Tutor</b> – freier Chat zum Stoff, mit Einheitenbezug.</li>
            </ul></div>
          <div><b>So wird’s gerechnet</b>
            <ul>
              <li><b>Prüfungsreife</b> = 45 % Abdeckung (Einheiten mit Antwort oder gelesen) + 35 % Trefferquote + 20 % Karten gewusst. Ab 65 % grün.</li>
              <li><b>Mastery je Einheit</b>: richtig = 1, halb = 0,5; Sterne ab 2 Antworten (≥40 % , ≥60 % , ≥80 % ).</li>
              <li><b>Spaced Repetition</b>: richtig → nächste Wiederholung in 1, 3, 7, 14, 30 Tagen; falsch → in die Fehlerliste.</li>
              <li><b>XP & Level</b>: XP aus Antworten (Combo-Multiplikator ab 5er-Serie), Bossen, Simulationen, Quests; bei Fehlern, zurück bei 5er-Combo.</li>
            </ul>
            <b>Tastatur</b>
            <ul>
              <li><code>1</code> richtig · <code>2</code> daneben (Selbstbewertung) · <code>Enter</code>/<code>Space</code> weiter</li>
              <li><code>Ctrl+Enter</code> im Antwortfeld = prüfen · <code>/</code> Suche · <code>?</code> diese Hilfe</li>
              <li><code>←</code>/<code>→</code> in den Folien blättern</li>
            </ul>
            <b>Daten</b>
            <ul>
              <li>Fortschritt liegt im Browser (localStorage <code>lernarena:v1</code>) und wird auf dem Server gespiegelt (<code>app/state.json</code>) – gleiche URL auf einem anderen Gerät holt den Stand automatisch.</li>
              <li>Dauer/Punkte der Klausur: belegt sind Makro 90/90, InFi 60/60, Statistik II 120 Min, Logistik 45/30, GBAS 60/60; wo nichts belegt ist, gilt die Annahme 90 Min / 60 P (im Klausur-Tab gekennzeichnet).</li>
              <li>KI-Aufgaben (KI-Übungsklausur) sind stofftreu generiert, aber nicht aus deinen Unterlagen – sie zählen für Note/Statistik, nicht für Mastery.</li>
            </ul>
          </div>
        </div>
        <div className="small" style={{ marginTop: 8 }}>Alles basiert auf deinen Unterlagen in <code>/home/service/uni</code> · erreichbar unter <code>http://100.69.66.54:8770/</code> (Tailnet) oder per SSH-Tunnel <code>ssh -N -L 8770:localhost:8770 service@100.69.66.54</code> → <code>http://localhost:8770</code>.</div>
      </div>
    </div>
  );
}
/* ---------- Begriff-Erklärung (Popover im Stoff-Leser) ---------- */
export function TermPop() {
  const t = OV.term;
  useEffect(() => {
    if (!t) return;
    const close = () => closeTermPop();
    const id = setTimeout(() => document.addEventListener('click', close, { once: true }), 0);
    return () => { clearTimeout(id); document.removeEventListener('click', close); };
  }, [t]);
  if (!t) return null;
  const left = Math.max(8, Math.min(window.innerWidth - 330, t.rect.left));
  const top = t.rect.bottom + window.scrollY + 6;
  return (
    <div className="termpop" style={{ left, top }}>
      <b>{t.term}</b>
      <Html tag="div" html={rich(t.def)} />
    </div>
  );
}

/* ---------- Erklär's mir (Feynman) ---------- */
export function FeynmanOverlay() {
  const s = byId[V.stoffSub];
  const u = s && s.units.find(x => x.id === V.readUnit);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  if (!u) return null;
  const send = async () => {
    const txt = text.trim();
    if (txt.length < 30) { toast('Schreib mindestens 2–3 Sätze.'); return; }
    setBusy(true); setOut({ loading: true });
    try {
      if (!AI.ok) await aiStatus();
      const r = await aiRaw('feynman', { unit_id: u.id, text: txt });
      if (r.error) throw new Error(r.error);
      setOut({ res: r });
      const sc = r.score;
      if (!ST.feyn) ST.feyn = {};
      if (!ST.feyn[u.id] && sc != null && sc >= 50) {
        ST.feyn[u.id] = sc; addXp(15, false); logDay('read', 1); save();
        toast('+15 XP · Erklärung gespeichert');
      }
    } catch (e) { setOut({ error: e.message }); }
    setBusy(false);
  };
  const res = out && out.res;
  const sc = res ? res.score : null;
  const col = sc == null ? '#7c9cff' : sc >= 80 ? '#2dd4a7' : sc >= 50 ? '#fbbf24' : '#fb7185';
  return (
    <div className="pop" onClick={e => { if (e.target === e.currentTarget) closeFeynman(); }}>
      <div className="box" style={{ maxWidth: 640, width: '94%', textAlign: 'left' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <b style={{ fontSize: 16 }}>Erklär's mir</b>
          <button className="btn small" onClick={closeFeynman}>schließen</button>
        </div>
        <div className="small" style={{ marginTop: 6 }}>Erkläre <b>{u.title}</b> in eigenen Worten (3–6 Sätze). Der Prüfer vergleicht mit dem Stoffauszug und sagt dir, was fehlt.</div>
        <textarea className="ans" style={{ marginTop: 8, minHeight: 120 }} value={text} onChange={e => setText(e.target.value)}
          placeholder="In eigenen Worten: worum geht es, welche Unterscheidung/Formel ist zentral, ein Beispiel …"></textarea>
        <div className="row"><button className="btn primary" disabled={busy} onClick={send}>{busy ? 'prüft …' : (out ? 'Nochmal prüfen' : 'Prüfen lassen')}</button></div>
        <div className="mt">
          {out && out.loading && <div className="small">KI liest deine Erklärung …</div>}
          {out && out.error && <div className="fb no">KI-Fehler: {out.error}</div>}
          {res && (
            <div className="fb ai">
              {sc != null && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <b style={{ fontSize: 20, color: col }}>{sc}/100</b>
                  <div className="qbar" style={{ flex: 1, margin: 0 }}><i style={{ width: sc + '%', background: col }}></i></div>
                </div>
              )}
              <Html tag="div" className="mt" html={rich(res.feedback || '')} />
              {res.missing && res.missing.length > 0 && (
                <div className="mt"><b>Das fehlte noch:</b>
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{res.missing.map((m, i) => <li key={i}>{m}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Konzeptkarte (Mindmap) ---------- */
export function ConceptMapOverlay() {
  const s = byId[V.stoffSub];
  const u = s && s.units.find(x => x.id === V.readUnit);
  const hostRef = useRef(null);
  useEffect(() => {
    if (hostRef.current && u) { try { window.drawConceptMap(hostRef.current, u); } catch (e) {} }
  }, [u && u.id]);
  if (!u) return null;
  return (
    <div className="pop" onClick={e => { if (e.target === e.currentTarget) closeConceptMap(); }}>
      <div className="box" style={{ maxWidth: 780, width: '94%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <b style={{ fontSize: 16 }}>{u.title}</b>
          <button className="btn small" onClick={closeConceptMap}>schließen</button>
        </div>
        <div ref={hostRef} id="cmHost" style={{ marginTop: 10 }}></div>
      </div>
    </div>
  );
}

/* ---------- Globale Suche ---------- */
export function SearchOverlay({ prefill }) {
  const [q, setQ] = useState(prefill || '');
  const [sel, setSel] = useState(0);
  const [slideHits, setSlideHits] = useState([]);
  const inputRef = useRef(null);
  const resRef = useRef(null);
  useEffect(() => { const id = setTimeout(() => inputRef.current && inputRef.current.focus(), 30); return () => clearTimeout(id); }, []);

  const groups = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (query.length < 2) return [];
    const idx = buildSearchIndex();
    const hit = t => (t || '').toLowerCase().includes(query);
    const out = [];
    const units = idx.unit.filter(x => hit(x.t) || hit(x.txt)).slice(0, 6);
    const gseen = new Set();
    const gloss = idx.gloss.filter(x => hit(x.t) && !gseen.has(x.t.toLowerCase()) && gseen.add(x.t.toLowerCase())).slice(0, 6);
    const cards = idx.card.filter(x => hit(x.f) || hit(x.b)).slice(0, 7);
    const qs = idx.q.filter(x => hit(x.q.q) || hit(x.q.a)).slice(0, 7);
    const decks = idx.deck.filter(x => hit(x.t)).slice(0, 4);
    const reg = (label, arr, render, act) => {
      if (!arr.length) return;
      out.push({ label, items: arr.map(x => ({ html: render(x), act: () => act(x) })) });
    };
    reg('Einheiten', units, x => `<b>${x.t.replace(/</g, '&lt;')}</b><div class="small">${x.x}</div>`, x => openUnitReader(x.s, x.u));
    reg('Glossar', gloss, x => `<b>${x.t.replace(/</g, '&lt;')}</b><div class="small">${x.d.slice(0, 120).replace(/</g, '&lt;')}…</div>`,
      x => { V.stoffSub = x.s; V.stoffMode = 'glossar'; V.gQuery = x.t; nav('stoff'); });
    reg('Karten', cards, x => `<b>${x.f.slice(0, 90).replace(/</g, '&lt;')}</b><div class="small">${x.b.slice(0, 110).replace(/</g, '&lt;')}</div>`,
      x => { V.cardSubject = x.s; nav('cards'); });
    reg('Fragen', qs, x => `<b>${x.q.q.slice(0, 95).replace(/</g, '&lt;')}</b><div class="small">${x.q.a.slice(0, 110).replace(/</g, '&lt;')}</div>`, x => startSingleQuestion(x.q));
    reg('Folien', decks, x => `<b>${x.t.replace(/</g, '&lt;')}</b><div class="small">${x.pages} Seiten · ${String(x.kind).replace(/</g, '&lt;')}</div>`, x => openFolio(x.id, 1));
    if (slideHits.length) {
      out.push({
        label: 'Folien (Volltext)',
        items: slideHits.map(h => ({
          html: `<b>${String(h.title || h.deck).replace(/</g, '&lt;')}</b> <span class="small">· ${String(h.sub || '').replace(/</g, '&lt;')} · S. ${h.page}</span><div class="small">${String(h.snippet || '').slice(0, 150).replace(/</g, '&lt;')}</div>`,
          act: () => openFolio(h.deck, h.page),
        })),
      });
    }
    return out;
  }, [q, slideHits]);

  const flat = useMemo(() => groups.flatMap(g => g.items), [groups]);

  useEffect(() => {
    const query = q.trim().toLowerCase();
    if (query.length < 3) { setSlideHits([]); return; }
    const t = setTimeout(() => {
      fetch('/api/findslides?q=' + encodeURIComponent(query)).then(r => r.json()).then(j => {
        if (q.trim().toLowerCase() === query) setSlideHits(j.hits || []);
      }).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => {
    if (!resRef.current) return;
    const el0 = resRef.current.querySelector('.gsRow.sel');
    if (el0) el0.scrollIntoView({ block: 'nearest' });
  }, [sel, flat.length]);

  const run = (item) => { if (!item) return; closeSearch(); item.act(); };
  const onKey = (e) => {
    if (e.key === 'Escape') { closeSearch(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(flat.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(flat[sel]); }
  };

  let n = 0;
  const query = q.trim().toLowerCase();
  return (
    <div className="pop" onClick={e => { if (e.target === e.currentTarget) closeSearch(); }}>
      <div className="box" style={{ maxWidth: 720, width: '96%', textAlign: 'left', padding: '16px 18px' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input id="gsInput" ref={inputRef} value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKey}
            placeholder="Suchen: Begriff, Einheit, Karte, Frage, Folien …"
            style={{ flex: 1, background: 'var(--panel)', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 11, padding: '10px 12px', font: '15px inherit' }} />
          <button className="btn small" onClick={closeSearch}>ESC</button>
        </div>
        <div className="small" style={{ marginTop: 6 }}>Enter öffnet den ersten Treffer · ↑↓ auswählen</div>
        <div ref={resRef} id="gsRes" style={{ marginTop: 8, maxHeight: '60vh', overflow: 'auto' }}>
          {query.length < 2 && <div className="small">Mindestens 2 Zeichen tippen.</div>}
          {query.length >= 2 && groups.length === 0 && <div className="small">Kein Treffer.</div>}
          {groups.map(g => (
            <div key={g.label}>
              <div className="small" style={{ marginTop: 8, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--dim)' }}>{g.label}</div>
              {g.items.map((it, j) => {
                const my = n++;
                return (
                  <div key={my} className={'gsRow' + (my === sel ? ' sel' : '')} data-i={my} onMouseEnter={() => setSel(my)} onClick={() => run(it)}
                    dangerouslySetInnerHTML={{ __html: it.html }} />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
