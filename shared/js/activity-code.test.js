// Test del codice del resoconto. Uso: node shared/js/activity-code.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('./activity-code.js');

let errori = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { errori++; console.log('✗ ' + msg); } }

const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'apps.js'), 'utf8'), ctx);
ctx.LogicaLab.apps.filter(a => a.status !== 'soon').forEach(a => ok(C.APP[a.id], 'manca la sigla di ' + a.id + ' in activity-code.js'));
ok(new Set(Object.values(C.APP)).size === Object.keys(C.APP).length, 'sigle tutte diverse');

const act = { id: 'ABCD2345', code: 'LL1-2B-261223-60-A-PA' };
const e = (at, extra) => Object.assign({ app: 'hashi-errori', fascia: 'base', solved: true, errors: 0, hints: 0, solution: false, at: at }, extra);
const sessions = [
  { id: '200-zz9a', startedAt: 200, entries: [], name: 'Ada', title: 'Segreto' },
  { id: '100-ab1c', startedAt: 100, name: 'Ada', intent: { id: 'mia', free: 'testo libero' },
    entries: [e(1), e(3, { app: 'sudoku-regioni', fascia: 'avanzato', solved: false, errors: 2, hints: 3, solution: true }), e(4, { errors: undefined, hints: undefined })],
    left: [e(2, { fascia: 'intermedio', errors: 1, hints: 1 })] }
];
const t = C.build(act, sessions);
ok(/^[0-9A-Z $%*+\-./:]+$/.test(t), 'solo caratteri alfanumerici dei QR: ' + t);
ok(!/ADA|SEGRETO|LIBERO/i.test(t), 'niente nomi né testo libero');
ok(t.startsWith('LLR1*ABCD2345*LL1-2B-261223-60-A-PA*100-AB1C:H11R0.0+H12L1.1+SR3N2.3S+H11R-.-*200-ZZ9A:*'), 'formato: ' + t);
const r = C.parse(t);
ok(r && r.sessioni.length === 2 && r.sessioni[0].id === '100-ab1c', 'si rilegge');
ok(r && r.sessioni[0].prove.map(p => p.esito).join() === 'risolta,lasciata,non risolta,risolta', 'prove in ordine di tempo');
const p = r && r.sessioni[0].prove[2];
ok(p && p.app === 'sudoku-regioni' && p.grado === 3 && p.errori === 2 && p.aiuti === 3 && p.soluzione, 'campi di una prova');
ok(r && r.sessioni[0].prove[3].errori === null, 'conto mancante');
ok(C.parse(t.slice(0, -6)) === null && C.parse(t.replace('R0.0', 'R1.0')) === null, 'codice rovinato: rifiutato');

console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli sul codice del resoconto');
process.exit(errori ? 1 : 0);
