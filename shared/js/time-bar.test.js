/* Controlli sulla barra a minuti: node shared/js/time-bar.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let adesso = 0, sum = null, leggi = null, ridotto = false;
const animazioni = [];
function elemento() {
  const attr = {};
  return { style: {}, isConnected: true, setAttribute(k, v) { attr[k] = v; }, getAttribute(k) { return k in attr ? attr[k] : null; },
    appendChild(c) { this.figlio = c; }, animate(passi, opz) { animazioni.push({ passi, opz }); return { cancel() {} }; } };
}
const ctx = {
  document: { createElement: elemento, hidden: false, documentElement: { getAttribute: () => null } },
  Date: { now: () => adesso }, setInterval(fn) { leggi = fn; }, matchMedia: () => ({ matches: ridotto })
};
ctx.window = ctx;
ctx.LogicaLab = { session: { summary: () => sum, goalStatus: () => ({ text: 'circa 1 di 10 minuti' }) } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', 'time-bar.js'), 'utf8'), ctx);
const T = ctx.LogicaLab.timeBar;

let errori = 0, prove = 0;
function ok(c, m) { prove++; if (!c) { errori++; console.log('✗ ' + m); } }
const S = (ms, n, id) => ({ id: id || 's1', activeMs: ms, goal: { type: 'minuti', n: n || 10 } });
const passa = ms => { sum = S(ms); adesso += 5000; leggi(); };

ok(T.node(null) === null, 'senza sessione niente barra');
ok(T.node({ goal: { type: 'libera' } }) === null, 'libera: niente barra');
ok(T.node({ goal: { type: 'schemi', n: 5 } }) === null, 'prove: niente barra');
ok(T.frazione(30000, 10) === 0.05, 'frazione sui millisecondi, non sui minuti arrotondati');
ok(T.frazione(99 * 60000, 10) === 1, 'al massimo 100%');

const b = T.node(S(60000));
ok(b.figlio.style.width === '10%' && animazioni.length === 0, 'alla comparsa è già al valore');
ok(b.getAttribute('role') === 'progressbar' && b.getAttribute('aria-valuetext') === 'circa 1 di 10 minuti', 'testo per lettori di schermo');
ok(T.node(S(60000)) === b && animazioni.length === 0, 'ridisegno: stesso elemento, nessun nuovo movimento');
passa(65000);
ok(animazioni.length === 1 && animazioni[0].passi[0].width === '10%' && animazioni[0].opz.easing === 'linear', 'avanza in modo lineare dal valore precedente');
passa(65000);
ok(animazioni.length === 1, 'tempo fermo: barra ferma');
ridotto = true; passa(70000);
ok(animazioni.length === 1 && b.figlio.style.width === (70000 / 600000 * 100) + '%', 'movimento ridotto: senza transizione');
ridotto = false;
T.node(S(30000, 10, 's2'));
ok(animazioni.length === 1 && b.figlio.style.width === '5%', 'altra sessione: va subito al suo valore');

console.log((prove - errori) + '/' + prove + ' controlli passati');
process.exit(errori ? 1 : 0);
