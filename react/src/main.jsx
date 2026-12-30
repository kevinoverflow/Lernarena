import React from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import renderMathInElement from 'katex/dist/contrib/auto-render.mjs';
import './styles/app.css';
import App from './App.jsx';
import { esc, rich, typeset } from './lib/util.js';

window.renderMathInElement = renderMathInElement;
/* visuals.js (Konzeptkarte) greift auf die globalen Helfer des Originals zu */
window.esc = esc; window.rich = rich; window.typeset = typeset;
/* Fehlersammler (für Tests/Diagnose in der Konsole: window.__errs) */
window.__errs = [];
window.addEventListener('error', (e) => window.__errs.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason)));
createRoot(document.getElementById('root')).render(<App />);
