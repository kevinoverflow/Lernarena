import { useEffect, useRef, useState } from 'react';
import { ST, V, OV, save, notify, toast, floatXp, setFocus, useApp } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { nextQuestion, addXp, logDay, questProgress, recordAnswer, flow } from '../lib/logic.js';
import { fmtClock, subInk, inlineMd, rich, localCheck, ansAnalysis, speak, dictation, micSupported } from '../lib/util.js';
import { AI, ai } from '../lib/ai.js';
import { openUnitReader } from '../lib/ui.js';
import Hearts from '../components/Hearts.jsx';
import Html from '../components/Html.jsx';
import Summary from './Summary.jsx';

function initQuestion() {
  if (V.done) return null;
  const q = nextQuestion();
  if (!q) { V.done = true; return null; }
  V.hintsUsed = 0; V.hintsCost = 0; V.revealed = false; V.graded = false;
  return q;
}

export default function Session() {
  const { ST: st } = useApp();
  const [cur, setCur] = useState(() => initQuestion());
  const [seq, setSeq] = useState(0);
  const total = V.mode === 'boss' ? 10 : V.count;

  // Boss-Timer
  const [timeLeft, setTimeLeft] = useState(V.mode === 'boss' ? (V.timeLeft != null ? V.timeLeft : 15 * 60) : null);
  useEffect(() => {
    if (V.mode !== 'boss') return;
    const id = setInterval(() => setTimeLeft(t => Math.max(0, (t || 0) - 1)), 1000);
    return () => clearInterval(id);
  }, [V.mode]);
  useEffect(() => {
    if (V.mode === 'boss' && timeLeft != null) {
      V.timeLeft = timeLeft;
      if (timeLeft <= 0 && !V.done) { V.done = true; V.reason = 'time'; notify(); }
    }
  }, [timeLeft]);

  if (V.done || !cur) return <Summary />;

  const go = () => {
    if (V.hearts <= 0) { V.done = true; V.reason = 'hearts'; notify(); return; }
    if (V.answered >= total) { V.done = true; notify(); return; }
    const q = initQuestion();
    if (!q) { notify(); return; }
    setCur(q);
    setSeq(s => s + 1);
    notify();
  };

  return <QuestionCard key={seq} cur={cur} go={go} st={st} total={total} timeLeft={timeLeft} />;
}

