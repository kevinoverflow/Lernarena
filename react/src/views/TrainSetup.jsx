import { useApp, notify, setV, setView, toast } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { fmtD, daysTo, subInk } from '../lib/util.js';
import { flow, startSession, startSR, startMistakes, subjectMastery, srDue, mistakesList } from '../lib/logic.js';
import { openUnitReader } from '../lib/ui.js';
import SubjectChips from '../components/SubjectChips.jsx';

const DIFFS = [['adaptiv', 'Adaptiv'], ['leicht', 'Leicht'], ['mittel', 'Mittel'], ['schwer', 'Schwer']];

export default function TrainSetup({ preset }) {
  const { ST, V } = useApp();
  if (preset) setV({ ...V, setupSubject: preset, setupDiff: V.setupDiff || 'adaptiv' });
  if (!V.setupSubject) V.setupSubject = 'privatrecht';
  if (!V.setupDiff) V.setupDiff = 'adaptiv';
  const s = byId[V.setupSubject];
  const sm = subjectMastery(s);
  const nSR = srDue(V.setupSubject).length, nM = mistakesList(V.setupSubject).length;
  if (!V.setupMode) V.setupMode = 'standard';
  const readCount = s.units.filter(u => ST.read && ST.read[u.id]).length;
  const firstUnread = s.units.find(u => !ST.read[u.id]);
  const RESUME = flow.RESUME;
  const resumeGo = () => {
    setV(flow.RESUME);
    flow.RESUME = null;
    setView('session');
  };
  const resumeDrop = () => { flow.RESUME = null; notify(); };
  const lfFirst = () => { V.resumeWanted = true; openUnitReader(s.id, firstUnread ? firstUnread.id : s.units[0].id); };
  const days = daysTo(s.exam_date);
  const go = (n) => {
    if (V.setupMode === 'sr') startSR(n, V.setupSubject);
    else if (V.setupMode === 'mistakes') startMistakes(n, V.setupSubject);
    else if (V.setupMode === 'mixed') startSession('training', n, { subject: 'ALL', diff: 'gemischt' });
    else {
      if (V.learnFirst !== false && readCount === 0) {
        const first = s.units.find(u => !ST.read[u.id]) || s.units[0];
        toast('Lies zuerst eine Einheit – wir öffnen ' + s.short + ' E1.');
        openUnitReader(s.id, first.id);
        return;
      }
      startSession('training', n);
    }
  };
  return (
    <>
      <h2 className="sec">Training</h2>
      {RESUME && !RESUME.done && RESUME.answered < RESUME.count && (
        <div className="panel" id="resumeBox" style={{ marginBottom: 10, borderColor: '#3b4a76', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>Unterbrochene Session: <b>{((byId[RESUME.subject] || {}).short) || RESUME.subject}</b> · Frage {Math.min(RESUME.answered + 1, RESUME.count)}/{RESUME.count} · Reihe {RESUME.correct || 0} richtig</span>
          <button className="btn small primary" id="resumeBtn" style={{ marginLeft: 'auto' }} onClick={resumeGo}>Weiter</button>
          <button className="btn small ghost" id="resumeDrop" onClick={resumeDrop}>verwerfen</button>
        </div>
      )}
      <div className="setup">
        <div className="field"><span className="flabel">Fach</span><SubjectChips id="chips" cur={V.setupSubject} onPick={id => { V.setupSubject = id; notify(); }} /></div>
        <div className="field"><span className="flabel">Lernreihenfolge</span><div className="pick" id="lfPick">
          <button data-lf="1" className={V.learnFirst !== false ? 'on' : ''} onClick={() => { V.learnFirst = true; notify(); }}>Erst lesen, dann abfragen</button>
          <button data-lf="0" className={V.learnFirst === false ? 'on' : ''} onClick={() => { V.learnFirst = false; notify(); }}>Frei – alle Einheiten</button></div>
          <div className="small" id="lfInfo">{readCount} von {s.units.length} Einheiten gelesen. {V.learnFirst !== false ? (readCount ? <>Es kommen nur Fragen aus <b>gelesenen</b> Einheiten dran (reicht der Vorrat nicht, wird mit ungelesenen aufgefüllt).</> : <>Noch keine Einheit gelesen – starte am besten mit der ersten: <button className="btn small" id="lfFirst" style={{ marginLeft: 4 }} onClick={lfFirst}>Erste Einheit lesen</button></>) : 'Alle Einheiten sind erlaubt – bei ungelesenen Einheiten erscheinen die Kernpunkte als Lernkarte über der Frage.'}</div></div>
        <div className="field"><span className="flabel">Modus</span><div className="pick" id="modes">
          <button data-m="standard" className={V.setupMode === 'standard' ? 'on' : ''} onClick={() => { V.setupMode = 'standard'; notify(); }}>Standard</button>
          <button data-m="sr" className={V.setupMode === 'sr' ? 'on' : ''} disabled={!nSR} onClick={() => { V.setupMode = 'sr'; notify(); }}>Fällig · {nSR}</button>
          <button data-m="mistakes" className={V.setupMode === 'mistakes' ? 'on' : ''} disabled={!nM} onClick={() => { V.setupMode = 'mistakes'; notify(); }}>Fehler · {nM}</button>
          <button data-m="mixed" className={V.setupMode === 'mixed' ? 'on' : ''} onClick={() => { V.setupMode = 'mixed'; notify(); }}>Alle Fächer gemischt</button>
        </div></div>
        <div className="field"><span className="flabel">Schwierigkeit</span><div className="pick" id="diffs">
          {DIFFS.map(([k, lab]) => {
            const n = k === 'adaptiv' ? s.units.reduce((a, u) => a + u.qs.length, 0) : s.units.reduce((a, u) => a + u.qs.filter(q => q.d === k).length, 0);
            return <button key={k} style={{ '--c': s.color }} className={k === V.setupDiff ? 'on' : ''} onClick={() => { V.setupDiff = k; notify(); }}>{lab} · {n}</button>;
          })}
        </div></div>
      </div>
      <div className="panel" id="info" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div><b style={{ color: subInk(s.color) }}>{s.name}</b><div className="small">{fmtD(s.exam_date)} · {days > 0 ? 'in ' + days + ' Tagen' : 'heute'} · {sm.pct}% gemeistert</div></div>
          <div className="small" style={{ maxWidth: 420 }}>{(s.overview || '').slice(0, 220)}…</div>
        </div>
      </div>
      <div className="row setup-actions"><button className="btn primary" id="startTrain" onClick={() => go(10)}>Session starten (10 Fragen)</button><button className="btn" id="start5" onClick={() => go(5)}>Quickie (5 Fragen)</button></div>
    </>
  );
}
