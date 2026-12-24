/* Controlli sulle fasce e sui messaggi: node shared/js/levels.test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {}, document: {} }; ctx.window = ctx; vm.createContext(ctx);
['apps.js', 'levels.js', 'messages.js'].forEach(f => vm.runInContext(fs.readFileSync((require('fs').existsSync(path.join(__dirname, f)) ? path.join(__dirname, f) : path.join(__dirname, '..', '..', '..', 'nucleo', 'v1', 'js', f)), 'utf8'), ctx, { filename: f }));
const L = ctx.LogicaLab.levels, M = ctx.LogicaLab.messages, apps = ctx.LogicaLab.apps;
let errori = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { errori++; console.log('✗ ' + m); } };

ok(L.elenco().map(f => f.id).join() === 'base,intermedio,avanzato,maestro', 'quattro fasce in ordine');
ok(L.elenco().filter(f => f.bloccata).map(f => f.id).join() === 'maestro', 'solo Maestro è bloccata');
ok(L.successiva('base').id === 'intermedio' && L.successiva('maestro') === null && L.precedente('base') === null, 'successiva e precedente');

apps.filter(a => a.status !== 'soon').forEach(a => {
  ['base', 'intermedio', 'avanzato'].forEach(k => {
    const f = a.fasce && a.fasce[k];
    ok(f && f.livello && f.significato, a.id + ': manca la fascia ' + k);
  });
  const liv = ['base', 'intermedio', 'avanzato', 'maestro'].map(k => L.livelloDiFascia(a, k));
  ok(liv[3] === 'maestro', a.id + ': manca il livello Maestro');
  ok(new Set(liv).size === 4, a.id + ': le quattro fasce devono avere livelli diversi');
  ok(L.fasciaDiLivello(a, L.livelloDiFascia(a, 'intermedio')) === 'intermedio', a.id + ': corrispondenza di andata e ritorno');
  // il livello dichiarato deve esistere davvero nell'app
  const sorgente = ['app.js', 'puzzles.js'].map(f => { try { return fs.readFileSync(path.join(__dirname, '..', '..', a.path, f), 'utf8'); } catch (e) { return ''; } }).join('\n');
  liv.forEach(l => ok(sorgente.indexOf("'" + l + "'") >= 0 || sorgente.indexOf(l + ':') >= 0 || sorgente.indexOf('id: ' + l) >= 0, a.id + ': il livello «' + l + '» non si trova nell\'app'));
});

/* Scheda del grado sotto il selettore (grade-info.js): ogni app descrive tutti e quattro i gradi. */
apps.filter(a => a.status !== 'soon').forEach(a => {
  ['base', 'intermedio', 'avanzato', 'maestro'].forEach(k => {
    const f = a.fasce[k], d = f && f.dettagli;
    ok(Array.isArray(d) && d.length >= 2 && d.length <= 4 && d.every(t => typeof t === 'string' && t.length > 20 && t.length < 190),
      a.id + ': ' + k + ': servono da 2 a 4 righe di dettaglio, né troppo corte né troppo lunghe');
    const testo = [f && f.significato].concat(d || []).concat(a.passi || []).join(' ');
    ok(!/livell|sfid/i.test(testo), a.id + ': ' + k + ': nei testi del grado non vanno «livello» né «sfida»');
    ok(!/\(max|\(\d/.test(f.significato), a.id + ': ' + k + ': il significato non è una voce del selettore');
  });
  ok(a.passi === undefined || (typeof a.passi === 'string' && a.passi.length > 20), a.id + ': «passi» è una frase');
});

const bene = { risolto: true, senzaAiuti: true }, aiuto = { risolto: true, senzaAiuti: false }, no = { risolto: false, senzaAiuti: false };
ok(L.suggerimento('base', [bene, bene, bene, bene]) === null, 'meno di 5 schemi: nessun suggerimento');
ok(L.suggerimento('base', [bene, bene, bene, bene, no]) === 'su', '4 su 5 senza aiuti: su');
ok(L.suggerimento('base', [no, no, aiuto, no, no]) === null, 'base non scende');
ok(L.suggerimento('intermedio', [no, no, aiuto, no, no]) === 'giu', 'meno di 2 su 5: giù');
ok(L.suggerimento('intermedio', [aiuto, aiuto, aiuto, aiuto, aiuto]) === null, 'tutti con aiuto: nessun suggerimento');
ok(L.suggerimento('avanzato', [bene, bene, bene, bene, bene]) === null, 'da Avanzato non si suggerisce Maestro');
ok(L.suggerimento('maestro', [bene, bene, bene, bene, bene]) === null, 'Maestro: nessun suggerimento');
ok(L.suggerimento('intermedio', [no, no, no, bene, bene, bene, bene, bene]) === 'su', 'conta solo la finestra finale');

ok(L.maestroMancano({}).join() === 'sessione-guidata,schemi-avanzato,obiettivo', 'Maestro: manca tutto');
ok(L.maestroMancano({ sessioneGuidataConclusa: true, avanzatiRisolti: 10, obiettivoAccettato: true }).length === 0, 'Maestro: si entra con tutte e tre');
ok(L.maestroMancano({ sessioneGuidataConclusa: true, avanzatiRisolti: 9, obiettivoAccettato: true }).join() === 'schemi-avanzato', 'Maestro: 9 schemi non bastano');

M.chiavi().forEach(k => M.TONI.forEach(t => {
  const testo = M.say(k, t, { traguardo: 'Base: Hashi', fascia: 'Base', prossima: 'Intermedio', precedente: 'Base', consigliata: 'Base', mancano: ['obiettivo'] });
  ok(testo && !/\{\w+\}/.test(testo), 'messaggio «' + k + '» (' + t + ') vuoto o con segnaposto non riempiti');
  ok(!/errat|sbagli|fallit|bocciat|punti/i.test(testo), 'messaggio «' + k + '» (' + t + ') con parole da evitare');
}));
ok(M.say('maestro-manca', 'libera', { mancano: ['sessione-guidata', 'obiettivo'] }).indexOf('una sessione con un obiettivo, scegliere un obiettivo') > 0, 'elenco di ciò che manca a Maestro');
ok(M.say('inesistente', 'guidata') === '', 'chiave sconosciuta: testo vuoto');

/* La scala dei gradi di difficoltà: stessi nomi in tutte le app; i nomi vecchi e quelli nuovi sono lo stesso grado */
ok(L.elenco().map(f => f.nome).join() === 'Passeggiata,Sfida,Impresa,Leggenda', 'nomi della scala');
apps.forEach(a => {
  ok(L.fasciaDiLivello(a, 'esploratore') === 'base' && L.fasciaDiLivello(a, 'passeggiata') === 'base', a.id + ': Passeggiata = base (anche col nome vecchio)');
  ok(L.fasciaDiLivello(a, 'sfida') === 'intermedio' && L.fasciaDiLivello(a, 'impresa') === 'avanzato' && L.fasciaDiLivello(a, 'leggenda') === 'maestro', a.id + ': gli altri gradi');
  ok(L.fasciaDiLivello(a, 'inventato') === null, a.id + ': un nome sconosciuto non è un grado');
});
console.log(errori === 0 ? 'OK: ' + n + ' controlli su fasce e messaggi' : errori + ' errori');
process.exit(errori ? 1 : 0);
