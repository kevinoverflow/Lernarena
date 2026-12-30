import { useApp, cycleRead, resetAll, READ } from '../lib/store.js';
import { AI } from '../lib/ai.js';
import { lvlInfo } from '../lib/logic.js';
import { openHelp, openSearch } from '../lib/ui.js';

/* Kopfzeile: Level, Logo, XP-Leiste, Chips (Serie, KI, Lesegröße, Suche, Hilfe, Reset). */
export default function Top() {
  const { ST } = useApp();
  const li = lvlInfo();
  const aiTitle = AI.ok ? 'KI-Tutor aktiv (' + (AI.model || '') + ')' : 'KI nicht erreichbar – lokale Funktionen laufen weiter';
  return (
    <div className="top">
      <div className="lvl" title="Level" style={{ '--p': li.pct + '%' }}><i></i><b>{li.L}</b></div>
      <div className="logo">Lernarena <span>Uni-Training</span></div>
      <div className="xpbox">
        <div className="xpbar"><i style={{ width: li.pct + '%' }}></i></div>
        <div className="xpnum"><span>{ST.xp} XP</span><span>{li.next} XP bis Level {li.L + 1}</span></div>
      </div>
      <span className="chip" title="Lerntage in Folge">
        <svg viewBox="0 0 24 24"><path d="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2.5-5 .5 1.5 1.5 2 2 2 0-2-.5-4 .5-6z" /></svg> <b>{ST.streak || 0}</b>
      </span>
      <span className="chip" title={aiTitle}><i className="dot"></i><b>{AI.ok ? 'KI bereit' : 'ohne KI'}</b></span>
      <button className="chip" title="Lesegröße umschalten (Fließtext und Fragen)" aria-label="Lesegröße" onClick={cycleRead}>Aa {Math.round(READ * 100)}%</button>
      <button className="chip" title="Suche (Tastenkürzel: /)" aria-label="Suche" style={{ cursor: 'pointer' }} onClick={() => openSearch()}>
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </button>
      <button className="chip" title="Hilfe & Übersicht (Tastenkürzel: ?)" aria-label="Hilfe" style={{ cursor: 'pointer' }} onClick={openHelp}>
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7" /><path d="M12 17.2h.01" /></svg>
      </button>
      <button className="chip" title="Fortschritt zurücksetzen (XP, Level, Abzeichen)" aria-label="Fortschritt zurücksetzen" style={{ cursor: 'pointer' }}
        onClick={() => { if (confirm('Wirklich allen Fortschritt löschen (XP, Level, Abzeichen, Mastery)?')) resetAll(); }}>
        <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.7" /><path d="M4 4v5h5" /></svg>
      </button>
    </div>
  );
}
