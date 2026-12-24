// Test della progressione dentro il grado. Uso: node ladder.test.js
const L = require('./ladder.js');
let fails = 0;
function ok(c, m) { if (!c) { fails++; console.log('  ✗', m); } }

function gioca(tipi, passi, da) {
  let s = { step: da || 0 };
  const mosse = [];
  tipi.forEach(t => { const r = L.prossimo(s, t, passi); s = r.stato; mosse.push(r.mossa); });
  return { step: s.step, mosse };
}
const S = 'sicura', A = 'aiuti', E = 'errori', R = 'rinuncia';

ok(gioca([S, S], 4).step === 0, 'due prove sicure non bastano');
ok(gioca([S, S, S], 4).step === 1, 'tre prove sicure: si sale');
ok(gioca([S, S, A, S, S], 4).step === 0, 'un aiuto azzera la serie');
ok(gioca([E, E], 4, 2).step === 1, 'due prove con errori: si scende');
ok(gioca([A, A, A], 4, 2).step === 2, 'tre prove con aiuti non bastano per scendere');
ok(gioca([A, A, A, A], 4, 2).step === 1, 'quattro prove con aiuti: si scende');
ok(gioca([R, E], 4, 2).step === 1, 'rinuncia + errori: si scende');
ok(gioca([E, S, E], 4, 2).step === 2, 'una prova sicura recupera un punto di fatica');
ok(gioca([R, R, R, R], 4, 0).step === 0, 'non si scende sotto il primo passo');
ok(gioca([S, S, S, S, S, S], 2).step === 1, 'non si sale oltre l\'ultimo passo');
ok(L.esito({ hints: 0, errors: 0 }) === S, 'esito sicura');
ok(L.esito({ hints: 2, errors: 0 }) === A, 'esito aiuti');
ok(L.esito({ hints: 2, errors: 3 }) === E, 'gli errori pesano più degli aiuti');
ok(L.esito({ hints: 0, errors: 0, solution: true }) === R, 'soluzione vista');
ok(L.esito({ hints: 0, errors: 0 }, true) === R, 'prova lasciata');

console.log(fails ? `\n${fails} controlli falliti` : 'Tutti i controlli superati');
process.exit(fails ? 1 : 0);
