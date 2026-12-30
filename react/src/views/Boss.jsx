import { useApp, notify } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { subInk } from '../lib/util.js';
import { subjectMastery, startSession } from '../lib/logic.js';
import SubjectChips from '../components/SubjectChips.jsx';

export default function Boss() {
  const { ST, V } = useApp();
  if (!V.bossSubject) V.bossSubject = 'privatrecht';
  const s = byId[V.bossSubject];
  const sm = subjectMastery(s);
  return (
    <>
      <h2 className="sec">Boss-Kampf</h2>
      <div className="panel small" style={{ marginBottom: 12 }}>10 gemischte Aufgaben, <b>15:00 Minuten</b>, 3 Herzen. Bestehen ab 60 % (6/10). Kein Nachschlagen – <b>Hinweise kosten 10 XP</b>. Danach gibt es XP und Abzeichen.</div>
      <SubjectChips id="chips" cur={V.bossSubject} onPick={id => { V.bossSubject = id; notify(); }} />
      <div className="row"><button className="btn primary" id="startBoss" onClick={() => startSession('boss', 10)}>Boss starten</button></div>
      <div className="panel mt" id="bossInfo"><b style={{ color: subInk(s.color) }}>{s.name}</b> · {s.units.reduce((a, u) => a + u.qs.length, 0)} Aufgaben im Pool · {sm.pct}% gemeistert · bisher {ST.bossWins || 0} Siege</div>
    </>
  );
}
