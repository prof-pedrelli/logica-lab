/* Controlli sulle sessioni: node shared/js/session.test.js
   Simula due schede del browser (stesso localStorage, sessionStorage diverso) e l'orologio. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MIN = 60 * 1000, ORA = 60 * MIN;
const clock = { now: Date.UTC(2026, 11, 19, 8, 0, 0) };
class FakeDate extends Date { static now() { return clock.now; } }

class Store {
  constructor() { this.m = {}; }
  getItem(k) { return Object.prototype.hasOwnProperty.call(this.m, k) ? this.m[k] : null; }
  setItem(k, v) { this.m[k] = String(v); }
  removeItem(k) { delete this.m[k]; }
}

const codice = fs.readFileSync(path.join(__dirname, 'session.js'), 'utf8');
function scheda(local) {
  const ctx = {
    document: { addEventListener() {}, dispatchEvent() {}, hidden: false },
    CustomEvent: class { constructor(n) { this.type = n; } },
    localStorage: local, sessionStorage: new Store(),
    setInterval() {}, addEventListener() {}, Date: FakeDate
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['apps.js', 'levels.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx, { filename: f }));
  vm.runInContext(codice, ctx, { filename: 'session.js' });
  return ctx.LogicaLab.session;
}

let errori = 0, prove = 0;
function ok(cond, msg) { prove++; if (!cond) { errori++; console.log('✗ ' + msg); } }
const rec = (S, app, solved) => S.record({ app, appTitle: app, level: 'Esploratore', solved });

/* 1. Un schema concluso fa partire la sessione; riepilogo e nome */
{
  const S = scheda(new Store());
  ok(S.summary() === null, 'senza sessione il riepilogo è null');
  rec(S, 'hashi', true); rec(S, 'hashi', false);
  S.setName('Anna');
  const r = S.summary();
  ok(r && r.total === 2 && r.solved === 1 && r.name === 'Anna' && r.status === 'attiva', 'record + nome + riepilogo');
  ok(r.single && r.single.app === 'hashi', 'una sola app => single');
}

/* 2. Conversione della sessione del formato vecchio */
{
  const local = new Store();
  local.setItem('logicalab.session.v1', JSON.stringify({
    id: 1, name: 'Luca', startedAt: clock.now - 5 * MIN, lastActive: clock.now - MIN, activeMs: 120000,
    entries: [{ app: 'star', appTitle: 'Star', level: 'Base', solved: true, at: clock.now - 2 * MIN }]
  }));
  const S = scheda(local);
  const r = S.summary();
  ok(r && r.name === 'Luca' && r.total === 1 && r.activeMs === 120000, 'la sessione vecchia viene convertita');
  ok(local.getItem('logicalab.session.v1') === null, 'il formato vecchio viene tolto');
  ok(S.list().length === 1, 'una sola sessione dopo la conversione');
}

/* 3. Pausa dopo 40 minuti: resta salvata, la prossima attività apre una sessione nuova */
{
  const S = scheda(new Store());
  rec(S, 'hashi', true);
  clock.now += 41 * MIN;
  ok(S.current() === null, 'dopo 40 minuti la sessione non è più attiva');
  ok(S.list().length === 1 && S.list()[0].status === 'in pausa', 'ma resta in elenco, in pausa');
  rec(S, 'hashi', true);
  ok(S.list().length === 2 && S.summary().total === 1, 'nuova attività: sessione nuova, la vecchia resta');
}

/* 4. Scadenza a 4 ore dall'ultima attività */
{
  const S = scheda(new Store());
  rec(S, 'hashi', true);
  const id = S.list()[0].id;
  clock.now += 4 * ORA - MIN;
  ok(S.summary(id) !== null, 'a 3h59 la sessione c\'è ancora');
  clock.now += 2 * MIN;
  ok(S.summary(id) === null && S.list().length === 0, 'oltre le 4 ore la sessione è cancellata');
}

