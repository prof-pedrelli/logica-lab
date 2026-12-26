// Test della lezione di default e del suo avatar. Uso: node shared/js/default-lesson.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MIN = 60 * 1000, ORA = 60 * MIN;
const clock = { now: new Date(2026, 11, 26, 9, 0).getTime() };
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(clock.now); }
  static now() { return clock.now; }
}
class Store {
  constructor() { this.m = {}; }
  getItem(k) { return k in this.m ? this.m[k] : null; }
  setItem(k, v) { this.m[k] = String(v); }
  removeItem(k) { delete this.m[k]; }
}

let attivita = null;
function pagina(store) {
  const ctx = { localStorage: store, sessionStorage: new Store(), Date: FakeDate, setInterval: () => 0, CustomEvent: function () {},
    document: { addEventListener() {}, dispatchEvent() {}, readyState: 'complete', documentElement: { dataset: {} } } };
  ctx.window = ctx; ctx.addEventListener = () => {};
  vm.createContext(ctx);
  const nucleo = path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js');
  vm.runInContext('window.LogicaLab = {};', ctx);
  ctx.LogicaLab.activity = { currentId: () => attivita };
  vm.runInContext(fs.readFileSync(path.join(nucleo, 'session.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'default-lesson.js'), 'utf8'), ctx);
  return ctx.LogicaLab;
}

let errori = 0;
function ok(cond, msg) { if (!cond) { errori++; console.log('✗ ' + msg); } }
const A = [{ n: 3, pose: 'testa' }, null], COPPIA = [{ n: 5, pose: 'base' }, { n: 5, pose: 'busto' }];
const nuovo = () => { attivita = null; const L = pagina(new Store()); return L; };
const sessione = L => { const id = L.session.start({}); L.lesson.sync(); return id; };

let L = nuovo();
ok(L.lesson.type() === null, 'senza sessioni non c’è lezione');
let id = sessione(L);
ok(L.lesson.type() === 'default' && L.lesson.contains(id), 'la prima sessione apre la lezione');
L.lesson.setAvatar(COPPIA);
clock.now += 20 * MIN;
const id2 = sessione(L);
ok(L.lesson.contains(id2) && JSON.stringify(L.lesson.avatar()) === JSON.stringify(COPPIA), 'l’avatar di coppia vale per le sessioni successive');
ok(!L.lesson.takeOffer(), 'niente proroga lontano dalla scadenza');
clock.now += 32 * MIN;
ok(L.lesson.takeOffer() && !L.lesson.takeOffer(), 'la proroga si propone una sola volta');
L.lesson.extend(); L.lesson.extend();
clock.now += 60 * MIN;                                   // 1 ora e 52
ok(L.lesson.type() === 'default', 'con la proroga dura ancora');
clock.now += 9 * MIN;
ok(L.lesson.type() === null && L.lesson.avatar() === null, 'al massimo 2 ore, poi niente avatar');
L.session.switchTo(id2);
L.session.record({ app: 'x', appTitle: 'X', level: 'Sfida', solved: true });
ok(L.lesson.type() === null, 'continuare una vecchia sessione non apre una lezione');
const id3 = sessione(L);
ok(L.lesson.type() === 'default' && L.lesson.avatar() === null && !L.lesson.contains(id), 'una sessione nuova apre una lezione nuova, senza avatar');

L = nuovo();                                             // fermi a lungo
sessione(L); L.lesson.setAvatar(A);
clock.now += 5 * MIN; L.lesson.touch(); ok(!L.lesson.needsCheck(), 'dopo 5 minuti non si chiede');
clock.now += 11 * MIN; L.lesson.touch(); clock.now += MIN; L.lesson.touch();
ok(L.lesson.needsCheck(), 'dopo 10 minuti fermi si chiede, finché non si risponde');
L.lesson.setAvatar(A); ok(!L.lesson.needsCheck(), 'scegliendo la domanda sparisce');

L = nuovo();                                             // codice durante la lezione di default
const d1 = sessione(L); L.lesson.setAvatar(A);
attivita = 'att1';
ok(L.lesson.type() === 'ufficiale' && JSON.stringify(L.lesson.avatar()) === JSON.stringify(A), 'subentra l’ufficiale e l’avatar resta');
ok(!L.lesson.contains(d1), 'le sessioni di prima non ne fanno parte');
ok(!L.lesson.takeOffer(), 'nell’ufficiale non c’è proroga');
attivita = 'att2';
ok(L.lesson.avatar() === null, 'un’altra attività riparte senza avatar');
attivita = null;
ok(L.lesson.type() === null, 'finita l’ufficiale non si riapre la lezione di prima');

L = nuovo();                                             // concludere e cancellare
const c1 = sessione(L); L.lesson.setAvatar(A); L.lesson.conclude();
ok(L.lesson.avatar() === null && L.session.summary(c1), '«Concludi attività» toglie l’avatar, non le sessioni');
const c2 = sessione(L); L.session.remove(c2); L.lesson.sync();
ok(L.lesson.type() === null, 'cancellate le sue sessioni, la lezione finisce');

L = nuovo();                                             // misura dell'avatar nella colonna
sessione(L); L.lesson.setSize('piccolo'); attivita = 'a';
ok(L.lesson.size() === 'piccolo', 'la misura passa alla lezione ufficiale');
attivita = null; sessione(L);
ok(L.lesson.size() === 'normale', 'lezione nuova, misura normale');

console.log(errori ? errori + ' da correggere' : 'OK: lezione di default e avatar');
process.exit(errori ? 1 : 0);
