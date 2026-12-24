'use strict';
/* Uso: node shared/js/session-sound.test.js */
let ko = 0, n = 0;
function ck(c, m) { n++; if (!c) { ko++; console.log('KO:', m); } }

let creati = 0, oscillatori = [], acceso = false;
const ascoltatori = {};
global.window = global;
global.document = { addEventListener: (t, f) => { ascoltatori[t] = f; } };
class FakeCtx {
  constructor() { creati++; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
  createOscillator() { const o = { frequency: { value: 0 }, connect(x) { return x; }, start(t) { this.t = t; }, stop(t) { this.fine = t; } }; oscillatori.push(o); return o; }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect(x) { return x; } }; }
}
global.AudioContext = FakeCtx;
global.LogicaLab = { settings: { getGlobal: id => id === 'suoniSessione' ? acceso : undefined } };
require('../../../nucleo/v1/js/session-sound.js');
const S = LogicaLab.sessionSound;

ck(Object.keys(S.MOTIVI).join(',') === 'inizio,pausa,ripresa,conclusione', 'i quattro momenti');
ck(S.enabled() === false, 'spenti di default');
ck(S.play('inizio') === false && creati === 0 && oscillatori.length === 0, 'spenti: non succede nulla, nemmeno il contesto audio');
acceso = true;
ck(S.enabled() === true, 'acceso dall\'impostazione');
Object.keys(S.MOTIVI).forEach(k => {
  const prima = oscillatori.length;
  ck(S.play(k) === true, 'suona ' + k);
  const nuovi = oscillatori.slice(prima);
  ck(nuovi.length === S.MOTIVI[k].note.length * 2, k + ': ogni nota ha suono di base e armonica');
  ck(Math.max.apply(null, nuovi.map(o => o.fine)) < 1.6, k + ': finisce entro circa un secondo e mezzo');
  ck(nuovi.every(o => o.frequency.value > 400 && o.frequency.value < 3200), k + ': note dolci, né gravi né acute');
});
ck(creati === 1, 'un solo contesto audio riusato');
ck(S.play('errore') === false, 'non esiste un suono per gli errori');
acceso = false;
const prima = oscillatori.length;
ck(S.play('pausa') === false && oscillatori.length === prima, 'spento di nuovo: silenzio');
/* anteprima quando si accende l'interruttore, solo per quell'impostazione e solo se acceso */
ascoltatori['logicalab:settings']({ detail: { id: 'tema', value: true } });
ck(oscillatori.length === prima, 'altre impostazioni: niente suono');
ascoltatori['logicalab:settings']({ detail: { id: 'suoniSessione', value: false } });
ck(oscillatori.length === prima, 'spegnendo: niente suono');
ascoltatori['logicalab:settings']({ detail: { id: 'suoniSessione', value: true } });
ck(oscillatori.length > prima, 'accendendo: anteprima');
/* senza audio nel browser non si rompe nulla */
delete global.AudioContext; acceso = true;
ck(S.play('inizio') === true || S.play('inizio') === false, 'senza AudioContext non lancia errori');

console.log(ko ? ko + ' errori su ' + n + ' controlli' : 'OK: ' + n + ' controlli sui suoni');
process.exit(ko ? 1 : 0);
