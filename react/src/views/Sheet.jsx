import { useApp, V, toast } from '../lib/store.js';
import { byId } from '../lib/data.js';
import { examCfg, readiness } from '../lib/logic.js';
import { today, fmtD, esc, inlineMd } from '../lib/util.js';
import { nav } from '../lib/ui.js';
import Html from '../components/Html.jsx';

export default function Sheet({ sid }){
  const { ST } = useApp();
  V.sheetSub = sid;
  const s = byId[sid], cfg = examCfg(s);
  const allNug = []; s.units.forEach((u,i)=>u.nuggets.forEach(n=>allNug.push({u:i+1, ut:u.title, t:n[0], x:n[1]})));
  const formulas = [];
  for(const u of s.units) for(const n of u.nuggets){
    const txt = Array.isArray(n) ? n[1] : (n.text||''), ttl = Array.isArray(n) ? n[0] : (n.title||'');
    const m = (String(txt).match(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g)||[]);
    if(m.length) formulas.push({t:ttl, m:m.slice(0,2)});
  }
  const gloss = s.glossary.slice(0, 60);
  const exs = (ST.exams||[]).filter(e=>e.subject===sid);
  const rd = readiness(s);
  const rl=[]; s.units.forEach((u,i)=>(u.risks||[]).forEach(r=>rl.push({u:i+1, r})));
  const h = `
      <div class="sh-head"><div>
        <div class="sh-title">${esc(s.name)}</div>
        <div class="sh-sub">Spickzettel · Stand ${fmtD(today())} · ${rd.pct}% Prüfungsreife</div></div>
        <div class="sh-exam">${fmtD(s.exam_date)}<br>${cfg.min} Min · ${cfg.pts} P</div></div>
      ${s.exam&&s.exam.aids? `<div class="sh-aids"><b>Hilfsmittel:</b> ${esc(s.exam.aids)}</div>`:''}
      ${(s.risks&&s.risks.length)? `<div class="sh-risk"><b>Stolpersteine:</b><ul>${s.risks.map(r=>'<li>'+inlineMd(r)+'</li>').join('')}</ul></div>`:''}
      ${rl.length? `<div class="sh-risk"><b>Klausurfallen je Einheit (${rl.length}):</b><ul>${rl.map(x=>'<li>'+inlineMd(x.r)+' <span class="sh-src">[E'+x.u+']</span></li>').join('')}</ul></div>`:''}
      <h3>Kernpunkte (${allNug.length})</h3>
      <ol class="sh-nug">${allNug.map(n=>`<li>${inlineMd(n.x)} <span class="sh-src">[E${n.u}]</span></li>`).join('')}</ol>
      ${formulas.length? `<h3>Formeln &amp; Merksätze mit Math (${formulas.length})</h3><div class="sh-form">${formulas.map(f=>`<div class="sh-frow"><span class="sh-ft">${esc(f.t)}</span><span>${f.m.map(x=>inlineMd(x)).join(' ')}</span></div>`).join('')}</div>`:''}
      <h3>Glossar (${gloss.length} von ${s.glossary.length} Begriffen)</h3>
      <div class="sh-gloss">${gloss.map(g=>`<div><b>${esc(g.t)}</b> – ${inlineMd(g.d)}</div>`).join('')}</div>
      ${exs.length? `<h3>Deine Simulationen</h3><div class="sh-form">${exs.slice(0,5).map(e=>`<div class="sh-frow"><span>${fmtD(e.date)}${e.gen?' ':''}</span><span>${e.pts}/${e.total} P (${e.pct}%) · Note ${e.note}</span></div>`).join('')}</div>`:''}
      <div class="sh-foot">Quelle: eigene Lernunterlagen (Foliensatz/Übungen) · Lernarena · Einheitennummern in [E…]</div>`;
  return (<>
    <div className="row noprint"><button className="btn small" id="sheetBack" onClick={()=>{ V.sheetSub=null; nav('stoff'); }}>← Zurück</button>
      <span className="small" style={{marginLeft:'auto'}}>Spickzettel {s.short} · zum Drucken oder als PDF speichern</span>
      <button className="btn primary small" id="sheetPrint" onClick={()=>{ try{ window.print(); }catch(e){ toast('Drucken nicht verfügbar'); } }}>Drucken / PDF</button></div>
    <Html tag="div" id="sheet" className="sheet" html={h} />
  </>);
}
