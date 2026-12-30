import { useApp } from '../lib/store.js';
import { D, S, DECKS } from '../lib/data.js';
import { today, parseD, fmtD, daysTo } from '../lib/util.js';
import {
  ensureQuests, claimQuest, srDue, dueCardCount, mistakesList,
  readiness, planDayFor, examCfg, subjectMastery, allBadges,
  startSR, startMistakes, startDaily,
} from '../lib/logic.js';
import { nav, openUnitReader } from '../lib/ui.js';
import PlanBlock from '../components/PlanBlock.jsx';

/* Startseite — Port von renderHome() (app.html, Zeilen 1973–2167).
   Gleiche Texte, Klassen, IDs wie im Original. */
export default function Home() {
  const { ST, V, view } = useApp();
  ensureQuests(); // wie im Original render(): Tagesquests für heute sicherstellen

  const nextExam = [...S].sort((a, b) => a.exam_date.localeCompare(b.exam_date)).find(x => daysTo(x.exam_date) >= 0) || S[0];
  const di = daysTo(nextExam.exam_date);

  // Empfehlung (nächster bester Schritt) — wird zum Primär-Button im Hero, damit es nur ein CTA gibt
  const dq = srDue('ALL').length, dm = mistakesList('ALL').length, dcNow = dueCardCount();
  const td0 = today(); const p0 = planDayFor(td0);
  const nextUnit = p0 ? p0.blocks.find(b => (b.k === 'unit' || b.k === 'overflow_unit') && b.r && !(ST.planDone[td0 + '#' + p0.blocks.indexOf(b)])) : null;
  const dailyDone = !!(ST.daily && ST.daily[td0]);
  let rec;
  if (dm > 0) rec = { t: `${dm} gespeicherte Fehler warten – die jetzt zu wiederholen bringt am meisten.`, b: 'Fehler üben', a: () => startMistakes(10, 'ALL') };
  else if (dq > 0) rec = { t: `${dq} Fragen sind heute zur Wiederholung fällig (Spaced Repetition).`, b: 'Fällig üben', a: () => startSR(10, 'ALL') };
  else if (nextUnit) rec = { t: `Nächster Planblock heute: ${nextUnit.l}.`, b: 'Jetzt lesen', a: () => openUnitReader(nextUnit.s, nextUnit.r) };
  else if (!dailyDone) rec = { t: 'Heute noch kein Tagesmix – 10 gemischte Fragen als Aufwärmen.', b: 'Tagesmix', a: () => startDaily() };
  else if (dcNow > 0 && ST.cardsKnown > 0) rec = { t: `${dcNow} Karten sind fällig – kurz durchgehen hält den Stoff frisch.`, b: 'Karten', a: () => { V.cardSubject = 'privatrecht'; nav('cards'); } };
  else rec = { t: 'Alles im grünen Bereich – starte einen Boss-Kampf oder eine neue Einheit.', b: 'Boss-Kampf', a: () => nav('boss') };

  const c2 = examCfg(nextExam);

  // Heute: Plan + fällig
  const td = today();
  const pday = planDayFor(td);
  const dueQ = srDue('ALL').length, dueCards = dueCardCount(), mist = mistakesList('ALL').length;

  const nx = ((D.plan && D.plan.days) || []).filter(d => d.date > td && (d.blocks || []).length).sort((a, b) => a.date.localeCompare(b.date))[0];

  // Rückstand aus vergangenen Plantagen
  const missed = [];
  for (const d of ((D.plan && D.plan.days) || [])) {
    if (d.date >= td) continue;
    (d.blocks || []).forEach((b, i) => { if ((b.k === 'unit' || b.k === 'overflow_unit') && b.r && !ST.planDone[d.date + '#' + i]) missed.push({ b, date: d.date, i }); });
  }
  const started = (ST.xp || 0) > 0 || Object.keys(ST.read || {}).length > 0 || Object.keys(ST.planDone || {}).length > 0;
  const earliest = missed.length ? missed.reduce((a, m) => (m.date < a ? m.date : a), missed[0].date) : td;
  const ageDays = Math.floor((parseD(td) - parseD(earliest)) / 864e5);
  const showBacklog = missed.length > 0 && (started || ageDays >= 2);
  const mh = missed.reduce((a, m) => a + (m.b.h || 1), 0);
  const lateDays = new Set(missed.map(m => m.date)).size;

  const answered = Object.keys(ST.seen).length;
  const badges = allBadges();
  const badgesOn = badges.filter(b => ST.badges[b.id]).length;

  return (
    <>
      <section className="hero">
        <div>
          <div className="eyebrow">Nächste Klausur</div>
          <div className="h-title">{nextExam.short}</div>
          <div className="h-sub">{fmtD(nextExam.exam_date)}</div>
          <div className="h-count"><b>{di > 0 ? di : (di === 0 ? '0' : '—')}</b><span>{di > 0 ? (di === 1 ? 'Tag' : 'Tage') : (di === 0 ? 'heute' : 'vorbei')}</span></div>
          <div className="h-meta">
            <span>fällig <b>{dq}</b></span>
            <span>Fehler <b>{dm}</b></span>
            <span>Karten <b>{dcNow}</b></span>
          </div>
          <div className="h-rec">{rec.t}</div>
        </div>
        <div className="hero-actions">
          <button className="btn primary" id="goPlay" onClick={rec.a}>{rec.b.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, '')}</button>
          <div className="hero-links">
            <button className="btn" id="goBoss" onClick={() => nav('boss')}>Boss</button>
            <button className="btn" id="goStoff" onClick={() => nav('stoff')}>Stoff</button>
            <button className="btn" id="goVisuals" onClick={() => nav('visuals')}>Visuals</button>
            <button className="btn" id="goDaily" onClick={() => startDaily()}>Tagesmix{(ST.daily && ST.daily[today()]) ? ' ✓' : ''}</button>
            <button className="btn" id="goFolien" onClick={() => nav('folien')}>Folien</button>
            <button className="btn" id="goWeek" onClick={() => nav('week')}>Plan</button>
          </div>
        </div>
      </section>

      {di >= 0 && di <= 10 && (
        <div className="panel kmode" id="kmode">
          <div className="k-head">
            <span className="k-tag">Klausurmodus</span>
            <b>{nextExam.short} {di === 0 ? 'heute' : 'in ' + di + ' Tag' + (di === 1 ? '' : 'en')}</b>
          </div>
          <div className="k-meta">{fmtD(nextExam.exam_date)} · {c2.min} Min · {c2.pts} Punkte · Prüfungsreife {readiness(nextExam).pct}%</div>
          <div className="row" style={{ marginTop: '10px' }}>
            <button className="btn small primary" id="kmSim" onClick={() => { V.examSub = nextExam.id; nav('klausur'); }}>Simulation starten</button>
            <button className="btn small" id="kmStoff" onClick={() => { V.stoffSub = nextExam.id; V.stoffMode = 'lesen'; V.readUnit = null; nav('stoff'); }}>Kernpunkte</button>
            <button className="btn small" id="kmSheet" onClick={() => { V.sheetSub = nextExam.id; nav('sheet'); }}>Spickzettel</button>
            <button className="btn small" id="kmCards" onClick={() => { V.cardSubject = nextExam.id; nav('cards'); }}>Karten</button>
          </div>
        </div>
      )}

      <div className="grid g2" style={{ marginTop: '12px' }}>
        <div className="panel" id="todayBox" style={{ '--c': '#7c9cff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}><b>Heute laut Lernplan</b><span className="small">{pday ? fmtD(pday.date) + ' · Phase ' + pday.phase : fmtD(td)}</span></div>
          <div id="todayBlocks" className="mt">
            {pday && pday.blocks && pday.blocks.length
              ? pday.blocks.map((b, i) => <PlanBlock key={pday.date + '#' + i} b={b} date={pday.date} i={i} />)
              : (
                <div className="empty-day">
                  <b>Heute frei</b>
                  <div className="small" style={{ marginTop: '2px' }}>Keine Blöcke im Plan. Die Wiederholungen stehen in der Karte rechts.</div>
                  {nx ? <div className="small" style={{ marginTop: '8px' }}>Nächster geplanter Tag: <b>{fmtD(nx.date)}</b> · {nx.blocks.length} {nx.blocks.length === 1 ? 'Block' : 'Blöcke'}</div> : null}
                  <button className="btn small" id="toWeekFromEmpty" style={{ marginTop: '10px' }} onClick={() => nav('week')}>Wochenplan öffnen</button>
                </div>
              )}
          </div>
        </div>
        <div className="panel" id="dueBox">
          <b>Wiederholen</b>
          {(dueQ || mist || dueCards) ? (
            <>
              <div className="mt" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div className="dueRow"><span>Fällige Fragen (Spaced Repetition): <b>{dueQ}</b></span><button className="btn small" id="doSR" disabled={!dueQ} onClick={() => startSR(10, 'ALL')}>Start</button></div>
                <div className="dueRow"><span>Gespeicherte Fehler: <b>{mist}</b></span><button className="btn small" id="doMist" disabled={!mist} onClick={() => startMistakes(10, 'ALL')}>Üben</button></div>
                <div className="dueRow"><span>Fällige Karten: <b>{dueCards}</b></span><button className="btn small" id="doCards" disabled={!dueCards} onClick={() => { V.cardSubject = 'privatrecht'; nav('cards'); }}>Karten</button></div>
              </div>
              <div className="small mt">Richtig beantwortet → nächste Wiederholung in 1, 3, 7, 14, 30 Tagen. Falsch → nach 10 Minuten und in die Fehlerliste.</div>
            </>
          ) : (
            <div className="emptyState"><b>Nichts fällig.</b>
              <div className="small">Kein Rückstand bei Fragen, Fehlern und Karten. Gute Zeit für eine neue Einheit oder einen Tagesmix.</div>
              <button className="btn small primary" id="emptyMix" onClick={() => startDaily()}>Tagesmix starten</button></div>
          )}
        </div>
      </div>
      <div id="backlogBox">
        {showBacklog && (
          <>
            <h2 className="sec">Rückstand · {missed.length} offene Blöcke aus {lateDays} Tag{lateDays === 1 ? '' : 'en'} ({mh.toFixed(1).replace('.', ',')} h)</h2>
            <div className="panel"><div className="small" style={{ marginBottom: '6px' }}>Blöcke aus vergangenen Tagen, die noch nicht abgehakt sind. Du musst nicht alles nachholen – aber je früher, desto entspannter die Wochen vor der Klausur. Die ältesten fünf:</div>
              <div id="bkList">
                {missed.slice(0, 5).map(m => <PlanBlock key={m.date + '#' + m.i} b={m.b} date={m.date} i={m.i} />)}
              </div>
            </div>
          </>
        )}
      </div>

      <h2 className="sec">Tagesquests</h2>
      <div className="panel" id="questBox">
        {ST.quests.items.map((q, i) => {
          const pct = Math.round(q.p / q.target * 100);
          return (
            <div className="quest" key={q.id || i}>
              <div style={{ flex: 1 }}>
                <div>{q.text} <span className="pill">+{q.xp} XP</span></div>
                <div className="qbar"><i style={{ width: pct + '%' }}></i></div>
                <div className="small">{q.p}/{q.target}</div>
              </div>
              <button className="claim" disabled={q.claimed || q.p < q.target} onClick={() => claimQuest(i)}>{q.claimed ? '' : '+' + q.xp}</button>
            </div>
          );
        })}
      </div>

      <h2 className="sec">Fächer · Fortschritt</h2>
      <div className="grid g2" id="subjGrid">
        {[...S].sort((a, b) => a.exam_date.localeCompare(b.exam_date)).map(s => {
          const sm = subjectMastery(s);
          const rd = readiness(s);
          const d = daysTo(s.exam_date);
          const qs = s.units.reduce((a, u) => a + u.qs.length, 0);
          const cards = s.units.reduce((a, u) => a + u.cards.length, 0);
          return (
            <div className="subj" style={{ '--c': s.color }} onClick={() => { V.setupSubject = s.id; nav('train'); }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}><div className="nm">{s.short}</div><span className={'pill' + (d <= 14 ? ' e' : '')}>{d > 0 ? d + ' Tage' : (d === 0 ? 'heute' : '')}</span></div>
              <div className="meta">{s.units.length} Einheiten · {qs} Aufgaben · {cards} Karten</div>
              <div className="bar"><i style={{ width: sm.pct + '%' }}></i></div>
              <div className="meta">{sm.stars}/{sm.total * 3} · {sm.trained}/{sm.total} Einheiten trainiert</div>
              <div className="meta readyRow"><span className={'rdot ' + rd.lvl}></span> Prüfungsreife {rd.pct}%</div>
            </div>
          );
        })}
      </div>

      <h2 className="sec">Abzeichen</h2>
      <div className="badges" id="badgeBox">
        {badges.filter(b => ST.badges[b.id] || b.id.startsWith('sub_')).map(b => (
          <div className={'badge' + (ST.badges[b.id] ? ' on' : '')} title={b.desc} key={b.id}>
            <span className={'bmark' + (ST.badges[b.id] ? ' ok' : '')}></span><b>{b.name}</b><span className="small">{b.desc}</span>
          </div>
        ))}
        <div className="badge" style={{ display: 'grid', placeItems: 'center' }}><span className="small">{badgesOn} / {badges.length} freigeschaltet</span></div>
      </div>

      <h2 className="sec">Trainingsdaten</h2>
      <div className="panel small" id="statsBox">
        Beantwortete Fragen: <b>{answered}</b> · Sessions: <b>{ST.sessions || 0}</b> · Beste Combo: <b>{ST.bestCombo || 0}</b> · Boss-Siege: <b>{ST.bossWins || 0}</b> · Karten gewusst: <b>{ST.cardsKnown || 0}</b> · Gelesene Einheiten: <b>{Object.keys(ST.read || {}).length}</b> · Begriffe gelernt: <b>{Object.keys(ST.glossaryKnown || {}).length}</b>
        <br />
        Pool: {S.reduce((a, s) => a + s.units.reduce((b, u) => b + u.qs.length, 0), 0)} Aufgaben, {S.reduce((a, s) => a + s.units.reduce((b, u) => b + u.cards.length, 0), 0)} Karteikarten, {S.reduce((a, s) => a + s.clozes.length, 0)} Lückentexte, {S.reduce((a, s) => a + s.glossary.length, 0)} Glossarbegriffe, {Object.keys(DECKS).length} PDFs ({Object.values(DECKS).reduce((a, d) => a + d.pages, 0)} Folien).
      </div>
    </>
  );
}
