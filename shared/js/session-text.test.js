'use strict';
/* Uso: node shared/js/session-text.test.js
   Controlla i testi della scheda «Il mio allenamento di oggi»: le due voci (tu / voi) hanno le stesse chiavi,
   nessun testo è vuoto, le frasi dell'intenzione escono giuste. */
global.window = global; global.document = undefined;
require('../../../nucleo/v1/js/messages.js');
require('../../../nucleo/v1/js/session-text.js');
const X = LogicaLab.sessionText;
let ko = 0, n = 0;
function ck(c, m) { n++; if (!c) { ko++; console.log('KO:', m); } }

/* Le due voci hanno la stessa forma: stesse chiavi, stessa lunghezza degli elenchi, tipi uguali. */
function forma(a, b, p) {
  const ka = Object.keys(a).sort().join(','), kb = Object.keys(b).sort().join(',');
  ck(ka === kb, 'stesse chiavi in ' + (p || 'radice') + ': ' + ka + ' ≠ ' + kb);
  Object.keys(a).forEach(k => {
    if (!(k in b)) return;
    const x = a[k], y = b[k], q = (p ? p + '.' : '') + k;
    ck(typeof x === typeof y, 'stesso tipo in ' + q);
    if (Array.isArray(x)) { ck(Array.isArray(y) && x.length === y.length, 'stessa lunghezza in ' + q); x.forEach((e, i) => { if (e && typeof e === 'object') forma(e, y[i] || {}, q + '[' + i + ']'); else ck(typeof e === 'string' && e.trim() !== '' && typeof y[i] === 'string' && y[i].trim() !== '', 'testo vuoto in ' + q + '[' + i + ']'); }); }
    else if (x && typeof x === 'object') forma(x, y, q);
    else if (typeof x === 'string') ck(x.trim() !== '' && y.trim() !== '', 'testo vuoto in ' + q);
    else if (typeof x === 'function') ck(typeof x(20) === 'string' && typeof y(20) === 'string' && x(20) !== '' && y(20) !== '', 'funzione senza testo in ' + q);
  });
}
forma(X.t(false), X.t(true), '');

ck(X.t(false) !== X.t(true), 'due voci diverse');
ck(X.t(false).tabs.length === 5 && X.t(true).tabs.length === 5, 'cinque linguette');
ck(X.t(false).senso.idee.length === 4, 'quattro idee');
ck(/tu|ti /i.test(X.t(false).senso.title) && /voi|vi /i.test(X.t(true).senso.title + X.t(true).cardSub), 'tu e voi');
ck(X.t(false).piede.comincia === 'Comincio' && X.t(true).piede.comincia === 'Cominciamo', 'Comincio / Cominciamo');
ck(X.t(false).come.sfide.t === 'Allenamento per numero di prove', 'titolo prove');
ck(X.t(false).come.punti.tag === 'In preparazione', 'punti in preparazione');

/* Nessun colore tra le parole, niente «schemi» o «vite» come minaccia: la suite non ha rossi né punteggi. */
ck(JSON.stringify([X.t(false), X.t(true)].map(v => v.senso)).indexOf('timer') < 0, 'niente timer nei testi');

/* Bottoni rapidi. */
ck(X.PRESET_SFIDE.join() === '10,20,30,40,50', 'preset prove');
ck(X.PRESET_MINUTI.join() === '10,20,30,40', 'preset minuti');

/* Intenzioni: id unici, frase in entrambe le voci. */
const ids = X.INTENTI.map(i => i.id);
ck(new Set(ids).size === ids.length && ids.indexOf('strada') >= 0, 'id intenzione unici');
X.INTENTI.forEach(i => ck(i.uno && i.coppia && /[.]$/.test(i.uno) && /[.]$/.test(i.coppia), 'frase ' + i.id));
ck(X.intentText(null, false) === '', 'senza intenzione: vuoto');
ck(X.intentText({ id: 'xx' }, false) === '', 'id sconosciuto: vuoto');
ck(X.intentText({ id: 'i1' }, false) === 'Ragionare con calma prima di toccare.', 'frase intera');
ck(X.intentText({ id: 'i1' }, false, { minuscola: true, senzaPunto: true }) === 'ragionare con calma prima di toccare', 'minuscola e senza punto');
ck(X.intentText({ id: 'i5' }, false) === 'Capire dai miei errori.' && X.intentText({ id: 'i5' }, true) === 'Capire dai nostri errori.', 'miei / nostri');
ck(X.intentText({ id: 'mia', free: '  Imparare i ponti  ' }, false, { minuscola: true, senzaPunto: true }) === 'Imparare i ponti', 'frase libera: si lascia com\'è scritta');
ck(X.intentText({ id: 'mia', free: '   ' }, false) === '', 'frase libera vuota');
ck(X.intentLine({ id: 'i1' }, false) === 'Oggi voglio: ragionare con calma prima di toccare', 'riga a sinistra, uno');
ck(X.intentLine({ id: 'i3' }, true) === 'Oggi vogliamo: consolidare ciò che sappiamo già fare', 'riga a sinistra, coppia');
ck(X.intentLine({ id: 'strada' }, true) === 'Oggi vogliamo: decidere strada facendo', 'decidere strada facendo');
ck(X.intentLine(null, true) === '', 'riga vuota senza intenzione');