/* 5. Sessioni in parallelo: due schede, due sessioni */
{
  const local = new Store();
  const A = scheda(local), B = scheda(local);
  const a = A.start({ name: 'Anna', title: 'Hashi', goal: { type: 'schemi', n: 5 } });
  const b = B.start({ name: 'Anna', title: 'Star Battle', goal: { type: 'minuti', n: 20 } });
  ok(a !== b && A.list().length === 2, 'due sessioni distinte');
  rec(A, 'hashi', true); rec(B, 'star', true); rec(B, 'star', false); rec(A, 'hashi', true);
  ok(A.summary().id === a && A.summary().total === 2, 'la scheda A scrive nella sua sessione');
  ok(B.summary().id === b && B.summary().total === 2, 'la scheda B scrive nella sua sessione');
  ok(A.summary().goal.type === 'schemi' && A.summary().goal.n === 5 && B.summary().title === 'Star Battle', 'obiettivo e titolo salvati');
  ok(A.list().find(x => x.id === a).inQuestaScheda && !A.list().find(x => x.id === b).inQuestaScheda, 'inQuestaScheda');
  const C = scheda(local);   // scheda nuova: usa l'ultima sessione attiva
  ok(C.current() && C.current().id === a, 'una scheda nuova usa la sessione dell\'ultima attività');
}

/* 6. Concludere: resta 4 ore, l'attestato si può ancora avere */
{
  const S = scheda(new Store());
  rec(S, 'hashi', true);
  const id = S.summary().id;
  ok(S.summary().certDownloaded === false, 'attestato non ancora scaricato');
  ok(S.conclude() === true && S.current() === null, 'conclusa: la scheda non ha più sessione attiva');
  const r = S.summary(id);
  ok(r && r.status === 'conclusa' && r.total === 1 && r.expiresAt === r.concludedAt + 4 * ORA, 'conclusa ma consultabile, scade dopo 4 ore');
  S.markCertDownloaded(id);
  ok(S.summary(id).certDownloaded === true, 'segno «attestato scaricato»');
  ok(S.switchTo(id) === false, 'una sessione conclusa non si riprende');
  clock.now += 4 * ORA + MIN;
  ok(S.summary(id) === null, 'la sessione conclusa scade dopo 4 ore');
}

/* 7. Riprendere una sessione in pausa */
{
  const S = scheda(new Store());
  rec(S, 'hashi', true);
  const id = S.summary().id;
  clock.now += 50 * MIN;
  ok(S.current() === null, 'in pausa');
  ok(S.switchTo(id) === true && S.current() && S.current().id === id, 'ripresa con switchTo');
  rec(S, 'hashi', true);
  ok(S.summary().total === 2 && S.list().length === 1, 'dopo la ripresa gli schemi vanno nella stessa sessione');
}

/* 8. end() e remove() toccano solo la sessione di questa scheda */
{
  const local = new Store();
  const A = scheda(local), B = scheda(local);
  const a = A.start({ name: 'Anna' }), b = B.start({ name: 'Anna' });
  A.end();
  ok(A.summary(a) === null && B.summary(b) !== null, 'end() cancella solo la sessione di questa scheda');
  B.remove();
  ok(B.list().length === 0, 'remove() cancella la sessione di questa scheda');
  B.remove();
  ok(true, 'remove() senza sessione non fa danni');
}

/* 9. Titolo, obiettivo e nome si possono cambiare; l'obiettivo si controlla con goalStatus */
{
  const S = scheda(new Store());
  const id = S.start({ name: 'Anna', title: 'Hashi', goal: { type: 'schemi', n: 2 } });
  ok(S.goalStatus(S.summary()).text === '0 di 2 schemi' && !S.goalStatus(S.summary()).reached, 'obiettivo a schemi: 0 di 2');
  rec(S, 'hashi', true); rec(S, 'hashi', false);
  const g = S.goalStatus(S.summary());
  ok(g.reached && g.text === '2 di 2 schemi', 'obiettivo a schemi raggiunto');
  S.markGoalSeen(id);
  ok(S.summary().goalSeen === true, 'messaggio dell\'obiettivo già mostrato');
  S.setDetails(id, { title: 'Star Battle', goal: { type: 'minuti', n: 20 } });
  const r = S.summary();
  ok(r.title === 'Star Battle' && r.goal.type === 'minuti' && r.goalSeen === false, 'cambiare l\'obiettivo lo rimette da raggiungere');
  ok(S.goalStatus(r).text === 'circa 0 di 20 minuti', 'obiettivo a minuti');
  S.rename(id, 'Anna R.');
  ok(S.summary().name === 'Anna R.' && S.getName() === 'Anna R.', 'rename');
  ok(S.goalStatus({ goal: { type: 'libera' } }).text === '' && S.goalStatus(null).reached === false, 'allenamento libero: nessun obiettivo');
}

