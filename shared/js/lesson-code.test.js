// Test del codice lezione. Uso: node shared/js/lesson-code.test.js
'use strict';
const C = require('./lesson-code.js');

let fails = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { fails++; console.log('  ✗', msg); } }

const dati = { classe: '2B', data: '2026-12-23', minuti: 60, lezione: 'A' };
const code = C.build(dati);
const oggi = new Date(2026, 11, 23, 9, 0).getTime();

ok(/^LL1-2B-261223-60-A-[2-9A-Z]{2}$/.test(code), 'forma del codice: ' + code);
const r = C.parse(code);
ok(r.ok && r.classe === '2B' && r.data === '2026-12-23' && r.minuti === 60 && r.lezione === 'A' && r.code === code, 'andata e ritorno');
ok(C.check(code, oggi).ok, 'vale oggi');
ok(C.check(code, oggi + 24 * 3600 * 1000).motivo === 'altro-giorno', 'domani non vale');
ok(C.check(code, oggi - 24 * 3600 * 1000).motivo === 'altro-giorno', 'ieri non vale');
ok(C.parse('  ' + code.toLowerCase().replace(/-/g, ' \u2013 ') + '\n').code === code, 'spazi, minuscole e trattini lunghi');

// ogni carattere cambiato e ogni scambio di vicini viene scoperto
const segni = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-';
for (let i = 0; i < code.length; i++) {
  for (const s of segni) {
    if (s === code[i]) continue;
    const x = code.slice(0, i) + s + code.slice(i + 1);
    ok(!C.parse(x).ok, 'carattere cambiato accettato: ' + x);
  }
  if (i + 1 < code.length && code[i] !== code[i + 1]) {
    const x = code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2);
    ok(!C.parse(x).ok, 'scambio accettato: ' + x);
  }
}

// dati fuori dai limiti
[{ classe: '4B' }, { classe: '2' }, { classe: '2BB' }, { data: '2026-02-30' }, { data: '23/12/2026' }, { minuti: 14 }, { minuti: 241 },
 { minuti: 60.5 }, { lezione: '' }, { lezione: 'AB' }].forEach(f => ok(C.build(Object.assign({}, dati, f)) === null, 'accettato: ' + JSON.stringify(f)));
ok(C.build(Object.assign({}, dati, { minuti: 15 })) && C.build(Object.assign({}, dati, { minuti: 240 })), 'i limiti sono compresi');
['', null, 'ciao', 'LL2-2B-261223-60-A-22'].forEach(x => ok(C.parse(x).motivo === 'forma', 'forma: ' + x));
ok(C.build({ classe: '2B', data: '2026-12-23', minuti: 60, lezione: 'B' }) !== code, 'due lezioni nello stesso giorno hanno codici diversi');

console.log(fails === 0 ? 'OK: ' + prove + ' controlli sul codice lezione' : fails + ' errori su ' + prove);
process.exit(fails ? 1 : 0);
