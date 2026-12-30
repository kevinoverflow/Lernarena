import { ST, save, V } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { BLOCK_TYPE } from '../lib/logic.js';
import { nav } from '../lib/ui.js';
import { openUnitReader } from '../lib/ui.js';
import { startUnitQuiz } from '../lib/logic.js';

/* Ein Planblock (Heute laut Lernplan / Rückstand) – Entsprechung zu planBlockHtml(). */
export default function PlanBlock({ b, date, i }) {
  const kind = b.k || 'unit';
  const s = b.s ? byId[b.s] : null;
  const key = date + '#' + i;
  const done = !!ST.planDone[key];
  const toggle = (checked) => {
    if (checked) ST.planDone[key] = 1; else delete ST.planDone[key];
    save();
  };
  const doRead = () => openUnitReader(b.s, b.r);
  const doQuiz = () => { V.stoffSub = b.s; startUnitQuiz(b.r); };
  const doCards = () => { V.cardSubject = b.s || 'privatrecht'; nav('cards'); };
  const doTrain = () => { V.setupSubject = b.s || 'privatrecht'; nav('train'); };

  let act = null;
  if (kind === 'unit' || kind === 'overflow_unit') {
    act = (<><button className="btn small" onClick={doRead}>Lesen</button><button className="btn small" onClick={doQuiz}>5 Fragen</button></>);
  } else if (kind === 'cards') {
    act = <button className="btn small" onClick={doCards}>Karten</button>;
  } else if (kind === 'review' || kind === 'mock') {
    act = <button className="btn small" onClick={doTrain}>Trainieren</button>;
  }
  return (
    <div className={'pblock' + (done ? ' done' : '')} style={{ '--c': s ? s.color : '#556' }}>
      <input type="checkbox" checked={done} onChange={e => toggle(e.target.checked)} />
      <span className="dot"></span>
      <div style={{ flex: 1 }}>
        <div><span className="btype">{BLOCK_TYPE[kind] || 'Block'}</span> {b.l}</div>
        <div className="small">{(s ? s.short + ' · ' : '')}{b.h ? (b.h + ' h').replace('.', ',') : ''}</div>
      </div>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>{act}</div>
    </div>
  );
}