/* 10. Concludere azzera il nome in memoria: il prossimo studente non lo trova già scritto */
{
  const S = scheda(new Store());
  S.start({ name: 'Anna' });
  S.conclude();
  ok(S.getName() === '', 'dopo la conclusione il nome non resta');
  const id2 = S.start({});
  ok(S.summary(id2).name === '', 'la sessione successiva parte senza nome');
}

/* 11. L'ultima app usata serve alla Home per «Riprendi» */
{
  const S = scheda(new Store());
  const id = S.start({ name: 'Anna' });
  ok(S.summary(id).lastApp === '', 'senza schemi nessuna app');
  rec(S, 'hashi', true);
  ok(S.summary(id).lastApp === 'hashi', 'ultima app registrata');
}

/* 12. Fascia, aiuto e livello forzato registrati per ogni schema */
{
  const S = scheda(new Store());
  const r = (level, solved, helped) => S.record({ app: 'hashi-errori', appTitle: 'Hashi', level, solved, helped });
  ok(S.levelCheck('hashi-errori', 'Esploratore').forzato === false, 'a inizio sessione Base non è forzato');
  ok(S.levelCheck('hashi-errori', 'Esperto').forzato === true && S.levelCheck('hashi-errori', 'Esperto').suggerita === 'base', 'a inizio sessione Avanzato è forzato (suggerito Base)');
  r('Esperto', true, false);
  S.setName('Anna');
  const e0 = S.summary().total;
  ok(e0 === 1, 'schema registrato');
  const ls = JSON.parse(JSON.stringify(S.levelInfo('hashi-errori')));
  ok(ls.fascia === 'avanzato' && ls.forzato === true, 'fascia Avanzato, forzata');
  r('Esploratore', true, false); r('Esploratore', true, true); r('Esploratore', true, false);
  r('Esploratore', true, false); r('Esploratore', true, false);
  let li = S.levelInfo('hashi-errori');
  ok(li.fascia === 'base' && li.suggerimento === 'su' && li.suggerita === 'intermedio', '4 su 5 senza aiuti: suggerito Intermedio');
  ok(li.esiti.length === 5 && li.esiti.filter(x => !x.senzaAiuti).length === 1, 'esiti di Base: 5 schemi, 1 con aiuto');
  ok(S.levelCheck('hashi-errori', 'Avventuriero').forzato === false, 'Intermedio ora non è più forzato');
  ok(S.levelCheck('hashi-errori', 'Esperto').forzato === true, 'Avanzato resta forzato');
  r('Avventuriero', false, true); r('Avventuriero', false, false); r('Avventuriero', false, false);
  r('Avventuriero', false, false); r('Avventuriero', true, true);
  li = S.levelInfo('hashi-errori');
  ok(li.fascia === 'intermedio' && li.suggerimento === 'giu', 'meno di 2 risolti su 5: suggerito un livello più facile');
  ok(S.levelCheck('hashi-errori', 'Esperto').suggerita === 'base', 'la fascia suggerita scende a Base');
  ok(S.levelInfo('altra-app').fascia === null && S.levelInfo('altra-app').suggerita === 'base', 'app mai giocata: nessuna fascia');
}

/* 13. Tono dei messaggi, e vecchie sessioni senza i campi nuovi */
{
  const S = scheda(new Store());
  const id = S.start({ name: 'Anna', goal: { type: 'schemi', n: 3 } });
  ok(S.tone(id) === 'guidata', 'con un obiettivo il tono è guidata');
  S.setDetails(id, { goal: { type: 'libera' } });
  ok(S.tone(id) === 'libera', 'passando a libera il tono cambia');
  rec(S, 'hashi-errori', true);
  ok(S.summary(id).total === 1 && S.summary(id).solved === 1, 'passando a libera non si perde nulla');
  const local = new Store();
  local.setItem('logicalab.sessions.v2', JSON.stringify({ last: 'v', sessions: [{ id: 'v', name: 'Vecchia', title: '', goal: { type: 'libera' }, startedAt: clock.now, lastActive: clock.now, activeMs: 0, concludedAt: null, entries: [{ app: 'hashi-errori', appTitle: 'H', level: 'Esploratore', solved: true, at: clock.now }] }] }));
  const V = scheda(local);
  V.switchTo('v');
  const info = V.levelInfo('hashi-errori', 'v');
  ok(info.fascia === null && info.forzato === false && V.summary('v').total === 1, 'sessione vecchia senza campi nuovi: nessun errore');
}

