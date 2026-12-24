// Test del generatore «trova gli errori». Uso: node puzzles.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {}, LogicaLab: {}, Math };
vm.createContext(ctx);
['../../shared/js/coords.js', 'puzzles.js'].forEach(f =>
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx));
const coords = require('../../shared/js/coords.js');
ctx.LogicaLab.coords = coords;
const E = ctx.window.StarBattle;

let fails = 0;
function ok(c, m) { if (!c) { fails++; if (fails < 20) console.log('  ✗', m); } }
// errori per grado e lati usati (come in app.js)
for (const [errors, sizes] of [[1, [5, 6]], [2, [5, 6, 7]], [3, [6, 7, 8]], [4, [7, 8, 9]]]) {
  for (const n of sizes) {
    for (let k = 0; k < 200; k++) {
      const valid = E.generate(n, 1, errors);
      ok(valid.valid, `n=${n}: lo schema corretto ha conflitti`);
      const p = E.generate(n, 0, errors), res = E.evaluate(p);
      ok(!p.valid && res.reasons.length > 0, `n=${n} errori=${errors}: nessun conflitto`);
      ok(p.stars.length === n && new Set(p.stars.map(s => s[0])).size === n, `n=${n}: una stella per riga`);
      ok(res.wrong.size >= errors, `n=${n} errori=${errors}: solo ${res.wrong.size} stelle da segnare`);
    }
    console.log(`errori=${errors} n=${n}: ok`);
  }
}
console.log(fails ? `\n${fails} controlli falliti` : '\nTutti i controlli superati');
process.exit(fails ? 1 : 0);
