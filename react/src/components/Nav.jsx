import { useApp, UI } from '../lib/store.js';
import { nav, toggleMore } from '../lib/ui.js';
import { startDaily } from '../lib/logic.js';

const svg = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9.5V20a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9.5" /></>,
  train: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></>,
  cards: <><rect x="3" y="7" width="12" height="14" rx="2" /><path d="M8 4h9a2 2 0 0 1 2 2v10" /></>,
  stoff: <><path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z" /><path d="M4 17h15" /></>,
  boss: <path d="M12 3s5 4.5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3 1-5 1-7.5z" />,
  folien: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M12 16v4M8.5 20h7" /></>,
  visuals: <path d="M4 20V11M10 20V5M16 20v-6M22 20H2" />,
  klausur: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  stats: <><path d="M3 17l6-6 4 4 7-7" /><path d="M14 8h6v6" /></>,
  tutor: <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.8-.9L3 21l2-4.2A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z" />,
  daily: <path d="M13 2 4 14h6l-1 8 9-12h-6z" />,
  week: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
};

const GROUPS = [
  { label: 'Lernen', secondary: false, items: [['home', 'Start'], ['train', 'Training'], ['cards', 'Karten'], ['stoff', 'Stoff']] },
  { label: 'Werkzeuge', secondary: true, items: [['boss', 'Boss'], ['folien', 'Folien'], ['visuals', 'Visuals'], ['klausur', 'Klausur'], ['stats', 'Statistik'], ['tutor', 'KI-Tutor'], ['daily', 'Tagesmix'], ['week', 'Wochenplan']] },
];

/* Sidebar (ab 1000 px) bzw. untere Leiste mit „Mehr“ (mobil). */
export default function Nav() {
  const { view, V } = useApp();
  let active = view;
  if (view === 'session' || view === 'summary') active = V.mode === 'boss' ? 'boss' : 'train';
  if (view === 'cards-run') active = 'cards';
  const open = UI.moreOpen;
  return (
    <nav id="nav" className={open ? 'open' : ''}>
      {GROUPS.map(g => (
        <div key={g.label} className={'navgrp' + (g.secondary ? ' secondary' : '')} data-label={g.label}>
          {g.items.map(([v, label]) => (
            <button key={v} data-v={v} className={active === v ? 'on' : ''} onClick={() => (v === 'daily' ? startDaily() : nav(v))}>
              <span className="ic"><svg viewBox="0 0 24 24">{svg[v]}</svg></span><span className="lb">{label}</span>
            </button>
          ))}
        </div>
      ))}
      <button className="navmore" id="navMore" aria-expanded={open} title="Weitere Lernmodi" onClick={(e) => { e.stopPropagation(); toggleMore(); }}>
        <b>⋯</b><span>Mehr</span>
      </button>
    </nav>
  );
}