/* Titolo nei testi: «Sessione …» solo per i titoli scelti. */
ck(X.titleLabel({ title: 'Chiaro di Luna', titleAuto: false }) === 'Sessione Chiaro di Luna', 'Sessione + titolo scelto');
ck(X.titleLabel({ title: 'Allenamento 1 di oggi 21/12', titleAuto: true }) === 'Allenamento 1 di oggi 21/12', 'titolo automatico senza prefisso');
ck(X.titleLabel({ title: '  ', titleAuto: false }) === '' && X.titleLabel(null) === '', 'titolo vuoto');

/* Tessera, conclusione, altre sessioni. */
ck(X.t(false).tessera.iniziata('10:15') === 'Iniziata alle 10:15', 'Iniziata alle');
ck(X.t(false).tessera.guidaTempo(30) === '30 minuti, come guida' && X.t(false).tessera.guidaTempo(1) === '1 minuto, come guida', 'guida del tempo');
ck(X.t(false).tessera.libero !== X.t(true).tessera.libero, 'libero: tu / voi');
ck(X.t(false).tabs[3] === 'Come mi voglio allenare' && X.t(true).tabs[3] === 'Come ci vogliamo allenare' && /^Cosa vogl/.test(X.t(true).tabs[2]), 'etichette del riquadro dalle linguette');
ck(X.t(false).tessera.tutte(0) === 'Tutte le sessioni' && X.t(false).tessera.tutte(2) === 'Tutte le sessioni (2)', 'conteggio sessioni');
ck(X.t(false).concludi.domanda('15:40').indexOf('15:40') > 0 && X.t(true).concludi.fatto('15:40').indexOf('15:40') > 0, 'orario nei testi di conclusione');
ck(/Avete/.test(X.t(true).concludi.domanda('15:40')) && /Hai /.test(X.t(false).concludi.domanda('15:40')), 'conclusione: tu e voi');

/* Il lessico per il nucleo comune: «sfide». */
const Lx = LogicaLab.lessico, M = LogicaLab.messages;
ck(Lx.conta(1) === '1 prova' && Lx.conta(30) === '30 prove', 'conta');
ck(Lx.fatte(1) === '1 prova fatta' && Lx.fatte(3) === '3 prove fatte', 'fatte');
ck(M.say('suggerisci-su', 'guidata', { fascia: 'Base', prossima: 'Intermedio' }) === 'Le ultime prove di Base ti sono andate bene. Ti va di provare Intermedio?', 'messaggio «su» con il lessico: ' + M.say('suggerisci-su', 'guidata', { fascia: 'Base', prossima: 'Intermedio' }));
ck(/prove/.test(M.say('maestro-benvenuto', 'libera')) && !/schem/.test(M.say('maestro-benvenuto', 'guidata')), 'benvenuto nella Leggenda con «prove»');
ck(M.say('maestro-manca', 'guidata', { mancano: ['schemi-avanzato'] }) === 'Per entrare nella Leggenda manca ancora: risolvere qualche prova in più al grado di difficoltà Impresa.', 'elemento della Leggenda');
ck(/schem/.test(M.say('livello-forzato', 'guidata', { fascia: 'A', consigliata: 'B' })) === false, 'gli altri messaggi restano');
/* nessuna parola «schema/schemi» nei testi della scheda (si parla di sfide) tranne «lo schema» come disegno */
[X.t(false), X.t(true)].forEach(v => ck(!/schemi\b|\bun schema|\buno schema/i.test(JSON.stringify(v)), 'nessun «schemi» / «uno schema» nei testi della scheda'));

console.log(ko ? ko + ' da correggere su ' + n : 'OK: ' + n + ' controlli');
process.exit(ko ? 1 : 0);
