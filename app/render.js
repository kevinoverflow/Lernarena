(()=>{var p=typeof window<"u"&&window.__LERN_API__||(typeof location<"u"?location.origin:"");function f(r){return String(r).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}function w(r){return String(r).split(/(\$\$[\s\S]*?\$\$|\$[^$\n]*\$)/).map((t,o)=>o%2?t:t.replace(/(^|[^\w$])([A-Za-zÄÖÜα-ω][A-Za-z]?(?:(?:_(?:\{[^{}\s]{1,14}\}|[A-Za-z0-9]))|(?:\^(?:\{[^{}\s]{1,14}\}|[A-Za-z0-9])))+)/g,(e,s,i)=>s+"$"+i+"$")).join("")}function c(r){return r=f(r),r=r.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/`([^`]+)`/g,"<code>$1</code>"),w(r)}function x(r){return f(r).replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\n/g,"<br>")}function b(r){let t=String(r||"").replace(/\r/g,"").split(`
`),o=[],e=0,s=[],i=()=>{s.length&&(o.push("<p>"+c(s.join(" "))+"</p>"),s=[])};for(;e<t.length;){let a=t[e];if(/^```/.test(a)){i();let n=[];for(e++;e<t.length&&!/^```/.test(t[e]);)n.push(t[e]),e++;e++,o.push("<pre>"+f(n.join(`
`))+"</pre>");continue}if(/^\s*$/.test(a)){i(),e++;continue}let l=a.match(/^(#{1,4})\s+(.*)$/);if(l){i();let n=Math.min(l[1].length+1,4);o.push("<h"+n+">"+c(l[2])+"</h"+n+">"),e++;continue}if(/^\s*([-*_])\s*\1\s*\1/.test(a)){i(),o.push("<hr>"),e++;continue}if(/^\s*\|.*\|\s*$/.test(a)&&e+1<t.length&&/^\s*\|[\s:|-]+\|\s*$/.test(t[e+1])){i();let n=m=>m.trim().replace(/^\||\|$/g,"").split("|").map(u=>u.trim()),d=n(a);e+=2;let h=[];for(;e<t.length&&/^\s*\|.*\|\s*$/.test(t[e]);)h.push(n(t[e])),e++;o.push("<table><thead><tr>"+d.map(m=>"<th>"+c(m)+"</th>").join("")+"</tr></thead><tbody>"+h.map(m=>"<tr>"+m.map(u=>"<td>"+c(u)+"</td>").join("")+"</tr>").join("")+"</tbody></table>");continue}if(/^\s*>\s?/.test(a)){i();let n=[];for(;e<t.length&&/^\s*>\s?/.test(t[e]);)n.push(t[e].replace(/^\s*>\s?/,"")),e++;o.push("<blockquote>"+n.map(d=>"<p>"+c(d)+"</p>").join("")+"</blockquote>");continue}if(/^\s*[-*]\s+/.test(a)){i();let n=[];for(;e<t.length&&/^\s*[-*]\s+/.test(t[e]);)n.push(t[e].replace(/^\s*[-*]\s+/,"")),e++;o.push("<ul>"+n.map(d=>"<li>"+c(d)+"</li>").join("")+"</ul>");continue}if(/^\s*\d+[.)]\s+/.test(a)){i();let n=[];for(;e<t.length&&/^\s*\d+[.)]\s+/.test(t[e]);)n.push(t[e].replace(/^\s*\d+[.)]\s+/,"")),e++;o.push("<ol>"+n.map(d=>"<li>"+c(d)+"</li>").join("")+"</ol>");continue}s.push(a),e++}return i(),o.join(`
`)}var v=`
html,body{margin:0;padding:0;background:transparent!important;background-image:none!important;color:#191916;-webkit-text-size-adjust:100%;}
body{font-family:'Source Serif 4',Georgia,serif;overflow:hidden;}
#c{color:#191916;font-family:'Source Serif 4',Georgia,serif;font-size:var(--fs,15.5px);line-height:1.72;font-weight:500;word-wrap:break-word;overflow-wrap:anywhere;}
#c p{margin:0 0 .65em;} #c p:last-child{margin-bottom:0;}
#c strong,#c b{font-family:'Space Grotesk',-apple-system,sans-serif;font-weight:700;color:#191916;}
#c em{font-style:italic;}
#c code{font-family:'JetBrains Mono',monospace;font-size:.85em;background:#e8e3d3;color:#7a2a12;padding:0 3px;border-radius:2px;}
#c pre{background:#e8e3d3;padding:8px;font-family:'JetBrains Mono',monospace;font-size:.8em;white-space:pre-wrap;border-radius:2px;}
#c h1,#c h2{font-family:'Instrument Serif',Georgia,serif;font-weight:400;margin:.5em 0 .25em;font-size:1.5em;line-height:1.15;letter-spacing:-.005em;}
#c h3,#c h4{font-family:'JetBrains Mono',monospace;font-size:.6em;letter-spacing:.16em;text-transform:uppercase;color:#67645a;margin:1.1em 0 .3em;font-weight:500;}
#c table{border-collapse:collapse;margin:.5em 0;font-size:.86em;font-family:'Space Grotesk',sans-serif;} #c th,#c td{border:1px solid #d5cfbe;padding:4px 8px;text-align:left;vertical-align:top} #c th{background:#e8e3d3;font-family:'JetBrains Mono',monospace;font-size:.7em;letter-spacing:.08em;color:#67645a}
#c blockquote{background:#e8e3d3;border-left:3px solid #ff5b23;margin:.5em 0;padding:6px 10px} #c blockquote p{margin:0 0 .3em}
#c ul,#c ol{margin:.2em 0 .65em;padding-left:1.3em} #c li{margin:.15em 0}
#c hr{border:0;border-top:1px solid #d5cfbe;margin:.8em 0}
#c .katex{font-size:1.08em;} #c .katex-display{margin:.5em 0;overflow-x:auto;overflow-y:hidden;}
#c .term{border-bottom:1px dashed #a53a14;cursor:pointer;color:inherit;}
`,S=`
:root{--sink:#e8e5da;--sdim:#a1aca3;--srule:#2a312d;--srule2:rgba(235,233,225,.16)}
html,body{margin:0;padding:0;background:transparent!important;background-image:none!important;color:#e8e5da;-webkit-text-size-adjust:100%;}
body{font-family:'Space Grotesk',-apple-system,sans-serif;overflow:hidden;}
#c{color:#e8e5da;font-family:'Space Grotesk',-apple-system,sans-serif;font-size:var(--fs,14px);line-height:1.6;word-wrap:break-word;overflow-wrap:anywhere;}
#c p{margin:0 0 .5em;} #c p:last-child{margin-bottom:0;}
#c strong,#c b{font-weight:700;color:#e8e5da;}
#c code{font-family:'JetBrains Mono',monospace;font-size:.86em;background:#171b19;color:#ffb08a;padding:0 3px;border-radius:2px;}
#c pre{background:#171b19;padding:8px;font-family:'JetBrains Mono',monospace;font-size:.82em;white-space:pre-wrap;border-radius:2px;}
#c ul,#c ol{margin:.2em 0 .5em;padding-left:1.3em} #c li{margin:.1em 0}
#c h1,#c h2,#c h3,#c h4{font-family:'Instrument Serif',Georgia,serif;font-weight:400;margin:.5em 0 .2em;font-size:1.25em;line-height:1.2;}
#c blockquote{border-left:3px solid #ff5b23;margin:.4em 0;padding:2px 10px;color:#a1aca3}
#c a{color:#ff5b23}
#c .katex{font-size:1.12em;color:#e8e5da;} #c .katex-display{margin:.5em 0;overflow-x:auto;overflow-y:hidden;}
#c .term{border-bottom:1px dashed #ff5b23;cursor:pointer;color:#e8e5da;}
`,k=`
:root{--sink:#e8e5da;--sdim:#a1aca3;--srule:#2a312d;--srule2:rgba(235,233,225,.16)}
html,body{margin:0;padding:0;background:transparent!important;background-image:none!important;color:#e8e5da;-webkit-text-size-adjust:100%;}
body{font-family:'Source Serif 4',Georgia,serif;overflow:hidden;}
#c{color:#e8e5da;font-family:'Source Serif 4',Georgia,serif;font-size:var(--fs,16.5px);line-height:1.72;font-weight:400;word-wrap:break-word;overflow-wrap:anywhere;}
#c p{margin:0 0 .65em;} #c p:last-child{margin-bottom:0;}
#c strong,#c b{font-family:'Space Grotesk',sans-serif;font-weight:700;color:#f1ede1;}
#c em{font-style:italic;}
#c code{font-family:'JetBrains Mono',monospace;font-size:.85em;background:#1a1f1c;color:#ffb08a;padding:0 3px;border-radius:2px;}
#c pre{background:#1a1f1c;padding:8px;font-family:'JetBrains Mono',monospace;font-size:.8em;white-space:pre-wrap;border-radius:4px;color:#e8e5da;}
#c h1,#c h2{font-family:'Instrument Serif',Georgia,serif;font-weight:400;margin:.6em 0 .25em;font-size:1.55em;line-height:1.15;letter-spacing:-.005em;color:#e8e5da;}
#c h3,#c h4{font-family:'JetBrains Mono',monospace;font-size:.62em;letter-spacing:.16em;text-transform:uppercase;color:#a1aca3;margin:1.1em 0 .3em;font-weight:500;}
#c table{border-collapse:collapse;margin:.5em 0;font-size:.86em;font-family:'Space Grotesk',sans-serif;} #c th,#c td{border:1px solid #2a312d;padding:4px 8px;text-align:left;vertical-align:top} #c th{background:#1a1f1c;font-family:'JetBrains Mono',monospace;font-size:.7em;letter-spacing:.08em;color:#a1aca3}
#c blockquote{background:#1a1f1c;border-left:3px solid #ff5b23;margin:.5em 0;padding:6px 12px;border-radius:3px} #c blockquote p{margin:0 0 .3em}
#c ul,#c ol{margin:.2em 0 .65em;padding-left:1.3em} #c li{margin:.15em 0}
#c hr{border:0;border-top:1px solid rgba(235,233,225,.12);margin:.8em 0}
#c a{color:#ff7a4c}
#c .katex{font-size:1.06em;color:#e8e5da;} #c .katex-display{margin:.5em 0;overflow-x:auto;overflow-y:hidden;}
#c .term{border-bottom:1px dashed #ff5b23;cursor:pointer;color:inherit;}
.termpop{background:#121513!important;border:1px solid #2a312d!important;border-radius:10px!important;color:#e8e5da!important;box-shadow:0 16px 40px rgba(0,0,0,.55)!important;font-family:'Space Grotesk',sans-serif!important;}
.termpop b{color:#ff7a4c!important;font-family:'Space Grotesk',sans-serif!important;font-weight:700!important;}
.termpop .md{color:#e8e5da!important;font-family:'Source Serif 4',Georgia,serif!important;font-size:14.5px!important;line-height:1.55!important;}
.termpop .md strong{color:#f1ede1!important;}
`,_=r=>{let t=typeof r=="string"?r:r?"paper":"dark";return t==="paper"?v:t==="reading"?k:S},E=r=>`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="${p}/katex/katex.min.css">
<link rel="stylesheet" href="${p}/lernarena.css">
<style>${_(r)}</style>
</head><body>`,$=r=>`<script>
function __lernH(){ try {
  var h = Math.ceil(Math.max(document.body.scrollHeight, document.documentElement.scrollHeight, document.body.offsetHeight));
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(String(h));
  if (window.parent && window.parent !== window) window.parent.postMessage({ __lernH: true, id: ${JSON.stringify(r)}, h: h }, '*');
} catch(e){} }
window.addEventListener('load', __lernH); setTimeout(__lernH, 50); setTimeout(__lernH, 250); setTimeout(__lernH, 700);
if (window.ResizeObserver) { try { new ResizeObserver(function(){ window.requestAnimationFrame(__lernH); }).observe(document.body); } catch(e){} }
<\/script>`,T=`<script>
window.__typeset = function(){ try {
  if (window.renderMathInElement) { var BS = String.fromCharCode(92); renderMathInElement(document.getElementById('c'), {
    delimiters: [{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},{left:BS+'[',right:BS+']',display:true},{left:BS+'(',right:BS+')',display:false}],
    throwOnError: false, ignoredTags: ['script','style','textarea','code','pre'] }); }
} catch(e){} };
<\/script>`,z=`(function(glossary){
  var root = document.getElementById('c');
  if (!glossary || !glossary.length || !root) return;
  var terms = glossary.slice().sort(function(a,b){ return b.t.length - a.t.length; }).slice(0,120);
  var counts = {};
  var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function(n){
    if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
    var p = n.parentElement; if (!p) return NodeFilter.FILTER_REJECT;
    if (/^(CODE|PRE|TEXTAREA|SCRIPT|STYLE|SVG)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
    if (p.closest && p.closest('.term')) return NodeFilter.FILTER_REJECT;
    if (p.closest && p.closest('.katex')) return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT; } });
  var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(function(node){
    var text = node.nodeValue, changed = false;
    for (var k=0;k<terms.length;k++){
      var g = terms[k];
      if ((counts[g.t]||0) >= 2) continue;
      if (g.t.length < 4) continue;
      var i = text.toLowerCase().indexOf(g.t.toLowerCase());
      if (i < 0) continue;
      var before = text.slice(0,i), hit = text.slice(i, i+g.t.length), after = text.slice(i+g.t.length);
      var frag = document.createDocumentFragment();
      if (before) frag.appendChild(document.createTextNode(before));
      var sp = document.createElement('span'); sp.className = 'term'; sp.textContent = hit; sp.dataset.def = g.d; sp.dataset.term = g.t;
      frag.appendChild(sp);
      if (after) frag.appendChild(document.createTextNode(after));
      node.parentNode.replaceChild(frag, node);
      counts[g.t] = (counts[g.t]||0)+1; changed = true; break;
    }
  });
  var tp = null;
  function close(){ if (tp) { tp.remove(); tp = null; } }
  root.addEventListener('click', function(ev){
    var t = ev.target && ev.target.closest ? ev.target.closest('.term') : null;
    if (!t) return;
    ev.stopPropagation(); close();
    var r = t.getBoundingClientRect();
    var w = Math.min(320, window.innerWidth - 16);
    var d = document.createElement('div'); d.className = 'termpop'; d.style.position = 'absolute'; d.style.width = w + 'px';
    d.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + 'px';
    d.style.top = (r.bottom + window.scrollY + 6) + 'px';
    var b = document.createElement('b'); b.textContent = t.dataset.term; d.appendChild(b);
    var body = document.createElement('div'); body.className = 'md';
    body.innerHTML = String(t.dataset.def||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\\*\\*([^*]+)\\*\\*/g,'<strong>$1</strong>').replace(/\\n/g,'<br>');
    d.appendChild(body); document.body.appendChild(d); tp = d;
    setTimeout(function(){ document.addEventListener('click', close, { once: true }); }, 0);
    setTimeout(window.__lernH, 60);
  });
  var obs = window.ResizeObserver; if (obs) { try { new obs(function(){ window.requestAnimationFrame(function(){ if (window.__lernH) window.__lernH(); }); }).observe(document.body); } catch(e){} }
})(__GLOSSARY__);
`;function B(r){return`<script src="${p}/katex/katex.min.js"><\/script><script src="${p}/katex/contrib/auto-render.min.js"><\/script>`+(r||"")}var y=`<script>
window.esc = function(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); };
window.rich = function(t){ var BS = String.fromCharCode(92), s = String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'); s = s.replace(new RegExp(BS + BS + '*([^*]+)' + BS + BS + '*', 'g'), '<strong>$1</strong>'); s = s.replace(new RegExp(BS + 'n', 'g'), '<br>'); return s; };
window.typeset = function(node){ try { if (window.renderMathInElement && node) { var BS = String.fromCharCode(92); renderMathInElement(node, { delimiters: [{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},{left:BS+'[',right:BS+']',display:true},{left:BS+'(',right:BS+')',display:false}], throwOnError: false, ignoredTags: ['script','style','textarea','code','pre'] }); } } catch(e){} };
<\/script>`;function g({html:r,paper:t=!1,theme:o=null,fontSize:e=null,id:s="x",scripts:i="",libsExtra:a=""}){let l=o||t,n=e?`:root{--fs:${e}px;}`:"";return E(l).replace("</head>",`<style>${n}</style></head>`)+`<div id="c">${r||""}</div>`+B(a)+T+"<script>window.__typeset && window.__typeset();<\/script>"+(i||"")+$(s)+"</body></html>"}function C({md:r,glossary:t,fontSize:o,id:e,theme:s="reading"}){let i=b(r),l=`<script>${z.replace("__GLOSSARY__",JSON.stringify(t||[]))}<\/script><script>window.__typeset && window.__typeset();<\/script>`;return g({html:i,theme:s,fontSize:o,id:e,scripts:l})}function M({visualId:r,fontSize:t,id:o}){let e=y+`<script src="${p}/visuals.js"><\/script>`,s=`<script>
(function(){
  var vis = (window.VIS || []).filter(function(v){ return v.id === ${JSON.stringify(r)}; })[0];
  var host = document.getElementById('vhost');
  var texEl = document.getElementById('vtex');
  if (vis && vis.tex && texEl) { texEl.className = 'vformula'; texEl.innerHTML = String(vis.tex).split('|||').map(function(t){ return '$$' + t + '$$'; }).join('<br>'); }
  if (vis) { try { vis.render(host); } catch(e) { host.innerHTML = '<div class="fb no">Fehler beim Rendern: ' + String(e && e.message || e) + '</div>'; } }
  else { host.innerHTML = '<div class="small">Visual nicht gefunden.</div>'; }
  if (window.__typeset) window.__typeset();
})();
<\/script>`;return g({html:'<div id="vtex"></div><div id="vhost"></div>',paper:!1,fontSize:t||14,id:o,scripts:s,libsExtra:e}).replace("</style>","#c{padding:0} #vtex{margin-bottom:10px} #vtex .katex-display{margin:0 0 .4em} .vsvgbox svg{max-width:100%;height:auto} .vrow{display:block} .vreads{display:block;margin-top:8px}</style>")}function R({title:r,nuggets:t,id:o}){let e=y+`<script src="${p}/visuals.js"><\/script>`,i=`<script>
(function(){
  try { window.drawConceptMap(document.getElementById('host'), ${JSON.stringify({title:r,nuggets:t})}); } catch(e) { document.getElementById('host').innerHTML = '<div class="fb no">Fehler: ' + String(e && e.message || e) + '</div>'; }
  if (window.__typeset) window.__typeset();
})();
<\/script>`;return g({html:'<div id="host"></div>',paper:!1,fontSize:14,id:o,scripts:i,libsExtra:e}).replace("</style>","body{background:#121513!important} .cmtext{fill:#dbe4ff!important;font-family:Space Grotesk,sans-serif;font-size:12px} #c{padding:0}</style>")}typeof window<"u"&&(window.LernHtml={esc:f,wrapTok:w,inlineMd:c,rich:x,mdToHtml:b,fragmentDoc:g,readerSectionDoc:C,visualDoc:M,conceptMapDoc:R});})();
