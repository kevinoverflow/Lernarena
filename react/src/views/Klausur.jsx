import { Fragment, useEffect, useRef, useState } from 'react';
import { useApp, V, ST, notify, save, toast, showBadges } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { examCfg, noteFor, readiness, startExam, recordAnswer, addXp, questProgress, checkBadges } from '../lib/logic.js';
import { fmtClock, localCheck, inlineMd, subInk, fmtD, today } from '../lib/util.js';
import { nav, openUnitReader, baseTitle } from '../lib/ui.js';
import { aiRaw } from '../lib/ai.js';
import SubjectChips from '../components/SubjectChips.jsx';
import Html from '../components/Html.jsx';

/* ================= Klausur-Simulation (Setup · Lauf · Bewertung · Ergebnis) ================= */

function submitExam(auto) {
  const E = V.examSim;
  if (!auto) {
    const un = E.qs.filter(x => !x.ans.trim()).length;
    if (!confirm(un ? un + ' Aufgabe(n) leer. Trotzdem abgeben?' : 'Klausur abgeben und bewerten?')) return;
  }
  E.phase = 'grade';
  E.usedSec = Math.max(0, E.totalMin * 60 - E.timeLeft);
  baseTitle();
  notify();
}

function finishExam() {
  const E = V.examSim, s = byId[E.subject];
  let pts = 0; const byUnit = {};
  for (const it of E.qs) {
    const f = it.graded === 'full' ? 1 : it.graded === 'half' ? 0.5 : 0;
    pts += f * it.points;
    const u = it.q.unit;
    byUnit[u] = byUnit[u] || { get: 0, tot: 0, title: it.q.unitTitle || u };
    byUnit[u].get += f * it.points; byUnit[u].tot += it.points;
    // Klausurleistung zählt für Mastery, Fehlerliste und SR (nur bei Original-Aufgaben)
    if (!E.gen) recordAnswer(it.q, it.graded === 'full' ? 'correct' : it.graded === 'half' ? 'partial' : 'wrong');
  }
  const total = E.totalPts, pct = Math.round(pts / total * 100), note = noteFor(pct), passed = pct >= 50;
  const gain = Math.round(pct / 100 * 60) + (passed ? 40 : 0);
  addXp(gain, false); questProgress('exam', 1);
  ST.exams = ST.exams || [];
  ST.exams.unshift({ date: today(), subject: s.id, pts: Math.round(pts * 10) / 10, total, pct, note, passed, dur: E.usedSec, gen: !!E.gen });
  ST.exams = ST.exams.slice(0, 40);
  save();
  E.phase = 'result';
  E.result = { pts, total, pct, note, passed, gain, byUnit };
  const got = checkBadges();
  if (got.length) setTimeout(() => showBadges(got), 350);
  notify();
}

