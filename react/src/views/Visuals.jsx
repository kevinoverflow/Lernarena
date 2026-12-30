import { Fragment, useEffect, useRef } from 'react';
import { useApp, V, notify } from '../lib/store.js';
import { S, byId, visList, visUnit } from '../lib/data.js';
import { esc, subInk, typeset } from '../lib/util.js';
import { nav } from '../lib/ui.js';
import Html from '../components/Html.jsx';

/* Visuals — interaktive Modelle (renderVisuals 1:1). */
export default function Visuals() {
  useApp();
  const VIS = visList();
  const hostRef = useRef(null);

  /* Ungültiges visId zurücksetzen (wie im Original: V.visId=null; renderVisuals()). */
  useEffect(() => {
    if (V.visId && !VIS.some(x => x.id === V.visId)) { V.visId = null; notify(); }
  }, []);

  /* Host-Container: v.render(host) schreibt DOM direkt — nur via Ref/Effect. */
  useEffect(() => {
    const host = hostRef.current;
    if (!V.visId || !host) return;
    const v = VIS.find(x => x.id === V.visId);
    if (!v) return;
    try { v.render(host); } catch (e) { host.innerHTML = `<div class="fb no">Fehler: ${esc(e.message)}</div>`; }
    typeset(host);
    return () => { host.innerHTML = ''; };
  }, [V.visId]);

  if (V.visId) {
    const v = VIS.find(x => x.id === V.visId);
    if (!v) return null;
    const s = byId[v.sub], u = visUnit(v);
    return (
      <>
        <div className="row">
          <button className="btn small" id="visBack" onClick={() => { V.visId = null; notify(); }}>← Alle Visualisierungen</button>
          <span className="small" style={{ marginLeft: 'auto' }}>{s ? <b style={{ color: subInk(s.color) }}>{s.short}</b> : ''}</span>
        </div>
        <div className="panel" style={{ marginTop: '10px', borderLeft: `4px solid ${s ? s.color : '#888'}` }}>
          <div className="u-title" style={{ fontSize: '22px' }}>{v.title}</div>
          <div className="small" style={{ marginTop: '4px' }}>{v.blurb}</div>
        </div>
        <div className="panel" style={{ marginTop: '10px' }}>
          {v.tex ? <Html tag="div" className="vformula" id="vtex" html={v.tex.split('|||').filter(Boolean).map(t => '<div class="texline">$$' + t + '$$</div>').join('')} /> : ''}
          <div id="vhost" ref={hostRef}></div>
        </div>
        {u ? <div className="row">
          <button className="btn small" id="visUnit" onClick={() => { V.stoffSub = v.sub; V.stoffMode = 'lesen'; V.readUnit = u.id; nav('stoff'); }}>
            Zur Einheit: {u.title.slice(0, 60)}
          </button>
        </div> : ''}
      </>
    );
  }

  const groups = {};
  for (const v of VIS) { (groups[v.sub] = groups[v.sub] || []).push(v); }

  return (
    <>
      <h2 className="sec">Visuell lernen – interaktive Modelle</h2>
      <div className="small" style={{ marginBottom: '10px' }}>Regler schieben, Kurven wandern sehen, Prinzip verstehen. Jedes Modell ist mit der passenden Einheit verlinkt.</div>
      {[...S].sort((a, b) => a.exam_date.localeCompare(b.exam_date)).map(s => {
        const arr = groups[s.id];
        if (!arr) return null;
        return (
          <Fragment key={s.id}>
            <h2 className="sec" style={{ color: subInk(s.color) }}>{s.short}</h2>
            <div className="grid g2">
              {arr.map(v => (
                <div className="panel vcard" key={v.id} data-vis={v.id} style={{ cursor: 'pointer' }}
                  onClick={() => { V.visId = v.id; notify(); }}>
                  <div style={{ fontWeight: 700 }}>{v.title}</div>
                  <div className="small" style={{ marginTop: '4px' }}>{v.blurb.slice(0, 170)}…</div>
                </div>
              ))}
            </div>
          </Fragment>
        );
      })}
      <div className="panel" style={{ marginTop: '14px' }}>
        <b>Konzeptkarte (Mindmap) für jede Einheit</b>
        <div className="small" style={{ marginTop: '4px' }}>Öffne eine Einheit im Tab <b>Stoff → Lesen</b>: dort gibt es „Konzeptkarte“ – der Stoff als Mindmap mit klickbaren Kernpunkten.</div>
      </div>
    </>
  );
}
