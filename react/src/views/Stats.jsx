import { useApp, V } from '../lib/store.js';
import { S, byId, DECKS } from '../lib/data.js';
import { levelOf, readiness, subjectMastery, mastery, srDue, startUnitQuiz } from '../lib/logic.js';
import { today, parseD, daysTo, fmtD, subInk } from '../lib/util.js';
import { openUnitReader, openFolio } from '../lib/ui.js';

const WD_SHORT = ['Mo','','Mi','','Fr','',''];

export default function Stats(){
  const { ST } = useApp();
  const days = ST.days||{};
  const todayIso = today();
  // heatmap: 12 weeks ending today
  const end = parseD(todayIso); const cells=[];
  const start = new Date(end.getTime() - 83*864e5);
  for(let i=0;i<84;i++){
    // lokale Datumsrechnung: toISOString() verschiebt in CET jeden Zelltag um einen Tag nach hinten
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate()+i);
    const iso = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    cells.push({iso, wd:(d.getDay()+6)%7, xp:(days[iso]||{}).xp||0});
  }
  const col = xp => xp<=0? '#1a1f1b' : xp<20? '#3b2418' : xp<60? '#6b3215' : xp<120? '#b34a1c' : '#ff5b23';
  const hm = (
    <div className="hmgrid">
      <div className="hmlabels">{WD_SHORT.map((w,i)=>(<span key={i}>{w}</span>))}</div>
      <div className="hmweeks">
        {Array.from({length:12}, (_,w)=>(
          <div className="hmcol" key={w}>
            {Array.from({length:7}, (_,wd)=>{
              const c = cells[w*7+wd];
              if(!c) return <span className="hmc" style={{background:'transparent'}} key={wd}></span>;
              return <span className="hmc" style={{background:col(c.xp)}} data-today={c.iso===todayIso?'1':undefined} title={c.iso+': '+c.xp+' XP'} key={wd}></span>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
  const active = Object.values(days).filter(x=>x.xp>0).length;
  const totalQ = Object.values(days).reduce((a,x)=>a+(x.q||0),0);

  // Fächer · Prüfungsreife im Detail
  const facRows = [...S].sort((a,b)=>a.exam_date.localeCompare(b.exam_date)).map(s=>{
    const rd = readiness(s), sm = subjectMastery(s), d = daysTo(s.exam_date);
    const exs = (ST.exams||[]).filter(e=>e.subject===s.id);
    const avg = exs.length? Math.round(exs.reduce((a,e)=>a+e.pct,0)/exs.length)+'% ('+exs.length+')' : '—';
    return <tr key={s.id}>
      <td><span className={`rdot ${rd.lvl}`}/> <b style={{color:subInk(s.color)}}>{s.short}</b></td>
      <td>{d>0? d+' Tage':'heute'}</td>
      <td>{rd.pct}%</td>
      <td>{sm.trained}/{sm.total} EH</td>
      <td>{Math.round(rd.acc*100)}%</td>
      <td>{Math.round(rd.cardsPct*100)}%</td>
      <td>{srDue(s.id).length}</td>
      <td>{avg}</td>
    </tr>;
  });

  // Pensum & Prognose
  const subs = [...S].sort((a,b)=>a.exam_date.localeCompare(b.exam_date));
  let totOpenH=0;
  const pensumRows = subs.map(s=>{
    const d = daysTo(s.exam_date);
    const open = s.units.filter(u=>!ST.read[u.id]);
    const openH = open.reduce((a,u)=>a+(u.hours||1),0);
    const openCards = s.units.reduce((a,u)=>a+u.cards.filter(c=>!((ST.cards[u.id+'|'+c.f]||{}).box>0)).length,0);
    totOpenH += openH;
    const need = d>0 ? Math.round(openH*60/d) : null;
    let st, cl;
    if(!open.length){ st='Stoff komplett gelesen'; cl='good'; }
    else if(d<=0){ st='Klausur vorbei / heute – nur noch wiederholen'; cl='mid'; }
    else if(need<=45){ st='entspannt'; cl='good'; }
    else if(need<=90){ st='machbar'; cl='mid'; }
    else { st='eng – mehr Zeit/Tag einplanen'; cl='low'; }
    const daysAt90 = openH*60/90;
    return <tr key={s.id}>
      <td><span className={`rdot ${cl}`}/> <b style={{color:subInk(s.color)}}>{s.short}</b></td>
      <td>{d>0?d:'—'}</td>
      <td>{open.length}/{s.units.length}</td>
      <td>{openH.toFixed(1)} h</td>
      <td>{need===null?'—':need+' Min/Tag'}</td>
      <td>{openCards}</td>
      <td>{open.length? Math.ceil(daysAt90)+' Tage bei 90 Min/Tag' : '—'}</td>
      <td className={cl==='low'?'bad2':cl==='good'?'ok2':''}>{st}</td>
    </tr>;
  });

  // Schwächen-Radar
  const radarList = [];
  for(const s of S) for(const u of s.units){ const m = mastery(u.id); if(m.a >= 3){ const acc = m.c/m.a; if(acc < 0.75) radarList.push({s, u, acc, m}); } }
  radarList.sort((a,b)=>a.acc-b.acc || b.m.a-a.m.a);
  const radarRest = radarList.length - Math.min(8, radarList.length);

  const exs = ST.exams||[];
  const notes = Object.entries(ST.notes||{}).filter(([k,v])=>v && String(v).trim());

  return (<>
    <h2 className="sec">Aktivität · letzte 12 Wochen</h2>
    <div className="panel"><div style={{display:'flex',gap:'18px',flexWrap:'wrap',marginBottom:'10px'}}>
      <div className="kpis">
        <div className="kpi"><span>Serie</span><b>{ST.streak||0} {ST.streak===1?'Tag':'Tage'}</b></div>
        <div className="kpi"><span>Aktive Tage</span><b>{active}</b></div>
        <div className="kpi"><span>Fragen</span><b>{totalQ}</b></div>
        <div className="kpi"><span>XP · Level {levelOf(ST.xp||0)}</span><b>{ST.xp||0}</b></div>
      </div></div>
      {hm}<div className="small" style={{marginTop:'6px'}}>Jede Spalte ist eine Woche (Mo oben). Farbe = XP an dem Tag: <span className="hmc" style={{background:'#1a1f1b'}}></span> 0 · <span className="hmc" style={{background:'#3b2418'}}></span> &lt;20 · <span className="hmc" style={{background:'#6b3215'}}></span> &lt;60 · <span className="hmc" style={{background:'#b34a1c'}}></span> &lt;120 · <span className="hmc" style={{background:'#ff5b23'}}></span> 120+</div></div>

    <h2 className="sec">Fächer · Prüfungsreife im Detail</h2><div className="panel" style={{overflowX:'auto'}}><table className="statTable"><thead><tr><th>Fach</th><th>Klausur</th><th>Reife</th><th>Abdeckung</th><th>Trefferquote</th><th>Karten</th><th>Fällig</th><th>Ø Simulation</th></tr></thead><tbody>
      {facRows}
    </tbody></table></div>

    <h2 className="sec">Pensum &amp; Prognose</h2><div className="panel" style={{overflowX:'auto'}}>
      <div className="small" style={{marginBottom:'8px'}}>Offener Lesestoff insgesamt: <b>{totOpenH.toFixed(1)} h</b> · bei 90 Min/Tag wären das <b>{Math.ceil(totOpenH*60/90)} Lerntage</b>. „Nötig“ rechnet die offenen Einheiten (à ~1–2 h) gleichmäßig auf die Tage bis zur jeweiligen Klausur um – Puffer für Wiederholung, Karten und Simulationen ist da noch nicht drin.</div>
      <table className="statTable"><thead><tr><th>Fach</th><th>Tage bis Klausur</th><th>offene Einheiten</th><th>offene Stunden</th><th>nötig</th><th>neue Karten</th><th>Dauer bei 90 Min/Tag</th><th>Einschätzung</th></tr></thead>
      <tbody>{pensumRows}</tbody></table></div>

    <h2 className="sec">Schwächen-Radar</h2><div className="panel">
      {!radarList.length? (
        <div className="small">Noch keine Einheit mit ≥3 Antworten und Trefferquote unter 75 %. Sobald du trainierst, tauchen hier die Einheiten auf, die dich am ehesten Punkte kosten – mit Direktstart.</div>
      ) : (<>
        <div className="small" style={{marginBottom:'6px'}}>Einheiten mit mindestens 3 Antworten und Trefferquote unter 75 %, schwächste zuerst.</div>
        {radarList.slice(0,8).map((x,i)=>(
          <div className="dueRow" style={{gap:'8px',flexWrap:'wrap'}} key={i}>
            <span style={{flex:1,minWidth:'200px'}}><span className={`rdot ${x.acc<0.4?'low':'mid'}`}/> <b style={{color:subInk(x.s.color)}}>{x.s.short}</b> · {x.u.title}</span>
            <span className="small">{x.m.c}/{x.m.a} richtig · {Math.round(x.acc*100)}%</span>
            <span style={{width:'90px'}}><div className="qbar"><i style={{width:Math.round(x.acc*100)+'%',background:x.acc<0.4?'#fb7185':'#fbbf24'}}></i></div></span>
            <button className="btn small" data-rad="quiz" data-u={x.u.id} data-s={x.s.id} onClick={()=>{ V.stoffSub=x.s.id; startUnitQuiz(x.u.id); }}>trainieren</button>
            <button className="btn small" data-rad="read" data-u={x.u.id} data-s={x.s.id} onClick={()=>{ openUnitReader(x.s.id, x.u.id); }}></button>
          </div>
        ))}
        {radarRest > 0 && <div className="small" style={{marginTop:'6px'}}>… und {radarRest} weitere. Erst die oberen angehen.</div>}
      </>)}
    </div>

    <h2 className="sec">Klausur-Simulationen</h2><div className="panel">
      {exs.length? exs.slice(0,15).map((e,i)=>(
        <div className="dueRow" style={{padding:'5px 0',borderBottom:'1px dashed var(--line)'}} key={i}><span>{fmtD(e.date)}{e.gen?' ':''} · <b style={{color:byId[e.subject].color}}>{byId[e.subject].short}</b> · {e.pts}/{e.total} P ({e.pct}%)</span><b className={e.passed?'ok2':'bad2'}>Note {e.note}</b></div>
      )) : <div className="small">Noch keine Simulation geschrieben. Tab „Klausur“ öffnen.</div>}
    </div>

    <h2 className="sec">Meine Notizen ({notes.length})</h2><div className="panel">
      {notes.length? notes.map(([k,v])=>{ const [did,pg]=k.split('#'); const dk=DECKS[did]||{};
        return <div className="dueRow" style={{gap:'8px',alignItems:'flex-start'}} key={k}><span style={{flex:1,minWidth:'180px'}}><b>{dk.title||did}</b> <span className="small">· S. {pg}</span><div className="small" style={{whiteSpace:'pre-wrap'}}>{String(v).slice(0,260)}</div></span><button className="btn small" data-note={k} onClick={()=>{ openFolio(did, parseInt(pg,10)||1); }}>öffnen</button></div>; })
      : <div className="small">Noch keine Notizen. Im Folien-Tab unter der Folie tippen – sie erscheinen dann hier.</div>}
    </div>
  </>);
}
