/* Controlli sulle versioni: node shared/js/version.test.js
   - ogni app pubblicata nel registro (apps.js) ha la sua scheda in version.js, e viceversa;
   - numeri nel formato X.Y.Z, date AAAA-MM-GG valide, almeno una novità;
   - la storia è ordinata dalla più recente e le versioni non salgono né si ripetono. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {}, document: {} };
ctx.window = ctx;
vm.createContext(ctx);
['apps.js', 'version.js'].forEach(f => vm.runInContext(fs.readFileSync((require('fs').existsSync(path.join(__dirname, f)) ? path.join(__dirname, f) : path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', f)), 'utf8'), ctx, { filename: f }));
const V = ctx.LogicaLab.version.DATI, registro = ctx.LogicaLab.apps;

let errori = 0;
function ko(msg) { errori++; console.log('✗ ' + msg); }
const SEMVER = /^\d+\.\d+\.\d+$/;
const confr = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

function controlla(nome, info) {
  if (!SEMVER.test(info.versione)) ko(nome + ': versione «' + info.versione + '» non valida');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(info.data) || isNaN(Date.parse(info.data))) ko(nome + ': data «' + info.data + '» non valida');
  if (!info.novita || !info.novita.length) ko(nome + ': nessuna novità');
  let prec = info;
  (info.storia || []).forEach(v => {
    if (!SEMVER.test(v.versione)) ko(nome + ': versione storica «' + v.versione + '» non valida');
    else if (confr(prec.versione, v.versione) <= 0) ko(nome + ': la storia deve scendere (' + prec.versione + ' → ' + v.versione + ')');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.data)) ko(nome + ': data storica non valida');
    if (!v.novita || !v.novita.length) ko(nome + ' ' + v.versione + ': nessuna novità');
    prec = v;
  });
}
controlla('suite', V.suite);
registro.filter(r => r.status !== 'soon').forEach(r => {
  if (!V.apps[r.id]) ko('l’app «' + r.id + '» è nel registro ma non ha la scheda in version.js');
});
Object.keys(V.apps).forEach(id => {
  if (!registro.some(r => r.id === id)) ko('version.js ha «' + id + '» ma non è nel registro');
  controlla(id, V.apps[id]);
});
if (ctx.LogicaLab.version.dataLeggibile('2026-12-15') !== '15 dicembre 2026') ko('dataLeggibile');

console.log(errori ? errori + ' da correggere' : 'OK: versioni coerenti con il registro');
process.exit(errori ? 1 : 0);
