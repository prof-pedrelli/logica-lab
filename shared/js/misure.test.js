/* Controlli sulle misure: node shared/js/misure.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const store = {};
const ctx = {
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  },
  innerWidth: 1366, innerHeight: 700, Math: Math, Date: Date
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'misure.js'), 'utf8'), ctx, { filename: 'misure.js' });
const M = ctx.LogicaLab.misure;
const ultima = () => M.leggi().prove[M.leggi().prove.length - 1];
const conto = () => ({ level: 'Sfida', hints: 0, errors: 0, solution: false });
const schema = { level: 'base', step: 1, seed: 42 };

/* Codici degli schemi */
assert.strictEqual(M.codice(schema), 'base-p1-s42');
assert.strictEqual(M.codice(schema, true), 'base-p1-s42-ok');
assert.strictEqual(M.codice({ n: 8, k: 2, seed: 7, regions: [0] }), 'SB8k2-s7');
assert.strictEqual(M.codice({ n: 2, regions: [0, 0, 1, 1], stars: [[0, 1], [1, 0]] }), 'SB2-0011-10');

/* Una prova: mosse, errori, aiuti, conclusione */
const t = conto();
M.prova('sudoku-errori', schema, t);
assert.ok(t.mid);
assert.strictEqual(ultima().esito, 'aperta');
assert.strictEqual(ultima().primoIncontro, true);
assert.strictEqual(ultima().finestra, '1366x700');
M.mossa(); M.mossa(); M.annulla(); M.ricomincia();
t.errors = 2; t.hints = 1; M.conto(t);
M.fine(t, true);
M.mossa(); M.lascia(t);                       // dopo la conclusione non cambia più nulla
let p = ultima();
assert.deepStrictEqual([p.esito, p.mosse, p.annullamenti, p.ricominciamenti, p.errori, p.aiuti], ['risolta', 2, 1, 1, 2, 1]);

/* Ripresa dopo aver ricaricato: stessa prova, non una nuova */
const t2 = conto();
M.prova('sudoku-errori', schema, t2);
assert.strictEqual(ultima().primoIncontro, false);
M.mossa();
M.prova('sudoku-errori', schema, t2);
assert.strictEqual(M.leggi().prove.length, 2);
M.lascia(t2);
assert.strictEqual(ultima().esito, 'lasciata');
assert.strictEqual(ultima().mosse, 1);

/* Un conto che non è della prova sullo schermo (per esempio «Rifai») non tocca nulla */
M.fine(conto(), true);
assert.strictEqual(ultima().esito, 'lasciata');

/* Partita già conclusa prima che si registrasse: niente */
M.prova('sudoku-errori', schema, conto(), { finished: true });
assert.strictEqual(M.leggi().prove.length, 2);

/* Mai identificativi di sessione o lezione, né testi; errori tecnici senza messaggio */
M.prova('hashi-errori', schema, conto());
M.guasto('TypeError', 'https://esempio.it/shared/js/hashi.js?x=1', 12);
M.guasto('TypeError', 'https://esempio.it/shared/js/hashi.js', 12);
assert.strictEqual(JSON.stringify(ultima().guasti), JSON.stringify([{ tipo: 'TypeError', file: 'js/hashi.js', riga: 12 }]));

/* CSV */
const righe = M.csv().trim().split('\r\n');
assert.strictEqual(righe.length, 4);
assert.ok(righe.every(r => r.split(';').length === righe[0].split(';').length));
assert.ok(righe[3].includes('non conclusa'));
assert.ok(righe[0].includes(';passo;dimensione schema;'));
assert.ok(M.csv().includes(t.mid));                    // numero casuale della riga
assert.strictEqual(ultima().passo, 2);
assert.ok(!JSON.stringify(M.leggi().prove).includes('lez'));   // nessun segno di lezione nei riepiloghi

/* Rifacimento: tentativo a sé; la partita in corso non cambia */
let rifacendo = false, lezione = 1;
ctx.LogicaLab.replay = { active: () => rifacendo };
ctx.LogicaLab.lesson = { sync: () => ({ def: { startedAt: lezione } }) };
const partita = conto();
M.prova('sudoku-errori', { level: 'base', step: 0, seed: 1, n: 6 }, partita);
const idPartita = partita.mid;
rifacendo = true;
const bis = conto();
M.rifai('sudoku-errori', schema, bis);
M.mossa();
assert.deepStrictEqual([ultima().rifacimento, ultima().mosse], [true, 1]);
M.fine(bis, true);
assert.strictEqual(ultima().esito, 'risolta');
rifacendo = false;
M.lascia(bis);
M.prova('sudoku-errori', schema, partita);
const riga = () => M.leggi().prove.find(x => x.id === idPartita);
assert.deepStrictEqual([riga().esito, riga().mosse, riga().ripresa], ['aperta', 0, false]);

/* Ripresa in un'altra lezione */
lezione = 2;
M.conto(partita);
assert.strictEqual(riga().ripresa, true);
assert.strictEqual(M.leggi().prove.length, 1);          // lezione nuova: resta solo la prova sullo schermo
delete ctx.LogicaLab.replay;
delete ctx.LogicaLab.lesson;

/* Scadenza a 7 giorni e cancellazione */
const GIORNO = 24 * 60 * 60 * 1000;
M.pulisci(Date.now() + 6 * GIORNO);
assert.strictEqual(M.leggi().prove.length, 1);
M.pulisci(Date.now() + 7 * GIORNO);
assert.strictEqual(M.leggi().prove.length, 0);
M.prova('hashi-errori', schema, t2);
assert.strictEqual(M.leggi().prove.length, 1);
M.cancella();
assert.strictEqual(M.leggi().prove.length, 0);

/* Una lezione alla volta */
let def = null;
ctx.LogicaLab.lesson = { sync: () => ({ def: def }) };
const t0 = Date.now();
const nuova = seed => { const c = conto(); M.prova('sudoku-errori', { level: 'esploratore', step: 0, seed: seed, n: 6 }, c); return c; };
nuova(1);                                                   // prima che la lezione parta
def = { startedAt: 1, endsAt: t0 + 3600000 };
const due_ = nuova(2);
assert.strictEqual(M.leggi().prove.length, 2);              // stessa lezione
const num = M.leggi().lezione.num;
def = null;
nuova(3);                                                   // dopo la fine: è della prossima
assert.strictEqual(M.leggi().prove.filter(p => p.dopo).length, 1);
def = { startedAt: 2, endsAt: t0 + 3600000 };
nuova(4);
assert.strictEqual(M.leggi().prove.map(p => p.schema.split('-s')[1]).join(), '3,4');
assert.notStrictEqual(M.leggi().lezione.num, num);
/* Il codice inserito a lezione in corso subentra: non cancella */
ctx.LogicaLab.activity = { current: () => ({ code: 'LL1-2B-261226-60-A-XX' }) };
ctx.LogicaLab.lesson = { sync: () => ({ off: { id: 'ABC' } }) };
nuova(5);
assert.strictEqual(M.leggi().prove.length, 3);
assert.strictEqual(M.leggi().lezione.codice, 'LL1-2B-261226-60-A-XX');
/* Un altro codice: lezione nuova */
ctx.LogicaLab.activity = { current: () => ({ code: 'LL1-3C-261226-60-B-XX' }) };
nuova(6);
assert.strictEqual(M.leggi().prove.length, 1);

console.log('OK: misure');
