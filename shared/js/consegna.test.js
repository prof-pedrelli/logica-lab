/* Controlli sul testo da consegnare: node shared/js/consegna.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const store = {};
const ctx = {
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  innerWidth: 1366, innerHeight: 657, Math: Math, Date: Date
};
ctx.window = ctx;
vm.createContext(ctx);
['misure.js', 'activity-code.js', 'consegna.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx, { filename: f }));
const M = ctx.LogicaLab.misure, C = ctx.LogicaLab.consegna;
const conto = grado => ({ level: grado || 'Passeggiata', hints: 0, errors: 0, solution: false });

const a = conto();
M.prova('sudoku-errori', { level: 'esploratore', step: 0, seed: 1840520252, n: 6 }, a, { valid: true });
M.mossa(); a.errors = 1; M.fine(a, true);
const b = conto('Sfida');
M.prova('star-battle-errori', { n: 2, step: 1, regions: [0, 0, 1, 1], stars: [[0, 1], [1, 0]] }, b);
M.guasto('Type Error;*', 'https://x/js/a,b.js', 3);
M.guasto('risorsa', 'https://x/img/c.png', 0);
M.lascia(b);

const db = M.leggi();
const testo = C.testo(db);
assert.ok(testo.startsWith('LLD1*-*' + db.lezione.num + '*'));
assert.ok(testo.includes('SE,1,1,6,1840520252+,R,'));
const r = C.leggi(testo);
assert.ok(r);
assert.strictEqual(r.prove.length, 2);
const uguali = ['app', 'versione', 'schema', 'grado', 'passo', 'dimensione', 'esito', 'mosse', 'errori', 'primoClic', 'primoIncontro', 'rifacimento', 'ripresa', 'finestra'];
db.prove.forEach((p, i) => uguali.forEach(k => assert.strictEqual(r.prove[i][k], p[k], k)));
assert.strictEqual(r.prove[1].guasti.length, 2);

/* Incollato con a capo, doppio invio, testo tagliato */
const incollato = testo.replace(/;/g, ';\n') + '\n' + testo + '\n' + testo.slice(0, 40);
const x = C.raccogli(incollato);
assert.deepStrictEqual([x.resoconti.length, x.doppi, x.rotti], [1, 1, 1]);
assert.strictEqual(C.leggi(testo.replace('1840520252', '1840520253')), null);

const csv = M.tabella(r.prove, r.guasti, [['lezione', 'codice lezione']]).trim().split('\r\n');
assert.strictEqual(csv.length, 3);
assert.ok(csv.every(l => l.split(';').length === csv[0].split(';').length));

console.log('OK: consegna (' + testo.length + ' caratteri per 2 prove)');