function QuestionCard({ cur, go, st, total, timeLeft }) {
  const s = byId[V.subject] || byId[cur.sub] || {};
  const [ans, setAns] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [ua, setUa] = useState('');
  const [lc, setLc] = useState(null);
  const [an, setAn] = useState(null);
  const [prevAns, setPrevAns] = useState(null);
  const [sug, setSug] = useState({ c: null, label: 'Vorschlag' });
  const [hints, setHints] = useState([]);
  const [hintBusy, setHintBusy] = useState(false);
  const [explains, setExplains] = useState([]);
  const [explainBusy, setExplainBusy] = useState(false);
  const [aiState, setAiState] = useState(null); // {loading} | {res} | {error}
  const [gradedInfo, setGradedInfo] = useState(null); // {verdict, gain}
  const [hideLf, setHideLf] = useState(false);
  const [lfOpen, setLfOpen] = useState(false);
  const taRef = useRef(null);
  const nextRef = useRef(null);
  const aiStarted = useRef(false);

  const grow = (el) => { if (!el) return; el.style.height = 'auto'; el.style.height = Math.min(340, Math.max(84, el.scrollHeight + 2)) + 'px'; };

  useEffect(() => { if (taRef.current) taRef.current.focus(); }, []);

  // Hinweis-KI
  const doHint = async () => {
    if (revealed) return;
    if ((V.hintsUsed || 0) >= 3) { toast('Maximal 3 Hinweise pro Frage.'); return; }
    setHintBusy(true);
    try {
      const r = await ai('hint', { unit_id: cur.unit, q: cur.q, a: cur.a, user_answer: ans });
      V.hintsUsed = (V.hintsUsed || 0) + 1;
      V.hintsCost = (V.hintsCost || 0) + (V.mode === 'boss' ? 10 : 5);
      setHints(h => [...h, { id: Date.now() + Math.random(), text: r.text }]);
    } catch (e) {}
    setHintBusy(false);
  };

  const runAI = async () => {
    if (aiStarted.current || !String(ua).trim()) return;
    aiStarted.current = true;
    setAiState({ loading: true });
    try {
      const r = await ai('grade', { unit_id: cur.unit, q: cur.q, a: cur.a, user_answer: ua });
      setAiState({ res: r });
      const sc = (r.verdict === 'correct' && r.score >= 0.75) ? 'correct' : (r.score >= 0.4 ? 'partial' : 'wrong');
      if (sc === 'correct') setSug({ c: 'correct', label: 'KI-Vorschlag' });
      else if (sc === 'wrong') setSug({ c: 'wrong', label: 'KI-Vorschlag' });
      else setSug({ c: null, label: '' });
    } catch (e) {
      setAiState({ error: true });
    }
  };

  const doExplain = async () => {
    setExplainBusy(true);
    try {
      const r = await ai('explain', { unit_id: cur.unit, topic: cur.q });
      setExplains(x => [...x, r.text]);
    } catch (e) {}
    setExplainBusy(false);
  };

  const reveal = (skip, uaText) => {
    V.revealed = true;
    setRevealed(true);
    if (skip) { setSkipped(true); return; }
    const lc0 = localCheck(uaText, cur.a);
    const an0 = ansAnalysis(uaText, cur.a);
    ST.lastAns = ST.lastAns || {};
    const prev = ST.lastAns[cur.id];
    ST.lastAns[cur.id] = String(uaText).slice(0, 600);
    save();
    setPrevAns(prev || null);
    setLc(lc0);
    setAn(an0);
    setUa(uaText);
    setSug({
      c: lc0.verdict === 'correct' ? 'correct' : lc0.verdict === 'wrong' ? 'wrong' : null,
      label: 'Vorschlag',
    });
  };

  const doCheck = () => {
    if (revealed) return;
    const uaText = ans.trim();
    if (!uaText) { toast('Keine Antwort – Musterlösung wird als „nicht gewusst“ gewertet.'); reveal(true, ''); return; }
    reveal(false, uaText);
  };

  // unsichere Fälle automatisch von der KI prüfen lassen
  useEffect(() => {
    if (!revealed || skipped || !lc) return;
    if (AI.ok && ua.trim().length >= 12 && lc.verdict !== 'correct' && !aiStarted.current) {
      const id = setTimeout(() => { if (!aiStarted.current) runAI(); }, 150);
      return () => clearTimeout(id);
    }
  }, [revealed]);

  const selfGrade = (verdict) => {
    if (gradedInfo || V.graded) return;
    V.graded = true;
    const base = cur.d === 'leicht' ? 10 : cur.d === 'mittel' ? 20 : 35;
    let gain = 0;
    if (verdict === 'correct') {
      V.combo++; V.bestCombo = Math.max(V.bestCombo, V.combo);
      const mult = 1 + Math.min(V.combo, 10) * 0.05;
      gain = Math.round(base * mult * (V.mode === 'boss' ? 1.15 : 1));
      V.correct++;
      if (V.combo % 5 === 0 && V.hearts < 3) { V.hearts++; toast('+1 für deine Combo!'); }
    } else {
      V.combo = 0; V.wrong++;
      V.hearts--;
    }
    ST.bestCombo = Math.max(ST.bestCombo || 0, V.bestCombo);
    gain = Math.max(0, gain - (V.hintsCost || 0)); V.hintsCost = 0;
    V.xp += gain;
    addXp(gain, false);
    recordAnswer(cur, verdict);
    for (const q of ST.quests.items) { if (q.key === 'combo') { q.p = Math.min(q.target, V.bestCombo); } }
    save();
    floatXp(gain);
    V.answered++; V.idx++;
    V.graded = false;
    setGradedInfo({ verdict, gain });
    if (V.hearts <= 0) setTimeout(go, 1100);
  };

  // Weiter-Button fokussieren, sobald bewertet
  useEffect(() => { if (gradedInfo && nextRef.current) nextRef.current.focus(); }, [gradedInfo]);

  // Tastatur: 1 richtig · 2 daneben · Enter/Space weiter
  useEffect(() => {
    const onKey = (e) => {
      if (OV.help || OV.search || OV.badges || OV.term) return;
      const tg = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tg)) return;
      if (gradedInfo) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        return;
      }
      if (revealed) {
        if (e.key === '1') { e.preventDefault(); selfGrade('correct'); }
        else if (e.key === '2') { e.preventDefault(); selfGrade('wrong'); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const displayIdx = V.idx - (gradedInfo ? 1 : 0);
  const words = ans.trim() ? ans.trim().split(/\s+/).length : 0;
  const unitObj = ST.read && ST.read[cur.unit] ? null : (() => {
    const ss = byId[cur.sub || V.subject];
    return ss ? ss.units.find(x => x.id === cur.unit) : null;
  })();
  const lfMark = () => {
    if (ST.read[cur.unit]) return;
    ST.read[cur.unit] = 1; addXp(10, false); logDay('read', 1); questProgress('read', 1); save();
    toast('+10 XP · Einheit als gelesen markiert – jetzt los!');
    setHideLf(true);
  };
  const lfOpenUnit = () => { flow.RESUME = { ...V }; openUnitReader(cur.sub || V.subject, cur.unit); };

  const closed = !!gradedInfo;
  return (
    <div className="qcard" style={{ borderColor: subInk(s.color || '#555') + '33' }}>
      <div className="qhead">
        <span>{V.mode === 'boss' ? 'BOSS' : 'TRAINING'} · <b style={{ color: subInk(s.color || '#555') }}>{s.short}</b></span>
        <span className={'qtag ' + cur.d}>{cur.d.toUpperCase()}</span>
        {cur.src === 'ai' && <span className="pill">KI-Aufgabe</span>}
        <span className="qprog">Frage {Math.min(displayIdx + 1, total)} / {total}</span>
        <span style={{ marginLeft: 'auto' }}><Hearts n={V.hearts} /></span>
      </div>
      {V.mode === 'boss' && (
        <div className="bossline">
          <span className="blabel">Zeit</span>
          <b className="timer" style={timeLeft < 120 ? { color: '#a52a1e' } : null}>{fmtClock(timeLeft)}</b>
          <span className="small" style={{ marginLeft: 'auto' }}>Boss-Kampf · bestanden ab 6/10</span>
        </div>
      )}
      <div className="small" style={{ marginTop: 6 }}>{cur.unitTitle || ''}</div>
      <div className="sbar"><i style={{ width: Math.round(displayIdx / total * 100) + '%' }}></i></div>
      {unitObj && !hideLf && (
        <details className="lfbox" open={lfOpen} onToggle={e => setLfOpen(e.target.open)}>
          <summary>Diese Einheit hast du noch nicht gelesen – Kernpunkte aufklappen und erst lernen (empfohlen), dann antworten</summary>
          <div className="lfnug">
            {unitObj.nuggets.map((n, i) => (
              <div className="lfn" key={i}><b>{n[0]}</b> <Html tag="span" html={inlineMd(n[1])} /></div>
            ))}
          </div>
          <div className="row">
            <button className="btn small primary" onClick={lfMark}>Als gelesen markieren (+10 XP)</button>
            <button className="btn small" onClick={lfOpenUnit}>Einheit im Stoff öffnen</button>
          </div>
        </details>
      )}
      <Html className="qtext" id="qtext" html={inlineMd(cur.q)} />
      <div className="small">{cur.unitTitle}</div>
      <textarea ref={taRef} className="ans" value={ans} disabled={closed}
        onChange={e => { setAns(e.target.value); grow(e.target); }}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); doCheck(); } }}
        placeholder="Deine Antwort … (Stichworte reichen; bei Rechenaufgaben Rechenweg + Ergebnis)"></textarea>
      <div className="small ansinfo">
        <span>{words} Wörter · {ans.length} Zeichen</span>
        <span>Tipp: <b>Strg/⌘ + Enter</b> prüft die Antwort · <b>1</b> richtig · <b>2</b> daneben</span>
      </div>
      <div className="row">
        <button className="btn primary" onClick={doCheck} disabled={revealed}>Antwort prüfen</button>
        <button className="btn ghost" onClick={doHint} disabled={hintBusy || revealed}>
          {hintBusy ? 'denke …' : ((V.hintsUsed || 0) > 0 ? 'Noch ein Hinweis' : 'Hinweis (KI) −5 XP')}
        </button>
        <button className="btn ghost" onClick={() => { if (!revealed) reveal(true, ''); }} disabled={revealed}>Weiß nicht →</button>
        <button className="btn small" title="Aufgabe vorlesen" aria-label="Vorlesen" onClick={() => speak(cur.q)}>
          <svg viewBox="0 0 24 24"><path d="M4 9v6h3l5 4V5L7 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></svg>
        </button>
        <button className="btn small" title={micSupported() ? 'Antwort diktieren' : 'Spracherkennung nur in Chrome/Edge'} aria-label="Diktieren"
          disabled={!micSupported() || closed} onClick={() => dictation(ans, (txt) => { setAns(txt); setTimeout(() => grow(taRef.current), 0); })}>
          <svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></svg>
        </button>
        <button className="btn small ghost" title="Fokus-Modus: blendet Kopfzeile und Menü aus (Esc beendet)" aria-label="Fokus-Modus" onClick={() => setFocus(true)}>
          <svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
        </button>
        <span className="small" style={{ marginLeft: 'auto' }}>{V.combo >= 2 ? 'Combo ×' + V.combo : ''}</span>
      </div>
      <div id="rev">
        {!revealed && hints.map(h => <Html key={h.id} className="fb ai" html={rich(h.text)} />)}

        {revealed && skipped && (
          <>
            <div className="reveal">
              <div className="small">Übersprungen</div>
              <div className="ref"><b>Musterlösung:</b> <Html tag="span" html={inlineMd(cur.a)} /></div>
            </div>
            <div className="row"><button className="btn primary" disabled={closed} onClick={() => selfGrade('wrong')}>Weiter</button></div>
          </>
        )}

        {revealed && !skipped && lc && an && (
          <div className="reveal">
            <div className="ansrecap">
              <div className="small" style={{ marginBottom: 3 }}>Deine Antwort</div>
              <div><Html tag="div" html={inlineMd(ua)} /></div>
            </div>
            <div className="ref"><b>Musterlösung:</b> <Html tag="span" html={inlineMd(cur.a)} /></div>
            {an.chips && (
              <div className="anskeys">
                <div className="small" style={{ marginBottom: 3 }}>Stichworte aus der Musterlösung – grün = in deiner Antwort enthalten:</div>
                <div className="chiprow" dangerouslySetInnerHTML={{ __html: an.chips }} />
              </div>
            )}
            {an.numLine && <div className="small" style={{ marginTop: 6 }} dangerouslySetInnerHTML={{ __html: an.numLine }} />}
            <div className={'fb ' + (lc.verdict === 'correct' ? 'ok' : lc.verdict === 'partial' ? 'mid' : 'no')}>
              Auto-Abgleich: <b>{lc.verdict === 'correct' ? 'Sieht gut aus' : lc.verdict === 'partial' ? 'Teilweise' : 'Weicht ab'}</b> · <span className="small">{lc.why}</span>
            </div>
            <div className="small mt">War deine Antwort inhaltlich richtig? Sei ehrlich – XP gibt es nur für ehrliche Selbstbewertung.</div>
            <div className="row">
              <button className={'btn ok' + (sug.c === 'correct' ? ' sug' : '')} disabled={closed} onClick={() => selfGrade('correct')}>
                Richtig{sug.c === 'correct' && <> <span className="sugTag">{sug.label}</span></>}
              </button>
              <button className={'btn bad' + (sug.c === 'wrong' ? ' sug' : '')} disabled={closed} onClick={() => selfGrade('wrong')}>
                Daneben{sug.c === 'wrong' && <> <span className="sugTag">{sug.label}</span></>}
              </button>
              <button className="btn small" disabled={closed || (aiState && aiState.loading)} onClick={runAI}>
                {aiState && aiState.loading ? 'prüfe …' : 'KI bewerten'}
              </button>
              <button className="btn small" disabled={closed || explainBusy} onClick={doExplain}>
                {explainBusy ? 'hole Erklärung …' : 'KI-Erklärung'}
              </button>
            </div>
            <div>
              {aiState && aiState.loading && <div className="fb ai" style={{ opacity: '.8' }}>KI prüft deine Antwort gegen die Musterlösung …</div>}
              {aiState && aiState.error && <div className="small">KI-Bewertung gerade nicht verfügbar – bitte selbst bewerten.</div>}
              {aiState && aiState.res && (
                <div className="fb ai">
                  <b>KI-Urteil: {aiState.res.verdict === 'correct' ? 'richtig' : aiState.res.verdict === 'partial' ? 'teilweise' : 'daneben'}</b> · <Html tag="span" html={rich(aiState.res.feedback)} />
                </div>
              )}
              {explains.map((t, i) => <Html key={i} className="fb ai" html={rich(t)} />)}
            </div>
            {prevAns && String(prevAns).trim() && String(prevAns).trim() !== String(ua).trim() && (
              <details className="lastans">
                <summary>Deine frühere Antwort zu dieser Frage</summary>
                <div style={{ marginTop: 4 }}><Html tag="div" html={inlineMd(prevAns)} /></div>
              </details>
            )}
          </div>
        )}

        {gradedInfo && (
          <>
            <div className={'fb ' + (gradedInfo.verdict === 'correct' ? 'ok' : 'no')} style={{ marginTop: 10 }}>
              {gradedInfo.verdict === 'correct' ? ('+' + gradedInfo.gain + ' XP' + (V.combo >= 2 ? ' · Combo ×' + V.combo : '')) : '−1 · kein XP'}
            </div>
            <div className="row"><button ref={nextRef} className="btn primary" onClick={go}>Weiter →</button></div>
          </>
        )}
      </div>
    </div>
  );
}
