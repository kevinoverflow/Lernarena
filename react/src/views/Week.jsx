import { useApp, V, save } from '../lib/store.js';
import { D, byId } from '../lib/data.js';
import { today, parseD, fmtD, isoLocal } from '../lib/util.js';
import { nav, openUnitReader } from '../lib/ui.js';

const wdNames = ['Mo','Di','Mi','Do','Fr','Sa','So'];
const PHASE_LABELS = {A:'Phase A — erstes Fundament', B:'Phase B — Hauptstoff', C:'Phase C — Prüfungsvorbereitung'};

export default function Week(){
  const { ST } = useApp();
  const plan = (D.plan && D.plan.days) || [];
  const base = parseD(today()); const wd = (base.getDay()+6)%7;
  const mon = new Date(base.getTime()-wd*864e5);
  let totH=0, doneN=0, totN=0; const dayHtml=[];
  for(let k=0;k<7;k++){
    const d = new Date(mon.getTime()+k*864e5); const iso = isoLocal(d);
    const pd = plan.find(x=>x.date===iso);
    const isToday = iso===today(), past = iso<today();
    let blocks = <div className="small" style={{padding:'6px 0'}}>frei</div>;
    if(pd){
      blocks = (pd.blocks||[]).map((b,i)=>{
        const kind=b.k||'unit', s=b.s?byId[b.s]:null, done=!!ST.planDone[iso+'#'+i];
        const isUnit = kind==='unit'||kind==='overflow_unit';
        if(isUnit){ totN++; if(done) doneN++; }
        totH += b.h||0;
        return <div className={`wkRow ${done?'done':''} ${past&&!done&&isUnit?'late':''}`} style={{'--c':s?s.color:'#556'}} key={i}>
          <input type="checkbox" data-wd={iso+'#'+i} checked={done} onChange={e=>{ const key=iso+'#'+i; if(e.target.checked) ST.planDone[key]=1; else delete ST.planDone[key]; save(); }} />{' '}
          <span className="wkL">&nbsp;{b.l||kind}</span>
          <span className="small nowrap">{b.h? (b.h+' h').replace('.',','):''}</span>
          {isUnit? <button className="btn small" data-wr="read" data-u={b.r||''} data-s={b.s||''} onClick={()=>{ openUnitReader(b.s, b.r); }}>Lesen</button>
            : (kind==='cards'? <button className="btn small" data-wr="cards" data-s={b.s||''} onClick={()=>{ V.cardSubject=b.s||'privatrecht'; nav('cards'); }}>Karten</button>
            : (kind==='review'||kind==='mock'? <button className="btn small" data-wr="train" data-s={b.s||''} onClick={()=>{ V.setupSubject=b.s||'privatrecht'; V.setupMode='standard'; nav('train'); }}>Üben</button>
            : null))}
        </div>;
      });
    }
    dayHtml.push(<div className={`wkDay ${isToday?'today':''} ${past?'past':''}`} key={k}>
      <div className="wkHead"><b>{wdNames[k]}</b> <span className="small">{fmtD(iso).replace(/^[A-Za-z]{2},? ?/,'')}</span>{isToday? <span className="pill" style={{fontSize:'10px',padding:'1px 7px'}}>heute</span>:''}{pd? <span className="small" style={{marginLeft:'auto'}}>{pd.phase?'Phase '+pd.phase+' · ':''}{(pd.hours||0).toString().replace('.',',')} h</span>:''}</div>
      {blocks}</div>);
  }
  const pct = totN? Math.round(doneN/totN*100) : 0;

  // Phasen-Übersicht
  const ph = {};
  for(const d of plan){ if(!d.phase) continue; const p = ph[d.phase] = ph[d.phase] || {from:d.date, to:d.date, days:0, h:0, subs:new Set(), units:0};
    p.from = d.date < p.from ? d.date : p.from; p.to = d.date > p.to ? d.date : p.to; p.days++; p.h += d.hours||0;
    for(const b of (d.blocks||[])){ if(b.s) p.subs.add(b.s); if(b.k==='unit'||b.k==='overflow_unit') p.units++; } }
  const keys = Object.keys(ph).sort();

  return (<>
    <h2 className="sec">Wochenplan · {fmtD(isoLocal(mon))} – {fmtD(isoLocal(new Date(mon.getTime()+6*864e5)))}</h2>
    <div className="panel" style={{display:'flex',gap:'14px',alignItems:'center',flexWrap:'wrap',marginBottom:'10px'}}>
      <span className="pill">Einheiten erledigt <b>{doneN}/{totN}</b></span>
      <span className="pill">⏱ geplant <b>{totH.toFixed(1).replace('.',',')} h</b></span>
      <div className="qbar" style={{flex:1,minWidth:'140px',margin:0}}><i style={{width:pct+'%'}}></i></div>
      <span className="small">{pct}% der Wochen-Leseeinheiten abgehakt</span>
    </div>
    <div className="wkGrid">{dayHtml}</div>
    <div id="wkPhases" style={{marginTop:'12px'}}>
      {keys.length? <><div className="small" style={{marginBottom:'6px',textTransform:'uppercase',letterSpacing:'.06em',color:'var(--dim)'}}>Lernplan-Phasen</div><div className="grid g3">
        {keys.map(k=>{ const p = ph[k]; return <div className="panel" style={{'--c':'#7c9cff',margin:0}} key={k}><b>{PHASE_LABELS[k]||('Phase '+k)}</b><div className="small" style={{marginTop:'3px'}}>{fmtD(p.from)} – {fmtD(p.to)}</div><div className="small mt">{p.days} Tage · {p.h.toFixed(1).replace('.',',')} h · {p.units} Einheiten-Blöcke</div><div className="small" style={{marginTop:'4px'}}>{[...p.subs].map(sid=> <span className="pill" style={{margin:'2px 3px 0 0',fontSize:'11px',borderColor:byId[sid].color+'66'}} key={sid}>{byId[sid].short}</span>)}</div></div>; })}
      </div></>:''}
    </div>
    <div className="small mt">Abhaken aktualisiert den Plan. Die Knöpfe rechts öffnen die Einheit zum Lesen, die Karten oder das Training. Vergangene Tage mit offenen Einheiten sind rot markiert – die stehen dann auch im Rückstand auf der Startseite.</div>
  </>);
}
