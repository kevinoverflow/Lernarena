import { useEffect, useRef, useState } from 'react';
import { ST, V, save, toast, showBadges, useApp } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { addXp, questProgress, checkBadges, lvlInfo, startSession } from '../lib/logic.js';
import { today } from '../lib/util.js';
import { nav } from '../lib/ui.js';

/* Session-Abschluss (renderSummary im Original) – rechnet einmal beim Mounten ab. */
export default function Summary() {
  const { ST: st } = useApp();
  const [res, setRes] = useState(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; ran.current = true;
    const s = byId[V.subject] || byId.ALL;
    const total = V.mode === 'boss' ? 10 : V.count;
    ST.sessions = (ST.sessions || 0) + 1;
    if (V.dailyMix) {
      ST.daily = ST.daily || {};
      if (V.answered >= 10) {
        ST.daily[today()] = { c: V.correct, n: V.answered };
        addXp(20, false); questProgress('daily', 1); toast('Tagesmix erledigt: +20 Bonus-XP');
      }
    }
    let pass = null;
    if (V.mode === 'boss') {
      questProgress('boss', 1);
      const score = V.correct + V.partial * 0.5;
      pass = score >= total * 0.6;
      if (pass) { ST.bossWins = (ST.bossWins || 0) + 1; if (V.correct === total) { ST.bossPerfect = (ST.bossPerfect || 0) + 1; } }
    }
    save();
    const got = checkBadges();
    const acc = V.answered ? Math.round(V.correct / V.answered * 100) : 0;
    const li = lvlInfo();
    const modeTxt = V.mode === 'boss' ? (pass ? 'Boss besiegt' : 'Boss nicht besiegt') : 'Session geschafft';
    const head = V.reason === 'hearts' ? 'Herzen leer' : (V.reason === 'time' ? 'Zeit abgelaufen' : V.answered + ' von ' + total + ' bearbeitet');
    setRes({ s, total, acc, li, modeTxt, head });
    if (got.length) setTimeout(() => showBadges(got), 350);
  }, []);

  if (!res) return null;
  const { s, total, acc, li, modeTxt, head } = res;
  return (
    <section className="result">
      <div className="r-title">{modeTxt}</div>
      <div className="r-sub">{s.name} · {head}</div>
      <div className="r-score"><b>{acc}%</b><span>richtig<br />{V.correct} von {V.answered || total}</span></div>
      <div className="r-bar"><i style={{ width: Math.min(100, acc) + '%' }}></i></div>
      <div className="r-tiles">
        <div className="r-tile"><b>+{V.xp}</b><span>XP</span></div>
        <div className="r-tile"><b>{V.bestCombo || 0}</b><span>beste Combo</span></div>
        <div className="r-tile"><b>L{li.L}</b><span>Level</span></div>
      </div>
      <div className="small">noch {li.next} XP bis Level {li.L + 1} · {ST.xp} XP gesamt</div>
      <div className="row r-actions">
        <button className="btn primary" onClick={() => startSession(V.mode, total)}>Nochmal</button>
        <button className="btn" onClick={() => nav('home')}>Start</button>
      </div>
    </section>
  );
}
