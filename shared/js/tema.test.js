// Test della durata del tema di «Personalizza». Uso: node shared/js/tema.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ORA = 60 * 60 * 1000;
const clock = { now: new Date(2026, 11, 23, 9, 0).getTime() };
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(clock.now); }
  static now() { return clock.now; }
}
class Store {
  constructor() { this.m = {}; }
  getItem(k) { return Object.prototype.hasOwnProperty.call(this.m, k) ? this.m[k] : null; }
  setItem(k, v) { this.m[k] = String(v); }
  removeItem(k) { delete this.m[k]; }
}
function pagina(local) {
  const root = { dataset: {}, style: { setProperty() {} } };
  const ctx = { CustomEvent: class {}, document: { documentElement: root, addEventListener() {}, dispatchEvent() {} }, localStorage: local, addEventListener() {}, Date: FakeDate };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', 'settings.js'), 'utf8'), ctx);
  return { S: ctx.LogicaLab.settings, root: root };
}

let errori = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { errori++; console.log('✗ ' + msg); } }
const lezione = (local, id) => local.setItem('logicalab.activity.v1', JSON.stringify({ current: id, items: [] }));

let local = new Store();
let p = pagina(local);
ok(p.S.getTema() === 'chiaro' && p.root.dataset.tema === 'chiaro', 'predefinito: chiaro');
p.S.setTema('caldo');
ok(p.root.dataset.tema === 'caldo', 'si applica subito');
p.S.setTema('viola');
ok(p.S.getTema() === 'caldo', 'un tema sconosciuto si ignora');
clock.now += 3 * ORA;
ok(pagina(local).S.getTema() === 'caldo', 'dopo 3 ore c\'è ancora');
clock.now += 3 * ORA;
ok(pagina(local).S.getTema() === 'caldo', 'usando le app la durata riparte');
clock.now += 5 * ORA;
ok(pagina(local).S.getTema() === 'chiaro' && local.getItem('logicalab.tema.v1') === null, 'dopo 4 ore di fermo torna chiaro');

local = new Store();
pagina(local).S.setTema('scuro');
lezione(local, 'AAAA');
ok(pagina(local).S.getTema() === 'chiaro', 'una lezione parte da chiaro');
pagina(local).S.setTema('caldo');
clock.now += 2 * ORA;
ok(pagina(local).S.getTema() === 'caldo', 'resta durante la lezione');
lezione(local, 'BBBB');
ok(pagina(local).S.getTema() === 'chiaro', 'un\'altra attività parte da chiaro');
lezione(local, null);
ok(pagina(local).S.getTema() === 'chiaro', 'conclusa la lezione torna chiaro');

local = new Store();
local.setItem('logicalab.settings.v1', JSON.stringify({ global: { tema: 'contrasto' } }));
p = pagina(local);
ok(p.root.dataset.tema === 'contrasto', 'chi aveva l\'alto contrasto lo conserva');
p.S.setTema('scuro');
ok(p.root.dataset.tema === 'contrasto' && p.S.getTema() === 'scuro', 'l\'alto contrasto prevale sul tema');
p.S.set('global', null, 'contrasto', false);
ok(p.root.dataset.tema === 'scuro', 'spento l\'alto contrasto si vede il tema');

console.log(errori ? errori + ' errori su ' + prove : 'OK: ' + prove + ' controlli sul tema');
process.exit(errori ? 1 : 0);
