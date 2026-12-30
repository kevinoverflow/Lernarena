import { useEffect, useRef, useState } from 'react';
import { useApp, ST, V, notify, save } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { inlineMd, subInk } from '../lib/util.js';
import { AI, aiRaw } from '../lib/ai.js';
import SubjectChips from '../components/SubjectChips.jsx';
import Html from '../components/Html.jsx';

function bestUnit(sid, text){
  const stop = new Set(['welche','welcher','erklär','erkläre','bitte','nicht','eine','einen','einem','mit','oder','aber','auch','noch','warum','wieso','was','wie','der','die','das','den','dem','ist','sind','und','für','von','zum','zur','kann','man','sich','bei','auf','ein','als','dass','werden','wird','haben','hat']);
  const words = text.toLowerCase().replace(/[^a-zäöüß0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !stop.has(w));
  if (!words.length) return '';
  const s = byId[sid];
  let best = '', sc = 0;
  for (const u of s.units) {
    const hay = (u.title + ' ' + u.nuggets.map(n => n[0] + ' ' + n[1]).join(' ') + ' ' + u.md).toLowerCase();
    let c = 0;
    for (const w of words) { if (hay.includes(w)) c++; }
    if (c > sc) { sc = c; best = u.id; }
  }
  return sc >= 1 ? best : '';
}

export default function Tutor(){
  const { ST, V } = useApp();
  if (!V.tutorSubject) V.tutorSubject = 'privatrecht';
  if (!V.messages) V.messages = ST.tutor && ST.tutor.length ? ST.tutor : [];
  const s = byId[V.tutorSubject];

  const [tin, setTin] = useState('');
  const [typing, setTyping] = useState(false);
  const [err, setErr] = useState(null);
  const chatRef = useRef(null);

  // Chat-Container scrollt nach unten (wie draw() im Original)
  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  });

  const send = async override => {
    const text = (override !== undefined ? override : tin).trim();
    if (!text) return;
    if (!V.tutorUnit) V.tutorUnit = bestUnit(V.tutorSubject, text);
    if (override !== undefined) setTin(override); else setTin('');
    V.messages.push({ role: 'user', content: text });
    ST.tutorAsked = (ST.tutorAsked || 0) + 1;
    save();
    setErr(null);
    setTyping(true);
    try {
      const r = await aiRaw('chat', { messages: V.messages.slice(-8), unit_id: V.tutorUnit || '', subject_id: V.tutorSubject });
      setTyping(false);
      if (r.error) throw new Error(r.error);
      V.messages.push({ role: 'assistant', content: r.text });
      ST.tutor = V.messages.slice(-20);
      save();
    } catch (e) {
      setTyping(false);
      setErr(e.message);
    }
  };

  const quicks = ['Erklär mir das Wichtigste dieser Einheit in 5 Sätzen', 'Gib mir eine mündliche Prüfungsfrage dazu', 'Welche typische Falle gibt es?'];

  return (
    <>
      <h2 className="sec">KI-Tutor</h2>
      <div id="tchips">
        <SubjectChips cur={V.tutorSubject} onPick={id => { V.tutorSubject = id; V.tutorUnit = ''; setErr(null); notify(); }} />
        <div style={{ flexBasis: '100%', height: 0 }}></div>
        <select id="tunit" value={V.tutorUnit || ''}
          onChange={e => { V.tutorUnit = e.target.value; notify(); }}
          style={{ background: 'var(--panel)', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 10, padding: '7px 10px', font: '13.5px inherit', maxWidth: '100%' }}>
          <option value="">Ganzes Fach (ohne Einheiten-Kontext)</option>
          {s.units.map(u => <option key={u.id} value={u.id}>{u.title.slice(0, 70)}</option>)}
        </select>
      </div>
      <div className="panel" style={{ padding: '12px 14px' }}>
        <div className="small">Frag zu <b style={{ color: subInk(s.color) }}>{s.short}</b>. Der Tutor kennt den Stoffauszug deiner Einheiten und antwortet prüfungsorientiert.</div>
        <div className="chat" id="chat" ref={chatRef}>
          {V.messages.length === 0 && <div className="msg s">Noch keine Nachrichten. Stell eine Frage oder nutze einen Vorschlag.</div>}
          {V.messages.map((m, i) => (
            <div key={i} className={'msg ' + (m.role === 'user' ? 'u' : 'a')}>
              <Html html={inlineMd(m.content)} tag="span" />
            </div>
          ))}
          {typing && <div className="msg s">Tutor schreibt …</div>}
          {err && <div className="msg s">Fehler: {err}</div>}
        </div>
        <div className="pick" id="quick">
          {quicks.map(q => <button key={q} onClick={() => { setTin(q); send(q); }}>{q}</button>)}
        </div>
        <div className="chatin">
          <input id="tin" placeholder="z. B. Erklär mir § 280 I mit Beispiel …" value={tin}
            onChange={e => setTin(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); send(); } }} />
          <button className="btn primary" id="send" onClick={() => send()}>Senden</button>
        </div>
        <div className="small" style={{ marginTop: 6 }}>{AI.ok ? 'KI angebunden (' + (AI.model || '') + ')' : 'KI aktuell nicht erreichbar – Chat nicht verfügbar.'}</div>
      </div>
    </>
  );
}
