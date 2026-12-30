/* Stoff-Modus: Lesen & Aufdecken, Lückentext, Glossar & Begriffe (MC).
   1:1-Port von renderStoff/stoffHeader/wireStoffCommon/renderStoffList/
   renderReader/renderCloze/renderGlossar/startMC/renderGlossarMC (app.html). */
import { useState, useEffect, useRef, Fragment } from 'react';
import { ST, V, useApp, notify, save, toast, showBadges, cycleRead } from '../lib/store.js';
import { byId, visForUnit } from '../lib/data.js';
import { esc, inlineMd, rich, mdToHtml, splitSections, typeset, subInk, normAns, speak } from '../lib/util.js';
import { addXp, logDay, questProgress, unitStars, startUnitQuiz, checkBadges } from '../lib/logic.js';
import { nav, openConceptMap, openFeynman, openTermPop, openFolio } from '../lib/ui.js';
import Html from '../components/Html.jsx';
import SubjectChips from '../components/SubjectChips.jsx';

/* ---- wrapTerms: DOM-Walker 1:1 aus dem Original (Terme als <span class="term">) ---- */
function wrapTerms(root, glossary) {
  if (!glossary || !glossary.length) return;
  if (root.dataset.termsWrapped) return; // doppelte Effect-Ausführung (StrictMode) abfangen
  root.dataset.termsWrapped = '1';
  const terms = [...glossary].sort((a, b) => b.t.length - a.t.length).slice(0, 120);
  const counts = {};
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const p = n.parentElement; if (!p) return NodeFilter.FILTER_REJECT;
      if (/^(CODE|PRE|TEXTAREA|SCRIPT|STYLE)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
      if (p.closest('.term')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    let text = node.nodeValue, changed = false;
    for (const g of terms) {
      if ((counts[g.t] || 0) >= 2) continue;
      const i = text.toLowerCase().indexOf(g.t.toLowerCase());
      if (i < 0) continue;
      // skip if the term is very short (avoid noise)
      if (g.t.length < 4) continue;
      const before = text.slice(0, i), hit = text.slice(i, i + g.t.length), after = text.slice(i + g.t.length);
      const frag = document.createDocumentFragment();
      if (before) frag.appendChild(document.createTextNode(before));
      const sp = document.createElement('span'); sp.className = 'term'; sp.textContent = hit;
      sp.dataset.def = g.d; sp.dataset.term = g.t;
      frag.appendChild(sp);
      if (after) frag.appendChild(document.createTextNode(after));
      node.parentNode.replaceChild(frag, node);
      counts[g.t] = (counts[g.t] || 0) + 1;
      text = null; changed = true; break;
    }
    if (changed) continue;
  }
  root.querySelectorAll('.term').forEach(sp => {
    sp.onclick = (ev) => { ev.stopPropagation(); openTermPop(sp.dataset.term, sp.dataset.def, sp.getBoundingClientRect()); };
  });
}

/* ---- Kopf: Fach-Chips + Modus-Chips (stoffHeader + wireStoffCommon) ---- */
function StoffHeader() {
  return (
    <>
      <SubjectChips id="stoffChips" cur={V.stoffSub} onPick={id => { V.stoffSub = id; V.readUnit = null; V.cloze = null; V.mc = null; notify(); }} />
      <div className="pick" id="stoffModes">
        <button data-m="lesen" className={V.stoffMode === 'lesen' ? 'on' : ''} onClick={() => { V.stoffMode = 'lesen'; V.readUnit = null; notify(); }}>{'Lesen & Aufdecken'}</button>
        <button data-m="cloze" className={V.stoffMode === 'cloze' ? 'on' : ''} onClick={() => { V.stoffMode = 'cloze'; V.readUnit = null; notify(); }}>Lückentext</button>
        <button data-m="glossar" className={V.stoffMode === 'glossar' ? 'on' : ''} onClick={() => { V.stoffMode = 'glossar'; V.readUnit = null; notify(); }}>{'Glossar & Begriffe'}</button>
      </div>
    </>
  );
}

/* ---- Einheitliste (renderStoffList) ---- */
function StoffList() {
  const s = byId[V.stoffSub];
  const readCount = s.units.filter(u => ST.read[u.id]).length;
  return (
    <>
      <StoffHeader />
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <b style={{ color: subInk(s.color) }}>{s.name}</b>
          <div className="small">{readCount}/{s.units.length} Einheiten gelesen · {s.glossary.length} Begriffe im Glossar · {s.clozes.length} Lückentexte</div>
        </div>
        <button className="btn small" id="readNext" onClick={() => { const n = s.units.find(x => !ST.read[x.id]) || s.units[0]; V.readUnit = n.id; notify(); }}>Nächste ungelesene Einheit</button>
        <button className="btn small" id="printSheet" onClick={() => { V.sheetSub = V.stoffSub; nav('sheet'); }}>Spickzettel</button>
      </div>
      <div className="grid" style={{ marginTop: 10 }}>
        {s.units.map((u, i) => {
          const rd = !!ST.read[u.id], st = unitStars(u.id);
          return (
            <div key={u.id} className="panel" style={{ padding: '10px 14px', cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'center' }} data-read={u.id} onClick={() => { V.readUnit = u.id; notify(); }}>
              <div style={{ width: 26, color: 'var(--dim)', fontVariantNumeric: 'tabular-nums' }}>{String(i + 1).padStart(2, '0')}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 650 }}>{u.title}</div>
                <div className="small">{u.hours} h · {u.nuggets.length} Kernpunkte · {u.qs.length} Aufgaben {st ? '· ' + ''.repeat(st) : ''}</div>
              </div>
              <span className={`tick ${rd ? 'on' : ''}`}></span>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ---- Leser (renderReader) ---- */
function Reader() {
  const s = byId[V.stoffSub];
  const u = s.units.find(x => x.id === V.readUnit);
  const [nugOpen, setNugOpen] = useState(() => new Set());
  const [secOpen, setSecOpen] = useState(() => splitSections(u ? u.md : '').map((_, i) => !V.hideSecs || i === 0));
  const [rev, setRev] = useState([false, false, false]);
  const secRef = useRef(null);
  const nugRef = useRef(null);

  useEffect(() => {
    if (!u) return;
    if (secRef.current) wrapTerms(secRef.current, s.glossary);
    if (nugRef.current) wrapTerms(nugRef.current, s.glossary);
    const main = document.getElementById('main');
    if (main) typeset(main);
    window.scrollTo({ top: 0 });
  }, [u && u.id]);

  if (!u) { V.readUnit = null; return null; }
  const read = !!ST.read[u.id];
  const secs = splitSections(u.md);

  const flipNug = i => setNugOpen(prev => { const n = new Set(prev); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const flipAll = () => setNugOpen(new Set(u.nuggets.map((_, i) => i)));
  const onSecToggleBox = e => {
    V.hideSecs = e.target.checked;
    if (V.hideSecs) setSecOpen(prev => prev.map((v, j) => j === 0));
    else setSecOpen(prev => prev.map(() => true));
    notify();
  };
  const onSecToggleDetails = (i, e) => {
    const isOpen = e.currentTarget.open;
    setSecOpen(prev => prev.map((v, j) => (j === i ? isOpen : v)));
  };
  const doRead = () => {
    if (ST.read[u.id]) { toast('Schon als gelesen markiert.'); return; }
    ST.read[u.id] = 1; addXp(10, false); logDay('read', 1); questProgress('read', 1); save();
    toast('+10 XP · Einheit als gelesen markiert');
  };

  return (
    <>
      <StoffHeader />
      <div className="row">
        <button className="btn small" id="backList" onClick={() => { V.readUnit = null; notify(); }}>← Alle Einheiten</button>
        <span className="small">{s.short} · Einheit {s.units.indexOf(u) + 1}/{s.units.length} · {u.hours} h</span>
        <button className="btn small" id="readBtnR" title="Lesegröße umschalten" style={{ marginLeft: 'auto' }} onClick={cycleRead}>Aa</button>
        <button className={`btn small ${read ? 'ok' : ''}`} id="markRead" title="Einheit als gelesen markieren (+10 XP)" onClick={doRead}>{read ? 'Gelesen' : '+10 XP · als gelesen'}</button>
      </div>
      <div className="panel" style={{ marginTop: 10, borderLeft: '4px solid ' + s.color }}>
        <div className="u-title">{u.title}</div>
        <ul className="small" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
          {(u.goals || []).map((g, i) => <li key={i}><Html tag="span" math={false} html={inlineMd(g)} /></li>)}
        </ul>
      </div>
      {(u.risks && u.risks.length) ? (
        <div className="panel" id="riskBox" style={{ marginTop: 8, borderLeft: '3px solid #b98a1f', background: 'var(--panel2)' }}>
          <b>Klausurfallen</b>
          <ul className="small" style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.5 }}>
            {u.risks.map((r, i) => <li key={i}><Html tag="span" math={false} html={inlineMd(r)} /></li>)}
          </ul>
        </div>
      ) : null}
      <h2 className="sec">Kernpunkte – erst denken, dann aufdecken</h2>
      <div className="nug-grid" ref={nugRef}>
        {u.nuggets.map((n, i) => (
          <div key={i} className={`nugcard ${nugOpen.has(i) ? 'open' : ''}`} data-nug={i} onClick={() => flipNug(i)}>
            <div className="nt">{n[0]}</div>
            <Html className="nb" math={false} html={rich(n[1])} />
            <div className="nh small">klicken zum Aufdecken</div>
          </div>
        ))}
      </div>
      <div className="row">
        <button className="btn small" id="flipAll" onClick={flipAll}>Alle Kernpunkte aufdecken</button>
        <label className="small" style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }}>
          <input type="checkbox" id="secToggle" checked={!!V.hideSecs} onChange={onSecToggleBox} /> Abschnitte einzeln aufdecken
        </label>
      </div>
      <h2 className="sec">Erklärung</h2>
      <div id="sections" ref={secRef}>
        {secs.map((sec, i) => (
          <details key={i} className="secbox" open={!!secOpen[i]} onToggle={e => onSecToggleDetails(i, e)}>
            <summary>{sec.h ? sec.h : 'Einstieg'}</summary>
            <Html className="md secbody" math={false} html={mdToHtml(sec.body)} />
          </details>
        ))}
      </div>
      <h2 className="sec">Selbstkontrolle</h2>
      <div className="panel" id="checks">
        {u.qs.slice(0, 3).map((q, i) => (
          <div className="q" key={i}>
            <div>
              <Html tag="span" math={false} html={inlineMd(q.q)} />{' '}
              <button className="btn small" data-rev={i} onClick={() => setRev(r => r.map((v, j) => (j === i ? !v : v)))}>Antwort</button>
            </div>
            <div className="qref" id={`qref-${i}`} style={{ display: rev[i] ? 'block' : 'none' }}>
              <div className="ref" style={{ marginTop: 6 }}><Html tag="span" math={false} html={inlineMd(q.a)} /></div>
            </div>
          </div>
        ))}
      </div>
      <div className="row">
        <button className="btn primary" id="unitQuiz" onClick={() => startUnitQuiz(u.id)}>5 Fragen zu dieser Einheit üben</button>
        <button className="btn" id="markRead2" onClick={doRead}>{read ? 'Gelesen' : 'Als gelesen markieren (+10 XP)'}</button>
        <button className="btn" id="cmOpen" onClick={() => openConceptMap()}>Konzeptkarte</button>
        <button className="btn" id="rdSpeak" title="Kernpunkte vorlesen" onClick={() => { speak(u.title + '. ' + u.nuggets.map(n => n[0] + ': ' + n[1]).join(' ')); toast('liest die Kernpunkte vor'); }}>Vorlesen</button>
        <button className="btn" id="feynOpen" title="Erklär die Einheit in eigenen Worten – die KI prüft" onClick={() => openFeynman()}>Erklär's mir</button>
        {(u.slides || []).map((sl, i) => (
          <button key={i} className="btn" data-fol={sl.deck} data-pg={sl.page} onClick={() => openFolio(sl.deck, sl.page)}>{sl.title.slice(0, 26)} S. {sl.page}</button>
        ))}
        {visForUnit(s.id, u).map(v => (
          <button key={v.id} className="btn" data-visjump={v.id} onClick={() => { V.visId = v.id; nav('visuals'); }}>{v.title.slice(0, 40)}</button>
        ))}
      </div>
    </>
  );
}

/* ---- Lückentext (renderCloze) ---- */
function Cloze() {
  const s = byId[V.stoffSub];
  const lastI = useRef(null);
  if (!s.clozes || !s.clozes.length) {
    return (
      <>
        <StoffHeader />
        <div className="panel small">Für dieses Fach sind keine Lückentexte vorhanden – nutze Training oder Karten.</div>
      </>
    );
  }
  if (!V.cloze || V.cloze.sid !== s.id) {
    V.cloze = { sid: s.id, order: [...s.clozes.keys()].sort(() => Math.random() - 0.5), i: 0, xp: 0, ok: 0, total: 0, checked: false };
  }
  const C = V.cloze;
  if (C.i >= C.order.length) C.i = 0;
  const item = s.clozes[C.order[C.i]] || s.clozes[0];
  // wie im Original: C.checked wird bei jedem neuen Item (renderCloze) zurückgesetzt
  if (lastI.current !== C.i) { lastI.current = C.i; C.checked = false; }
  return <ClozeQuestion key={s.id + ':' + C.i} s={s} C={C} item={item} />;
}

function ClozeQuestion({ s, C, item }) {
  const parts = item.q.split('___');
  const inputs = parts.length - 1;
  const [vals, setVals] = useState(() => Array(Math.max(0, inputs)).fill(''));
  const [res, setRes] = useState(null); // null = ungeprüft; sonst {results, good, all, gain}
  const [skipped, setSkipped] = useState(false);
  const checked = res !== null || skipped;

  const check = () => {
    if (checked || C.checked) return;
    C.checked = true;
    const results = vals.map((v, i) => normAns(v) === normAns(item.a[i]) || (normAns(item.a[i]).includes(normAns(v)) && normAns(v).length >= 4));
    const good = results.filter(Boolean).length;
    const all = good === vals.length;
    let gain = 0;
    if (all) gain = item.a.length > 1 ? 12 : 8; else if (good > 0) gain = 4;
    C.total++; if (all || good === vals.length) C.ok++; else if (good > 0) C.ok += 0;
    C.xp += gain; addXp(gain, false); questProgress('cloze', 1); ST.clozesDone = (ST.clozesDone || 0) + 1; save();
    setRes({ results, good, all, gain });
  };
  const skip = () => {
    if (checked || C.checked) return;
    C.checked = true; C.total++; save();
    setSkipped(true);
  };
  const next = () => { C.i++; notify(); };

  return (
    <>
      <StoffHeader />
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <b style={{ color: subInk(s.color) }}>{s.short}</b> · Lückentext {C.i + 1}/{C.order.length}{' '}
          <span className={`qtag ${item.d}`}>{item.d.toUpperCase()}</span>
        </div>
        <div className="small">In dieser Runde: {C.ok}/{C.total} richtig · +{C.xp} XP</div>
      </div>
      <div className="qcard" style={{ marginTop: 10 }}>
        <div className="small">Fülle die Lücken aus – Stichwort genügt, Groß/Klein egal.</div>
        <div className="qtext" id="clozeText" style={{ fontWeight: 450, fontSize: '16.5px' }}>
          {parts.map((p, i) => (
            <Fragment key={i}>
              {p ? <Html tag="span" html={inlineMd(p)} /> : null}
              {i < inputs ? (
                <input className={`cinp${skipped ? ' bad' : ''}${res ? (res.results[i] ? ' ok' : ' bad') : ''}`}
                  data-i={i} style={{ width: Math.max(90, item.a[i].length * 9) + 'px' }} placeholder="…"
                  value={vals[i]} disabled={checked}
                  onChange={e => setVals(v => v.map((x, j) => (j === i ? e.target.value : x)))}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); check(); } }} />
              ) : null}
            </Fragment>
          ))}
        </div>
        <div className="row">
          <button className="btn primary" id="clozeCheck" onClick={check}>Prüfen</button>
          <button className="btn ghost" id="clozeSkip" onClick={skip} disabled={checked}>Weiß nicht →</button>
        </div>
        <div id="clozeRev">
          {res ? (
            <>
              <Html className={`fb ${res.all ? 'ok' : (res.good ? 'mid' : 'no')}`}
                html={`${res.all ? 'Richtig! ' : (res.good ? res.good + '/' + vals.length + ' richtig. ' : 'Noch nicht. ')}Lösung: <b>${item.a.map(esc).join(' · ')}</b> ${res.gain ? '· +' + res.gain + ' XP' : ''}`} />
              <div className="row"><button className="btn primary" id="clozeNext" onClick={next}>Weiter →</button></div>
            </>
          ) : null}
          {skipped && !res ? (
            <>
              <Html className="fb no" html={`Lösung: <b>${item.a.map(esc).join(' · ')}</b>`} />
              <div className="row"><button className="btn primary" id="clozeNext" onClick={next}>Weiter →</button></div>
            </>
          ) : null}
        </div>
      </div>
      <div className="small mt">Lückentexte entstehen aus den Kernpunkten der Einheiten. Falsch beantwortete kommen später wieder.</div>
    </>
  );
}

