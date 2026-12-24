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

const codice = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', 'session.js'), 'utf8');
function scheda(local) {
  const ctx = {
    document: { addEventListener() {}, dispatchEvent() {}, hidden: false },
    CustomEvent: class { constructor(n) { this.type = n; } },
    localStorage: local, sessionStorage: new Store(),
    setInterval() {}, addEventListener() {}, Date: FakeDate
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['apps.js', 'levels.js'].forEach(f => vm.runInContext(fs.readFileSync((require('fs').existsSync(path.join(__dirname, f)) ? path.join(__dirname, f) : path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', f)), 'utf8'), ctx, { filename: f }));
  vm.runInContext(codice, ctx, { filename: 'session.js' });
  scheda.ultimo = ctx;                       // per i test che vogliono toccare LogicaLab (es. il lessico)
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
  /* una suite può cambiare il nome dell'unità (Logica Lab: «sfide»); senza lessico resta «schemi» (Circuiti) */
  const LL = scheda.ultimo.LogicaLab;
  LL.lessico = { conta: n => n + (n === 1 ? ' prova' : ' prove') };
  ok(S.goalStatus(S.summary()).text === '2 di 2 prove', 'obiettivo con il lessico: prove');
  delete LL.lessico;
  ok(S.goalStatus(S.summary()).text === '2 di 2 schemi', 'senza lessico: schemi');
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
  ok(t.length === 1 && t[0].app === 'hashi-errori' && t[0].fascia === 'base' && t[0].fasciaNome === 'Passeggiata', 'Traguardo Passeggiata (base) con 4 su 5');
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
  ok(t.length === 1 && t[0].fasciaNome === 'Leggenda', 'Traguardo Leggenda (maestro)');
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

/* Uno studente o una coppia */
{
  const local = new Store();
  const S = scheda(local);
  let w = S.getWho();
  ok(!w.pair && w.names[0] === '' && w.names[1] === '' && w.name === '' && !w.plural, 'all\'inizio: nessun nome, uno studente');
  S.setWho({ pair: true, names: ['Giulia', ''] });
  ok(S.summary() && S.summary().name === 'Giulia' && !S.summary().pair, 'coppia con un solo nome: si scrive quel nome, testi al singolare');
  S.setWho({ pair: true, names: ['Giulia', 'Marco'] });
  let r = S.summary();
  ok(r.name === 'Giulia e Marco' && r.pair === true && r.who.names[1] === 'Marco', 'coppia: «Giulia e Marco», plurale');
  ok(S.getName() === 'Giulia e Marco' && S.getWho().plural, 'getName e getWho concordano');
  S.setWho({ pair: false, names: ['Giulia', 'Marco'] });
  r = S.summary();
  ok(r.name === 'Giulia' && !r.pair && r.who.names[1] === 'Marco', 'tornando a «uno» resta il primo nome e il secondo non si perde');
  S.setWho({ pair: true, names: ['  Giulia ', ' Marco  '] });
  ok(S.summary().name === 'Giulia e Marco', 'gli spazi attorno ai nomi della coppia si tolgono');
  // un'altra scheda del browser vede gli stessi dati (localStorage) e li legge correttamente
  const S2 = scheda(local);
  ok(S2.list()[0].name === 'Giulia e Marco' && S2.list()[0].pair, 'i dati restano nel dispositivo');
  // sessione senza campi nuovi (vecchio formato): un solo studente
  const vecchio = JSON.parse(local.getItem('logicalab.sessions.v2'));
  delete vecchio.sessions[0].names; delete vecchio.sessions[0].pair; vecchio.sessions[0].name = 'Anna';
  local.setItem('logicalab.sessions.v2', JSON.stringify(vecchio));
  const S3 = scheda(local);
  const v = S3.list()[0];
  ok(v.name === 'Anna' && !v.pair && v.who.names[0] === 'Anna', 'vecchia sessione col solo nome: uno studente');
  // setDetails con name (altre suite) sulla coppia: torna a uno studente senza perdere il secondo nome
  const id = S3.list()[0].id;
  S3.setWho({ pair: true, names: ['A', 'B'] }, id);
  ok(S3.summary(id).name === 'A e B' && S3.summary(id).pair, 'setWho su una sessione indicata');
  S3.rename(id, 'C');
  ok(S3.summary(id).name === 'C' && !S3.summary(id).pair && S3.summary(id).who.names[1] === 'B', 'rename (vecchia API) = un solo studente');
  // start con who, e nome che segue la scheda
  const n = S3.start({ who: { pair: true, names: ['Luca', 'Sara'] }, color: 'verde' });
  ok(S3.summary(n).name === 'Luca e Sara' && S3.summary(n).pair && S3.getWho().plural, 'start con una coppia');
  // conclusione: i nomi non restano in memoria per chi arriva dopo
  S3.conclude(n);
  w = S3.getWho();
  ok(!w.pair && w.names[0] === '' && w.names[1] === '' && w.name === '', 'dopo la conclusione non restano né nomi né modalità');
  // senza sessione, i nomi scritti prima fanno partire la sessione con la coppia dentro
  const S4 = scheda(new Store());
  S4.setWho({ pair: true, names: ['', 'Marco'] });
  ok(S4.summary() && S4.summary().name === 'Marco' && !S4.summary().pair, 'un solo nome su due: nome semplice, singolare');
  const S5 = scheda(new Store());
  S5.setWho({ pair: true, names: ['', ''] });
  ok(S5.summary() === null, 'nessun nome: non nasce nessuna sessione');
}

/* 11. Titolo automatico, intenzione e tempi */
{
  const due = n => (n < 10 ? '0' : '') + n;
  const dm = ts => { const d = new Date(ts); return due(d.getDate()) + '/' + due(d.getMonth() + 1); };
  const attesoOggi = n => 'Allenamento ' + n + ' di oggi ' + dm(clock.now);
  const local = new Store();
  const S = scheda(local), S2 = scheda(local);
  ok(S.peekTitle() === attesoOggi(1), 'il titolo proposto per la prima sessione del giorno');
  const a = S.start({});
  ok(S.summary(a).title === attesoOggi(1) && S.summary(a).titleAuto === true, 'senza titolo: Allenamento 1 di oggi GG/MM, segnato come automatico');
  ok(S.peekTitle() === attesoOggi(2), 'guardare il titolo proposto non consuma il numero');
  const b = S2.start({ who: { pair: false, names: ['Anna', ''] } });
  ok(S2.summary(b).title === attesoOggi(2), 'la seconda sessione del giorno (altra scheda) è la numero 2');
  S.remove(a); S2.remove(b);
  const c = S.start({});
  ok(S.summary(c).title === attesoOggi(3), 'se le sessioni si cancellano il numero non riparte da 1');
  const d = S.start({ title: '  Hashi di oggi ' });
  ok(S.summary(d).title === 'Hashi di oggi' && S.summary(d).titleAuto === false, 'un titolo scelto resta com\'è (senza spazi attorno)');
  ok(S.peekTitle() === attesoOggi(4), 'un titolo scelto non consuma il numero automatico');

  S.setDetails(d, { title: '   ' });
  ok(S.summary(d).title === 'Hashi di oggi', 'il titolo non può restare vuoto');
  S.setDetails(d, { title: 'Star Battle' });
  ok(S.summary(d).title === 'Star Battle' && S.summary(d).titleAuto === false, 'cambiare il titolo');
  S.setDetails(c, { title: S.summary(c).title });
  ok(S.summary(c).titleAuto === true, 'salvare di nuovo lo stesso titolo automatico non lo fa diventare «scelto»');

  // una sessione che nasce da sola (primo schema concluso) ha anch'essa un titolo
  const S3 = scheda(new Store());
  rec(S3, 'hashi-errori', true);
  ok(S3.summary().title === attesoOggi(1) && S3.summary().titleAuto, 'anche la sessione nata dal primo schema ha un titolo');

  // sessioni salvate prima del titolo automatico
  const vecchio = new Store();
  vecchio.setItem('logicalab.sessions.v2', JSON.stringify({ last: 'v', sessions: [{ id: 'v', name: 'Vecchia', title: '', goal: { type: 'libera' }, startedAt: clock.now, lastActive: clock.now, activeMs: 0, concludedAt: null, entries: [] }] }));
  const S4 = scheda(vecchio);
  ok(S4.list()[0].title === attesoOggi(1) && S4.list()[0].titleAuto, 'una sessione senza titolo ne riceve uno');

  // intenzione
  const i1 = S.start({ intent: { id: 'i1', free: 'ignorato' } });
  ok(S.summary(i1).intent.id === 'i1' && S.summary(i1).intent.free === '', 'intenzione: una frase proposta');
  S.setDetails(i1, { intent: { id: 'mia', free: '  guardare tutto lo schema  ' } });
  ok(S.summary(i1).intent.id === 'mia' && S.summary(i1).intent.free === 'guardare tutto lo schema', 'intenzione: testo libero, senza spazi attorno');
  S.setDetails(i1, { intent: { id: 'a<b>c d' } });
  ok(S.summary(i1).intent.id === 'abcd', 'intenzione: l\'id si ripulisce');
  S.setDetails(i1, { intent: null });
  ok(S.summary(i1).intent === null, 'intenzione: si può togliere');
  ok(S.summary(c).intent === null, 'senza intenzione resta vuota');

  // giorno dopo: la numerazione riparte da 1 (prova a parte: dopo 24 ore le sessioni sono comunque scadute)
  const S6 = scheda(new Store());
  S6.start({});
  const ieri = clock.now;
  clock.now += 24 * ORA;
  ok(S6.peekTitle() === 'Allenamento 1 di oggi ' + dm(clock.now), 'il giorno dopo la numerazione riparte da 1');
  clock.now = ieri;

  // tempi: inizio al «Comincio», fine solo se si conclude
  const t0 = clock.now;
  const k = S.start({});
  ok(S.summary(k).startedAt === t0 && S.summary(k).concludedAt === null, 'inizio al momento in cui si comincia, nessuna fine');
  clock.now = t0 + 10 * MIN;
  S.conclude(k);
  ok(S.summary(k).concludedAt === t0 + 10 * MIN && S.summary(k).startedAt === t0, 'la fine si registra solo quando si conclude');
  clock.now = t0;
}

/* 12. Pausa voluta, nuova sessione, ripresa */
{
  const S = scheda(new Store());
  const a = S.start({ name: 'Anna', title: 'Chiaro di Luna', goal: { type: 'schemi', n: 5 } });
  rec(S, 'hashi', true); rec(S, 'hashi', false);
  clock.now += 10 * MIN;
  ok(S.pause() === true && S.current() === null && S.summary() === null, 'pausa: la scheda non ha più la sessione');
  const p = S.summary(a);
  ok(p.status === 'in pausa' && p.pausedAt === clock.now && p.total === 2 && p.pauses.length === 0, 'in pausa subito (non dopo 40 minuti), con i suoi schemi');
  ok(S.pause(a) === false, 'già in pausa: niente di nuovo');
  ok(p.expiresAt === clock.now + 4 * ORA, 'il limite delle 4 ore parte dalla pausa');
  clock.now += 30 * MIN;
  ok(S.summary(a).status === 'in pausa', 'resta in pausa anche se passa poco tempo');
  /* una nuova sessione, poi si riprende la prima */
  const b = S.start({ name: 'Anna', title: 'Seconda', goal: { type: 'libera' } });
  ok(S.summary().id === b && S.list().length === 2, 'seconda sessione iniziata');
  clock.now += 5 * MIN;
  ok(S.switchTo(a) === true, 'ripresa della prima');
  ok(S.summary().id === a && S.summary(b).status === 'in pausa' && S.summary(b).pausedAt, 'la seconda è andata in pausa da sola (scambio)');
  const r = S.summary(a);
  ok(r.status === 'attiva' && r.pausedAt === null && r.pauses.length === 1 && r.pauses[0].auto === false && r.pauses[0].to === clock.now && r.pauses[0].to - r.pauses[0].from === 35 * MIN, 'pausa registrata: da, a, non automatica');
  ok(r.startedAt < r.pauses[0].from && r.total === 2, 'ora di inizio e schemi restano');
  /* conclusa: non si riprende, non si mette in pausa */
  S.conclude(a);
  ok(S.pause(a) === false && S.switchTo(a) === false, 'una sessione conclusa non si mette in pausa né si riprende');
}

/* 13. La pausa automatica (40 minuti fermi) viene registrata alla ripresa; due schede non si mettono in pausa a vicenda */
{
  const local = new Store();
  const A = scheda(local), B = scheda(local);
  const a = A.start({ name: 'Anna', title: 'Hashi' });
  const b = B.start({ name: 'Bruno', title: 'Star' });
  ok(A.summary().status === 'attiva' && A.summary(a).status === 'attiva' && B.summary(b).status === 'attiva', 'la scheda B non mette in pausa la sessione della scheda A');
  const c = A.start({ name: 'Anna', title: 'Terza' });
  ok(A.summary(a).status === 'in pausa' && B.summary(b).status === 'attiva' && A.summary().id === c, 'in A la nuova sessione mette in pausa la precedente di A, non quella di B');
  clock.now += 50 * MIN;
  ok(B.summary(b).status === 'in pausa', 'ferma da più di 40 minuti: in pausa da sola');
  B.switchTo(b);
  const rb = B.summary(b);
  ok(rb.status === 'attiva' && rb.pauses.length === 1 && rb.pauses[0].auto === true, 'pausa automatica registrata con auto: true');
  ok(A.pause(a) === false, 'A non rimette in pausa ciò che è già in pausa');
}

/* 14. Conti della prova (aiuti, risposte da rivedere, soluzione) e prove lasciate */
{
  const S = scheda(new Store()), ctx = scheda.ultimo;
  const raw = () => JSON.parse(ctx.localStorage.getItem('logicalab.sessions.v2')).sessions[0];
  const e = { app: 'hashi', appTitle: 'Hashi', level: 'Sfida', hints: 2, errors: 1 };
  ok(S.leave(e) === false && S.list().length === 0, 'una prova lasciata non fa partire una sessione');
  S.record(Object.assign({ solved: false, helped: true, solution: true }, e));
  ok(raw().entries[0].hints === 2 && raw().entries[0].errors === 1 && raw().entries[0].solution === true, 'la prova ricorda aiuti, errori e soluzione');
  rec(S, 'hashi', true);
  ok(!('hints' in raw().entries[1]) && !('errors' in raw().entries[1]) && !('solution' in raw().entries[1]), 'chi non passa i conti non li riceve a zero');
  clock.now += MIN;
  ok(S.leave(e) === true, 'prova lasciata registrata');
  const l = raw().left;
  ok(l.length === 1 && l[0].hints === 2 && l[0].errors === 1 && l[0].at === clock.now && l[0].level === 'Sfida', 'con i suoi conti');
  const r = S.summary();
  ok(r.total === 2 && r.path.length === 2 && r.lastActive === clock.now, 'non entra nei conteggi né nel percorso');
}

/* 15. Attività: le sessioni stanno nel loro gruppo e si cancellano insieme */
{
  const local = new Store();
  const S = scheda(local), ctx = scheda.ultimo;
  let att = null;
  const fuori = S.start({ name: 'Fuori' });
  ctx.LogicaLab.activity = { currentId: () => att };
  att = 'AAAA';
  ok(S.current() === null && S.list().length === 0, 'entrando in un\u2019attività le sessioni di prima non si vedono');
  ok(S.switchTo(fuori) === false, 'e non si riprendono');
  ok(S.leave({ app: 'hashi', appTitle: 'Hashi', level: 'Sfida', hints: 1 }) === true && S.list().length === 1, 'la prima prova lasciata fa partire la sessione dell\u2019attività');
  const a = S.current().id;
  ok(S.summary().activity === 'AAAA', 'la sessione porta l\u2019id');
  clock.now += 3 * ORA;
  const b = S.start({ name: 'Dentro' });
  clock.now += 2 * ORA;                       // la prima è ferma da 5 ore, l'attività da 2
  ok(S.list().length === 2 && S.summary(a) !== null, 'finché l\u2019attività è viva restano tutte');
  att = null;
  ok(S.list().length === 0, 'fuori dall\u2019attività non si vedono (quella vecchia, senza attività, è scaduta)');
  clock.now += 2 * ORA + MIN;
  ok(S.summary(a) === null && S.summary(b) === null, 'dopo 4 ore dall\u2019ultima attività si cancellano insieme');
}

/* «Rifai questa prova»: lo schema si conserva; rifarla lascia solo il segno */
{
  const S = scheda(new Store());
  S.record({ app: 'sudoku-errori', appTitle: 'Sudoku', level: 'Esploratore', solved: false, puzzle: { v: 1, n: 7 } });
  const id = S.summary().id;
  ok(S.entry(id, 0).puzzle.n === 7 && !S.entry(id, 0).redone && S.entry(id, 5) === null, 'la prova conserva il suo schema');
  S.replayResult(id, 0);
  const r = S.summary();
  ok(r.total === 1 && r.solved === 0 && r.path[0].redone && r.path[0].canRedo && !r.path[0].solved, 'rifatta: esito e conteggi restano, con il segno');
}

console.log(errori === 0 ? 'OK: ' + prove + ' controlli sulle sessioni' : errori + ' errori su ' + prove + ' controlli');
process.exit(errori ? 1 : 0);
