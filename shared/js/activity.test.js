// Test delle attività della modalità lezione. Uso: node shared/js/activity.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MIN = 60 * 1000, ORA = 60 * MIN;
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
function scheda(local, tab) {
  const ctx = {
    document: { addEventListener() {}, dispatchEvent() {}, hidden: false },
    CustomEvent: class { constructor(n) { this.type = n; } },
    localStorage: local, sessionStorage: tab || new Store(),
    setInterval() {}, addEventListener() {}, Date: FakeDate
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['apps.js', 'levels.js', 'lesson-code.js', 'activity.js', 'progress.js', 'session.js'].forEach(f =>
    vm.runInContext(fs.readFileSync((require('fs').existsSync(path.join(__dirname, f)) ? path.join(__dirname, f) : path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', f)), 'utf8'), ctx, { filename: f }));
  return ctx.LogicaLab;
}

let errori = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { errori++; console.log('✗ ' + msg); } }
const C = require('./lesson-code.js');
const codice = (lezione, minuti) => C.build({ classe: '2B', data: C.giorno(clock.now), minuti: minuti || 60, lezione: lezione });
const prova = L => L.session.record({ app: 'hashi-errori', appTitle: 'Hashi', level: 'Passeggiata', solved: true });

/* avvio, dati separati */
{
  const local = new Store(), tab = new Store();
  const L = scheda(local, tab), A = L.activity;
  ok(A.onOpen() === 'nessuna' && A.currentId() === null, 'senza codice non c\'è attività');
  L.progress.record('hashi-errori', true); L.progress.saveGame('hashi-errori', { n: 'di prima' });
  ok(A.start('ciao').ok === false && A.currentId() === null, 'codice sbagliato: niente attività');
  const r = A.start(codice('A'));
  ok(r.ok && /^[2-9A-Z]{8}$/.test(r.activity.id) && A.currentId() === r.activity.id, 'attività aperta');
  ok(A.start(codice('A')).activity.id === r.activity.id && A.list().length === 1, 'stesso codice: si continua');
  ok(L.progress.get('hashi-errori').tried === 0 && L.progress.loadGame('hashi-errori') === null, 'non si ereditano partite e progressi');
  L.progress.saveGame('hashi-errori', { n: 'della lezione' });
  L.session.setName('Giulia'); prova(L);
  ok(A.who(r.activity.id).name === 'Giulia', 'il nome viene dalla sessione');
  ok(A.onOpen() === 'continua', 'cambiando pagina nella stessa scheda non si chiede nulla');

  clock.now += 11 * MIN;
  ok(A.onOpen() === 'chiedi', 'dopo più di 10 minuti fermi si chiede');
  A.seen();
  const altra = scheda(local);
  ok(altra.activity.onOpen() === 'chiedi', 'in una scheda nuova si chiede');

  const nuova = A.restart();
  ok(nuova.id !== r.activity.id && nuova.code === r.activity.code && A.list().length === 2, '«Ne inizio una nuova»');
  ok(L.session.list().length === 0 && L.progress.loadGame('hashi-errori') === null, 'la nuova parte pulita');
  ok(A.list()[0].closedAt === clock.now, 'la precedente è chiusa, non cancellata');

  A.remove(r.activity.id);
  ok(A.list().length === 1 && local.getItem('logicalab.game.v1:' + r.activity.id) === null
    && JSON.parse(local.getItem('logicalab.sessions.v2')).sessions.length === 0, 'remove cancella sessioni e dati');
  A.close();
  ok(A.currentId() === null && L.progress.loadGame('hashi-errori').n === 'di prima', 'fuori dall\'attività tornano i dati di prima');
}

/* scadenza della durata, giorno diverso, cancellazione dopo 4 ore */
{
  const local = new Store(), tab = new Store();
  const L = scheda(local, tab), A = L.activity;
  const id = A.start(codice('A', 60)).activity.id;
  prova(L); L.progress.saveGame('hashi-errori', { n: 1 });
  for (let i = 0; i < 14; i++) { clock.now += 5 * MIN; ok(A.onOpen() === 'continua', 'chi sta lavorando non viene interrotto allo scadere'); 
    const db = JSON.parse(local.getItem('logicalab.sessions.v2')); db.sessions[0].lastActive = clock.now; local.setItem('logicalab.sessions.v2', JSON.stringify(db)); }
  ok(scheda(local).activity.onOpen() === 'chiusa', 'durata scaduta, scheda nuova: si chiude da sola');
  ok(A.currentId() === null && A.list().length === 1 && local.getItem('logicalab.game.v1:' + id) !== null, 'chiusa ma conservata');
  clock.now += 4 * ORA + MIN;
  A.onOpen();
  ok(A.list().length === 0 && local.getItem('logicalab.game.v1:' + id) === null, 'dopo 4 ore si cancella tutto');

  clock.now = new Date(2026, 11, 23, 23, 55).getTime();
  A.start(codice('B'));
  clock.now += 10 * MIN;
  ok(A.onOpen() === 'chiusa', 'il giorno dopo si chiude anche se la durata non è passata');
}

console.log(errori === 0 ? 'OK: ' + prove + ' controlli sulle attività' : errori + ' errori su ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
