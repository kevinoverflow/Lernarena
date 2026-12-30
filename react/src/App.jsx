import { useEffect } from 'react';
import { useApp, ST, V, OV, setFocus, applyReadCss, READ, UI } from './lib/store.js';
import { baseTitle, openHelp, openSearch, closeHelp, closeSearch, closeFeynman, closeConceptMap, closeTermPop, closeBadges } from './lib/ui.js';
import { boot } from './lib/boot.js';
import Top from './components/Top.jsx';
import Nav from './components/Nav.jsx';
import Toasts from './components/Toasts.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { BadgePopup, HelpOverlay, TermPop, FeynmanOverlay, ConceptMapOverlay, SearchOverlay } from './components/Overlays.jsx';
import Home from './views/Home.jsx';
import TrainSetup from './views/TrainSetup.jsx';
import Boss from './views/Boss.jsx';
import Session from './views/Session.jsx';
import Summary from './views/Summary.jsx';
import Cards from './views/Cards.jsx';
import CardsRun from './views/CardsRun.jsx';
import Stoff from './views/Stoff.jsx';
import Folien from './views/Folien.jsx';
import Visuals from './views/Visuals.jsx';
import Klausur from './views/Klausur.jsx';
import Stats from './views/Stats.jsx';
import Sheet from './views/Sheet.jsx';
import Week from './views/Week.jsx';
import Tutor from './views/Tutor.jsx';

function View({ view }) {
  switch (view) {
    case 'home': return <Home />;
    case 'train': return <TrainSetup />;
    case 'boss': return <Boss />;
    case 'session': return <Session key={V._sid || 0} />;
    case 'summary': return <Summary />;
    case 'cards': return <Cards />;
    case 'cards-run': return <CardsRun />;
    case 'stoff': return <Stoff />;
    case 'folien': return <Folien />;
    case 'visuals': return <Visuals />;
    case 'klausur': return <Klausur />;
    case 'stats': return <Stats />;
    case 'sheet': return <Sheet sid={V.sheetSub || V.stoffSub || 'privatrecht'} />;
    case 'week': return <Week />;
    case 'tutor': return <Tutor />;
    default: return <Home />;
  }
}

export default function App() {
  const { view } = useApp();

  useEffect(() => {
    applyReadCss();
    boot();
  }, []);

  useEffect(() => { if (V) UI.moreOpen = false; }, [view]);

  useEffect(() => { baseTitle(); });

  useEffect(() => {
    const onKey = (e) => {
      const tg = (e.target && e.target.tagName) || '';
      const typing = /INPUT|TEXTAREA|SELECT/.test(tg);
      const anyPop = OV.help || OV.search || OV.badges || OV.term || OV.feynman || OV.conceptMap;
      if (e.key === 'Escape') {
        setFocus(false);
        if (OV.help) closeHelp();
        if (OV.search) closeSearch();
        if (OV.badges) closeBadges();
        if (OV.term) closeTermPop();
        if (OV.feynman) closeFeynman();
        if (OV.conceptMap) closeConceptMap();
        return;
      }
      if (e.key === '?' && !typing && !anyPop) { e.preventDefault(); openHelp(); }
      if (e.key === '/' && !typing && !anyPop) { e.preventDefault(); openSearch(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className="wrap">
        <Top />
        <Nav />
        <main id="main"><ErrorBoundary key={view}><View view={view} /></ErrorBoundary></main>
      </div>
      <button className="btn small focusexit" id="focusExit" title="Fokus-Modus beenden (Esc)" onClick={() => setFocus(false)}>
        <svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg> Fokus aus
      </button>
      <Toasts />
      {OV.help && <HelpOverlay />}
      {OV.search && <SearchOverlay prefill={OV.search.prefill} />}
      {OV.badges && <BadgePopup />}
      {OV.term && <TermPop />}
      {OV.feynman && <FeynmanOverlay />}
      {OV.conceptMap && <ConceptMapOverlay />}
    </>
  );
}
