import { useEffect, useRef, useState } from 'react';
import { useApp, V, notify, save } from '../lib/store.js';
import { D, DECKS, byId } from '../lib/data.js';
import { subInk, rich } from '../lib/util.js';
import { aiRaw } from '../lib/ai.js';
import SubjectChips from '../components/SubjectChips.jsx';
import Html from '../components/Html.jsx';

/* ================= FOLIEN ================= */

function FolienList(){
  const { V } = useApp();
  const arr = D.slides[V.folSub] || [];
  const kinds = [...new Set(arr.map(d => d.kind))];
  return (
    <>
      <h2 className="sec">Vorlesungsfolien &amp; Skripte</h2>
      <div id="folChips">
        <SubjectChips cur={V.folSub} onPick={id => { V.folSub = id; V.folDeck = null; notify(); }} />
      </div>
      <div className="small" style={{ marginBottom: 8 }}>
        {arr.length} Dokumente · {arr.reduce((a, d) => a + d.pages, 0)} Seiten. Blättern mit ← →, Zoom, Suche im Folientext, „KI erklärt Folie“.
      </div>
      {kinds.map(k => (
        <div key={k}>
          <h2 className="sec">{k}</h2>
          <div className="grid g3">
            {arr.filter(x => x.kind === k).map(d => (
              <div key={d.id} className="panel deck" data-deck={d.id} style={{ cursor: 'pointer' }}
                onClick={() => { V.folDeck = d.id; V.folPage = 1; V.folDpi = V.folDpi || 110; V.folAI = null; notify(); }}>
                <div style={{ fontWeight: 650, fontSize: 14 }}>{d.title}</div>
                <div className="small">{d.pages} S.{d.textpages < d.pages ? ' · ' + d.textpages + ' mit Text' : ''}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function FolienViewer(){
  const { ST, V } = useApp();
  const d = DECKS[V.folDeck];
  if (!V.folPage) V.folPage = 1;
  if (V.folPage > d.pages) V.folPage = d.pages;
  if (V.folPage < 1) V.folPage = 1;
  const s = byId[d.subject];
  const noteKey = d.id + '#' + V.folPage;

  const viewerRef = useRef(null);
  const [pageIn, setPageIn] = useState(String(V.folPage));
  const [q, setQ] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchState, setSearchState] = useState(null); // null | {status:'busy'} | {status:'done',hits} | {status:'fail'}
  const [ai, setAi] = useState(null); // null | {status:'busy'} | {status:'ok',text} | {status:'err',msg}

  const go = p => { V.folPage = Math.max(1, Math.min(d.pages, p)); V.folAI = null; notify(); };

  // Seiteneingabe an V.folPage ausrichten (nach Prev/Next/Pfeiltasten/Treffer-Klick)
  useEffect(() => { setPageIn(String(V.folPage)); }, [V.folPage]);

  // wie im Original: Neurendern bei Seiten-/Dpi-Wechsel leert KI-Antwort und Suchtreffer
  useEffect(() => { setAi(null); setSearchState(null); }, [V.folDeck, V.folPage, V.folDpi]);

  // prefetch next page
  useEffect(() => {
    if (V.folPage < d.pages) { const im = new Image(); im.src = `/api/slideimg/${d.id}/${V.folPage + 1}?dpi=${V.folDpi || 110}`; }
  }, [d.id, V.folPage, V.folDpi]);

  // Pfeiltasten: nur im Viewer, nicht bei Eingabefeldern (Esc bleibt der App)
  useEffect(() => {
    const onKey = e => {
      const t = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(t)) return;
      if (e.key === 'ArrowRight') { V.folPage = Math.min(d.pages, V.folPage + 1); notify(); }
      if (e.key === 'ArrowLeft') { V.folPage = Math.max(1, V.folPage - 1); notify(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const askAI = async question => {
    const curDeck = d.id, curPage = V.folPage;
    setAi({ status: 'busy' });
    try {
      const j = await aiRaw('slide', { id: d.id, page: V.folPage, question: question || '' });
      if (j.error) throw new Error(j.error);
      if (V.folDeck === curDeck && V.folPage === curPage) setAi({ status: 'ok', text: j.text });
    } catch (e) {
      if (V.folDeck === curDeck && V.folPage === curPage) setAi({ status: 'err', msg: e.message });
    }
  };

  const doSearch = async () => {
    const q = searchQ.trim().toLowerCase();
    if (!q) { setSearchState(null); return; }
    setSearchState({ status: 'busy' });
    try {
      const j = await fetch('/api/slidetext/' + encodeURIComponent(d.id)).then(r => r.json());
      const pages = j.pages || [];
      const out = [];
      pages.forEach((t, i) => {
        const ti = (t || '').toLowerCase().indexOf(q);
        if (ti >= 0) out.push({ p: i + 1, snip: t.slice(Math.max(0, ti - 60), ti + 90).replace(/\s+/g, ' ') });
      });
      setSearchState({ status: 'done', hits: out });
    } catch (e) {
      setSearchState({ status: 'fail' });
    }
  };

  const commitPage = () => go(parseInt(pageIn || '1', 10));

  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <button className="btn small" id="folBack" onClick={() => { V.folDeck = null; notify(); }}>← Dokumente</button>
        <span className="small" style={{ flex: 1 }}><b style={{ color: subInk(s.color) }}>{s.short}</b> · {d.title}</span>
        <a className="btn small" href={`/slides/${d.id}.pdf`} target="_blank">PDF öffnen</a>
        <button className="btn small" id="folFull" onClick={() => { if (viewerRef.current && viewerRef.current.requestFullscreen) viewerRef.current.requestFullscreen(); }}>Vollbild</button>
      </div>
      <div className="viewer" id="viewer" ref={viewerRef}>
        <div className="vleft">
          <div className="vbar">
            <button className="btn small" id="folPrev" onClick={() => go(V.folPage - 1)}>←</button>
            <input id="folPageIn" type="number" min="1" max={d.pages} value={pageIn}
              onChange={e => setPageIn(e.target.value)}
              onBlur={commitPage}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitPage(); e.currentTarget.blur(); } }}
              style={{ width: 62, background: 'var(--panel)', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 8, padding: '5px 8px' }} />
            <span className="small">/ {d.pages}</span>
            <button className="btn small" id="folNext" onClick={() => go(V.folPage + 1)}>→</button>
            <select id="folDpi" value={String(V.folDpi || 110)}
              onChange={e => { V.folDpi = parseInt(e.target.value, 10); notify(); }}
              style={{ background: 'var(--panel)', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 8, padding: '5px 8px', fontSize: 12.5 }}>
              <option value="90">klein</option><option value="110">normal</option><option value="140">groß</option>
            </select>
          </div>
          <div className="vimgwrap" id="vimgwrap"><img id="vimg" src={`/api/slideimg/${d.id}/${V.folPage}?dpi=${V.folDpi || 110}`} alt={'Folie ' + V.folPage} /></div>
        </div>
        <div className="vside">
          <div className="panel" style={{ padding: '10px 12px' }}>
            <button className="btn primary small" id="folAI" onClick={() => askAI('')}>KI erklärt diese Folie</button>
            <div className="chatin" style={{ marginTop: 8 }}>
              <input id="folQ" placeholder="Frage zu dieser Folie …" value={q}
                onChange={e => setQ(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); const t = q.trim(); if (t) askAI(t); } }} />
              <button className="btn small" id="folAsk" onClick={() => { const t = q.trim(); if (t) askAI(t); }}>→</button>
            </div>
            <div id="folAIbox" className="mt">
              {ai && ai.status === 'busy' && <div className="small">KI denkt …</div>}
              {ai && ai.status === 'ok' && <Html className="fb ai" html={rich(ai.text)} />}
              {ai && ai.status === 'err' && <div className="fb no">KI-Fehler: {ai.msg}</div>}
            </div>
          </div>
          <div className="panel" style={{ padding: '10px 12px' }}>
            <div className="small" style={{ marginBottom: 4 }}>Folientext (durchsuchbar)</div>
            <textarea id="folNote" className="ans" style={{ minHeight: 90 }} placeholder="Eigene Notiz zu dieser Folie …"
              value={(ST.notes || {})[noteKey] || ''}
              onChange={e => { ST.notes = ST.notes || {}; ST.notes[noteKey] = e.target.value; save(); }}>
            </textarea>
            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              <input id="folSearch" placeholder="In diesem Dokument suchen …" value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } }}
                style={{ flex: 1, background: 'var(--panel)', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 9, padding: '7px 10px', fontSize: 13 }} />
              <button className="btn small" id="folSearchBtn" onClick={doSearch}></button>
            </div>
            <div id="folHits" className="mt">
              {searchState && searchState.status === 'busy' && <div className="small">suche …</div>}
              {searchState && searchState.status === 'done' && (searchState.hits.length
                ? searchState.hits.slice(0, 20).map(o => (
                  <div key={o.p} className="hit" data-p={o.p} style={{ cursor: 'pointer', padding: '5px 0', borderBottom: '1px dashed var(--line)', fontSize: 12.5 }} onClick={() => go(o.p)}>
                    <b>S. {o.p}</b> · {o.snip}
                  </div>
                ))
                : <div className="small">Kein Treffer.</div>)}
              {searchState && searchState.status === 'fail' && <div className="small">Suche fehlgeschlagen.</div>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function Folien(){
  const { V } = useApp();
  if (!V.folSub) V.folSub = 'privatrecht';
  if (V.folDeck && DECKS[V.folDeck]) return <FolienViewer />;
  return <FolienList />;
}
