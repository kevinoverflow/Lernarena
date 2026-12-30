import { useEffect } from 'react';
import { useApp, ST, V, save, notify, showBadges } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { checkBadges, addXp, logDay, questProgress, startCards } from '../lib/logic.js';
import { nav } from '../lib/ui.js';
import { inlineMd } from '../lib/util.js';
import Html from '../components/Html.jsx';

/* Karteikarten — laufende Runde (renderCard 1:1). */
export default function CardsRun() {
  useApp();
  const done = V.cidx >= V.cpool.length;

  /* Abschluss: Abzeichen prüfen, Popup wie im Original nach 350 ms. */
  useEffect(() => {
    if (!done) return;
    const got = checkBadges();
    if (got.length) setTimeout(() => showBadges(got), 350);
  }, [done]);

  if (done) {
    return (
      <div className="panel center" style={{ padding: '26px' }}>
        <div className="btype" style={{ fontSize: '11px' }}>Karteikarten</div>
        <h2 style={{ margin: '4px 0 2px' }}>Kartenrunde fertig</h2>
        <div className="row" style={{ justifyContent: 'center', gap: '22px', marginTop: '14px' }}>
          <div><div className="big">+{V.xp}</div><div className="small">XP</div></div>
          <div><div className="big">{V.known}/{V.cpool.length}</div><div className="small">gewusst</div></div>
        </div>
        <div className="row" style={{ justifyContent: 'center', marginTop: '16px' }}>
          <button className="btn primary" id="again" onClick={() => startCards(10)}>Neue Runde</button>
          <button className="btn" id="toHome" onClick={() => nav('home')}>Start</button>
        </div>
      </div>
    );
  }

  const c = V.cpool[V.cidx];
  const s = byId[V.cardSubject];

  const flip = () => { V.flipped = true; notify(); };
  const onKnown = () => {
    const st = ST.cards[c.k] || { box: 0, due: 0 };
    st.box = Math.min(3, (st.box || 0) + 1);
    st.due = Date.now() + [0, 1, 3, 7][st.box] * 864e5;
    ST.cards[c.k] = st;
    ST.cardsKnown = (ST.cardsKnown || 0) + 1;
    V.known++; V.xp += 5;
    addXp(5, false); logDay('cards', 1); questProgress('cards', 1); save();
    V.cidx++; V.flipped = false;
    notify();
  };
  const onAgain = () => {
    const st = ST.cards[c.k] || { box: 0, due: 0 };
    st.box = 0; st.due = Date.now() + 10 * 60 * 1000; ST.cards[c.k] = st; save();
    V.cidx++; V.flipped = false;
    notify();
  };

  return (
    <>
      <div className="small" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{s.short} · Karte {V.cidx + 1}/{V.cpool.length}</span>
        <span className="small">Box {(ST.cards[c.k] || { box: 0 }).box}</span>
      </div>
      <div className="kcard" id="kcard" onClick={() => { if (!V.flipped) flip(); }}>
        <div>
          <div className="small" style={{ marginBottom: '8px' }}>FRAGE</div>
          <Html tag="div" html={inlineMd(c.f)} />
          {V.flipped
            ? <div className="back" style={{ marginTop: '18px', paddingTop: '14px', borderTop: '2px solid var(--line)' }}>
                <div className="small" style={{ marginBottom: '6px' }}>ANTWORT</div>
                <Html tag="span" html={inlineMd(c.b)} />
              </div>
            : <div className="small" style={{ marginTop: '18px' }}>Klicken zum Umdrehen</div>}
        </div>
      </div>
      <div className="row kactions">
        {V.flipped
          ? <>
              <button className="btn bad" id="no" onClick={onAgain}>Nochmal</button>
              <button className="btn ok" id="yes" onClick={onKnown}>Gewusst (+5 XP)</button>
            </>
          : <button className="btn primary" id="flip" onClick={flip}>Umdrehen</button>}
      </div>
    </>
  );
}
