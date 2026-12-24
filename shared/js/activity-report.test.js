// Test del percorso dell'attività («Concludi attività»). Uso: node shared/js/activity-report.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

class Store {
  constructor() { this.m = {}; }
  getItem(k) { return Object.prototype.hasOwnProperty.call(this.m, k) ? this.m[k] : null; }
  setItem(k, v) { this.m[k] = String(v); }
  removeItem(k) { delete this.m[k]; }
}
const ctx = {
  document: { addEventListener() {}, dispatchEvent() {}, hidden: false },
  CustomEvent: class { constructor(n) { this.type = n; } },
  localStorage: new Store(), sessionStorage: new Store(), setInterval() {}, addEventListener() {}
};
ctx.window = ctx;
vm.createContext(ctx);
['apps.js', 'levels.js', 'lesson-code.js', 'activity.js', 'progress.js', 'session.js', 'activity-report.js'].forEach(f =>
  vm.runInContext(fs.readFileSync((require('fs').existsSync(path.join(__dirname, f)) ? path.join(__dirname, f) : path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', f)), 'utf8'), ctx, { filename: f }));
const L = ctx.LogicaLab, C = L.lessonCode, R = L.activityReport;

let errori = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { errori++; console.log('✗ ' + msg); } }
const rec = (level, solved, helped) => L.session.record({ app: 'hashi-errori', appTitle: 'Hashi', level: level, solved: solved, helped: !!helped });

L.session.start({ name: 'Fuori' }); rec('Passeggiata', true);
const id = L.activity.start(C.build({ classe: '2B', data: C.giorno(Date.now()), minuti: 60, lezione: 'A' })).activity.id;
const s1 = L.session.start({ name: 'Ada' });
rec('Sfida', true); rec('Passeggiata', true, true); rec('Sfida', false);
L.session.conclude(s1);
const s2 = L.session.start({ name: 'Ada' });

const p = R.percorso(id);
ok(p.sessioni.length === 2, 'solo le sessioni dell\'attività');
ok(p.sessioni[0].sum.id === s1 && p.sessioni[1].sum.id === s2, 'in ordine di inizio');
const c = p.sessioni[0].conti;
ok(c.provate === 3 && c.risolte === 2 && c.senzaAiuti === 1, 'provate, risolte, senza aiuti');
ok(c.gradi.join() === 'Passeggiata,Sfida', 'gradi nell\'ordine della scala');
ok(p.risolte === 2, 'totale risolte');
ok(R.righe(p.sessioni[1])[0] === 'Nessuna prova conclusa', 'sessione senza prove');

L.activity.close();
ok(R.percorso(id).sessioni.length === 2, 'si legge anche da chiusa');
L.activity.remove(id);
ok(R.percorso(id).sessioni.length === 0 && L.session.list().length === 1, 'cancellata: resta solo la sessione di fuori');

console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli sul percorso dell\'attività');
process.exit(errori ? 1 : 0);
