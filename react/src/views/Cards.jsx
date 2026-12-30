import { useApp, V, notify } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { cardPool, startCards } from '../lib/logic.js';
import { subInk, fmtWait } from '../lib/util.js';
import SubjectChips from '../components/SubjectChips.jsx';

/* Karteikarten — Setup (renderCardsSetup 1:1). */
export default function Cards() {
  const { ST } = useApp();
  if (!V.cardSubject) V.cardSubject = 'privatrecht';
  const s = byId[V.cardSubject];
  const all = cardPool(s.id).map(c => ({ ...c, st: ST.cards[c.k] || { box: 0, due: 0 } }));
  const now = Date.now();
  const due = all.filter(c => c.st.due <= now).length;
  const byBox = [0, 1, 2, 3].map(b => all.filter(c => c.st.box === b).length);
  const nextDues = all.filter(c => c.st.due > now).map(c => c.st.due);
  const nextIn = nextDues.length ? Math.min(...nextDues) - now : null;

  return (
    <>
      <h2 className="sec">Karteikarten · Fach wählen</h2>
      <div id="chips">
        <SubjectChips cur={V.cardSubject} onPick={id => { V.cardSubject = id; notify(); }} />
      </div>
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div>
          <b style={{ color: subInk(s.color) }}>{s.name}</b>
          <div className="small">{all.length} Karten · fällig jetzt: {due}</div>
        </div>
        <div className="small">
          Boxen: {byBox.join(' / ')} <span className="small">(neu / 1 / 2 / 3)</span>
          {(!due && nextIn != null) ? <div className="small">nächste Wiederholung {fmtWait(nextIn)}</div> : ''}
        </div>
      </div>
      <div className="row">
        <button className="btn primary" id="startCards" onClick={() => startCards(10)}>Kartenrunde starten (10)</button>
        <button className="btn" id="startAll" onClick={() => startCards(Math.min(40, Math.max(10, due)))}>Alle fälligen</button>
      </div>
    </>
  );
}