/* ---- Phase: Lauf ---- */
function ExamRun() {
  const { V } = useApp();
  const E = V.examSim;
  const s = byId[E.subject];
  const it = E.qs[E.idx];
  const taRef = useRef(null);

  // Countdown: 1-s-Ticks dekrementieren E.timeLeft; bei 0 → automatische Abgabe
  useEffect(() => {
    const iv = setInterval(() => {
      if (E.phase !== 'run') return;
      E.timeLeft--;
      document.title = fmtClock(E.timeLeft) + ' · Klausur ' + s.short;
      notify();
      if (E.timeLeft <= 0) {
        clearInterval(iv);
        toast('Zeit abgelaufen – Abgabe');
        submitExam(true);
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [E, s]);

  // Fokus ins Antwortfeld beim Betreten und beim Aufgabenwechsel
  useEffect(() => { if (taRef.current) taRef.current.focus(); }, [E, E.idx]);

  const go = i => { E.idx = i; notify(); };

  return (
    <div className="qcard" style={{ borderColor: subInk(s.color) + '44' }}>
      <div className="qhead">
        <span>
          {'KLAUSUR' + (E.gen ? ' ' : '')}
          {E.gen && <span className="qtag" style={{ background: '#f3ead2', color: '#6b4e10' }}>KI-GENERIERT</span>}
          {' · '}
          <b style={{ color: subInk(s.color) }}>{s.short}</b>
        </span>
        <span className={'qtag ' + it.q.d}>{it.q.d.toUpperCase()} · {it.points} P</span>
        <span style={{ marginLeft: 'auto', color: E.timeLeft < 300 ? '#a52a1e' : undefined }} className="timer" id="exTimer">{fmtClock(E.timeLeft)}</span>
      </div>
      <div className="sbar"><i style={{ width: Math.round((E.idx + 1) / E.qs.length * 100) + '%' }}></i></div>
      <div className="small" style={{ marginTop: 6 }}>Aufgabe {E.idx + 1} von {E.qs.length} · {it.q.unitTitle || ''}</div>
      <Html className="qtext" id="exQ" html={inlineMd(it.q.q)} />
      <textarea ref={taRef} className="ans" id="exAns" placeholder="Antwort / Rechenweg … (keine Auflösung, keine Hinweise)" value={it.ans} onChange={e => { E.qs[E.idx].ans = e.target.value; notify(); }} />
      <div className="row">
        <button className="btn" id="exPrev" disabled={E.idx === 0} onClick={() => go(Math.max(0, E.idx - 1))}>← Zurück</button>
        <button className="btn primary" id="exNext" onClick={() => (E.idx < E.qs.length - 1 ? go(E.idx + 1) : submitExam())}>{E.idx === E.qs.length - 1 ? 'Fertig →' : 'Weiter →'}</button>
        <button className="btn ghost" id="exAll" style={{ marginLeft: 'auto' }} onClick={() => { E.showAll = !E.showAll; notify(); }}>Übersicht</button>
        <button className="btn primary" id="exSubmit" onClick={() => submitExam(false)}>Abgeben</button>
      </div>
      <div id="exOverview" className="mt" style={{ display: E.showAll ? 'block' : 'none' }}>
        <div className="small">Übersicht – beantwortet = grün:</div>
        <div className="exgrid">
          {E.qs.map((x, i) => (
            <button key={i} className={'exnav' + (i === E.idx ? ' cur' : '') + (x.ans.trim() ? ' ans' : '')} onClick={() => go(i)}>{i + 1}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---- Phase: Bewertung ---- */
function ExamGrade() {
  const { V } = useApp();
  const E = V.examSim;
  const s = byId[E.subject];

  return (
    <>
      <h2 className="sec">Bewertung · {s.short}</h2>
      {E.gen && (
        <div className="panel small" style={{ marginBottom: 8, borderColor: '#3b3a7a' }}>Diese Aufgaben hat die KI neu formuliert (nicht aus deinen Unterlagen). Musterlösungen bitte mitdenken – sie zählen nicht für Mastery/Fehlerliste, wohl aber für das Klausur-Ergebnis.</div>
      )}
      <div className="panel small" style={{ marginBottom: 8 }}>Vergleiche deine Antwort mit der Musterlösung. Der Auto-Abgleich macht einen Vorschlag (gelb umrandet) – korrigiere ihn, wo nötig. „Halb“ gibt halbe Punkte.</div>
      {E.qs.map((it, i) => {
        const lc = localCheck(it.ans, it.q.a);
        if (it.graded === null) it.graded = it.ans.trim() ? (lc.verdict === 'correct' ? 'full' : lc.verdict === 'partial' ? 'half' : 'zero') : 'zero';
        it.suggest = it.graded; it.lc = lc;
        return (
          <div key={i} className="panel" style={{ marginBottom: 8, '--c': s.color }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <b>Aufgabe {i + 1} · {it.points} P</b>
              <span className={'qtag ' + it.q.d}>{it.q.d}</span>
            </div>
            <Html className="small mt" html={inlineMd(it.q.q)} />
            <div className="mt" style={{ fontSize: 14 }}><b>Deine Antwort:</b> {it.ans.trim() ? <Html tag="span" html={inlineMd(it.ans)} /> : <i>leer</i>}</div>
            <Html className="ref mt" html={'<b>Musterlösung:</b> ' + inlineMd(it.q.a)} />
            <div className="row">
              <span className="small">Auto-Abgleich: {lc.verdict === 'correct' ? 'richtig' : lc.verdict === 'partial' ? 'teilweise' : 'daneben'} ({lc.why})</span>
              <span style={{ marginLeft: 'auto' }}></span>
              <button className={'btn small ' + (it.graded === 'full' ? 'ok' : '')} onClick={() => { it.graded = 'full'; notify(); }}>voll ({it.points} P)</button>
              <button className={'btn small ' + (it.graded === 'half' ? 'ok' : '')} onClick={() => { it.graded = 'half'; notify(); }}>½ halb ({(it.points / 2).toFixed(1).replace('.', ',')} P)</button>
              <button className={'btn small ' + (it.graded === 'zero' ? 'bad' : '')} onClick={() => { it.graded = 'zero'; notify(); }}>0 P</button>
            </div>
          </div>
        );
      })}
      <div className="row"><button className="btn primary" id="exFinish" onClick={finishExam}>Auswertung anzeigen</button></div>
    </>
  );
}

/* ---- Phase: Ergebnis ---- */
function ExamResult() {
  const { V } = useApp();
  const E = V.examSim, R = E.result, s = byId[E.subject];
  const wrong = E.qs.filter(it => it.graded !== 'full');
  const units = Object.entries(R.byUnit).sort((a, b) => (a[1].get / a[1].tot) - (b[1].get / b[1].tot));

  return (
    <>
      <div className="panel center" style={{ padding: 24 }}>
        <h2 style={{ margin: '4px 0 2px' }}>{R.passed ? 'Bestanden' : 'Nicht bestanden'}</h2>
        <div className="small">{s.name}{E.gen ? ' · KI-generierte Übungsklausur' : ''} · {fmtClock(E.usedSec)} von {E.totalMin} Min genutzt</div>
        <div className="row" style={{ justifyContent: 'center', gap: 24, marginTop: 14 }}>
          <div><div className="big">{R.pts.toFixed(1).replace('.', ',')}/{R.total}</div><div className="small">Punkte</div></div>
          <div><div className="big">{R.pct}%</div><div className="small">Quote</div></div>
          <div><div className="big">{R.note}</div><div className="small">Note</div></div>
          <div><div className="big">+{R.gain}</div><div className="small">XP</div></div>
        </div>
      </div>
      <h2 className="sec">Schwachstellen nach Einheit</h2>
      <div className="panel">
        {units.map(([uid, v]) => (
          <Fragment key={uid}>
            <div className="dueRow" style={{ margin: '4px 0' }}>
              <span style={{ flex: 1 }}>{v.title}</span>
              <span className="small">{v.get.toFixed(1).replace('.', ',')}/{v.tot} P</span>
            </div>
            <div className="qbar"><i style={{ width: Math.round(v.get / v.tot * 100) + '%', background: (v.get / v.tot) < 0.6 ? '#fb7185' : '#2dd4a7' }}></i></div>
          </Fragment>
        ))}
      </div>
      {wrong.length ? (
        <>
          <h2 className="sec">Nicht volle Punkte</h2>
          {wrong.map((it, i) => (
            <div key={i} className="panel" style={{ marginBottom: 6 }}>
              <Html html={inlineMd(it.q.q).slice(0, 220)} />
              <div className="small mt">Musterlösung: <Html tag="span" html={inlineMd(it.q.a).slice(0, 260)} /></div>
              <div className="row"><button className="btn small" onClick={() => { V.examSim = null; openUnitReader(it.q.sub, it.q.unit); }}>Einheit öffnen</button></div>
            </div>
          ))}
        </>
      ) : null}
      <div className="row">
        <button className="btn primary" id="exAgain" onClick={() => { V.examSim = null; notify(); }}>Neue Simulation</button>
        <button className="btn" id="exToTrain" onClick={() => { V.examSim = null; V.setupSubject = s.id; V.setupMode = 'mistakes'; nav('train'); }}>Schwachstellen trainieren</button>
        <button className="btn" id="exHome" onClick={() => { V.examSim = null; nav('home'); }}>Start</button>
      </div>
    </>
  );
}

/* ---- Setup ---- */
function ExamSetup() {
  const { ST, V } = useApp();
  const [gen, setGen] = useState({ state: 'idle', msg: '' });
  const s = byId[V.examSub];
  const cfg = examCfg(s);
  const rd = readiness(s);
  const last = (ST.exams || []).filter(x => x.subject === s.id).slice(0, 3);

  const startGen = async () => {
    const sid = V.examSub;
    setGen({ state: 'busy', msg: 'Die KI erstellt 8 neue Aufgaben … (kann einen Moment dauern)' });
    try {
      const r = await aiRaw('mockgen', { subject: sid, n: 8, nonce: String(Math.floor(Date.now() / 60000)) });
      if (r.error) throw new Error(r.error);
      const subj = byId[sid];
      const qs = (r.items || []).map((it, i) => ({ id: 'gen-' + sid + '-' + Date.now() + '-' + i, q: it.q, a: it.a, d: it.d,
        unit: (subj.units[it.u] || {}).id || subj.units[0].id, unitTitle: (subj.units[it.u] || {}).title || '', sub: sid, gen: true }));
      if (qs.length < 4) throw new Error('zu wenige Aufgaben erhalten');
      setGen({ state: 'idle', msg: '' });
      startExam(sid, qs);
    } catch (e) {
      setGen({ state: 'error', msg: 'KI-Generierung fehlgeschlagen: ' + e.message + ' – bitte nochmal probieren oder normale Simulation starten.' });
    }
  };

  return (
    <>
      <h2 className="sec">Klausur-Simulation</h2>
      <div className="panel small" style={{ marginBottom: 10 }}>Echte Prüfungssituation: <b>{cfg.min} Minuten</b>, <b>{cfg.pts} Punkte</b>, gemischte Aufgaben (leicht/mittel/schwer), keine Hinweise, keine Auflösung während der Bearbeitung. Danach bewertest du kurz selbst (Vorschlag vom Auto-Abgleich), und du bekommst Punkte, Note und eine Auswertung nach Einheiten.{!cfg.known && <><br /><i>Dauer/Punkte für dieses Fach sind in den Unterlagen nicht belegt – Standardannahme 90 Min / 60 P.</i></>}</div>
      <SubjectChips id="examChips" cur={V.examSub} onPick={id => { V.examSub = id; V.examSim = null; notify(); }} />
      <div className="panel" id="examInfo" style={{ marginTop: 10 }}><b style={{ color: subInk(s.color) }}>{s.name}</b> · {fmtD(s.exam_date)} · {cfg.min} Min · {cfg.pts} P · Prüfungsreife {rd.pct}%</div>
      <div className="row">
        <button className="btn primary" id="startExam" onClick={() => startExam(V.examSub)}>Simulation starten (8 Aufgaben)</button>
        <button className="btn" id="startGenExam" title="Lässt die KI 8 neue Übungsaufgaben zu diesem Fach erzeugen – nicht aus deinen Unterlagen, sondern frisch erfunden und stofftreu." disabled={gen.state === 'busy'} onClick={startGen}>KI-Übungsklausur (neue Aufgaben)</button>
      </div>
      <div className="small" id="genStatus" style={{ marginTop: 4, color: gen.state === 'error' ? '#fb7185' : gen.state === 'busy' ? 'var(--mute)' : undefined }}>{gen.msg}</div>
      {last.length ? (
        <>
          <h2 className="sec">Deine letzten Simulationen</h2>
          {last.map((e, i) => (
            <div key={i} className="panel" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span>{fmtD(e.date)}{e.gen ? ' ' : ''} · {e.pts}/{e.total} P ({e.pct}%)</span>
              <b className={e.passed ? 'ok2' : 'bad2'}>Note {e.note}{e.passed ? '' : ' · nicht bestanden'}</b>
            </div>
          ))}
        </>
      ) : null}
    </>
  );
}

export default function Klausur() {
  const { V } = useApp();
  if (!V.examSub) V.examSub = 'privatrecht';
  const E = V.examSim;
  if (E && E.phase === 'run') { V.examSub = E.subject; return <ExamRun />; }
  if (E && E.phase === 'grade') return <ExamGrade />;
  if (E && E.phase === 'result') return <ExamResult />;
  return <ExamSetup />;
}
