/* Controllo dei contrasti dei temi (WCAG 2.1 AA).
   Uso:  node shared/css/contrasto.test.js
   Legge shared/css/base.css (valori predefiniti) e shared/css/themes.css (temi) e verifica,
   per ogni combinazione tema × tavolozza di stato, che le coppie di colori usate dai
   componenti rispettino le soglie: 4,5:1 per il testo, 3:1 per bordi dei controlli e focus. */
'use strict';
const fs = require('fs');
const path = require('path');

const base = fs.readFileSync(path.join(__dirname, 'base.css'), 'utf8');
const themes = fs.readFileSync(path.join(__dirname, 'themes.css'), 'utf8');

/* ---------- lettura dei token ---------- */
function tokensOf(block) {
  const out = {};
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m;
  while ((m = re.exec(block))) out[m[1]] = m[2].trim();
  return out;
}
function blocksFor(css, selectorRegex) {
  const all = {};
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (selectorRegex.test(sel)) Object.assign(all, tokensOf(m[2]));
  }
  return all;
}

/* ---------- colori ---------- */
function hex(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
function lum([r, g, b]) {
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(a, b) {
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/* Risolve un valore: #hex, oppure color-mix(in srgb, var(--x) P%, var(--y)) */
function resolve(value, t) {
  value = value.trim();
  if (value[0] === '#') return hex(value);
  let m = value.match(/^var\((--[a-z0-9-]+)\)$/);
  if (m) return resolve(t[m[1]], t);
  m = value.match(/^color-mix\(in srgb,\s*(.+?)\s+(\d+)%,\s*(.+)\)$/);
  if (m) {
    const a = resolve(m[1], t), b = resolve(m[3], t), p = +m[2] / 100;
    return a.map((v, i) => Math.round(v * p + b[i] * (1 - p)));
  }
  throw new Error('Valore non riconosciuto: ' + value);
}

/* ---------- combinazioni da provare ---------- */
const TEMI = ['chiaro', 'scuro', 'contrasto', 'carta'];
const STATI = ['standard', 'daltonici'];

function build(tema, stati) {
  const t = Object.assign({}, blocksFor(base, /^:root$/));
  Object.assign(t, blocksFor(themes, new RegExp('^:root\\[data-tema="' + tema + '"\\]$')));
  if (stati === 'daltonici') {
    Object.assign(t, blocksFor(themes, /^:root\[data-stati="daltonici"\]$/));
    Object.assign(t, blocksFor(themes, new RegExp('^:root\\[data-stati="daltonici"\\]\\[data-tema="' + tema + '"\\]')));
    // il selettore chiaro+carta è un elenco: lo gestiamo a parte
    if (tema === 'chiaro' || tema === 'carta') {
      const re = /:root\[data-stati="daltonici"\]\[data-tema="chiaro"\],\s*:root\[data-stati="daltonici"\]\[data-tema="carta"\]\s*\{([^}]*)\}/;
      const m = themes.match(re);
      if (m) Object.assign(t, tokensOf(m[1]));
    }
  }
  return t;
}

/* [primo piano, sfondo, soglia, descrizione] */
const COPPIE = [];
['--bg', '--surface', '--surface-2'].forEach(s => {
  COPPIE.push(['--text', s, 4.5, 'testo su ' + s]);
  COPPIE.push(['--text-soft', s, 4.5, 'testo di supporto su ' + s]);
  COPPIE.push(['--brand', s, 4.5, 'link e testo brand su ' + s]);
  COPPIE.push(['--brand-dark', s, 4.5, 'testo brand scuro su ' + s]);
});
['--bg', '--surface', '--surface-2'].forEach(s => {
  ['ok-text', 'hint-text', 'mark-text'].forEach(k => COPPIE.push(['--' + k, s, 4.5, k + ' come testo su ' + s]));
});
['--bg', '--surface'].forEach(s => {
  COPPIE.push(['--control-line', s, 3, 'bordo dei controlli su ' + s]);
  COPPIE.push(['--focus', s, 3, 'anello di focus su ' + s]);
  ['ok', 'hint', 'mark'].forEach(k => COPPIE.push(['--' + k, s, 4.5, k + ' come testo su ' + s]));
});
for (let n = 0; n < 8; n++) {
  COPPIE.push(['--text', '--r' + n, 4.5, 'testo e stelle sulla regione r' + n]);
  COPPIE.push(['--brand-dark', '--r' + n, 3, 'stella dell\'utente sulla regione r' + n]);
}
COPPIE.push(['--on-brand', '--brand', 4.5, 'testo sul pulsante principale']);
COPPIE.push(['--on-brand', '--brand-dark', 4.5, 'testo sul pulsante principale (hover)']);
COPPIE.push(['--brand-dark', '--brand-soft', 4.5, 'testo su brand-soft']);
COPPIE.push(['--text', '--brand-soft', 4.5, 'testo su brand-soft (elenchi, riquadri)']);
['ok', 'hint', 'mark'].forEach(k => {
  COPPIE.push(['--' + k + '-text', '--' + k + '-soft', 4.5, k + '-text su ' + k + '-soft']);
  COPPIE.push(['--text', '--' + k + '-soft', 4.5, 'testo su ' + k + '-soft']);
  COPPIE.push(['--' + k, '--' + k + '-soft', 4.5, k + ' su ' + k + '-soft']);
});

let falliti = 0, controlli = 0;
TEMI.forEach(tema => STATI.forEach(stati => {
  const t = build(tema, stati);
  COPPIE.forEach(([fg, bg, soglia, desc]) => {
    controlli++;
    let r;
    try { r = ratio(resolve(t[fg], t), resolve(t[bg], t)); }
    catch (e) { falliti++; console.log('ERRORE', tema, stati, desc, e.message); return; }
    if (r + 1e-9 < soglia) {
      falliti++;
      console.log('✗ ' + tema + ' / ' + stati + ' — ' + desc + ': ' + r.toFixed(2) + ':1 (serve ' + soglia + ')');
    }
  });
}));


/* ---------- Colore della sessione (cornice, fascia, tessere) ----------
   Per ogni colore proposto e per ogni tema (l'alto contrasto resta nero e giallo, vedi themes.css). */
const COLORI = ['blu', 'turchese', 'verde', 'viola', 'arancio', 'ardesia'];
COLORI.forEach(id => ['chiaro', 'scuro', 'carta', 'contrasto'].forEach(tema => {
  const t = build(tema, 'standard');
  t['--sess'] = t['--brand']; t['--sess-on'] = t['--on-brand']; t['--sess-soft'] = t['--brand-soft'];
  if (id !== 'blu' && tema !== 'contrasto') {
    Object.assign(t, blocksFor(themes, new RegExp('^:root\\[data-sessione="' + id + '"\\]')));
    if (tema === 'scuro') Object.assign(t, blocksFor(themes, new RegExp('^:root\\[data-tema="scuro"\\]\\[data-sessione="' + id + '"\\]')));
  }
  [
    ['--sess-on', '--sess', 4.5, 'testo sull\'intestazione e sulle tessere risolte'],
    ['--text', '--sess-soft', 4.5, 'testo sulle tessere esaminate'],
    ['--sess', '--bg', 3, 'cornice sul fondo della pagina'],
    ['--sess', '--surface', 3, 'bordo di fascia e tessere sulle schede'],
    ['--sess', '--sess-soft', 3, 'bordo delle tessere esaminate']
  ].forEach(([fg, bg, soglia, desc]) => {
    controlli++;
    const r = ratio(resolve(t[fg], t), resolve(t[bg], t));
    if (r + 1e-9 < soglia) { falliti++; console.log('✗ sessione ' + id + ' / ' + tema + ' — ' + desc + ': ' + r.toFixed(2) + ':1 (serve ' + soglia + ')'); }
  });
}));

/* Il tema chiaro in themes.css deve coincidere con i valori predefiniti di base.css */
const predef = blocksFor(base, /^:root$/);
const chiaro = blocksFor(themes, /^:root\[data-tema="chiaro"\]$/);
Object.keys(chiaro).forEach(k => {
  if (predef[k] !== undefined && predef[k] !== chiaro[k]) {
    falliti++;
    console.log('✗ ' + k + ': base.css (' + predef[k] + ') e tema chiaro (' + chiaro[k] + ') non coincidono');
  }
});

console.log(controlli + ' controlli, ' + falliti + ' da correggere');
process.exit(falliti ? 1 : 0);
