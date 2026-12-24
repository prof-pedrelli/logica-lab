'use strict';
/* Uso: node shared/js/tiles.test.js */
global.window = global; global.document = undefined;
require('../../../nucleo/v1/js/tiles-core.js');
const T = LogicaLab.tilesCore;
let ko = 0, n = 0;
function ck(c, m) { n++; if (!c) { ko++; console.log('KO:', m); } }
const P = (...k) => k.map(x => ({ solved: x !== 'e', helped: x === 'a', level: 'esploratore', fascia: 'base', app: 'x', appTitle: 'X: y' }));
const kinds = r => r.tiles.map(t => t.kind).join(',');

let r = T.build({ goal: { type: 'schemi', n: 4 }, path: P('r', 'a', 'e') });
ck(kinds(r) === 'risolto,aiutato,esaminato,corso', 'schemi 4, 3 fatti: ' + kinds(r));
ck(!r.plus && r.total === 4 && r.done === 3, 'totali schemi');
ck(T.frase(r) === '3 schemi fatti su 4', 'frase: ' + T.frase(r));
/* con il lessico di una suite le parole cambiano (Logica Lab: «sfide»), senza restano quelle di prima */
LogicaLab.lessico = { fatte: n => n + (n === 1 ? ' prova fatta' : ' prove fatte') };
ck(T.frase(r) === '3 prove fatte su 4' && T.frase(T.build({ goal: { type: 'libera' }, path: P('r') })) === '1 prova fatta', 'frase con il lessico: ' + T.frase(r));
delete LogicaLab.lessico;
ck(T.frase(r) === '3 schemi fatti su 4', 'senza lessico: come prima');
r = T.build({ goal: { type: 'schemi', n: 2 }, path: P('r', 'r', 'r') });
ck(kinds(r) === 'risolto,risolto,risolto,corso', 'oltre l\'obiettivo la fila si allunga: ' + kinds(r));
r = T.build({ goal: { type: 'minuti', n: 15 }, path: P('r') });
ck(kinds(r) === 'risolto,corso,fare,fare,fare', 'minuti: ' + kinds(r));
ck(r.tiles[4].n === 5, 'numerazione');
r = T.build({ goal: { type: 'libera', n: 0 }, path: P('r', 'r') });
ck(kinds(r) === 'risolto,risolto,corso' && r.plus, 'libera con «+»');
r = T.build({ goal: { type: 'libera', n: 0 }, path: [] }, { defaultCount: 20 });
ck(r.tiles.length === 20 && r.tiles[0].kind === 'corso' && !r.plus, 'fila fissa di 20 senza obiettivo');
r = T.build({ goal: { type: 'libera' }, path: P(...Array(60).fill('r')) });
ck(r.tiles.length === 40 && r.hidden === 21 && r.tiles[0].n === 22, 'finestra di 40: ' + r.tiles.length + '/' + r.hidden);
r = T.build(null);
ck(kinds(r) === 'corso' && r.plus, 'senza sessione non rompe');
ck(!/%/.test(T.frase(T.build({ goal: { type: 'schemi', n: 3 }, path: [] }))), 'niente percentuale');
console.log(ko ? ko + ' KO su ' + n : 'OK ' + n + ' controlli');
process.exit(ko ? 1 : 0);