/* 14. Traguardi: 4 schemi su 5 senza aiuti in una fascia di un'app; una volta ottenuti non si perdono */
{
  const S = scheda(new Store());
  const r = (app, level, solved, helped) => S.record({ app, appTitle: app, level, solved, helped });
  for (let i = 0; i < 4; i++) r('hashi-errori', 'Esploratore', true, false);
  ok(S.traguardi().length === 0, 'con 4 schemi non c\'è ancora il Traguardo (serve la finestra di 5)');
  r('hashi-errori', 'Esploratore', false, false);
  let t = S.traguardi();
  ok(t.length === 1 && t[0].app === 'hashi-errori' && t[0].fascia === 'base' && t[0].fasciaNome === 'Base', 'Traguardo Base con 4 su 5');
  for (let i = 0; i < 6; i++) r('hashi-errori', 'Esploratore', false, true);
  ok(S.traguardi().length === 1, 'dopo schemi andati male il Traguardo resta');
  for (let i = 0; i < 5; i++) r('hashi-errori', 'Avventuriero', true, true);
  ok(S.traguardi().length === 1, 'con gli aiuti non si ottiene il Traguardo');
  for (let i = 0; i < 5; i++) r('star-battle-errori', 'Esperto', true, false);
  t = S.traguardi();
  ok(t.length === 2 && t[1].app === 'star-battle-errori' && t[1].fascia === 'avanzato', 'Traguardo Avanzato in un\'altra app');
  ok(S.traguardi('inesistente').length === 0, 'sessione inesistente: nessun Traguardo');
}

/* 15. Maestro: si apre con tutte e tre le condizioni; i suoi Traguardi si ottengono come gli altri */
{
  const S = scheda(new Store());
  const r = (level, solved, helped) => S.record({ app: 'hashi-errori', appTitle: 'Hashi', level, solved, helped });
  ok(S.maestroMancano('hashi-errori').join() === 'sessione-guidata,schemi-avanzato,obiettivo', 'Maestro chiuso all\'inizio');
  const id = S.start({ name: 'Anna', goal: { type: 'schemi', n: 2 } });
  ok(S.maestroMancano('hashi-errori').join() === 'sessione-guidata,schemi-avanzato', 'con un obiettivo manca il resto');
  for (let i = 0; i < 10; i++) r('Esperto', true, false);
  ok(S.goalStatus(S.summary()).reached, 'obiettivo raggiunto');
  ok(S.maestroMancano('hashi-errori').length === 0, 'obiettivo raggiunto + 10 schemi Avanzato: Maestro si apre');
  ok(S.maestroMancano('star-battle-errori').join() === 'schemi-avanzato', 'gli schemi Avanzato contano per app');
  S.setDetails(id, { goal: { type: 'libera' } });
  ok(S.maestroMancano('hashi-errori').join() === 'obiettivo', 'passando a libera manca l\'obiettivo di questa sessione');
  for (let i = 0; i < 5; i++) r('Maestro', true, false);
  const t = S.traguardi().filter(x => x.fascia === 'maestro');
  ok(t.length === 1 && t[0].fasciaNome === 'Maestro', 'Traguardo Maestro');
  ok(S.levelInfo('hashi-errori').forzato === false, 'Maestro non conta come livello forzato');
}

/* 16. Colore della sessione: predefinito, scelta, modifica, valore sconosciuto */
{
  const S = scheda(new Store());
  ok(S.colori.length === 6 && S.colori[0].id === 'blu', 'sei colori, il primo è il predefinito');
  const a = S.start({ name: 'Anna' });
  ok(S.summary(a).color === 'blu', 'senza scelta: blu');
  S.setDetails(a, { color: 'verde' });
  ok(S.summary(a).color === 'verde', 'il colore si cambia');
  S.setDetails(a, { color: 'rosso-fuoco' });
  ok(S.summary(a).color === 'blu', 'un colore sconosciuto torna al predefinito');
  const b = S.start({ name: 'Anna', color: 'viola' });
  ok(S.summary(b).color === 'viola', 'il colore si sceglie all\'inizio');
  S.setDetails(b, { name: 'Anna B.' });
  ok(S.summary(b).color === 'viola', 'cambiare altro non tocca il colore');
}

console.log(errori === 0 ? 'OK: ' + prove + ' controlli sulle sessioni' : errori + ' errori su ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