/* ---- Glossar (renderGlossar) ---- */
function Glossar() {
  const s = byId[V.stoffSub];
  if (V.mc && V.mc.active && V.mc.sid === s.id) return <GlossarMC />;
  if (V.mc && V.mc.active && V.mc.sid !== s.id) V.mc = { active: false };
  return <GlossarList />;
}

function GlossarList() {
  const s = byId[V.stoffSub];
  const [q, setQ] = useState(V.gQuery || '');
  const [openTerms, setOpenTerms] = useState(() => new Set());
  useEffect(() => { V.gQuery = ''; }, []);
  const known = s.glossary.filter(g => ST.glossaryKnown[g.t]).length;
  const ql = q.toLowerCase().trim();
  const list = s.glossary.filter(g => !ql || g.t.toLowerCase().includes(ql) || g.d.toLowerCase().includes(ql));

  return (
    <>
      <StoffHeader />
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <b style={{ color: subInk(s.color) }}>{s.short}</b> · {s.glossary.length} Begriffe · {known} als bekannt markiert
        </div>
        <button className="btn primary small" id="mcStart" onClick={() => { V.mc = { active: true, sid: V.stoffSub, i: 0, ok: 0, xp: 0 }; notify(); }}>Begriff raten (Multiple Choice)</button>
      </div>
      <input className="search" id="gsearch" value={q} onChange={e => setQ(e.target.value)} placeholder="Begriff oder Definition suchen …"
        style={{ marginTop: 10, width: '100%', background: 'var(--panel)', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 11, padding: '9px 12px', font: '15px inherit' }} />
      <div id="glist" className="grid g2" style={{ marginTop: 10 }}>
        {list.slice(0, 200).map(g => (
          <div key={g.t} className="panel gp" data-term={g.t} style={{ cursor: 'pointer' }}
            onClick={() => {
              const open = openTerms.has(g.t);
              if (!open && !ST.glossaryKnown[g.t]) { ST.glossaryKnown[g.t] = 1; addXp(2, false); save(); }
              setOpenTerms(prev => { const n = new Set(prev); if (open) n.delete(g.t); else n.add(g.t); return n; });
            }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <b>{g.t}</b><span className={`tick ${ST.glossaryKnown[g.t] ? 'on' : ''}`}></span>
            </div>
            <Html className="gd md" style={{ display: openTerms.has(g.t) ? 'block' : 'none' }} html={rich(g.d)} />
          </div>
        ))}
      </div>
    </>
  );
}

/* ---- Begriff raten: Multiple Choice (startMC + renderGlossarMC) ---- */
function GlossarMC() {
  const s = byId[V.stoffSub];
  const M = V.mc;
  const terms = s.glossary.filter(g => g.d.length > 25);
  if (M.i >= 5) return <GlossarMCEnd s={s} M={M} />;
  if (!terms.length) {
    return (
      <>
        <StoffHeader />
        <div className="panel small">Für dieses Fach stehen keine passenden Begriffe bereit.</div>
        <div className="row"><button className="btn" id="mcBack" onClick={() => { V.mc = { active: false }; notify(); }}>Zurück zum Glossar</button></div>
      </>
    );
  }
  if (!M.q) {
    const g = terms[Math.floor(Math.random() * terms.length)];
    const others = terms.filter(x => x.t !== g.t).sort(() => Math.random() - 0.5).slice(0, 3);
    M.q = { g, opts: [g, ...others].sort(() => Math.random() - 0.5) };
    M.answered = false;
    M.qid = (M.qid || 0) + 1; // Key für Remount pro neuer Frage (V.mc ist nur Session-Zustand)
  }
  return <MCQuestion key={M.qid} s={s} M={M} Q={M.q} />;
}

function MCQuestion({ s, M, Q }) {
  const [picked, setPicked] = useState(null);
  const ok = picked ? picked.t === Q.g.t : null;
  const pick = o => {
    if (picked !== null || M.answered) return;
    M.answered = true;
    const isOk = o.t === Q.g.t;
    let gain = 0;
    if (isOk) { gain = 6; M.ok++; } else { gain = 0; }
    M.xp += gain; M.i++; addXp(gain, false); save();
    setPicked(o);
  };

  return (
    <>
      <StoffHeader />
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <b style={{ color: subInk(s.color) }}>{s.short}</b>
        <span className="small">Begriff raten {M.i + 1}/5 · {M.ok} richtig</span>
      </div>
      <div className="qcard" style={{ marginTop: 10 }}>
        <div className="small">Welcher Begriff passt zu dieser Beschreibung?</div>
        <Html tag="div" className="qtext" style={{ fontSize: '16.5px', fontWeight: 450 }} html={rich(Q.g.d)} />
        <div className="grid g2" id="mcOpts">
          {Q.opts.map(o => (
            <button key={o.t} className={`btn${picked === null ? '' : (o.t === Q.g.t ? ' ok' : (o === picked ? ' bad' : ''))}`}
              style={{ textAlign: 'left' }} disabled={picked !== null} onClick={() => pick(o)}>{o.t}</button>
          ))}
        </div>
        <div id="mcRev">
          {picked ? (
            <>
              <div className={`fb ${ok ? 'ok' : 'no'}`}>{ok ? 'Richtig! +6 XP' : <>Falsch – richtig wäre: <b>{Q.g.t}</b></>}</div>
              <div className="row"><button className="btn primary" id="mcNext" onClick={() => { M.q = null; notify(); }}>Weiter →</button></div>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}

function GlossarMCEnd({ s, M }) {
  useEffect(() => {
    const got = checkBadges();
    if (got.length) setTimeout(() => showBadges(got), 300);
  }, []);
  return (
    <>
      <StoffHeader />
      <div className="panel center" style={{ padding: 24 }}>
        <h2>Begriffsrunde fertig</h2>
        <div className="row" style={{ justifyContent: 'center', gap: 22 }}>
          <div><div className="big">{M.ok}/5</div><div className="small">richtig</div></div>
          <div><div className="big">+{M.xp}</div><div className="small">XP</div></div>
        </div>
        <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button className="btn primary" id="mcAgain" onClick={() => { V.mc = { active: true, sid: V.stoffSub, i: 0, ok: 0, xp: 0 }; notify(); }}>Nochmal</button>
          <button className="btn" id="mcBack" onClick={() => { V.mc = { active: false }; notify(); }}>Zurück zum Glossar</button>
        </div>
      </div>
    </>
  );
}

/* ---- Router (renderStoff) ---- */
export default function Stoff() {
  const { V } = useApp();
  if (!V.stoffSub) V.stoffSub = 'privatrecht';
  if (!V.stoffMode) V.stoffMode = 'lesen';
  if (V.stoffMode === 'lesen') {
    if (V.readUnit && !byId[V.stoffSub].units.some(x => x.id === V.readUnit)) V.readUnit = null;
    return V.readUnit ? <Reader key={V.readUnit} /> : <StoffList />;
  }
  if (V.stoffMode === 'cloze') return <Cloze />;
  return <Glossar />;
}
