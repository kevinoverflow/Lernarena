/* ============================================================
   visuals.js — interaktive Visualisierungen + Konzeptkarten
   Jedes Widget: {id, sub, title, blurb, match:[...], render(host)}
   ============================================================ */
(function(){
const VIS = window.VIS = window.VIS || [];
const reg = o => VIS.push(o);

/* ---------- helpers ---------- */
function L(d0,d1,r0,r1){ return x => r0 + (x-d0)/(d1-d0)*(r1-r0); }
function fmt(x,d=2){ return (Math.abs(x)>=1000? x.toFixed(0) : x.toFixed(d)).replace('.',','); }
function svgOpen(w,h){ return `<svg viewBox="0 0 ${w} ${h}" class="vsvg" preserveAspectRatio="xMidYMid meet">`; }
function path(f, x0, x1, X, Y, steps=220){
  let d=''; let started=false;
  for(let i=0;i<=steps;i++){ const x = x0 + (x1-x0)*i/steps; const y=f(x);
    if(!isFinite(y)){ started=false; continue; }
    const px=X(x), py=Y(y);
    d += (started?' L':' M')+px.toFixed(1)+' '+py.toFixed(1); started=true; }
  return d;
}
function axes(w,h,pad,X,Y,xlab,ylab,xticks,yticks){
  let s='';
  s+=`<line x1="${pad.l}" y1="${h-pad.b}" x2="${w-pad.r}" y2="${h-pad.b}" stroke="#3a4460" stroke-width="1.5"/>`;
  s+=`<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${h-pad.b}" stroke="#3a4460" stroke-width="1.5"/>`;
  for(const t of xticks){ const x=X(t); s+=`<line x1="${x}" y1="${h-pad.b}" x2="${x}" y2="${h-pad.b+4}" stroke="#3a4460"/><text x="${x}" y="${h-pad.b+16}" class="vax" text-anchor="middle">${t}</text>`; }
  for(const t of yticks){ const y=Y(t); s+=`<line x1="${pad.l-4}" y1="${y}" x2="${pad.l}" y2="${y}" stroke="#3a4460"/><text x="${pad.l-7}" y="${y+4}" class="vax" text-anchor="end">${t}</text>`; }
  s+=`<text x="${(pad.l+w-pad.r)/2}" y="${h-4}" class="vlab" text-anchor="middle">${xlab}</text>`;
  s+=`<text x="12" y="${(pad.t+h-pad.b)/2}" class="vlab" transform="rotate(-90 12 ${(pad.t+h-pad.b)/2})" text-anchor="middle">${ylab}</text>`;
  return s;
}
function ctrlRow(items){
  return `<div class="vctrls">`+items.map(it=>`<label class="vc"><span>${it.l}</span><input type="range" data-k="${it.k}" min="${it.min}" max="${it.max}" step="${it.step}" value="${it.v}"><b data-v="${it.k}">${it.v}${it.u||''}</b></label>`).join('')+`</div>`;
}
function bindControls(host, state, update, labels){
  host.querySelectorAll('input[type=range][data-k]').forEach(inp=>{
    inp.oninput = ()=>{ state[inp.dataset.k] = parseFloat(inp.value); if(labels&&labels[inp.dataset.k]) host.querySelector(`[data-v="${inp.dataset.k}"]`).textContent = labels[inp.dataset.k](state[inp.dataset.k]); update(); };
  });
}
function readBadge(k,v,unit,cls){ return `<div class="vread ${cls||''}"><div class="vrk">${k}</div><div class="vrv">${v}${unit?'<span> '+unit+'</span>':''}</div></div>`; }

/* ============================================================
   1) IS-LM (Makro)
   ============================================================ */
reg({ id:'islm', sub:'makro', title:'IS-LM: Gütermarkt trifft Geldmarkt', match:['IS-Kurve','LM-Kurve'],
  blurb:'Regler schieben: Steigung der IS (c₁, b₁, b₂), Fiskalpolitik (G, T) und reales Geldangebot (M/P). Der Schnittpunkt ist das Gleichgewicht (Y*, i*).',
  tex:'IS:\\; Y=\\frac{1}{1-c_1-b_1}\\left(C_0-c_1T+b_0+G\\right)-\\frac{b_2}{1-c_1-b_1}\\,i ||| LM:\\; i=\\frac{k_0-M/P+k_1Y}{k_2}',
  render(host){
    const st = {c1:0.75, b1:0.1, b2:20, G:60, T:50, MP:200};
    const FIX = {C0:50, b0:40, k0:0, k1:0.5, k2:10};
    host.innerHTML = ctrlRow([
      {k:'c1', l:'Konsumneigung c₁', min:0.5, max:0.9, step:0.01, v:st.c1},
      {k:'b1', l:'Inv. einkommensabh. b₁', min:0, max:0.2, step:0.01, v:st.b1},
      {k:'b2', l:'Inv. zinsabh. b₂', min:5, max:40, step:1, v:st.b2},
      {k:'G', l:'Staatsausgaben G', min:40, max:130, step:1, v:st.G},
      {k:'T', l:'Steuern T', min:30, max:90, step:1, v:st.T},
      {k:'MP', l:'reales Geld M/P', min:150, max:320, step:5, v:st.MP},
    ]) + `<div class="vrow"><div class="vsvgbox" id="islmSvg"></div><div class="vreads" id="islmRead"></div></div>
    <div class="vnote">Gleichungen wie im Skript: IS: Y = 1/(1−c₁−b₁)·(C₀−c₁T+b₀+G) − b₂/(1−c₁−b₁)·i. LM: i = (k₀ − M/P + k₁Y)/k₂. C₀=50, b₀=40, k₀=0, k₁=0,5, k₂=10.</div>`;
    const upd = ()=>{
      const {c1,b1,b2,G,T,MP} = st, {C0,b0,k0,k1,k2} = FIX;
      const A = C0 - c1*T + b0 + G;
      const dIS = 1 - c1 - b1;
      const iIS = Y => (A - dIS*Y)/b2;
      const iLM = Y => (k0 - MP + k1*Y)/k2;
      const den = dIS + b2*k1/k2;
      const Ys = (A - (b2/k2)*(k0 - MP))/den;
      const is = iLM(Ys);
      const Ymax = Math.max(200, Math.ceil(Ys*1.35/50)*50);
      const imax = Math.max(6, Math.ceil(Math.max(iIS(0), is*1.35)*1.2));
      const W=520,H=340,pad={l:52,r:16,t:16,b:38};
      const X = L(0,Ymax,pad.l,W-pad.r), Y = L(0,imax,H-pad.b,pad.t);
      let s = svgOpen(W,H);
      s += axes(W,H,pad,X,Y,'Einkommen Y','Zins i', [0,.25,.5,.75,1].map(f=>Math.round(Ymax*f)), [0,.25,.5,.75,1].map(f=>+(imax*f).toFixed(1)));
      s += `<path d="${path(iIS,0,Ymax,X,Y,60)}" fill="none" stroke="#f59e0b" stroke-width="2.6"/>`;
      s += `<path d="${path(iLM,0,Ymax,X,Y,60)}" fill="none" stroke="#60a5fa" stroke-width="2.6"/>`;
      if(iIS(Ymax) < imax && iIS(Ymax) > 0) s += `<text x="${X(Ymax)-8}" y="${Y(iIS(Ymax))-8}" class="vlab2" fill="#f59e0b" text-anchor="end">IS</text>`;
      const yLmLab = Math.min(Ymax, Ymax*0.8); s += `<text x="${X(yLmLab)}" y="${Y(iLM(yLmLab))-10}" class="vlab2" fill="#60a5fa">LM</text>`;
      s += `<line x1="${X(Ys)}" y1="${H-pad.b}" x2="${X(Ys)}" y2="${Y(is)}" stroke="#94a3b8" stroke-dasharray="3 4"/>`;
      s += `<line x1="${pad.l}" y1="${Y(is)}" x2="${X(Ys)}" y2="${Y(is)}" stroke="#94a3b8" stroke-dasharray="3 4"/>`;
      s += `<circle cx="${X(Ys)}" cy="${Y(is)}" r="5.5" fill="#2dd4a7" stroke="#052e24" stroke-width="1.5"/>`;
      s += `</svg>`;
      host.querySelector('#islmSvg').innerHTML = s;
      host.querySelector('#islmRead').innerHTML =
        readBadge('Gleichgewicht Y*', fmt(Ys,1)) + readBadge('Gleichgewicht i*', fmt(is,2), '%') +
        readBadge('Multiplikator 1/(1−c₁−b₁)', fmt(1/dIS,2)) + readBadge('autonome Ausgaben A', fmt(A,1)) +
        `<div class="vnote2">ΔG = +1 → ΔY = ${fmt(1/den,2)} (im IS-LM-Gleichgewicht), ΔT = +1 → ΔY = ${fmt(-c1/den,2)}, Δ(M/P) = +1 → ΔY = ${fmt((b2/k2)/den,2)}. Zins steigt nach G↑ (Crowding-out).</div>`;
    };
    bindControls(host, st, upd); upd();
  }
});

/* ============================================================
   2) AS-AD + Phillipskurve (Makro)
   ============================================================ */
reg({ id:'asad', sub:'makro', title:'AS-AD und Phillipskurve', match:['AS-AD'],
  blurb:'AD kommt aus IS-LM (M/P-Effekt), AS aus Lohn- und Preissetzung: P = (1+μ)·Pᵉ·(1−αu+z). Rechts die Phillipskurve mit natürlicher Rate u_n und aktuellem Punkt.',
  tex:'AD:\\; Y=\\frac{A+\\frac{b_2}{k_2}\\frac{M}{P}-\\frac{b_2}{k_2}k_0}{(1-c_1-b_1)+\\frac{b_2k_1}{k_2}} ||| AS:\\; P=(1+\\mu)P^e\\left(1-\\alpha\\left(1-\\frac{Y}{L}\\right)+z\\right) ||| \\pi=\\pi^e+\\mu+z-\\alpha u,\\; u_n=\\frac{\\mu+z}{\\alpha}',
  render(host){
    const st = {G:100, M:200, Pe:1.0, alpha:0.6};
    const FIX = {C0:50,c1:0.75,b0:40,b1:0.1,b2:20,T:50,k0:0,k1:0.5,k2:10,LAB:600,mu:0.1,z:0.02};
    host.innerHTML = ctrlRow([
      {k:'G', l:'Staatsausgaben G (AD)', min:40, max:160, step:1, v:st.G},
      {k:'M', l:'Geldmenge M (AD)', min:150, max:320, step:5, v:st.M},
      {k:'Pe', l:'Preiserwartung Pᵉ', min:0.9, max:1.25, step:0.01, v:st.Pe},
      {k:'alpha', l:'α (AS-Steigung)', min:0.3, max:1, step:0.05, v:st.alpha},
    ]) + `<div class="vrow"><div class="vsvgbox" id="asadSvg"></div><div class="vsvgbox" id="pcSvg"></div></div>
    <div class="vreads" id="asadRead"></div>
    <div class="vnote">AD: Y = [A + (b₂/k₂)·M/P − (b₂/k₂)·k₀] / [(1−c₁−b₁) + b₂k₁/k₂], A = C₀−c₁T+b₀+G. AS: P = (1+μ)·Pᵉ·(1−α(1−Y/L)+z), mit u = 1−Y/L, μ=0,1, z=0,02, L=400. Phillipskurve: π = πᵉ + μ + z − αu, u_n = (μ+z)/α.</div>`;
    const upd = ()=>{
      const {G,M,Pe,alpha} = st, {C0,c1,b0,b1,b2,T,k0,k1,k2,LAB,mu,z} = FIX;
      const A = C0 - c1*T + b0 + G;
      const D = (1-c1-b1) + b2*k1/k2;
      const AD = P => (A - (b2/k2)*k0 + (b2/k2)*M/P)/D;
      const ASY = P => { const q = P/((1+mu)*Pe); return LAB*(1 - (1 + z - q)/alpha); };
      // bisection on P
      let lo=0.4, hi=2.5, P=1;
      for(let i=0;i<60;i++){ P=(lo+hi)/2; if(AD(P) > ASY(P)) lo=P; else hi=P; }
      const Ys = AD(P), u = 1 - Ys/LAB, un = (mu+z)/alpha;
      const pie = (Pe-1)*100, pi = pie + (mu + z - alpha*u)*100;
      const Yn = LAB*(1-un);
      // AS-AD plot
      const W=520,H=340,pad={l:52,r:16,t:16,b:38};
      const Ymax=Math.ceil(LAB*1.15/100)*100, Pmin=0.75, Pmax=Math.max(1.35, Math.min(2.2, (1+mu)*Pe*1.35));
      const X = L(0,Ymax,pad.l,W-pad.r), Y = L(Pmin,Pmax,H-pad.b,pad.t);
      let s = svgOpen(W,H);
      s += axes(W,H,pad,X,Y,'Output Y','Preisniveau P',[0,.25,.5,.75,1].map(f=>Math.round(Ymax*f)),[+Pmin.toFixed(2),+((Pmin+Pmax)/2).toFixed(2),+Pmax.toFixed(2)]);
      s += `<path d="${path(P=>AD(P), Pmin, Pmax, p=>X(AD(p)), Y, 200)}" fill="none" stroke="#60a5fa" stroke-width="2.6"/>`;
      s += `<path d="${path(P=>ASY(P), Pmin, Pmax, p=>X(ASY(p)), Y, 200)}" fill="none" stroke="#f472b6" stroke-width="2.6"/>`;
      s += `<line x1="${X(Yn)}" y1="${H-pad.b}" x2="${X(Yn)}" y2="${pad.t}" stroke="#94a3b8" stroke-dasharray="4 4"/>`;
      s += `<text x="${X(Yn)+4}" y="${pad.t+12}" class="vax">LRAS (Y_n)</text>`;
      s += `<line x1="${pad.l}" y1="${Y(Pe)}" x2="${W-pad.r}" y2="${Y(Pe)}" stroke="#64748b" stroke-dasharray="2 4"/>`;
      s += `<text x="${W-pad.r-4}" y="${Y(Pe)-4}" class="vax" text-anchor="end">Pᵉ</text>`;
      s += `<text x="${X(AD(Pmin))-10}" y="${Y(Pmin)+18}" class="vlab2" fill="#60a5fa">AD</text>`;
      s += `<text x="${X(ASY(Pmax))-8}" y="${Y(Pmax)+16}" class="vlab2" fill="#f472b6" text-anchor="end">AS</text>`;
      s += `<circle cx="${X(Ys)}" cy="${Y(P)}" r="5.5" fill="#2dd4a7" stroke="#052e24" stroke-width="1.5"/>`;
      s += `</svg>`;
      host.querySelector('#asadSvg').innerHTML = s;
      // Phillips
      const W2=400,H2=340,pad2={l:52,r:16,t:16,b:38};
      const umax=0.4, pimin=-4, pimax=8;
      const X2=L(0,umax,pad2.l,W2-pad2.r), Y2=L(pimin,pimax,H2-pad2.b,pad2.t);
      const pc = uu => pie + (mu + z - alpha*uu)*100;
      let s2 = svgOpen(W2,H2);
      s2 += axes(W2,H2,pad2,X2,Y2,'Arbeitslosenquote u','Inflation π',[0,.1,.2,.3,.4],[-4,0,2,6]);
      s2 += `<path d="${path(pc,0,umax,X2,Y2,60)}" fill="none" stroke="#c084fc" stroke-width="2.6"/>`;
      s2 += `<line x1="${X2(un)}" y1="${H2-pad2.b}" x2="${X2(un)}" y2="${pad2.t}" stroke="#94a3b8" stroke-dasharray="3 4"/>`;
      s2 += `<line x1="${pad2.l}" y1="${Y2(pie)}" x2="${W2-pad2.r}" y2="${Y2(pie)}" stroke="#64748b" stroke-dasharray="2 4"/>`;
      s2 += `<text x="${X2(un)+4}" y="${pad2.t+12}" class="vax">u_n</text>`;
      if(u>=0 && u<=umax) s2 += `<circle cx="${X2(u)}" cy="${Y2(pi)}" r="5.5" fill="#2dd4a7" stroke="#052e24" stroke-width="1.5"/>`;
      s2 += `</svg>`;
      host.querySelector('#pcSvg').innerHTML = s2;
      host.querySelector('#asadRead').innerHTML =
        readBadge('Y*', fmt(Ys,0)) + readBadge('P*', fmt(P,3)) + readBadge('Arbeitslosigkeit u', fmt(u*100,1), '%') +
        readBadge('natürliche Rate u_n', fmt(un*100,1), '%') + readBadge('Inflation π', fmt(pi,2), '%') +
        `<div class="vnote2">${u<un? 'u &lt; u_n → Wirtschaft boomt, π &gt; πᵉ: die Erwartungen steigen, AS wandert hoch, Y fällt zurück auf Y_n.' : (u>un? 'u &gt; u_n → Rezession, π &lt; πᵉ: Erwartungen sinken, AS wandert nach unten.' : 'u = u_n: mittelfristiges Gleichgewicht, Y = Y_n.')}</div>`;
    };
    bindControls(host, st, upd); upd();
  }
});

/* ============================================================
   3) Solow (Makro)
   ============================================================ */
reg({ id:'solow', sub:'makro', title:'Solow: Steady State und Goldene Regel', match:['Solow'],
  blurb:'Sparquote s, Abschreibung δ, Bevölkerungswachstum n und technischer Fortschritt g verschieben die Investitions- und die Abschreibungsgerade. Schnitt = k*, daraus y* und c*.',
  tex:'y=k^\\alpha,\\qquad s\\,k^\\alpha=(\\delta+g+n)\\,k \\;\\Rightarrow\\; k^*=\\left(\\frac{s}{\\delta+g+n}\\right)^{\\frac{1}{1-\\alpha}},\\qquad c^*=(1-s)\\,y^*',
  render(host){
    const st = {s:0.2, delta:0.05, n:0.01, g:0.02, alpha:0.3};
    host.innerHTML = ctrlRow([
      {k:'s', l:'Sparquote s', min:0.05, max:0.45, step:0.01, v:st.s},
      {k:'delta', l:'Abschreibung δ', min:0.02, max:0.10, step:0.01, v:st.delta},
      {k:'n', l:'Bevölkerungswachstum n', min:0, max:0.03, step:0.005, v:st.n},
      {k:'g', l:'techn. Fortschritt g', min:0, max:0.03, step:0.005, v:st.g},
      {k:'alpha', l:'Kapitalanteil α', min:0.2, max:0.5, step:0.05, v:st.alpha},
    ]) + `<div class="vrow"><div class="vsvgbox" id="solowSvg"></div><div class="vreads" id="solowRead"></div></div>
    <div class="vnote">y = k^α (Cobb-Douglas, pro effektiver Arbeitskraft). Steady State: s·f(k) = (δ+g+n)·k → k* = [s/(δ+g+n)]^(1/(1−α)). Goldene Regel: f'(k_gold) = δ+g+n; bei Cobb-Douglas gilt s_gold = α.</div>`;
    const upd = ()=>{
      const {s,delta,n,g,alpha} = st; const d = delta+g+n;
      const kstar = Math.pow(s/d, 1/(1-alpha));
      const kgold = Math.pow(alpha/d, 1/(1-alpha));
      const ystar = Math.pow(kstar, alpha), cstar = (1-s)*ystar;
      const kmax = Math.max(kstar, kgold)*1.6;
      const W=520,H=350,pad={l:52,r:16,t:16,b:38};
      const ymax = Math.pow(kmax, alpha)*1.15;
      const X=L(0,kmax,pad.l,W-pad.r), Y=L(0,ymax,H-pad.b,pad.t);
      let sv = svgOpen(W,H);
      sv += axes(W,H,pad,X,Y,'Kapital pro Effizienzeinheit k','Output y, Investition',[0,+.25,.5,.75,1].map(f=>+(kmax*f).toFixed(1)),[0,+.5,1].map(f=>+(ymax*f).toFixed(1)));
      sv += `<path d="${path(k=>Math.pow(k,alpha),0,kmax,X,Y)}" fill="none" stroke="#34d399" stroke-width="2.4"/>`;
      sv += `<path d="${path(k=>s*Math.pow(k,alpha),0,kmax,X,Y)}" fill="none" stroke="#60a5fa" stroke-width="2.6"/>`;
      sv += `<path d="${path(k=>d*k,0,kmax,X,Y)}" fill="none" stroke="#f87171" stroke-width="2.6"/>`;
      sv += `<line x1="${X(kstar)}" y1="${H-pad.b}" x2="${X(kstar)}" y2="${Y(ystar)}" stroke="#94a3b8" stroke-dasharray="3 4"/>`;
      sv += `<line x1="${pad.l}" y1="${Y(ystar)}" x2="${X(kstar)}" y2="${Y(ystar)}" stroke="#94a3b8" stroke-dasharray="3 4"/>`;
      sv += `<circle cx="${X(kstar)}" cy="${Y(ystar)}" r="5" fill="#2dd4a7" stroke="#052e24" stroke-width="1.5"/>`;
      if(kgold < kmax){ sv += `<line x1="${X(kgold)}" y1="${H-pad.b}" x2="${X(kgold)}" y2="${pad.t}" stroke="#fbbf24" stroke-dasharray="5 4"/>`;
        sv += `<text x="${X(kgold)+4}" y="${pad.t+12}" class="vax">k_gold</text>`; }
      sv += `<text x="${X(kmax*0.9)}" y="${Y(Math.pow(kmax*0.9,alpha))-8}" class="vlab2" fill="#34d399" text-anchor="end">y = k^α</text>`;
      sv += `<text x="${X(kmax*0.92)}" y="${Y(s*Math.pow(kmax*0.92,alpha))+16}" class="vlab2" fill="#60a5fa" text-anchor="end">s·f(k)</text>`;
      sv += `<text x="${X(kmax*0.55)}" y="${Y(d*kmax*0.55)+16}" class="vlab2" fill="#f87171">(δ+g+n)·k</text>`;
      sv += `</svg>`;
      host.querySelector('#solowSvg').innerHTML = sv;
      host.querySelector('#solowRead').innerHTML =
        readBadge('k*', fmt(kstar,2)) + readBadge('y*', fmt(ystar,3)) + readBadge('c* = (1−s)y*', fmt(cstar,3)) +
        readBadge('s_gold = α', fmt(alpha,2)) + readBadge('k_gold', fmt(kgold,2)) +
        `<div class="vnote2">${s<alpha? 's &lt; s_gold: dynamisch ineffizient – mehr Sparen erhöht langfristig auch den Konsum.' : (s>alpha? 's &gt; s_gold: Sparen ist zu hoch, c* ließe sich durch weniger Sparen erhöhen.' : 's = s_gold: Konsum ist maximiert (Goldene Regel).')}<br>Im SS: k, y pro Kopf wachsen mit g; Aggregate mit n+g.</div>`;
    };
    bindControls(host, st, upd); upd();
  }
});

/* ============================================================
   4) Gutenberg (Produktion)
   ============================================================ */
reg({ id:'gutenberg', sub:'produktion', title:'Gutenberg: Verbrauchsfunktion, d_opt und Niedrigstkostenfunktion', match:['Gutenberg'],
  blurb:'Sonnenuhr der Intensität d: k_v(d) = 8d²−64d+140 hat ihr Minimum bei d_opt = 4. Daraus entsteht die Niedrigstkostenfunktion K(x): erst linear (zeitliche Anpassung), ab x = d_opt·t_max = 32 kubisch (intensitätsmäßige Anpassung).',
  tex:'k_v(d)=8d^2-64d+140,\\quad d_{\\text{opt}}=4,\\qquad K(x)=\\begin{cases}12x, & x\\le 32\\\\ x\\cdot k_v(x/8), & x>32\\end{cases}',
  render(host){
    const st = {d:4};
    host.innerHTML = ctrlRow([{k:'d', l:'Intensität d (Leistung)', min:4, max:10, step:0.1, v:st.d}]) +
    `<div class="vrow"><div class="vsvgbox" id="gutA"></div><div class="vsvgbox" id="gutB"></div></div><div class="vreads" id="gutRead"></div>
    <div class="vnote">v₁(d)=d²−7d+20, v₂(d)=2d²−18d+30, q₁=4, q₂=2 → k_v(d)=8d²−64d+140; d_min=4, d_max=10, t_max=8 h/Tag. K(x) = 12x für x≤32, sonst x·k_v(x/8).</div>`;
    const upd = ()=>{
      const d = st.d, tmax=8;
      const kv = dd => 8*dd*dd - 64*dd + 140;
      const K = x => x<=32 ? 12*x : x*kv(x/8);
      const W=420,H=300,pad={l:52,r:14,t:14,b:36};
      const X=.1, X2=L(4,10,pad.l+6,W-pad.r), Y2=L(0,40,H-pad.b,pad.t);
      let a = svgOpen(W,H);
      a += axes(W,H,pad,X2,Y2,'Intensität d','k_v(d) (variable Stückkosten)',[4,5,6,7,8,9,10],[0,10,20,30,40]);
      a += `<path d="${path(kv,4,10,X2,Y2,80)}" fill="none" stroke="#f59e0b" stroke-width="2.6"/>`;
      a += `<circle cx="${X2(4)}" cy="${Y2(kv(4))}" r="5" fill="#2dd4a7"/><text x="${X2(4)+8}" y="${Y2(kv(4))-6}" class="vax">d_opt=4 · k_v=12</text>`;
      a += `<circle cx="${X2(d)}" cy="${Y2(kv(d))}" r="5" fill="#c084fc"/><line x1="${X2(d)}" y1="${H-pad.b}" x2="${X2(d)}" y2="${Y2(kv(d))}" stroke="#c084fc" stroke-dasharray="3 3"/>`;
      a += `<text x="${X2(d)}" y="${Y2(kv(d))-9}" class="vax" fill="#c084fc" text-anchor="middle">d=${fmt(d,1)}</text>`;
      a += `</svg>`;
      host.querySelector('#gutA').innerHTML = a;
      // K(x)
      const W2=420,H2=300,pad2={l:52,r:14,t:14,b:36};
      const X3=L(0,80,pad2.l,W2-pad2.r), Y3=L(0,800,H2-pad2.b,pad2.t);
      let b = svgOpen(W2,H2);
      b += axes(W2,H2,pad2,X3,Y3,'Output x pro Tag','Kosten K(x)',[0,20,32,60,80],[0,200,400,600,800]);
      b += `<path d="${path(K,0,80,X3,Y3,120)}" fill="none" stroke="#22d3ee" stroke-width="2.6"/>`;
      b += `<line x1="${X3(32)}" y1="${H2-pad2.b}" x2="${X3(32)}" y2="${pad2.t}" stroke="#94a3b8" stroke-dasharray="4 4"/>`;
      b += `<text x="${X3(32)+4}" y="${pad2.t+12}" class="vax">x=d_opt·t_max=32</text>`;
      const xc = Math.min(80, d*tmax);
      b += `<circle cx="${X3(xc)}" cy="${Y3(K(xc))}" r="5" fill="#c084fc"/>`;
      b += `</svg>`;
      host.querySelector('#gutB').innerHTML = b;
      host.querySelector('#gutRead').innerHTML =
        readBadge('k_v(d) aktuell', fmt(kv(d),2), '€/ME') + readBadge('x = d·t_max', fmt(d*tmax,1), 'ME/Tag') +
        readBadge('K bei x aktuell', fmt(K(d*tmax),0), '€') + readBadge('zeitlich optimal', 'd = 4 · x ≤ 32', '') +
        `<div class="vnote2">${d>4.05? 'd rechts von d_opt: intensitätsmäßige Anpassung ist teurer als nötig – die Niedrigstkostenfunktion knickt bei x = 32 in die kubische Kurve.' : 'd = d_opt: zeitliche Anpassung, K steigt linear mit 12 €/ME.'}</div>`;
    };
    bindControls(host, st, upd); upd();
  }
});

window.VIS = VIS;
window.VISU = {L, fmt, svgOpen, path, axes, ctrlRow, bindControls, readBadge};
})();
(function(){
const U = window.VISU, V = window.VIS;
const {L, fmt, svgOpen, path, axes, ctrlRow, bindControls, readBadge} = U;

/* ============================================================
   5) Kostenfunktion Typ A (Produktion)
   ============================================================ */
V.push({ id:'kostenA', sub:'produktion', title:'Kostenfunktion Typ A: 4 Phasen, Betriebsminimum, Betriebsoptimum', match:['Kostenfunktion vom Typ A'],
  blurb:'K(x)=x³/60 − x²/4 + 1,5x + K_f. Verschiebe die fixen Kosten und sieh, wie k (Stückkosten) wandert; die Phasengrenzen x=5 (Wendepunkt), x=7,5 (kv-Min) und x≈9 (k-Min) stehen fest.',
  tex:'K(x)=\\frac{x^3}{60}-\\frac{x^2}{4}+1{,}5x+K_f,\\quad K\'(x)=\\frac{x^2}{20}-\\frac{x}{2}+1{,}5,\\quad k_v=\\frac{x^2}{60}-\\frac{x}{4}+1{,}5,\\quad k=k_v+\\frac{K_f}{x}',
  render(host){
    const st = {Kf:4};
    host.innerHTML = ctrlRow([{k:'Kf', l:'fixe Kosten K_f', min:0, max:12, step:0.5, v:st.Kf}]) +
    `<div class="vrow"><div class="vsvgbox" id="kASvg"></div><div class="vreads" id="kARead"></div></div>
    <div class="vnote">Phasen: I degressiv steigend (bis K''=0, x=5) · II progressiv, K'&lt;kv (bis kv-Min, x=7,5) · III K'&lt;k (bis k-Min, x≈9,0) · IV K'&gt;k. K'=x²/20−x/2+1,5; kv=x²/60−x/4+1,5; k=kv+K_f/x.</div>`;
    const upd = ()=>{
      const Kf = st.Kf;
      const Kv = x => x*x*x/60 - x*x/4 + 1.5*x;
      const K = x => Kf + Kv(x);
      const Kp = x => x*x/20 - x/2 + 1.5;
      const kv = x => x*x/60 - x/4 + 1.5;
      const kk = x => kv(x) + Kf/x;
      // x_min of k via bisection on K' - k
      let lo=8.2, hi=16; for(let i=0;i<60;i++){ const m=(lo+hi)/2; (Kp(m) < kk(m)) ? lo=m : hi=m; }
      const xopt = (lo+hi)/2;
      const W=540,H=360,pad={l:52,r:16,t:16,b:38};
      const xmax=16, ymax=Math.max(12, Math.ceil(kk(4)*1.4));
      const X=L(0,xmax,pad.l,W-pad.r), Y=L(0,ymax,H-pad.b,pad.t);
      let s = svgOpen(W,H);
      // phase bands
      const bands=[[0,5,'#34d39918','I'],[5,7.5,'#f59e0b18','II'],[7.5,xopt,'#60a5fa18','III'],[xopt,xmax,'#f8717118','IV']];
      for(const [a,b,col,lab] of bands){ s+=`<rect x="${X(a)}" y="${pad.t}" width="${X(b)-X(a)}" height="${H-pad.b-pad.t}" fill="${col}"/>`; s+=`<text x="${(X(a)+X(b))/2}" y="${pad.t+14}" class="vax" text-anchor="middle">${lab}</text>`; }
      s += axes(W,H,pad,X,Y,'Output x','Kosten',[0,4,8,12,16],[0,2,4,6,8,10,12].filter(v=>v<=ymax));
      s += `<path d="${path(K,0.01,xmax,X,Y)}" fill="none" stroke="#e2e8f0" stroke-width="2.2"/>`;
      s += `<path d="${path(Kp,0.01,xmax,X,Y)}" fill="none" stroke="#f59e0b" stroke-width="2.6"/>`;
      s += `<path d="${path(kv,0.01,xmax,X,Y)}" fill="none" stroke="#60a5fa" stroke-width="2.6"/>`;
      s += `<path d="${path(kk,0.4,xmax,X,Y)}" fill="none" stroke="#c084fc" stroke-width="2.6"/>`;
      for(const [x,lab,col] of [[5,'K′ min','#94a3b8'],[7.5,'kv min','#94a3b8'],[xopt,'k min','#94a3b8']]){
        s += `<line x1="${X(x)}" y1="${H-pad.b}" x2="${X(x)}" y2="${pad.t}" stroke="${col}" stroke-dasharray="3 4"/>`;
      }
      s += `<text x="${W-pad.r-6}" y="${Y(K(xmax*0.75))-10}" class="vlab2" fill="#e2e8f0" text-anchor="end">K</text>`;
      s += `<text x="${X(xmax)-6}" y="${Y(Kp(xmax))+4}" class="vlab2" fill="#f59e0b" text-anchor="end">K′</text>`;
      s += `<text x="${X(xmax)-6}" y="${Y(kv(xmax))-8}" class="vlab2" fill="#60a5fa" text-anchor="end">kv</text>`;
      s += `<text x="${X(xmax)-6}" y="${Y(kk(xmax))+14}" class="vlab2" fill="#c084fc" text-anchor="end">k</text>`;
      s += `</svg>`;
      host.querySelector('#kASvg').innerHTML = s;
      host.querySelector('#kARead').innerHTML =
        readBadge('Wendepunkt (K″=0)', 'x = 5') + readBadge('kv-Minimum (K′=kv)', 'x = 7,5') +
        readBadge('k-Minimum (K′=k)', 'x ≈ '+fmt(xopt,2)) + readBadge('k beim Optimum', fmt(kk(xopt),2)) +
        `<div class="vnote2">${Kf>6? 'Hohe Fixkosten drücken k bei kleinen x – das Betriebsoptimum wandert nach rechts.':'K_f verändert nur k und K, nicht K′ und kv.'}</div>`;
    };
    bindControls(host, st, upd); upd();
  }
});

/* ============================================================
   6) Abschreibungen (Jahresabschluss)
   ============================================================ */
V.push({ id:'afA', sub:'jahresabschluss', title:'Abschreibungen: linear vs. geometrisch-degressiv', match:['Anlagevermögen'],
  blurb:'Anschaffungskosten, Nutzungsdauer und Restwert einstellen. Vergleich der jährlichen Abschreibung und des Buchwerts. Beispiel aus der Einheit: 80 T€, 4 Jahre, Rest 10 T€ → degressiver Satz 1−(10/80)^(1/4) = 40,54 %.',
  tex:'\\text{linear: } a_t=\\frac{AK-R}{n}\\qquad \\text{degressiv: } a_t=r\\cdot BW_{t-1},\\quad r=1-\\left(\\frac{R}{AK}\\right)^{1/n}',
  render(host){
    const st = {AK:80, n:4, R:10, method:'deg'};
    host.innerHTML = ctrlRow([
      {k:'AK', l:'Anschaffungskosten', min:20, max:100, step:5, v:st.AK, u:' T€'},
      {k:'n', l:'Nutzungsdauer n', min:2, max:10, step:1, v:st.n, u:' Jahre'},
      {k:'R', l:'Restwert', min:0, max:20, step:1, v:st.R, u:' T€'},
    ]) + `<div class="pick" style="margin-top:4px"><button data-m="lin" class="vbtn">linear</button><button data-m="deg" class="vbtn on">geometrisch-degressiv</button></div>
    <div class="vrow"><div class="vsvgbox" id="afaSvg"></div><div class="vreads" id="afARead"></div></div>
    <div class="vnote">Linear: a_t = (AK−R)/n. Degressiv: konstanter Satz r = 1 − (R/AK)^(1/n) auf den jeweiligen Buchwert (vereinfachtes Beispiel; § 253 Abs. 3 HGB verlangt Planmäßigkeit, die steuerliche 2,5-fache-linear-Regel gilt nicht im HGB).</div>`;
    const draw = ()=>{
      const {AK,n,R} = st;
      const lin = t => (AK-R)/n;
      const r = 1 - Math.pow(R/AK, 1/n);
      const dec = t => (AK - (AK-R)*(1-Math.pow(1-(R/AK), (t-1)/n))) ; // placeholder, replaced below
      // explicit sequences
      const A=[], BW=[];
      let book=AK;
      for(let t=1;t<=n;t++){
        let a;
        if(st.method==='lin') a=(AK-R)/n; else a = book * r;
        if(t===n) a = Math.max(0, book - R);
        book -= a; A.push(a); BW.push(Math.max(0,book));
      }
      const W=540,H=320,pad={l:52,r:16,t:16,b:38};
      const amax=Math.max(...A)*1.25, X=L(0,n,pad.l,W-pad.r), Y=L(0,amax,H-pad.b,pad.t);
      const bw=L(1,n,pad.l,W-pad.r), Yb=L(0,AK*1.1,H-pad.b,pad.t);
      let s = svgOpen(W,H);
      s += axes(W,H,pad,X,Y,'Jahr t','Abschreibung a_t (T€)', Array.from({length:n},(_,i)=>i+1), [0, .25,.5,.75,1].map(f=>+(amax*f).toFixed(0)));
      const bwid = Math.min(46, (W-pad.l-pad.r)/n*0.55);
      A.forEach((a,i)=>{
        const x = X(i+1), y = Y(a);
        s += `<rect x="${x-bwid/2}" y="${y}" width="${bwid}" height="${H-pad.b-y}" fill="${st.method==='lin'?'#22d3ee':'#c084fc'}" opacity=".75" rx="3"/>`;
        s += `<text x="${x}" y="${y-6}" class="vax" text-anchor="middle">${fmt(a,1)}</text>`;
      });
      // Buchwertlinie (eigene Skala)
      let dpath=''; BW.forEach((b,i)=>{ const x=X(i+1), y=Yb(b); dpath += (i? ' L':' M')+x.toFixed(1)+' '+y.toFixed(1); });
      s += `<path d="${dpath}" fill="none" stroke="#34d399" stroke-width="2.4" stroke-dasharray="5 3"/>`;
      s += `<text x="${X(n)-4}" y="${Yb(BW[n-1])-8}" class="vlab2" fill="#34d399" text-anchor="end">Buchwert (rechts)</text>`;
      s += `</svg>`;
      host.querySelector('#afaSvg').innerHTML = s;
      host.querySelector('#afARead').innerHTML =
        readBadge('Satz', st.method==='lin'? fmt((AK-R)/(n*AK)*100,1)+' %' : fmt(r*100,2)+' %', 'linear v. AK') +
        readBadge('a₁', fmt(A[0],2),'T€') + readBadge('Σ Abschreibungen', fmt(A.reduce((x,y)=>x+y,0),1),'T€') +
        readBadge('Buchwert Ende', fmt(BW[n-1],1),'T€') +
        `<div class="vnote2">${st.method==='deg'? 'Degressiv: hohe Abschreibung am Anfang (Vorsicht!) – der Satz r ist konstant, die Basis (Buchwert) sinkt.':'Linear: jedes Jahr derselbe Betrag – der Buchwert fällt als Gerade.'}</div>`;
    };
    host.querySelectorAll('.vbtn').forEach(b=>b.onclick=()=>{ st.method=b.dataset.m; host.querySelectorAll('.vbtn').forEach(x=>x.classList.toggle('on', x===b)); draw(); });
    bindControls(host, st, draw); draw();
  }
});

/* ============================================================
   7) Kapitalwert & IRR (InFi)
   ============================================================ */
V.push({ id:'npv', sub:'infi', title:'Kapitalwert, Diskontierung und interner Zinsfuß', match:['Kapitalwert','Interner Zinsfuß'],
  blurb:'Zahlungsreihe (−CF₀, dann konstante Einzahlung CF über n Jahre). Links die abgezinsten Cashflows, rechts die Kapitalwertkurve: wo sie die Nullachse schneidet, liegt der IZF.',
  tex:'KW(r)=-CF_0+CF\\cdot\\frac{1-(1+r)^{-n}}{r},\\qquad KW(IZF)=0 \\;\\Leftrightarrow\\; IZF=r',
  render(host){
    const st = {CF0:100, CF:25, n:6, r:0.10};
    host.innerHTML = ctrlRow([
      {k:'CF0', l:'Anschaffung −CF₀', min:40, max:200, step:5, v:st.CF0, u:' €'},
      {k:'CF', l:'Einzahlung CF p.a.', min:5, max:60, step:1, v:st.CF, u:' €'},
      {k:'n', l:'Laufzeit n', min:2, max:12, step:1, v:st.n, u:' J.'},
      {k:'r', l:'Diskontsatz r', min:0, max:0.4, step:0.01, v:st.r},
    ]) + `<div class="vrow"><div class="vsvgbox" id="npvA"></div><div class="vsvgbox" id="npvB"></div></div><div class="vreads" id="npvRead"></div>
    <div class="vnote">KW(r) = −CF₀ + CF·RBF(r,n), RBF = (1−(1+r)^(-n))/r. IZF: jenes r, bei dem KW = 0.</div>`;
    const upd = ()=>{
      const {CF0,CF,n,r} = st;
      const RBF = rr => rr===0 ? n : (1-Math.pow(1+rr,-n))/rr;
      const KW = rr => -CF0 + CF*RBF(rr);
      // IRR by bisection
      let irr = null;
      if(KW(0) > 0 && KW(0.6) < 0){ let lo=0, hi=0.6; for(let i=0;i<80;i++){ const m=(lo+hi)/2; (KW(m)>0)? lo=m: hi=m; } irr=(lo+hi)/2; }
      // Panel A: discounted CFs bars + cumulative
      const W=430,H=310,pad={l:52,r:14,t:14,b:38};
      const cf = t => t===0 ? -CF0 : CF/(Math.pow(1+r,t));
      const cum=[]; let acc=0; for(let t=0;t<=n;t++){ acc+=cf(t); cum.push(acc); }
      const vmin=Math.min(0, ...cum)*1.1, vmax=Math.max(0, CF0, ...cum)*1.1;
      const xs = t => pad.l + (t+0.5)/(n+1)*(W-pad.l-pad.r);
      const Y = L(vmin, vmax, H-pad.b, pad.t), zero = Y(0);
      let s = svgOpen(W,H);
      s += `<line x1="${pad.l}" y1="${zero}" x2="${W-pad.r}" y2="${zero}" stroke="#3a4460" stroke-width="1.5"/>`;
      s += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H-pad.b}" stroke="#3a4460" stroke-width="1.5"/>`;
      const bw = (W-pad.l-pad.r)/(n+1)*0.5;
      for(let t=0;t<=n;t++){ const v=cf(t), x=xs(t), y=Y(v);
        s += `<rect x="${x-bw/2}" y="${Math.min(y,zero)}" width="${bw}" height="${Math.abs(zero-y)}" fill="${v>=0?'#2dd4a7':'#fb7185'}" opacity=".8" rx="2"/>`;
        s += `<text x="${x}" y="${H-pad.b+16}" class="vax" text-anchor="middle">${t}</text>`; }
      let cp=''; cum.forEach((c,t)=>{ const x=xs(t), y=Y(c); cp += (t? ' L':' M')+x.toFixed(1)+' '+y.toFixed(1); });
      s += `<path d="${cp}" fill="none" stroke="#c084fc" stroke-width="2.2"/>`;
      s += `<text x="${W-pad.r-4}" y="${H-pad.b+16}" class="vax" text-anchor="end">Jahr t · Balken: CF/(1+r)^t · Linie: kumuliert = KW</text>`;
      s += `</svg>`;
      host.querySelector('#npvA').innerHTML = s;
      // Panel B: KW(r) curve
      const W2=430,H2=310,pad2={l:52,r:14,t:14,b:38};
      const rmax=0.4;
      const vals=[]; for(let i=0;i<=100;i++){ const rr=rmax*i/100; vals.push(KW(rr)); }
      const kmin=Math.min(0,...vals)*1.15, kmax=Math.max(0,...vals)*1.15;
      const X2=L(0,rmax,pad2.l,W2-pad2.r), Y2=L(kmin,kmax,H2-pad2.b,pad2.t);
      let s2 = svgOpen(W2,H2);
      s2 += `<line x1="${pad2.l}" y1="${Y2(0)}" x2="${W2-pad2.r}" y2="${Y2(0)}" stroke="#3a4460"/>`;
      s2 += `<line x1="${pad2.l}" y1="${pad2.t}" x2="${pad2.l}" y2="${H2-pad2.b}" stroke="#3a4460"/>`;
      s2 += `<path d="${path(KW,0,rmax,X2,Y2,100)}" fill="none" stroke="#7c9cff" stroke-width="2.6"/>`;
      s2 += `<circle cx="${X2(r)}" cy="${Y2(KW(r))}" r="5" fill="#2dd4a7"/>`;
      if(irr!==null){ s2 += `<circle cx="${X2(irr)}" cy="${Y2(0)}" r="5" fill="#fbbf24"/><line x1="${X2(irr)}" y1="${H2-pad2.b}" x2="${X2(irr)}" y2="${pad2.t}" stroke="#fbbf24" stroke-dasharray="4 3"/>`;
        s2 += `<text x="${X2(irr)+4}" y="${pad2.t+12}" class="vax" fill="#fbbf24">IZF ${fmt(irr*100,1)} %</text>`; }
      s2 += `<text x="${pad2.l+4}" y="${pad2.t+12}" class="vax">KW(r)</text>`;
      s2 += `<text x="${(pad2.l+W2-pad2.r)/2}" y="${H2-4}" class="vlab" text-anchor="middle">Diskontsatz r → (0 bis 40 %)</text>`;
      s2 += `<text x="${X2(0.02)}" y="${H2-pad2.b-4}" class="vax">0 %</text>`;
      s2 += `</svg>`;
      host.querySelector('#npvB').innerHTML = s2;
      host.querySelector('#npvRead').innerHTML =
        readBadge('KW bei r = '+(r*100).toFixed(0)+' %', fmt(KW(r),2), '€', KW(r)>=0?'good':'bad') +
        readBadge('RBF(r,n)', fmt(RBF(r),4)) + readBadge('IZF', irr===null? '—' : fmt(irr*100,2), '%') +
        readBadge('Entscheidung', KW(r)>=0? 'durchführen (KW>0)':'ablehnen (KW<0)') +
        `<div class="vnote2">${irr===null? 'Die Summe der Einzahlungen deckt die Anschaffung nicht – kein positiver IZF.' : 'Faustregel: KW>0 ⇔ r<IZF. Bei r genau '+fmt(irr*100,1)+' % ist der KW null.'}</div>`;
    };
    bindControls(host, st, upd); upd();
  }
});

/* ============================================================
   8) Normalverteilung: Ablehnungsbereich & p-Wert (Statistik)
   ============================================================ */
V.push({ id:'normal', sub:'statistik2', title:'Normalverteilung: kritische Werte, Ablehnungsbereich, p-Wert', match:['Signifikanztest','Testgrundlagen','Konfidenzintervalle'],
  blurb:'Wähle α und Seitigkeit: die Grafik zeigt den Ablehnungsbereich und den kritischen Wert z_c. Mit dem Regler „beobachtetes Z“ siehst du, wo deine Teststatistik liegt und wie groß der p-Wert ist.',
  tex:'z_c=\\Phi^{-1}\\!\\left(1-\\frac{\\alpha}{2}\\right)\\ \\text{(zweiseitig)},\\qquad p=2\\left(1-\\Phi(|z_{\\text{obs}}|)\\right)',
  render(host){
    const st = {alpha:0.05, tails:'two', zobs:1.2};
    const cdf = x => 0.5*(1+erf(x/Math.SQRT2));
    function erf(x){ const s=Math.sign(x); x=Math.abs(x); const t=1/(1+0.3275911*x); const y=1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x); return s*y; }
    function ppf(p){ // Acklam
      const a=[-3.969683028665376e+01,2.209460984245205e+02,-2.759285104469687e+02,1.383577518672690e+02,-3.066479806614716e+01,2.506628277459239e+00];
      const b=[-5.447609879822406e+01,1.615858368580409e+02,-1.556989798598866e+02,6.680131188771972e+01,-1.328068155288572e+01];
      const c=[-7.784894002430293e-03,-3.223964580411365e-01,-2.400758277161838e+00,-2.549732539343734e+00,4.374664141464968e+00,2.938163982698783e+00];
      const d=[7.784695709041462e-03,3.224671290700398e-01,2.445134137142996e+00,3.754408661907416e+00];
      const pl=0.02425, ph=1-pl; let q,r;
      if(p<pl){ q=Math.sqrt(-2*Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
      if(p<=ph){ q=p-0.5; r=q*q; return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1); }
      q=Math.sqrt(-2*Math.log(1-p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
    }
    host.innerHTML = ctrlRow([
      {k:'alpha', l:'Signifikanzniveau α', min:0.01, max:0.10, step:0.01, v:st.alpha},
      {k:'zobs', l:'beobachtetes Z (Teststatistik)', min:-4, max:4, step:0.05, v:st.zobs},
    ]) + `<div class="pick" style="margin-top:4px"><button class="vbtn on" data-t="two">zweiseitig</button><button class="vbtn" data-t="right">rechtsseitig (H₁: µ&gt;µ₀)</button></div>
    <div class="vrow"><div class="vsvgbox" id="normSvg"></div><div class="vreads" id="normRead"></div></div>
    <div class="vnote">Standardnormal N(0,1): Dichte φ(z). Kritischer Wert: z_c = Φ⁻¹(1−α/2) (zweiseitig) bzw. Φ⁻¹(1−α) (rechtsseitig). p-Wert = Fläche hinter |Z| (zweiseitig: 2·(1−Φ(|z|))).</div>`;
    const upd = ()=>{
      const alpha = st.alpha, tails = st.tails;
      const zc = tails==='two' ? ppf(1-alpha/2) : ppf(1-alpha);
      const z = st.zobs;
      const p = tails==='two' ? 2*(1-cdf(Math.abs(z))) : 1-cdf(z);
      const W=560,H=340,pad={l:40,r:16,t:16,b:38};
      const zlo=-4, zhi=4, X=L(zlo,zhi,pad.l,W-pad.r), Y=L(0,0.45,H-pad.b,pad.t);
      const phi = x => Math.exp(-x*x/2)/Math.sqrt(2*Math.PI);
      let s = svgOpen(W,H);
      s += axes(W,H,pad,X,Y,'z','Dichte φ(z)',[-4,-2,0,2,4],[0,0.1,0.2,0.3,0.4]);
      // fill regions
      let region='';
      if(tails==='two'){
        for(let i=0;i<=220;i++){ const x1=zlo+(zhi-zlo)*i/220; const x2=zlo+(zhi-zlo)*(i+1)/220; if(Math.abs((x1+x2)/2)>=zc){ region += `M${X(x1).toFixed(1)} ${H-pad.b} L${X(x1).toFixed(1)} ${Y(phi(x1)).toFixed(1)} L${X(x2).toFixed(1)} ${Y(phi(x2)).toFixed(1)} L${X(x2).toFixed(1)} ${H-pad.b} Z `; } }
      } else {
        for(let i=0;i<=220;i++){ const x1=zlo+(zhi-zlo)*i/220; const x2=zlo+(zhi-zlo)*(i+1)/220; if((x1+x2)/2>=zc){ region += `M${X(x1).toFixed(1)} ${H-pad.b} L${X(x1).toFixed(1)} ${Y(phi(x1)).toFixed(1)} L${X(x2).toFixed(1)} ${Y(phi(x2)).toFixed(1)} L${X(x2).toFixed(1)} ${H-pad.b} Z `; } }
      }
      s += `<path d="${region}" fill="#fb7185" opacity=".38"/>`;
      // p-value region (green hatch) if z beyond zc
      const reject = tails==='two' ? Math.abs(z)>=zc : z>=zc;
      let pfill='';
      const lo = reject? Math.max(zlo, tails==='two'? zc : zc) : null;
      if(reject){
        if(tails==='two'){
          for(let i=0;i<=220;i++){ const x1=Math.abs(zlo)+(zhi-Math.abs(zlo))*0+0; }
        }
      }
      // p-value shading: area more extreme than observed
      let parea='';
      const start = tails==='two' ? Math.abs(z) : z;
      for(let i=0;i<=260;i++){
        const a=-4+(8)*i/260, b=-4+(8)*(i+1)/260, mid=(a+b)/2;
        let inside=false;
        if(tails==='two') inside = Math.abs(mid)>=start; else inside = mid>=start;
        if(inside && mid>=-4 && mid<=4) parea += `M${X(a).toFixed(1)} ${H-pad.b} L${X(a).toFixed(1)} ${Y(phi(a)).toFixed(1)} L${X(b).toFixed(1)} ${Y(phi(b)).toFixed(1)} L${X(b).toFixed(1)} ${H-pad.b} Z `;
      }
      s += `<path d="${parea}" fill="#2dd4a7" opacity=".35"/>`;
      s += `<path d="${path(phi,zlo,zhi,X,Y,240)}" fill="none" stroke="#e2e8f0" stroke-width="2.4"/>`;
      // critical lines
      if(tails==='two'){ s += `<line x1="${X(-zc)}" y1="${H-pad.b}" x2="${X(-zc)}" y2="${pad.t}" stroke="#fb7185" stroke-dasharray="4 3"/><line x1="${X(zc)}" y1="${H-pad.b}" x2="${X(zc)}" y2="${pad.t}" stroke="#fb7185" stroke-dasharray="4 3"/>`;
        s += `<text x="${X(zc)+4}" y="${pad.t+12}" class="vax">z_c=${fmt(zc,2)}</text><text x="${X(-zc)-4}" y="${pad.t+12}" class="vax" text-anchor="end">−z_c</text>`; }
      else { s += `<line x1="${X(zc)}" y1="${H-pad.b}" x2="${X(zc)}" y2="${pad.t}" stroke="#fb7185" stroke-dasharray="4 3"/><text x="${X(zc)+4}" y="${pad.t+12}" class="vax">z_c=${fmt(zc,2)}</text>`; }
      // observed z
      s += `<line x1="${X(z)}" y1="${H-pad.b}" x2="${X(z)}" y2="${Y(phi(z))}" stroke="#7c9cff" stroke-width="2.4"/><circle cx="${X(z)}" cy="${Y(phi(z))}" r="4" fill="#7c9cff"/>`;
      s += `<text x="${X(z)}" y="${Y(phi(z))-10}" class="vlab2" fill="#7c9cff" text-anchor="middle">Z_beob=${fmt(z,2)}</text>`;
      s += `</svg>`;
      host.querySelector('#normSvg').innerHTML = s;
      host.querySelector('#normRead').innerHTML =
        readBadge('kritischer Wert z_c', fmt(zc,3)) + readBadge('Ablehnungsbereich', tails==='two'? '|Z| ≥ '+fmt(zc,3) : 'Z ≥ '+fmt(zc,3)) +
        readBadge('p-Wert', p<0.0001? '<0,0001' : fmt(p,4)) + readBadge('Entscheidung', reject? 'H₀ ablehnen (p<α)':'H₀ nicht ablehnen', '', reject?'bad':'good') +
        `<div class="vnote2">Merke: p-Wert ist die Fläche „noch extremer als beobachtet“ – nicht die Fläche hinter z_c. Vergleiche p mit α, nicht Z mit z_c (beides äquivalent).</div>`;
    };
    host.querySelectorAll('.vbtn').forEach(b=>b.onclick=()=>{ st.tails=b.dataset.t; host.querySelectorAll('.vbtn').forEach(x=>x.classList.toggle('on', x===b)); upd(); });
    bindControls(host, st, upd, {alpha:v=>v.toFixed(2), zobs:v=>v.toFixed(2)}); upd();
  }
});

})();
(function(){
const U = window.VISU, V = window.VIS;
const {L, fmt, svgOpen, path, axes, ctrlRow, bindControls, readBadge} = U;

/* ============================================================
   9) Konfidenzintervalle: 100 Stichproben (Statistik)
   ============================================================ */
V.push({ id:'ki', sub:'statistik2', title:'Konfidenzintervalle: 100 Stichproben, wie viele fangen µ?', match:['Konfidenzintervalle'],
  blurb:'Jede Linie ist ein 95%-Konfidenzintervall aus einer eigenen Stichprobe. Die wahre Lage µ ist die senkrechte Linie. Erwartung: ~95 von 100 Intervallen überdecken µ – die Länge hängt von σ, n und dem Niveau ab.',
  tex:'KI=\\bar x \\pm z_{1-\\alpha/2}\\cdot\\frac{\\sigma}{\\sqrt{n}},\\qquad \\text{Breite}=2z\\frac{\\sigma}{\\sqrt n}',
  render(host){
    const st = {n:25, conf:0.95, sigma:10};
    const MU = 50;
    function erf(x){ const s=Math.sign(x); x=Math.abs(x); const t=1/(1+0.3275911*x); const y=1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x); return s*y; }
    const ppf = p => { let lo=-6, hi=6; for(let i=0;i<80;i++){ const m=(lo+hi)/2; (0.5*(1+erf(m/Math.SQRT2))<p)? lo=m: hi=m; } return (lo+hi)/2; };
    let seed = 12345; const rnd = ()=>{ seed = (seed*1103515245 + 12345) & 0x7fffffff; return (seed+1)/(0x7fffffff+2); };
    const randn = ()=>{ const u=rnd()||0.5, v=rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
    host.innerHTML = ctrlRow([
      {k:'n', l:'Stichprobenumfang n', min:5, max:100, step:5, v:st.n},
      {k:'sigma', l:'Standardabw. σ', min:2, max:25, step:1, v:st.sigma},
    ]) + `<div class="pick" style="margin-top:4px"><button class="vbtn" data-c="0.90">90 %</button><button class="vbtn on" data-c="0.95">95 %</button><button class="vbtn" data-c="0.99">99 %</button></div>
    <div class="vrow"><div class="vsvgbox" id="kiSvg"></div><div class="vreads" id="kiRead"></div></div>
    <div class="row"><button class="btn small" id="kiNew">🎲 100 neue Stichproben ziehen</button></div>
    <div class="vnote">KI = x̄ ± z·σ/√n. Wahre Lage µ = 50 (fix). Breite des Intervalls: 2·z·σ/√n.</div>
    <div class="vnote" id="kiOne"></div>`;
    const conf = ()=>st.conf;
    const draw = ()=>{
      const z = ppf(1-(1-st.conf)/2), se = st.sigma/Math.sqrt(st.n);
      const W=640,H=430,pad={l:44,r:14,t:14,b:34};
      const loX=MU-4.4*se, hiX=MU+4.4*se, X=L(loX,hiX,pad.l,W-pad.r);
      let covered=0; const rows=[];
      for(let i=0;i<100;i++){ const mean=MU+se*randn(); const a=mean-z*se, b=mean+z*se; const c=(a<=MU && MU<=b); if(c) covered++; rows.push({mean,a,b,c}); }
      let s = svgOpen(W,H);
      s += `<line x1="${X(MU)}" y1="${pad.t}" x2="${X(MU)}" y2="${H-pad.b}" stroke="#fbbf24" stroke-width="2"/>`;
      s += `<text x="${X(MU)+4}" y="${pad.t+12}" class="vax" fill="#fbbf24">µ = ${MU}</text>`;
      rows.forEach((r,i)=>{
        const y = pad.t + 8 + i*(H-pad.t-pad.b-16)/100;
        s += `<line x1="${X(r.a)}" y1="${y}" x2="${X(r.b)}" y2="${y}" stroke="${r.c?'#2dd4a7':'#fb7185'}" stroke-width="2.2" opacity="${r.c?0.85:1}"/>`;
        if(!r.c) s += `<circle cx="${X(r.mean)}" cy="${y}" r="2.6" fill="#fb7185"/>`;
      });
      s += `<text x="${(pad.l+W-pad.r)/2}" y="${H-4}" class="vlab" text-anchor="middle">Stichprobenmittel x̄ (jede Linie ein KI)</text>`;
      s += `</svg>`;
      host.querySelector('#kiSvg').innerHTML = s;
      host.querySelector('#kiRead').innerHTML =
        readBadge('überdecken µ', covered+' / 100') + readBadge('z (Niveau '+(st.conf*100)+' %)', fmt(z,3)) +
        readBadge('Standardfehler σ/√n', fmt(se,2)) + readBadge('± Halbbreite', '± '+fmt(z*se,2)) +
        `<div class="vnote2">${Math.abs(covered-100*st.conf)<=3? 'Passt zur Theorie: etwa '+(st.conf*100).toFixed(0)+' von 100 Intervallen enthalten µ.' : 'Abweichung vom Erwartungswert ('+(st.conf*100).toFixed(0)+') – bei 100 Stichproben normal, nochmal ziehen!'} Fehlende Intervalle sind <b>rot</b>.</div>`;
      const ex = rows[0];
      host.querySelector('#kiOne').innerHTML = `Beispiel aus der Runde: x̄ = ${fmt(ex.mean,2)}, KI = [${fmt(ex.a,2)}; ${fmt(ex.b,2)}] ${ex.c?'enthält µ ✓':'enthält µ nicht ✗'} (Breite ${fmt(ex.b-ex.a,2)} = 2·${fmt(z,3)}·${fmt(se,2)}).`;
    };
    host.querySelectorAll('.vbtn').forEach(b=>b.onclick=()=>{ st.conf=parseFloat(b.dataset.c); host.querySelectorAll('.vbtn').forEach(x=>x.classList.toggle('on', x===b)); draw(); });
    host.querySelector('#kiNew').onclick = ()=>{ seed = Date.now() & 0x7fffffff; draw(); };
    bindControls(host, st, draw); draw();
  }
});

/* ============================================================
   10) Anspruchsprüfung (Privatrecht) — Flussdiagramm
   ============================================================ */
V.push({ id:'agl', sub:'privatrecht', title:'Anspruchsprüfung: der 4-Schritt-Aufbau', match:['Falllösungstechnik'],
  blurb:'Klick die Schritte an: vom AGL-Satz über Tatbestandsmerkmale und Untergangsgründe zur Rechtsfolge – mit Beispielsätzen für § 433 I 1 BGB.',
  tex:'',
  render(host){
    const steps = [
      {k:'1', t:'Anspruchsgrundlage', short:'Wer will was von wem woraus?',
       body:'Obersatz: „X könnte gegen Y einen Anspruch auf … aus § … haben." AGL nennen und den Tatbestand als Obersatz formulieren. Spezialität beachten: bei Mängeln § 437 vor § 280. Typische AGL: § 433 I/II, § 280 I, § 823 I, § 985, § 812 I 1 Alt. 1.',
       ex:'Beispiel: „K könnte gegen V einen Anspruch auf Übereignung und Übergabe der Sache aus § 433 I 1 BGB haben."'},
      {k:'2', t:'Anspruch entstanden?', short:'Tatbestandsmerkmale prüfen',
       body:'Jedes Tatbestandsmerkmal einzeln: hinschreiben, definieren (Hilfsnorm!), subsumieren. Bei § 433 I 1: wirksamer Kaufvertrag = zwei übereinstimmende Willenserklärungen (§§ 145 ff.), Geschäftsfähigkeit (§§ 104 ff.), ggf. Form (§ 311b), kein Dissens (§ 154), wirksame Anfechtung ausgeschlossen.',
       ex:'Beispiel: „V gibt Angebot ab (§ 145), K nimmt an (§ 147). Beide sind geschäftsfähig; der Kaufvertrag ist wirksam."'},
      {k:'3', t:'Untergegangen?', short:'Erlöschen, Einreden, Verjährung',
       body:'Prüfen, ob der Anspruch erloschen ist: Erfüllung § 362 I, Rücktritt/Widerruf, Anfechtung § 142 I (rückwirkend nichtig), Aufrechnung § 387, Unmöglichkeit §§ 275, 326; außerdem Einreden: Verjährung §§ 195, 199 (3 Jahre, Jahresende; § 214 I: nur auf Einrede), § 320.',
       ex:'Beispiel: „Eine Anfechtung nach § 123 I liegt nicht vor – der Vertrag bleibt wirksam. Verjährung: Verkauf 2026, also nicht verjährt."'},
      {k:'4', t:'Rechtsfolge', short:'Ergebnis aussprechen',
       body:'Ergebnis in einem Satz aussprechen und beantworten, was gefragt war: Anspruch auf Übereignung/Übergabe, Schadensersatz statt der Leistung (§ 280 I, III, 283), Nacherfüllung (§ 439), Schadensersatz neben der Leistung (§ 280 I). Bei mehreren Ergebnissen: „…, es sei denn …"',
       ex:'Beispiel: „K hat gegen V einen Anspruch auf Übereignung und Übergabe der Sache aus § 433 I 1 BGB."'}
    ];
    host.innerHTML = `<div class="flow" id="flow"></div><div class="panel" id="flowBody" style="margin-top:12px"></div>
      <div class="vnote">Gutachtenstil: Obersatz (AGL) → Definition → Subsumtion → Ergebnis. Nur die Hilfsnormen prüfen, die du für die Subsumtion wirklich brauchst.</div>`;
    const flow = host.querySelector('#flow');
    steps.forEach((s,i)=>{
      const d = el(`<div class="fstep" data-i="${i}"><div class="fnum">${s.k}</div><div><b>${s.t}</b><div class="small">${s.short}</div></div></div>`);
      flow.appendChild(d);
      if(i<steps.length-1) flow.appendChild(el(`<div class="farrow">→</div>`));
    });
    const show = i=>{
      host.querySelectorAll('.fstep').forEach((f,j)=>f.classList.toggle('act', j===i));
      host.querySelector('#flowBody').innerHTML = `<div style="font-weight:750;margin-bottom:6px">${steps[i].t}</div><div class="md">${steps[i].body}</div><div class="fb ai" style="margin-top:10px">${steps[i].ex}</div>`;
    };
    host.querySelectorAll('.fstep').forEach(f=>f.onclick=()=>show(parseInt(f.dataset.i,10)));
    show(0);
  }
});

/* ============================================================
   11) Prozessketten (GBAS)
   ============================================================ */
V.push({ id:'p2p', sub:'gbas', title:'Belegflüsse: Procure-to-Pay und Order-to-Cash', match:['MM','SD'],
  blurb:'Vom Bedarf bis zur Zahlung: klick die Belegkette durch und sieh Beleg, Transaktion/Wirkung und Buchung an jedem Schritt.',
  tex:'',
  render(host){
    const CH = {
      mm: {name:'MM – Procure-to-Pay (Einkauf)', steps:[
        ['Bedarf anzeigen','Bestellanforderung (BANF), Material CHLK1###, 200 Stück à 32,00','Kein FI-Beleg – nur interner Bedarf'],
        ['Lieferanten anfragen','Lieferantenanfrage an Mid-West Supply, Spy Gear, Dallas Bike Basics','Anfrage ist kein Vertrag'],
        ['Angebote bewerten','Angebote 32,00 / 35,00 / 36,50 USD vergleichen','Zuschlag Mid-West Supply (niedrigster Nettowert)'],
        ['Bestellen','Normalbestellung (NB) mit Bezug zur Anfrage, 2 Positionen à 100','Bestellung = Anweisung an den Lieferanten'],
        ['Wareneingang','WE zur Bestellung, Werk Miami, Lagerort TG00, Bestandsart Qualitätsprüfung','Bestand im Q-Prüfbestand; MM-Beleg mit Bestellbezug'],
        ['Bestand freigeben','Einzelmaterial, werksinterne Umbuchung 100 Stück','Qualitätsprüfbestand → frei verfügbar'],
        ['Rechnung prüfen/buchen','Lieferantenrechnung 3.200,00 USD, Referenz Bestellung','Soll 9100000 Wareneingang / Haben 3300000 Kreditor'],
        ['2. Teillieferung + Rechnung','WE 200 Stück, Rechnung 3.200,00 USD','wie Schritt 5–7, Bestand danach 200 Stück frei'],
        ['Zahlen','Ausgangszahlung, Belegart KZ, 6.400,00 USD','Soll 3300000 Kreditor / Haben 1810000 Bank, Saldo 0']
      ]},
      sd: {name:'SD – Order-to-Cash (Verkauf)', steps:[
        ['Kunde anlegen','Geschäftspartner The Bike Zone: Debitor FLCU00 (Konto 1200000), Kunde FLCU01','Stammdaten, keine Buchung'],
        ['Anfrage','Kundenanfrage 5 Deluxe + 2 Profi Touring = 21.400,00 USD','keine Buchung'],
        ['Angebot','50 USD Rabatt je Deluxe + 5 % Gesamtrabatt','20.092,50 USD; keine Buchung'],
        ['Auftrag','Kundenauftrag Art TA (Terminauftrag) mit Bezug zum Angebot','Verfügbarkeitsprüfung, keine Buchung'],
        ['Lieferung','Auslieferung anlegen, kommissionieren, Warenausgang buchen (WA)','Bestand sinkt'],
        ['Rechnung','Fakturen aus Auslieferungsbeleg anlegen, dann: Fakturen verwalten → Buchen','Forderung gegen Debitor entsteht'],
        ['Zahlung','Eingangszahlung, Belegart DZ, Bank 1810000, 20.092,50 USD','Soll Bank / Haben Forderungen aus LuL, Saldo 0']
      ]}
    };
    let cur='mm', idx=0;
    host.innerHTML = `<div class="pick" id="p2pTab"><button class="vbtn on" data-c="mm">MM · Einkauf</button><button class="vbtn" data-c="sd">SD · Verkauf</button></div>
      <div class="chain" id="chain"></div><div class="panel" id="p2pBody" style="margin-top:10px"></div>
      <div class="vnote">Global Bike: Buchungskreis US00, Kontenplan GL00, Kostenrechnungskreis NA00, eigene Nummer ###. Details im Kompaktblatt „Prozessketten".</div>`;
    const drawChain = ()=>{
      const ch = CH[cur], chain = host.querySelector('#chain');
      chain.innerHTML = ch.steps.map((s,i)=>`<div class="cstep ${i===idx?'act':''} ${i<idx?'past':''}" data-i="${i}"><span>${i+1}</span>${esc(s[0])}</div>`).join('');
      chain.querySelectorAll('.cstep').forEach(c=>c.onclick=()=>{ idx=parseInt(c.dataset.i,10); drawChain(); });
      const s = ch.steps[idx];
      host.querySelector('#p2pBody').innerHTML = `<div class="small" style="color:${byId['gbas']?byId['gbas'].color:'#f87171'}">${esc(ch.name)} · Schritt ${idx+1}/${ch.steps.length}</div>
        <div style="font-weight:750;font-size:17px;margin:4px 0 6px">${esc(s[0])}</div>
        <div class="md"><p><b>Beleg / Vorgang:</b> ${esc(s[1])}</p><p><b>Wirkung / Buchung:</b> ${esc(s[2])}</p></div>`;
    };
    host.querySelectorAll('.vbtn').forEach(b=>b.onclick=()=>{ cur=b.dataset.c; idx=0; host.querySelectorAll('.vbtn').forEach(x=>x.classList.toggle('on', x===b)); drawChain(); });
    drawChain();
  }
});

/* ============================================================
   Konzeptkarte (Mindmap) für jede Einheit
   ============================================================ */
function wrapLabel(s, max){
  s = String(s);
  if(s.length <= max) return [s];
  const words = s.split(' '); const lines=[]; let cur='';
  for(const w of words){ if((cur+' '+w).trim().length > max && cur){ lines.push(cur.trim()); cur=w; } else cur += ' '+w; }
  if(cur.trim()) lines.push(cur.trim());
  return lines.slice(0,3);
}
window.drawConceptMap = function(host, unit){
  const nug = unit.nuggets || [];
  const W=720, H=440, cx=360, cy=220, rx=250, ry=160;
  host.innerHTML = `<div class="cmapwrap"><div id="cmapSvg"></div><div class="cmapInfo" id="cmapInfo">Klick einen Begriff für den Merksatz.</div></div>`;
  const pos = nug.map((n,i)=>{
    const ang = -Math.PI/2 + i*(2*Math.PI/nug.length);
    return {x: cx + rx*Math.cos(ang), y: cy + ry*Math.sin(ang)};
  });
  let s = svgOpen(W,H);
  pos.forEach(p=>{ s += `<line x1="${cx}" y1="${cy}" x2="${p.x}" y2="${p.y}" stroke="#33405c" stroke-width="1.6"/>`; });
  // center
  const ctext = wrapLabel(unit.title, 22);
  const cw = 200, chh = 26 + ctext.length*18;
  s += `<rect x="${cx-cw/2}" y="${cy-chh/2}" width="${cw}" height="${chh}" rx="14" fill="#1a2340" stroke="#5b7cfa" stroke-width="2"/>`;
  ctext.forEach((l,i)=>{ s += `<text x="${cx}" y="${cy - chh/2 + 20 + i*18}" text-anchor="middle" class="cmtext" fill="#dbe4ff">${esc(l)}</text>`; });
  nug.forEach((n,i)=>{
    const p = pos[i]; const lines = wrapLabel(n[0], 26);
    const w = Math.max(120, Math.max(...lines.map(l=>l.length))*7.2+22), h = 16+lines.length*16;
    s += `<g class="cmnode" data-i="${i}" style="cursor:pointer"><rect x="${p.x-w/2}" y="${p.y-h/2}" width="${w}" height="${h}" rx="10" fill="#131c2e" stroke="#33405c" stroke-width="1.5"/>`;
    lines.forEach((l,j)=>{ s += `<text x="${p.x}" y="${p.y - h/2 + 18 + j*16}" text-anchor="middle" class="cmtext">${esc(l)}</text>`; });
    s += `</g>`;
  });
  s += `</svg>`;
  host.querySelector('#cmapSvg').innerHTML = s;
  host.querySelectorAll('.cmnode').forEach(g=>g.onclick=()=>{
    const i = parseInt(g.dataset.i,10);
    host.querySelectorAll('.cmnode rect').forEach(r=>{ r.setAttribute('fill','#131c2e'); r.setAttribute('stroke','#33405c'); });
    g.querySelector('rect').setAttribute('fill','#1f2f55'); g.querySelector('rect').setAttribute('stroke','#fbbf24');
    host.querySelector('#cmapInfo').innerHTML = `<b>${esc(nug[i][0])}</b><div class="md">${typeof rich==='function'? rich(nug[i][1]) : esc(nug[i][1])}</div>`;
    typeset(host.querySelector('#cmapInfo'));
  });
  typeset(host.querySelector('#cmapSvg'));
};

})();
(function(){
const U = window.VISU, V = window.VIS;
const {L, fmt, svgOpen, ctrlRow, bindControls, readBadge} = U;

/* ============================================================
   12) Kruskal / Prim – Minimalgerüst Schritt für Schritt (Logistik)
   ============================================================ */
V.push({ id:'kruskal', sub:'logistik', tex:'\\text{Kruskal: Kanten aufsteigend sortieren, aufnehmen wenn kein Kreis entsteht (n-1 Kanten). Ergebnis Aufgabe 6: }\\; W=1+2+2+4+4=13', title:'Kruskal & Prim: Minimalgerüst Schritt für Schritt', match:['Minimalgerüste'],
  blurb:'Tutorium Aufgabe 6, exakt nachvollzogen: 6 Knoten, 10 Kanten. Klick dich mit „nächste Kante“ durch den Algorithmus – aufgenommen (grün), verworfen (rot), aktuell (gelb). Summe am Ende: 13.',
  render(host){
    const NODES = {1:[70,50],2:[240,40],3:[160,140],4:[70,240],5:[240,230],6:[330,140]};
    const EDGES = [[3,4,1],[4,5,2],[1,6,2],[3,5,3],[2,3,4],[4,6,4],[1,3,5],[1,2,6],[1,4,6],[5,6,7]];
    const sorted = [...EDGES].sort((a,b)=>a[2]-b[2] || a[0]-b[0]);
    // precompute decisions with union-find
    let parent = {}; for(const n in NODES) parent[n]=n;
    const find = x => parent[x]===x ? x : (parent[x]=find(parent[x]));
    const decisions = [];
    let sum = 0, taken = 0;
    for(const [u,v,w] of sorted){
      const ru=find(u), rv=find(v);
      if(ru!==rv && taken < Object.keys(NODES).length-1){ parent[ru]=rv; taken++; sum+=w; decisions.push({u,v,w,take:true,sum,taken}); }
      else decisions.push({u,v,w,take:false,sum,taken});
      if(taken === Object.keys(NODES).length-1 && decisions.length===sorted.indexOf(sorted.find(e=>e[0]===u&&e[1]===v&&e[2]===w))+1){ /* keep going for marking rejects */ }
    }
    // mark remaining edges as 'stop' once complete
    let completeAt = decisions.findIndex(d=>d.taken && d.taken===Object.keys(NODES).length-1);
    if(completeAt < 0) completeAt = decisions.length-1;
    const st = {step: 0};
    host.innerHTML = `<div class="row" style="margin-bottom:8px">
        <button class="btn small" id="kPrev">◀ zurück</button>
        <button class="btn small primary" id="kNext">nächste Kante ▶</button>
        <button class="btn small" id="kReset">↺ neu</button>
        <span class="small" id="kStatus" style="margin-left:auto"></span></div>
      <div class="vrow"><div class="vsvgbox" id="kSvg"></div>
        <div class="vreads" id="kRead"></div></div>
      <div class="vnote">Kanten sortiert: ${sorted.map(e=>`[${e[0]},${e[1]}]=${e[2]}`).join(', ')}. Bei Kruskal startet jeder Knoten als eigene Komponente; eine Kante wird verworfen, wenn beide Enden schon verbunden sind (Kreis). Prim (Start W={3}) findet dasselbe Gewicht über Knoten statt Kanten.</div>`;
    const draw = ()=>{
      const upto = st.step; // number of processed edges
      const done = upto >= completeAt+1;
      const processed = decisions.slice(0, upto);
      const chosen = processed.filter(d=>d.take);
      const cur = upto>0 ? decisions[upto-1] : null;
      const W=560,H=300;
      let s = svgOpen(W,H);
      // draw edges
      decisions.forEach((d,i)=>{
        const [x1,y1]=NODES[d.u], [x2,y2]=NODES[d.v];
        let col='#3a4763', w=2, dash='';
        if(i < upto){ col = d.take ? '#2dd4a7' : '#fb7185'; w = d.take?4:2; dash = d.take? '' : '5 4'; }
        if(i === upto-1) { col = '#fbbf24'; w = 5; }
        s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round"/>`;
        const mx=(x1+x2)/2, my=(y1+y2)/2;
        s += `<rect x="${mx-11}" y="${my-10}" width="22" height="16" rx="4" fill="#0b1020" opacity=".9"/><text x="${mx}" y="${my+2}" text-anchor="middle" class="cmtext" fill="${i<upto?(d.take?'#6ee7b7':'#fda4af'):'#9aa7c0'}">${d.w}</text>`;
        if(i<upto && !d.take) s += `<text x="${mx+13}" y="${my-2}" class="cmtext" fill="#fb7185">✗</text>`;
      });
      // draw nodes
      for(const n in NODES){
        const [x,y]=NODES[n];
        s += `<circle cx="${x}" cy="${y}" r="16" fill="#1a2340" stroke="#5b7cfa" stroke-width="2"/><text x="${x}" y="${y+5}" text-anchor="middle" class="cmtext" fill="#dbe4ff" style="font-size:14px;font-weight:700">${n}</text>`;
      }
      host.querySelector('#kSvg').innerHTML = s + '</svg>';
      const last = processed[processed.length-1];
      let msg = upto===0 ? 'Noch keine Kante geprüft. Start: k=1.' :
        `k=${upto}: [${last.u},${last.v}]=${last.w} → ${last.take? 'aufnehmen ✓' : 'verwerfen ✗ (Kreis)'}`;
      host.querySelector('#kStatus').textContent = msg;
      host.querySelector('#kRead').innerHTML =
        readBadge('aufgenommene Kanten', chosen.length+' / 5') + readBadge('Summe', last? last.sum : 0) +
        readBadge('Status', done? 'Minimalgerüst fertig ✓' : 'läuft…', '', done?'good':'') +
        (done? `<div class="vnote2">Ergebnis: Kanten ${chosen.map(d=>`[${d.u},${d.v}]`).join(', ')} – Summe ${chosen.reduce((a,d)=>a+d.w,0)}. Merke: 5 Kanten bei 6 Knoten, nie ein Kreis.</div>` : '');
    };
    host.querySelector('#kNext').onclick = ()=>{ if(st.step <= completeAt) st.step++; draw(); };
    host.querySelector('#kPrev').onclick = ()=>{ if(st.step>0) st.step--; draw(); };
    host.querySelector('#kReset').onclick = ()=>{ st.step=0; draw(); };
    draw();
  }
});

/* ============================================================
   13) Dijkstra – kürzeste Wege Schritt für Schritt (Logistik)
   ============================================================ */
V.push({ id:'dijkstra', sub:'logistik', tex:'\\text{Dijkstra: Knoten endgültig markieren mit minimalem } d, \\text{ dann Nachfolger entspannen: } d_qj=\\min(d_qj,\\;d_qi+c_{ij})', title:'Dijkstra: kürzeste Wege von P nach H', match:['Kürzeste Wege'],
  blurb:'Tutorium Aufgabe 9: P→Z1=5, P→Z2=4, P→H=10, Z1→Z3=2, Z2→Z3=2, Z1→H=4, Z2→H=4, Z3→H=1. Schritt für Schritt: welcher Knoten wird endgültig, welche Distanz wird verbessert – am Ende d(P,H)=7.',
  render(host){
    const NODES = {P:[50,120], Z1:[170,45], Z2:[170,195], Z3:[300,120], H:[430,120]};
    const EDGES = [['P','Z1',5],['P','Z2',4],['P','H',10],['Z1','Z3',2],['Z2','Z3',2],['Z1','H',4],['Z2','H',4],['Z3','H',1]];
    // simulate Dijkstra from P, record steps
    const names = Object.keys(NODES);
    const dist = {}; const pred = {}; const done = {};
    names.forEach(n=>{ dist[n]=Infinity; pred[n]=null; done[n]=false; });
    dist['P']=0;
    const steps = []; // each: {pick, updates:[{from,to,val,improved}], dist:{}, pred:{}, done:{}}
    for(let it=0; it<names.length; it++){
      let pick=null, best=Infinity;
      for(const n of names) if(!done[n] && dist[n]<best){ best=dist[n]; pick=n; }
      if(!pick) break;
      done[pick]=true;
      const updates=[];
      for(const [a,b,w] of EDGES){
        if(a!==pick || done[b]) continue;
        const nd = dist[pick]+w;
        const improved = nd < dist[b];
        if(improved){ dist[b]=nd; pred[b]=pick; }
        updates.push({from:a,to:b,val:nd,improved});
      }
      steps.push({pick, updates, dist:Object.assign({},dist), pred:Object.assign({},pred), done:Object.assign({},done)});
      if(names.every(n=>done[n])) break;
    }
    const st = {step: 0};
    host.innerHTML = `<div class="row" style="margin-bottom:8px">
        <button class="btn small" id="dPrev">◀ zurück</button><button class="btn small primary" id="dNext">nächster Schritt ▶</button>
        <button class="btn small" id="dReset">↺ neu</button><span class="small" id="dStatus" style="margin-left:auto"></span></div>
      <div class="vrow"><div class="vsvgbox" id="dSvg"></div><div class="vreads" id="dRead"></div></div>
      <div class="vnote">M = Menge der noch nicht endgültigen Knoten. Jeder Schritt: i mit kleinstem d wählen → endgültig markieren → Nachfolger j entspannen: d(j) = min(d(j), d(i) + c_ij).</div>`;
    const draw = ()=>{
      const stp = steps[Math.max(0, st.step-1)];
      const curDone = st.step===0 ? {} : stp.done;
      const curDist = st.step===0 ? {P:0} : stp.dist;
      const curPred = st.step===0 ? {} : stp.pred;
      const W=520,H=280;
      let s = svgOpen(W,H);
      // edges (arrows)
      for(const [a,b,w] of EDGES){
        const [x1,y1]=NODES[a], [x2,y2]=NODES[b];
        const dx=x2-x1, dy=y2-y1, len=Math.hypot(dx,dy); const ux=dx/len, uy=dy/len;
        const sx=x1+ux*19, sy=y1+uy*19, ex=x2-ux*22, ey=y2-uy*22;
        let col='#3a4763', sw=2;
        if(st.step>0 && stp.updates.some(u=>u.from===a&&u.to===b&&u.improved)){ col='#7c9cff'; sw=3.5; }
        if(st.step>0 && stp.updates.some(u=>u.from===a&&u.to===b&&!u.improved)){ col='#fb7185'; sw=2; }
        s += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="${sw}" marker-end="url(#arr)"/>`;
        const mx=(x1+x2)/2, my=(y1+y2)/2;
        s += `<rect x="${mx-10}" y="${my-16}" width="20" height="15" rx="4" fill="#0b1020" opacity=".9"/><text x="${mx}" y="${my-4}" text-anchor="middle" class="cmtext" fill="${col==='#3a4763'?'#9aa7c0':'#dbe4ff'}">${w}</text>`;
      }
      s = `<defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#5b6780"/></marker></defs>` + s;
      for(const n of names){
        const [x,y]=NODES[n];
        const d = curDist[n]; const label = d===undefined||d===Infinity ? '∞' : d;
        const isCur = st.step>0 && stp.pick===n;
        const fill = isCur? '#3b2f12' : (curDone[n]? '#103a2e' : '#1a2340');
        const stroke = isCur? '#fbbf24' : (curDone[n]? '#2dd4a7' : '#5b7cfa');
        s += `<circle cx="${x}" cy="${y}" r="19" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/><text x="${x}" y="${y+5}" text-anchor="middle" class="cmtext" fill="#dbe4ff" style="font-size:13px;font-weight:700">${n}</text>`;
        s += `<rect x="${x-15}" y="${y-42}" width="30" height="17" rx="5" fill="#0b1020" stroke="${stroke}" stroke-width="1"/><text x="${x}" y="${y-30}" text-anchor="middle" class="cmtext" fill="${stroke==='#2dd4a7'?'#6ee7b7':'#fcd34d'}">${label}</text>`;
      }
      host.querySelector('#dSvg').innerHTML = s + '</svg>';
      const last = st.step>0 ? stp : null;
      host.querySelector('#dStatus').textContent = st.step===0 ? 'Start: d(P)=0, alle anderen ∞.' :
        `Schritt ${st.step}: ${last.pick} endgültig (d=${last.dist[last.pick]})` + (last.updates.length? ' → entspannt: ' + last.updates.map(u=>`${u.to}${u.improved?'='+u.val:''}`).join(', ') : ' (keine Nachfolger offen)');
      // table
      let tbl = '<div style="flex:1 1 100%"><table class="statTable"><thead><tr><th>Knoten</th><th>d</th><th>Vorgänger</th><th>Status</th></tr></thead><tbody>';
      for(const n of names){
        const d = curDist[n];
        tbl += `<tr><td><b>${n}</b></td><td>${d===undefined||d===Infinity?'∞':d}</td><td>${curPred[n]||'—'}</td><td>${curDone[n]?'<span style="color:#2dd4a7">endgültig</span>':'offen'}</td></tr>`;
      }
      tbl += '</tbody></table></div>';
      host.querySelector('#dRead').innerHTML = tbl + (st.step>=steps.length ?
        `<div class="vnote2">Fertig: d(P,H) = ${steps[steps.length-1].dist['H']} über ${(()=>{ let p='H', path=['H']; while(steps[steps.length-1].pred[p]){ p=steps[steps.length-1].pred[p]; path.unshift(p);} return path.join('–'); })()}. Der direkte Pfeil P→H kostet 10, über Z1 8, über Z2–Z3 7.</div>` : '');
    };
    host.querySelector('#dNext').onclick = ()=>{ if(st.step<steps.length) st.step++; draw(); };
    host.querySelector('#dPrev').onclick = ()=>{ if(st.step>0) st.step--; draw(); };
    host.querySelector('#dReset').onclick = ()=>{ st.step=0; draw(); };
    draw();
  }
});

/* ============================================================
   14) Gozinto-Graph: Bedarfsauflösung (Produktion)
   ============================================================ */
V.push({ id:'gozinto', sub:'produktion', tex:'\\text{Gozinto: } N_i=\\max\\!\\left(0,\\;p_i+\\sum_j a_{ij}N_j-\\text{Bestand}_i\\right)\\;\\text{von oben (X) nach unten (R)}', title:'Gozinto-Graph: Stückliste und Bedarfsauflösung', match:['Gozinto','Bedarfsermittlung'],
  blurb:'Das Beispiel aus der Einheit: X besteht aus 2 Z1, 1 Z2 und direkt 1 R1, 3 R2, 2 R3; Z1 aus 4 R1, 1 R2, 2 R3; Z2 aus 1 Z1, 3 R2, 2 R3. Regler für Primärbedarf und Lager – sieh, wie die Mengen nach oben durchlaufen.',
  render(host){
    const st = {pX:500, pZ1:200, pZ2:300, stockZ2:0};
    host.innerHTML = ctrlRow([
      {k:'pX', l:'Primärbedarf X', min:0, max:1000, step:50, v:st.pX, u:' ME'},
      {k:'pZ1', l:'Primärbedarf Z1 (Ersatzteil)', min:0, max:500, step:50, v:st.pZ1},
      {k:'pZ2', l:'Primärbedarf Z2', min:0, max:500, step:50, v:st.pZ2},
      {k:'stockZ2', l:'Lagerbestand Z2', min:0, max:1500, step:100, v:st.stockZ2},
    ]) + `<div class="vrow"><div class="vsvgbox" id="gzSvg"></div><div class="vreads" id="gzRead"></div></div>
    <div class="vnote">Auflösungsreihenfolge (topologisch): X → Z2 → Z1 → R1/R2/R3. Ein negativer Nettobedarf wird als 0 weitergereicht (max(0; N)). Z2 braucht 1 Z1, deshalb taucht Z1 in beiden Ästen auf.</div>`;
    const POS = {X:[500,70], Z1:[300,25], Z2:[300,120], R1:[80,20], R2:[80,80], R3:[80,140]};
    const LINKS = [['X','Z1',2],['X','Z2',1],['X','R1',1],['X','R2',3],['X','R3',2],['Z1','R1',4],['Z1','R2',1],['Z1','R3',2],['Z2','Z1',1],['Z2','R2',3],['Z2','R3',2]];
    const upd = ()=>{
      const {pX,pZ1,pZ2,stockZ2} = st;
      const nX = pX;
      const grossZ2 = pZ2 + 1*nX, nZ2 = Math.max(0, grossZ2 - stockZ2);
      const grossZ1 = pZ1 + 2*nX + 1*nZ2, nZ1 = Math.max(0, grossZ1);
      const nR1 = Math.max(0, 4*nZ1 + 1*nX);
      const nR2 = Math.max(0, 1*nZ1 + 3*nZ2 + 3*nX);
      const nR3 = Math.max(0, 2*nZ1 + 2*nZ2 + 2*nX);
      const Q = {X:nX, Z1:nZ1, Z2:nZ2, R1:nR1, R2:nR2, R3:nR3};
      const palette = {X:'#c084fc', Z1:'#60a5fa', Z2:'#60a5fa', R1:'#34d399', R2:'#34d399', R3:'#34d399'};
      let s = svgOpen(580,210);
      for(const [a,b,m] of LINKS){
        const [x1,y1]=POS[a], [x2,y2]=POS[b];
        const dx=x2-x1, dy=y2-y1, len=Math.hypot(dx,dy), ux=dx/len, uy=dy/len;
        const sx=x1+ux*34, sy=y1+uy*22, ex=x2-ux*34, ey=y2-uy*22;
        s += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="#3a4763" stroke-width="1.8"/>`;
        const mx=(x1+x2)/2, my=(y1+y2)/2;
        s += `<rect x="${mx-13}" y="${my-9}" width="26" height="15" rx="4" fill="#0b1020"/><text x="${mx}" y="${my+3}" text-anchor="middle" class="cmtext" fill="#fcd34d">${m}×</text>`;
      }
      for(const n in POS){
        const [x,y]=POS[n], nm = n==='X'?'X (Endprodukt)':n;
        s += `<rect x="${x-36}" y="${y-22}" width="72" height="44" rx="10" fill="#131c2e" stroke="${palette[n]}" stroke-width="2"/>`;
        s += `<text x="${x}" y="${y-5}" text-anchor="middle" class="cmtext" fill="#c9d6ea" style="font-size:11.5px;font-weight:700">${nm}</text>`;
        s += `<text x="${x}" y="${y+13}" text-anchor="middle" class="cmtext" fill="${palette[n]}" style="font-size:14px;font-weight:800">${fmt(Q[n],0)} ME</text>`;
      }
      host.querySelector('#gzSvg').innerHTML = s + '</svg>';
      host.querySelector('#gzRead').innerHTML =
        readBadge('X (Primär)', fmt(nX,0)) + readBadge('Z2 netto', fmt(nZ2,0)) + readBadge('Z1 netto', fmt(nZ1,0)) +
        readBadge('R1', fmt(nR1,0)) + readBadge('R2', fmt(nR2,0)) + readBadge('R3', fmt(nR3,0)) +
        `<div class="vnote2">Rechenweg: Z2 = ${pZ2} + 1·${fmt(nX,0)}${stockZ2?` − ${stockZ2} (Lager, negativ → 0)`:''} = ${fmt(grossZ2,0)}${stockZ2? ` → netto ${fmt(nZ2,0)}`:''}; Z1 = ${pZ1} + 2·${fmt(nX,0)} + 1·${fmt(nZ2,0)} = ${fmt(nZ1,0)}; R1 = 4·${fmt(nZ1,0)} + 1·${fmt(nX,0)} = ${fmt(nR1,0)}; R2 = 1·${fmt(nZ1,0)} + 3·${fmt(nZ2,0)} + 3·${fmt(nX,0)} = ${fmt(nR2,0)}; R3 = 2·${fmt(nZ1,0)} + 2·${fmt(nZ2,0)} + 2·${fmt(nX,0)} = ${fmt(nR3,0)}.</div>`;
    };
    bindControls(host, st, upd); upd();
  }
});

})();
(function(){
const U = window.VISU, V = window.VIS;
const {fmt, readBadge} = U;

/* ============================================================
   15) Transportproblem – Vogel'sche Approximation (Logistik)
   ============================================================ */
V.push({ id:'vogel', sub:'logistik', tex:"\\min \\sum_{i,j} c_{ij}x_{ij} \\quad \\text{s.t. } \\sum_j x_{ij}=a_i,\\; \\sum_i x_{ij}=b_j,\\; x_{ij}\\ge 0", title:"Transportproblem: Vogel'sche Approximation am Tableau", match:['Transportproblem'],
  blurb:'Tutorium Aufgabe 16 (Busse): drei Garagen F, KA, S mit je 3 Bussen, Bedarf F 2, HH 2, K 3, M 2. Klick dich Schritt für Schritt durch das Tableau: Strafkosten, Wahl der Zeile/Spalte, Menge, Streichung – am Ende 2580 km.',
  render(host){
    const ROWS = ['F','KA','S'], COLS = ['F','HH','K','M'];
    const C = [[0,520,180,420],[140,640,320,280],[210,700,390,210]];
    const A = [3,3,3], B = [2,2,3,2];
    // ---- simulate Vogel, record steps ----
    function simulate(){
      const a = [...A], b = [...B];
      const rowMark = ROWS.map(()=>false), colMark = COLS.map(()=>false);
      const X = ROWS.map(()=>COLS.map(()=>0));
      const steps = [];
      const penalties = ()=>({
        rows: ROWS.map((_,i)=> rowMark[i]? null : (()=>{ const act = b.map((v,j)=>colMark[j]?null:C[i][j]).filter(v=>v!==null); if(act.length<2) return 0; const s=[...act].sort((x,y)=>x-y); return s[1]-s[0]; })()),
        cols: COLS.map((_,j)=> colMark[j]? null : (()=>{ const act = a.map((v,i)=>rowMark[i]?null:C[i][j]).filter(v=>v!==null); if(act.length<2) return 0; const s=[...act].sort((x,y)=>x-y); return s[1]-s[0]; })())
      });
      let guard = 0;
      while(guard++ < 30){
        const markedRows = rowMark.filter(Boolean).length, markedCols = colMark.filter(Boolean).length;
        if(markedRows >= ROWS.length-1 || markedCols >= COLS.length-1) break;
        const pen = penalties();
        let best = -1, kind = null, idx = -1;
        pen.rows.forEach((p,i)=>{ if(p!==null && p>best){ best=p; kind='row'; idx=i; } });
        pen.cols.forEach((p,j)=>{ if(p!==null && p>best){ best=p; kind='col'; idx=j; } });
        // ties: row before col at same penalty (smallest row index, then smallest col index)
        if(kind==='col'){ const rowBest = Math.max(...pen.rows.map(p=>p===null?-1:p)); if(rowBest === best){ kind='row'; idx = pen.rows.findIndex(p=>p===rowBest); } }
        // choose lowest cost cell in chosen line
        let ci=-1, cj=-1, cc=Infinity;
        if(kind==='row'){ for(let j=0;j<COLS.length;j++){ if(colMark[j]) continue; if(C[idx][j] < cc){ cc=C[idx][j]; ci=idx; cj=j; } } }
        else { for(let i=0;i<ROWS.length;i++){ if(rowMark[i]) continue; if(C[i][idx] < cc){ cc=C[i][idx]; ci=i; cj=idx; } } }
        const q = Math.min(a[ci], b[cj]);
        X[ci][cj] += q; a[ci]-=q; b[cj]-=q;
        let marked = null;
        if(a[ci]===0 && markedRows < ROWS.length-1){ rowMark[ci]=true; marked='Zeile '+ROWS[ci]; }
        else if(b[cj]===0 && markedCols < COLS.length-1){ colMark[cj]=true; marked='Spalte '+COLS[cj]; }
        else if(a[ci]===0){ rowMark[ci]=true; marked='Zeile '+ROWS[ci]; }
        else if(b[cj]===0){ colMark[cj]=true; marked='Spalte '+COLS[cj]; }
        steps.push({pen: {rows:[...pen.rows], cols:[...pen.cols]}, kind, idx, ci, cj, cc, q, marked,
          a:[...a], b:[...b], rowMark:[...rowMark], colMark:[...colMark], X: X.map(r=>[...r])});
      }
      // final distribution: remaining unmarked lines
      const rem = [];
      const openRows = ROWS.map((_,i)=>i).filter(i=>!rowMark[i]);
      const openCols = COLS.map((_,j)=>j).filter(j=>!colMark[j]);
      for(const i of openRows) for(const j of openCols){
        if(a[i]>0 && b[j]>0){ const q=Math.min(a[i],b[j]); X[i][j]+=q; a[i]-=q; b[j]-=q; rem.push({i,j,q}); }
      }
      steps.push({pen:null, final:true, rem, X:X.map(r=>[...r]), a:[...a], b:[...b], rowMark:[...rowMark], colMark:[...colMark]});
      return {steps, X};
    }
    const SIM = simulate();
    const st = {step: 0};
    host.innerHTML = `<div class="row" style="margin-bottom:8px"><button class="btn small" id="vPrev">◀ zurück</button>
        <button class="btn small primary" id="vNext">Schritt ▶</button><button class="btn small" id="vReset">↺ neu</button>
        <span class="small" id="vStatus" style="margin-left:auto"></span></div>
      <div id="vTable" style="overflow-x:auto"></div>
      <div class="vreads" id="vRead" style="margin-top:8px"></div>
      <div class="vnote"><b>Lesart:</b> kleine graue Zahl = Kosten c_ij, große grüne Zahl = Transportmenge x_ij. Strafkosten = zweitkleinste minus kleinste Kosten der unmarkierten Zeile/Spalte. Größte Strafkosten → diese Linie wählen, darin günstigstes Element → $\min(a_i,b_j)$ liefern → erschöpfte Zeile oder Spalte streichen. Gleichstände: kleinster Index. Abbruch, wenn m−1 Zeilen oder n−1 Spalten gestrichen sind.</div>`;
    const draw = ()=>{
      const s = SIM.steps[Math.min(st.step, SIM.steps.length-1)];
      const X = s.X;
      let t = '<table class="statTable vtable"><thead><tr><th></th>';
      COLS.forEach((c,j)=>{ t += `<th class="${s.colMark&&s.colMark[j]?'marked':''}">${c}<div class="small" style="font-weight:400">Bedarf ${B[j]}${s.b && s.b[j]!==undefined? ' · offen '+s.b[j]:''}</div></th>`; });
      t += '<th class="small">Strafkosten</th></tr></thead><tbody>';
      ROWS.forEach((r,i)=>{
        t += `<tr><th class="${s.rowMark&&s.rowMark[i]?'marked':''}">${r}<div class="small" style="font-weight:400">${A[i]} Busse${s.a? ' · offen '+s.a[i]:''}</div></th>`;
        COLS.forEach((c,j)=>{
          const isPick = s.ci===i && s.cj===j && !s.final;
          t += `<td class="${isPick?'pickCell':''} ${s.rowMark&&s.rowMark[i]||s.colMark&&s.colMark[j]?'marked':''}"><span class="small" style="color:var(--dim)">${C[i][j]}</span><div style="font-size:16px;font-weight:800;color:${X[i][j]>0?'#2dd4a7':'transparent'}">${X[i][j]||'·'}</div></td>`;
        });
        const pr = s.pen && s.pen.rows ? s.pen.rows[i] : null;
        t += `<td style="text-align:center;color:${(s.kind==='row'&&s.idx===i)?'#fbbf24':'var(--mute)'}">${pr===null||pr===undefined?'—':pr}</td></tr>`;
      });
      t += '<tr><th class="small">Strafkosten</th>';
      COLS.forEach((c,j)=>{ const pc = s.pen && s.pen.cols ? s.pen.cols[j] : null;
        t += `<td style="text-align:center;color:${(s.kind==='col'&&s.idx===j)?'#fbbf24':'var(--mute)'}">${pc===null||pc===undefined?'—':pc}</td>`; });
      t += '<td></td></tr></tbody></table>';
      host.querySelector('#vTable').innerHTML = t;
      let msg;
      if(s.final) msg = `Restverteilung auf die verbleibende(n) Linie(n) – fertig.`;
      else if(s.pen===null) msg = '';
      else {
        const penVals = [...s.pen.rows, ...s.pen.cols].filter(v=>v!==null);
        msg = `Schritt ${st.step+1}: max. Strafkosten ${Math.max(...penVals)} → ${s.kind==='row'?'Zeile':'Spalte'} ${s.kind==='row'?ROWS[s.idx]:COLS[s.idx]} → günstigstes Element ${s.cc} bei (${ROWS[s.ci]},${COLS[s.cj]}) → x = min(a,b) = ${s.q}` + (s.marked? ` · ${s.marked} gestrichen`:'');
      }
      host.querySelector('#vStatus').textContent = msg;
      let cost = 0; X.forEach((row,i)=>row.forEach((v,j)=>cost += v*C[i][j]));
      const done = st.step === SIM.steps.length-1;
      host.querySelector('#vRead').innerHTML = readBadge('Gesamtkosten', fmt(cost,0), 'km', done?'good':'') +
        readBadge('geliefert', X.flat().reduce((a,b)=>a+b,0)+' / 9') + (done? `<div class="vnote2">F: 2→F, 1→K · KA: 1→HH, 2→K · S: 1→HH, 2→M → 2·0 + 1·180 + 1·640 + 2·320 + 1·700 + 2·210 = <b>2580 km</b>. Andere gleich gute Lösungen sind möglich (Musterlösung weist darauf hin).</div>`:'');
    };
    host.querySelector('#vNext').onclick = ()=>{ if(st.step < SIM.steps.length-1) st.step++; draw(); };
    host.querySelector('#vPrev').onclick = ()=>{ if(st.step>0) st.step--; draw(); };
    host.querySelector('#vReset').onclick = ()=>{ st.step=0; draw(); };
    draw();
  }
});

})();
(function(){
const esc = (x)=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const V = window.VIS;

/* ============================================================
   SAP-Organisationseinheiten bei Global Bike (GBAS u02)
   ============================================================ */
const ITEMS = {
  mandant: {n:'Mandant', c:'Global Bike', d:'Größte Einheit im SAP-System. Ein Mandant fasst alle Organisationseinheiten eines Unternehmens zusammen (hier: Global Bike mit US00 und DE00). Jeder Geschäftsvorfall wird genau einer Organisationseinheit zugeordnet.', k:'Mandant = Global Bike; darunter Buchungskreise, Werke, Lagerorte.'},
  us00: {n:'Buchungskreis US00', c:'Nordamerika', d:'Buchungskreis = kleinste Einheit, für die sich eine vollständige Buchhaltung mit Bilanz und GuV abbilden lässt. Global Bike hat US00 (USA) und DE00 (Deutschland).', k:'Buchungskreis → Bilanz + GuV vollständig; zugeordnet zu einem Kostenrechnungskreis (NA00).'},
  de00: {n:'Buchungskreis DE00', c:'Europa', d:'Zweiter Buchungskreis von Global Bike (Deutschland). Jeder Buchungskreis nutzt den globalen Kontenplan GL00 und gehört einem Kostenrechnungskreis an (EU00).', k:'Buchungskreis ist keine Kostenstelle – die kleinste Einheit mit vollständiger Buchhaltung.'},
  dl00: {n:'Werk DL00', c:'Dallas', d:'Werk = Betriebsstätte oder Tätigkeitsbereich für Produktion, Distribution, Beschaffung und/oder Instandhaltung. Global Bike: Dallas (DL00) und Heidelberg.', k:'Werk → Lagerorte, Fertigung, Beschaffung.'},
  hd: {n:'Werk Heidelberg', c:'Deutschland', d:'Zweites Werk von Global Bike in Heidelberg.', k:'Werke gehören zu genau einem Buchungskreis (DL00 → US00, Heidelberg → DE00).'},
  lager: {n:'Lagerorte', c:'RM00 · SF00 · FG00 · TG00', d:'Ein Lagerort unterscheidet Bestände innerhalb eines Werkes: RM00 Rohstoff, SF00 Halbfabrikate, FG00 Fertigerzeugnisse, TG00 Trading Goods (Handelswaren).', k:'Lagerort liegt immer unterhalb eines Werkes.'},
  gl00: {n:'Kontenplan GL00', c:'global', d:'Der globale Kontenplan GL00 gilt bei Global Bike für ALLE Buchungskreise. Voraussetzung dafür, dass ein Kostenrechnungskreis mehrere Buchungskreise umfassen darf: alle nutzen denselben operationalen Kontenplan.', k:'Ein Kontenplan – alle Buchungskreise.'},
  na00: {n:'Kostenrechnungskreis NA00', c:'Nordamerika', d:'Kostenrechnungskreis = Einheit für eine vollständige, in sich geschlossene Kostenrechnung. Er kann einen oder mehrere Buchungskreise umfassen, die dann alle denselben operationalen Kontenplan nutzen müssen. Global Bike: NA00 (US00) und EU00 (DE00).', k:'KKR kann mehrere Buchungskreise bündeln – gleicher Kontenplan Pflicht.'},
  eu00: {n:'Kostenrechnungskreis EU00', c:'Europa', d:'Kostenrechnungskreis für den Buchungskreis DE00 (Europa).', k:'Nicht mit dem Buchungskreis verwechseln: BK = Finanzbuchhaltung, KKR = Kostenrechnung.'},
  erg: {n:'Ergebnisbereich / Geschäftsbereich', c:'BI00 (Fahrräder)', d:'Ergebnisbereich = Auswertungsebene der Ergebnis- und Marktsegmentrechnung. Der Geschäftsbereich BI00 (Fahrräder) kann selbst Ergebnisbereich sein.', k:'Ergebnisbereich = Auswertungsebene, Geschäftsbereich = Produktbereich.'},
  kkr: {n:'Kreditkontrollbereich GL00', c:'global', d:'Überwacht die Kreditlinien der Kunden; kann buchungskreisübergreifend definiert sein – bei Global Bike global (GL00).', k:'Kreditkontrolle darf über Buchungskreise hinweg geteilt werden.'},
  vko: {n:'Verkaufsorganisationen', c:'UW00 · UE00 · DN00 · DS00', d:'Verkaufsorganisation: US West (UW00), US Ost (UE00), DN00 und DS00 (Deutschland). Zusammen mit Vertriebsweg (WH Großhandel, IN Internet) und Sparte (BI Fahrräder) bildet sie den Vertriebsbereich.', k:'Vertriebsbereich = Verkaufsorganisation × Vertriebsweg × Sparte → Konditionen.'},
};

V.push({ id:'saporg', sub:'gbas', tex:"\\text{Mandant} \\supset \\text{Buchungskreis} \\supset \\text{Werk} \\supset \\text{Lagerort}", title:"SAP-Organisationseinheiten bei Global Bike", match:['Organisationseinheiten','Buchungskreis'],
  blurb:'Die Organisationseinheiten aus GBAS-Einheit 2 als klickbare Karte: Hierarchie Mandant → Buchungskreis → Werk → Lagerort, dazu die Querschnitts-Einheiten Kontenplan, Kostenrechnungskreis, Ergebnisbereich, Kreditkontrollbereich und Verkaufsorganisation. Klick auf ein Feld zeigt Definition und Merksatz.',
  render(host){
    host.innerHTML = `
      <div class="sapWrap">
        <div class="sapRow"><button class="sapB lvl0" data-k="mandant"><b>Mandant</b><span>Global Bike</span></button></div>
        <div class="sapRow">
          <button class="sapB lvl1" data-k="us00"><b>Buchungskreis</b><span>US00 · Nordamerika</span></button>
          <button class="sapB lvl1" data-k="de00"><b>Buchungskreis</b><span>DE00 · Europa</span></button>
        </div>
        <div class="sapRow">
          <div class="sapCol">
            <button class="sapB lvl2" data-k="dl00"><b>Werk</b><span>DL00 Dallas</span></button>
            <button class="sapB lvl3" data-k="lager"><b>Lagerorte</b><span>RM00 · SF00 · FG00 · TG00</span></button>
          </div>
          <div class="sapCol">
            <button class="sapB lvl2" data-k="hd"><b>Werk</b><span>Heidelberg</span></button>
            <button class="sapB lvl3" data-k="lager"><b>Lagerorte</b><span>RM00 · SF00 · FG00 · TG00</span></button>
          </div>
        </div>
        <div class="sapSub">Querschnitts-Einheiten (nicht in der Hierarchie, sondern parallel)</div>
        <div class="sapRow wrap">
          <button class="sapB lvlq" data-k="gl00"><b>Kontenplan</b><span>GL00 · alle BK</span></button>
          <button class="sapB lvlq" data-k="na00"><b>Kostenrechnungskreis</b><span>NA00</span></button>
          <button class="sapB lvlq" data-k="eu00"><b>Kostenrechnungskreis</b><span>EU00</span></button>
          <button class="sapB lvlq" data-k="erg"><b>Ergebnisbereich</b><span>BI00</span></button>
          <button class="sapB lvlq" data-k="kkr"><b>Kreditkontrollbereich</b><span>GL00</span></button>
          <button class="sapB lvlq" data-k="vko"><b>Verkaufsorganisation</b><span>UW00 · UE00 · DN00 · DS00</span></button>
        </div>
      </div>
      <div class="sapInfo" id="sapInfo"><span class="small">Klicke ein Feld an – Definition und Merksatz erscheinen hier.</span></div>`;
    const info = host.querySelector('#sapInfo');
    host.querySelectorAll('.sapB').forEach(b=>b.onclick = ()=>{
      const it = ITEMS[b.dataset.k];
      host.querySelectorAll('.sapB').forEach(x=>x.classList.toggle('sel', x===b));
      info.innerHTML = `<div><b>${esc(it.n)}</b> <span class="small">· ${esc(it.c)}</span></div><div style="margin-top:4px">${esc(it.d)}</div><div class="sapK">💡 ${esc(it.k)}</div>`;
    });
  }
});

})();
(function(){
const esc = (x)=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const V = window.VIS;
const {fmt, readBadge} = window.VISU;

/* ============================================================
   18) Bilanzgliederung § 266 HGB – Zuordnungs-Quiz
   ============================================================ */
const CATS = ['Anlagevermögen','Umlaufvermögen','Eigenkapital','Rückstellungen','Verbindlichkeiten','RAP'];
const ITEMS = [
  {t:'Grundstücke und Gebäude', c:'Anlagevermögen', s:'A. II. Sachanlagen'},
  {t:'Geschäfts- und Firmenwert (Goodwill)', c:'Anlagevermögen', s:'A. I. Immaterielle Vermögensgegenstände'},
  {t:'Beteiligungen an anderen Unternehmen', c:'Anlagevermögen', s:'A. III. Finanzanlagen'},
  {t:'Roh-, Hilfs- und Betriebsstoffe', c:'Umlaufvermögen', s:'B. I. Vorräte'},
  {t:'Forderungen aus Lieferungen und Leistungen', c:'Umlaufvermögen', s:'B. II. Forderungen und sonstige Vermögensgegenstände'},
  {t:'Kassenbestand', c:'Umlaufvermögen', s:'B. IV. Kassenbestand, Bankguthaben'},
  {t:'Gezeichnetes Kapital', c:'Eigenkapital', s:'A. I. Eigenkapital'},
  {t:'Gewinnrücklagen', c:'Eigenkapital', s:'A. III. Eigenkapital'},
  {t:'Jahresüberschuss (vor Ergebnisverwendung)', c:'Eigenkapital', s:'A. V. Eigenkapital – vor Ergebnisverwendung gesondert auszuweisen (§ 268 I)'},
  {t:'Pensionsrückstellungen', c:'Rückstellungen', s:'B. Rückstellungen'},
  {t:'Verbindlichkeiten gegenüber Kreditinstituten', c:'Verbindlichkeiten', s:'C. Verbindlichkeiten'},
  {t:'Aktive Rechnungsabgrenzungsposten', c:'RAP', s:'C. RAP (Aktiva)'},
];

V.push({ id:'bilanz', sub:'jahresabschluss', tex:"\\text{Aktiva: } A\\,\\text{AV},\\; B\\,\\text{UV},\\; C\\,\\text{RAP} \\qquad \\text{Passiva: } A\\,\\text{EK},\\; B\\,\\text{Rückstellungen},\\; C\\,\\text{Verbindlichkeiten},\\; D\\,\\text{RAP}", title:"Bilanzgliederung § 266 HGB: Zuordnungs-Quiz", match:['Gliederung','Bilanz'],
  blurb:'Blitz-Quiz zur Bilanzgliederung: 12 Posten nacheinander in die richtige Hauptgruppe einordnen (Anlagevermögen, Umlaufvermögen, Eigenkapital, Rückstellungen, Verbindlichkeiten, RAP). Nach jeder Antwort gibt es die genaue Stelle im Schema (§ 266 HGB). Darunter das komplette Schema zum Nachschlagen.',
  render(host){
    let order = [], qi = 0, right = 0, wrong = 0, answered = false;
    const shuffle = (a)=>{ const x=[...a]; for(let i=x.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [x[i],x[j]]=[x[j],x[i]]; } return x; };
    const start = ()=>{ order = shuffle(ITEMS).slice(0,8); qi=0; right=0; wrong=0; answered=false; draw(); };
    const draw = ()=>{
      if(qi >= order.length){
        const pct = right+wrong? Math.round(right/(right+wrong)*100):0;
        host.querySelector('#bzMain').innerHTML = `<div class="bzDone"><div style="font-size:34px">${pct>=80?'🎉':pct>=60?'👍':'📚'}</div>
          <b>${right}/${right+wrong} richtig (${pct}%)</b><div class="small" style="margin-top:4px">Nochmal üben lohnt sich – die Posten kommen in der Klausur als Gliederungs- und Zuordnungsfrage.</div>
          <div class="row" style="justify-content:center"><button class="btn primary" id="bzAgain">🔁 Neue Runde</button></div></div>`;
        host.querySelector('#bzAgain').onclick = start; updateStats(); return;
      }
      const it = order[qi];
      host.querySelector('#bzMain').innerHTML = `
        <div class="small">Posten ${qi+1} von ${order.length} · wohin gehört das?</div>
        <div class="bzQ" id="bzQ">${esc(it.t)}</div>
        <div class="row" id="bzBtns" style="flex-wrap:wrap">${CATS.map(c=>`<button class="btn small" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        <div id="bzFb" class="mt"></div>`;
      host.querySelectorAll('#bzBtns button').forEach(b=>b.onclick = ()=>{
        if(answered) return; answered = true;
        const ok = b.dataset.cat === it.c;
        if(ok) right++; else wrong++;
        b.classList.add(ok?'ok':'bad');
        host.querySelectorAll('#bzBtns button').forEach(x=>{ if(x.dataset.cat===it.c) x.classList.add('ok'); x.disabled = true; });
        host.querySelector('#bzFb').innerHTML = `<div class="fb ${ok?'ok':'no'}">${ok?'<b>Richtig.</b>':'<b>Nicht ganz.</b> Richtig ist: '+esc(it.c)+'.'} <span class="small">Stelle im Schema: ${esc(it.s)}</span></div>
          <div class="row"><button class="btn primary" id="bzNext">Weiter →</button></div>`;
        host.querySelector('#bzNext').onclick = ()=>{ qi++; answered=false; draw(); };
        updateStats();
      });
      updateStats();
    };
    const updateStats = ()=>{
      const el = host.querySelector('#bzStats');
      if(el) el.innerHTML = readBadge('richtig', String(right), '', right>0?'good':'') + readBadge('daneben', String(wrong));
    };
    host.innerHTML = `<div class="row" style="margin-bottom:8px"><button class="btn small" id="bzRestart">↺ neu mischen</button><span class="small" style="margin-left:auto">8 zufällige Posten je Runde</span></div>
      <div class="bzBox"><div id="bzMain"></div><div class="vreads" id="bzStats" style="margin-top:8px"></div></div>
      <details class="bzScheme"><summary>📖 Schema § 266 HGB zum Nachschlagen (anklicken)</summary>
        <div class="bzCols">
          <div><b>Aktiva</b><ul>
            <li>A. Anlagevermögen <ul><li>I. Immaterielle Vermögensgegenstände</li><li>II. Sachanlagen</li><li>III. Finanzanlagen</li></ul></li>
            <li>B. Umlaufvermögen <ul><li>I. Vorräte</li><li>II. Forderungen und sonstige Vermögensgegenstände</li><li>III. Wertpapiere</li><li>IV. Kassenbestand, Bankguthaben</li></ul></li>
            <li>C. Rechnungsabgrenzungsposten</li><li>D. Aktive latente Steuern</li><li>E. Aktiver Unterschiedsbetrag aus Vermögensverrechnung</li>
          </ul></div>
          <div><b>Passiva</b><ul>
            <li>A. Eigenkapital <ul><li>I. Gezeichnetes Kapital</li><li>II. Kapitalrücklage</li><li>III. Gewinnrücklagen</li><li>IV. Gewinn-/Verlustvortrag</li><li>V. Jahresüberschuss/-fehlbetrag</li></ul></li>
            <li>B. Rückstellungen</li><li>C. Verbindlichkeiten</li><li>D. Rechnungsabgrenzungsposten</li><li>E. Passive latente Steuern</li>
          </ul></div>
        </div>
      </details>`;
    host.querySelector('#bzRestart').onclick = start;
    start();
  }
});

})();
(function(){
const esc = (x)=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const V = window.VIS;
const {readBadge} = window.VISU;

/* ============================================================
   19) Anfechtung § 119 ff.: Fall-Diagnose (Privatrecht u04)
   ============================================================ */
const CATS = ['Inhaltsirrtum\n§ 119 I Alt. 1','Erklärungsirrtum\n§ 119 I Alt. 2','Eigenschaftsirrtum\n§ 119 II','Übermittlungsirrtum\n§ 120','Täuschung/Drohung\n§ 123','Kein Anfechtungsgrund'];
const SHORT = ['Inhaltsirrtum § 119 I Alt. 1','Erklärungsirrtum § 119 I Alt. 2','Eigenschaftsirrtum § 119 II','Übermittlungsirrtum § 120','Täuschung/Drohung § 123','Kein Anfechtungsgrund'];
const ITEMS = [
  {t:'G kauft eine Zeichnung, die er für einen echten Picasso hält – sie ist eine Fälschung. Die Echtheit ist für alle verkehrswesentlich.', c:2,
   e:'Anfechtbar nach § 119 II: Die Echtheit ist eine verkehrswesentliche Eigenschaft. Frist: unverzüglich nach Kenntnis (§ 121), Erklärung gegenüber dem Vertragspartner (§ 143 I). Folge: nichtig von Anfang an (§ 142 I), § 122 (Vertrauensschaden) möglich.'},
  {t:'K sagt „Einverstanden“ zu einem Angebot, das er auf die goldene Uhr bezieht – das Angebot meinte aber die silberne Uhr.', c:0,
   e:'K weiß, was er sagt, misst seinen Worten aber einen anderen Sinn bei → Inhaltsirrtum, § 119 I Alt. 1.'},
  {t:'V verschreibt sich beim Ausfüllen des Vertragsformulars: Statt 10.000 € steht dort 1.000 € – er unterschreibt das Formular so.', c:1,
   e:'Der Erklärende gibt eine Erklärung ab, die nicht das Gewollte zum Ausdruck bringt (verschreiben, versprechen, verlesen) → Erklärungsirrtum, § 119 I Alt. 2.'},
  {t:'Die Bestellung „100 Stück“ wird durch einen Fehler der Botin als „10 Stück“ ausgerichtet.', c:3,
   e:'Falsche Übermittlung einer Erklärung durch eine Erklärungsbotin → Übermittlungsirrtum, § 120; Frist und Rechtsfolge wie bei § 119 (unverzüglich, § 121; nichtig ex tunc, § 142 I).'},
  {t:'V täuscht den K arglistig über die Laufleistung des Gebrauchtwagens: 80.000 km angegeben, tatsächlich 300.000 km.', c:4,
   e:'Arglistige Täuschung, § 123 I Alt. 1. Frist: ein Jahr ab Kenntnis von der Täuschung (§ 124 I).'},
  {t:'V droht K mit einer Strafanzeige, damit K die überhöhte Rechnung unterschreibt.', c:4,
   e:'Widerrechtliche Drohung, § 123 I Alt. 2. Frist: ein Jahr ab Ende der Zwangslage (§ 124 II).'},
  {t:'K kauft ein Kleid, das ihm kurz nach dem Kauf nicht mehr gefällt (Geschmacksirrtum).', c:5,
   e:'Motivirrtum – kein Anfechtungsgrund. Der Vertrag bleibt wirksam. (Klausurfalle: Motivirrtum, Preisirrtum und bloße Minderwertvorstellung sind keine Anfechtungsgründe.)'},
  {t:'V sagt „Einverstanden“ und denkt sich heimlich, er könne sich später nicht daran festhalten lassen – der K kennt diesen Vorbehalt nicht.', c:5,
   e:'Geheimer Vorbehalt, § 116: Die Willenserklärung ist wirksam, weil der Empfänger den Vorbehalt nicht kennt – keine Anfechtung nötig/möglich.'},
  {t:'Beide Parteien erklären einen Kauf nur zum Schein; Rechtsfolgen wollen sie nicht (§ 117).', c:5,
   e:'Scheingeschäft, § 117: nichtig kraft Gesetzes – dafür braucht es keine Anfechtung. (Ebenso Scherzerklärung, § 118.)'},
];

V.push({ id:'anfechtung', sub:'privatrecht', tex:"\\text{Anfechtung: } \\underbrace{\\text{Grund}}_{\\S\\S\\,119,120,123} \\to \\underbrace{\\text{Erklärung}}_{\\S\\,143} \\to \\underbrace{\\text{Frist}}_{\\S\\,121/124} \\to \\underbrace{\\text{Rechtsfolge}}_{\\S\\,142\\,\\text{I}} \\to \\underbrace{\\S\\,122}_{\\text{Vertrauensschaden}}", title:"Anfechtung (§§ 119–124): Fall-Diagnose", match:['Anfechtung'],
  blurb:'9 Kurzfälle – ordne jedem den passenden Anfechtungsgrund zu: Inhaltsirrtum, Erklärungsirrtum, Eigenschaftsirrtum, Übermittlungsirrtum, Täuschung/Drohung oder „kein Anfechtungsgrund“. Nach jeder Antwort die Begründung; darunter das 5-Schritt-Prüfungsschema mit § 122 als Klausurfalle.',
  render(host){
    let order = [], qi = 0, right = 0, wrong = 0, answered = false;
    const shuffle = (a)=>{ const x=[...a]; for(let i=x.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [x[i],x[j]]=[x[j],x[i]]; } return x; };
    const start = ()=>{ order = shuffle(ITEMS).slice(0,6); qi=0; right=0; wrong=0; answered=false; draw(); };
    const stats = ()=>{ const el=host.querySelector('#afStats'); if(el) el.innerHTML = readBadge('richtig', String(right), '', right>0?'good':'') + readBadge('daneben', String(wrong)) + readBadge('Fälle', (qi+(qi<order.length?1:0))+'/'+order.length); };
    const draw = ()=>{
      if(qi >= order.length){
        const pct = right+wrong? Math.round(right/(right+wrong)*100):0;
        host.querySelector('#afMain').innerHTML = `<div class="bzDone"><div style="font-size:34px">${pct>=80?'🎉':pct>=60?'👍':'📚'}</div>
          <b>${right}/${right+wrong} richtig (${pct}%)</b><div class="small" style="margin-top:4px">Die Prüfungspunkte sammelst du, wenn du Grund, Erklärung (§ 143), Frist (§ 121/§ 124) und Rechtsfolge (§ 142 I) nennst.</div>
          <div class="row" style="justify-content:center"><button class="btn primary" id="afAgain">🔁 Neue Runde</button></div></div>`;
        host.querySelector('#afAgain').onclick = start; stats(); return;
      }
      const it = order[qi];
      host.querySelector('#afMain').innerHTML = `
        <div class="small">Fall ${qi+1} von ${order.length} · Was ist der Anfechtungsgrund?</div>
        <div class="bzQ" style="font-size:16.5px;line-height:1.45">${esc(it.t)}</div>
        <div class="row" id="afBtns" style="flex-wrap:wrap">${CATS.map((c,k)=>`<button class="btn small" data-k="${k}" style="text-align:left;line-height:1.25">${esc(c).replace(/\n/g,'<br>')}</button>`).join('')}</div>
        <div id="afFb" class="mt"></div>`;
      host.querySelectorAll('#afBtns button').forEach(b=>b.onclick = ()=>{
        if(answered) return; answered = true;
        const k = parseInt(b.dataset.k,10), ok = k === it.c;
        if(ok) right++; else wrong++;
        b.classList.add(ok?'ok':'bad');
        host.querySelectorAll('#afBtns button').forEach(x=>{ if(parseInt(x.dataset.k,10)===it.c) x.classList.add('ok'); x.disabled = true; });
        host.querySelector('#afFb').innerHTML = `<div class="fb ${ok?'ok':'no'}">${ok?'<b>Richtig:</b>':'<b>Nicht ganz – richtig ist:</b> '+esc(SHORT[it.c])+'.'} <span class="small">${esc(it.e)}</span></div>
          <div class="row"><button class="btn primary" id="afNext">Weiter →</button></div>`;
        host.querySelector('#afNext').onclick = ()=>{ qi++; answered=false; draw(); };
        stats();
      });
      stats();
    };
    host.innerHTML = `<div class="row" style="margin-bottom:8px"><button class="btn small" id="afRestart">↺ neu mischen</button><span class="small" style="margin-left:auto">6 zufällige Fälle je Runde</span></div>
      <div class="bzBox"><div id="afMain"></div><div class="vreads" id="afStats" style="margin-top:8px"></div></div>
      <details class="bzScheme"><summary>📖 Prüfungsschema Anfechtung (aufklappen)</summary>
        <ol style="margin:8px 0 0;padding-left:20px;line-height:1.6">
          <li><b>Anfechtungsgrund</b> – §§ 119 I (Inhalts-/Erklärungsirrtum), 119 II (Eigenschaftsirrtum), 120 (Übermittlung) oder 123 (Täuschung/Drohung). <i>Kein</i> Grund: Motivirrtum.</li>
          <li><b>Anfechtungserklärung</b> gegenüber dem Anfechtungsgegner, § 143 I.</li>
          <li><b>Frist:</b> §§ 119, 120 → unverzüglich nach Kenntnis, § 121; § 123 → ein Jahr ab Kenntnis oder Ende der Zwangslage, § 124.</li>
          <li><b>Rechtsfolge:</b> Das Rechtsgeschäft ist von Anfang an nichtig, § 142 I. Bereicherungsausgleich § 812 I 1 Alt. 1.</li>
          <li><b>Vertrauensschaden:</b> Der Anfechtende ersetzt den Schaden, den der andere auf die Gültigkeit vertraut hat, § 122 – <b>nicht</b> das Erfüllungsinteresse.</li>
        </ol>
      </details>`;
    host.querySelector('#afRestart').onclick = start;
    start();
  }
});

})();
(function(){
const esc = (x)=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const V = window.VIS;
const {fmt, readBadge} = window.VISU;
const de = (x,d=2)=>x.toLocaleString('de-DE',{minimumFractionDigits:d, maximumFractionDigits:d});

/* ============================================================
   20) Rentenrechnung: RBF, Barwert, Endwert, ewige Rente (InFi u03)
   ============================================================ */
V.push({ id:'rente', sub:'infi', tex:"\\text{RBF} = \\frac{q^n-1}{q^n(q-1)} = \\frac{1}{r}\\left(1-\\frac{1}{q^n}\\right),\\quad BW = CF\\cdot RBF,\\quad BW_{vor} = BW\\cdot q,\\quad EW = BW\\cdot q^n", title:"Rentenrechnung: RBF, Barwert, Endwert, ewige Rente", match:['Rentenrechnung'],
  blurb:'Der RBF zum Anfassen: CF, Zins r, Laufzeit n und Wachstum g mit Reglern einstellen – du siehst RBF, Barwert, vorschüssigen Barwert, Endwert und die ewige Rente live, dazu die abgezinsten Zahlungen als Balken. Starte mit dem Mini-Beispiel der Einheit (CF 1.000, r 8 %, n 5) und prüfe: BW 3.992,71 €, vorschüssig 4.312,13 €, EW 5.866,60 €.',
  render(host){
    const S = {cf:1000, r:8, n:5, g:2, vor:false};
    host.innerHTML = `
      <div class="vctrls">
        <label class="vc"><span>CF je Periode</span><input type="range" id="rCf" min="100" max="5000" step="100" value="${S.cf}"><b id="rCfV">1.000 €</b></label>
        <label class="vc"><span>Zins r</span><input type="range" id="rR" min="0.5" max="20" step="0.5" value="${S.r}"><b id="rRV">8,0 %</b></label>
        <label class="vc"><span>Perioden n</span><input type="range" id="rN" min="1" max="30" step="1" value="${S.n}"><b id="rNV">5</b></label>
        <label class="vc"><span>Wachstum g</span><input type="range" id="rG" min="-5" max="15" step="0.5" value="${S.g}"><b id="rGV">2,0 %</b></label>
        <label class="vc" style="align-items:center;flex-direction:row;gap:6px"><input type="checkbox" id="rVor" style="width:16px;height:16px"><span>vorschüssig (Zahlung am Periodenanfang)</span></label>
      </div>
      <div class="vreads" id="rRead" style="margin-top:8px"></div>
      <div id="rChart" style="margin-top:8px"></div>
      <div class="vnote">RBF = (q^n − 1)/(q^n·(q − 1)) mit q = 1 + r. Vorschüssig: RBF · q. Endwert: BW · q^n. Ewige Rente: CF/r (nur r > g: CF/(r − g)). Wachsende Annuität: (1/(r − g))·(1 − ((1+g)/(1+r))^n) für r ≠ g.</div>`;

    const val = ()=>{
      const r = S.r/100, q = 1+r, n = S.n, cf = S.cf, g = S.g/100;
      const rbf = (q ** n - 1) / (q ** n * (q - 1));
      const bw = cf * rbf, bwv = bw * q, ref = rbf * q ** n, ew = cf * ref;
      const perp = cf / r, grow = r > g ? cf / (r - g) : null;
      let growAnn = null;
      if(Math.abs(r - g) < 1e-9) growAnn = cf * n / q;
      else if(r > g) growAnn = cf * (1/(r - g)) * (1 - ((1+g)/(1+r)) ** n);
      // abgezinste Zahlungen (Balken)
      const flows = [];
      for(let t=1;t<=n;t++){
        const f = S.vor ? cf / (q ** (t-1)) : cf / (q ** t);
        flows.push(f);
      }
      host.querySelector('#rCfV').textContent = de(cf,0)+' €';
      host.querySelector('#rRV').textContent = de(S.r,1)+' %';
      host.querySelector('#rNV').textContent = String(n);
      host.querySelector('#rGV').textContent = de(S.g,1)+' %';
      host.querySelector('#rRead').innerHTML =
        readBadge('RBF', de(rbf,5), '', 'good') + readBadge('Barwert BW', de(bw,2)+' €') +
        readBadge('vorschüssig ×q', de(bwv,2)+' €') + readBadge('Endwert EW', de(ew,2)+' €') +
        readBadge('ewige Rente CF/r', de(perp,2)+' €') + readBadge('wachsende ewig', grow===null? '— (r≤g)':de(grow,2)+' €', '', grow===null?'bad':'') +
        readBadge('wachsende Annuität', growAnn===null? '— (r≤g)':de(growAnn,2)+' €', '', growAnn===null?'bad':'');
      // chart
      const W = 640, H = 170, padL = 8, padB = 22, maxF = Math.max(...flows, 0.01);
      const bwPx = (W - padL*2) / n;
      const bars = flows.map((f,t)=>{
        const h = Math.max(2, (f/maxF)*(H-padB-14));
        const x = padL + t*bwPx + bwPx*0.15, w = bwPx*0.7, y = H-padB-h;
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#60a5fa" rx="2"/>` +
          (n<=15 ? `<text x="${(x+w/2).toFixed(1)}" y="${H-6}" fill="#8d98b0" font-size="10" text-anchor="middle">t=${t+1}</text>` +
          (n<=10 ? `<text x="${(x+w/2).toFixed(1)}" y="${(y-4).toFixed(1)}" fill="#c7d2fe" font-size="9" text-anchor="middle">${de(f,0)}</text>` : '') : '');
      }).join('');
      host.querySelector('#rChart').innerHTML = `<div class="small" style="margin-bottom:3px">Abgezinste Zahlungen je Periode (Summe = Barwert ${de(bw,2)} €)</div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:#0e1524;border:1px solid var(--line);border-radius:10px">${bars}</svg>`;
    };
    host.querySelector('#rCf').oninput = e=>{ S.cf = +e.target.value; val(); };
    host.querySelector('#rR').oninput = e=>{ S.r = +e.target.value; val(); };
    host.querySelector('#rN').oninput = e=>{ S.n = +e.target.value; val(); };
    host.querySelector('#rG').oninput = e=>{ S.g = +e.target.value; val(); };
    host.querySelector('#rVor').onchange = e=>{ S.vor = e.target.checked; val(); };
    val();
  }
});

})();
