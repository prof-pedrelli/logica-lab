/* =========================================================
   Hashi: trova gli errori (UN SOLO PONTE) – livelli e passi di questa app.
   Il motore (generazione, valutazione, aiuti, tocco) è comune a tutte le app Hashi: shared/js/hashi.js.
   Funziona sia nel browser (window.Hashi) sia in Node (require), per i test:
       node puzzles.test.js

   Versione «un solo ponte»: ogni isola ha un numero (da 1 a 4) che dice quanti ponti
   partono da lei; i ponti sono dritti (orizzontali o verticali), tra due isole vicine,
   al massimo uno tra due isole; non si incrociano; tutte le isole formano un unico gruppo.
   Per la descrizione dello schema e delle chiavi segnabili vedi shared/js/hashi.js.
   ========================================================= */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const core = isNode ? require('../../shared/js/hashi.js') : root.LogicaLab.hashi;
  if (isNode) module.exports = factory(core);
  else root.Hashi = factory(core);
})(typeof self !== 'undefined' ? self : this, function (core) {
  'use strict';

  /* ---------- Livelli e «passi» ----------
     Il LIVELLO decide quanti errori ci sono (al massimo 1, 2 o 3).
     Il PASSO (progressione dentro il livello) decide quanto sono difficili da notare:
     schema più grande, errori meno vistosi, più tipi di errore.
     Tipi di errore (kinds):
       conteggio2  un'isola ha 2 ponti in più o in meno del suo numero (si nota subito)
       conteggio   un'isola ha 1 ponte in più o in meno del suo numero (più sottile)
       incrocio    due ponti si attraversano
       doppio      tra due isole ci sono due ponti
       storto      un ponte in diagonale
       gruppi      le isole formano due gruppi non collegati (solo nei livelli alti) */
  const LEVEL_ORDER = ['esploratore', 'avventuriero', 'esperto', 'maestro'];
  const LEVELS = {
    esploratore: {
      name: 'Esploratore', errors: 1, steps: [
        { n: 6, k: 8,  extra: 0.25, kinds: ['storto', 'doppio', 'conteggio2'] },
        { n: 6, k: 9,  extra: 0.30, kinds: ['storto', 'doppio', 'conteggio2', 'incrocio'] },
        { n: 7, k: 11, extra: 0.30, kinds: ['doppio', 'conteggio', 'incrocio'] },
        { n: 7, k: 13, extra: 0.35, kinds: ['conteggio', 'incrocio', 'doppio'] }
      ]
    },
    avventuriero: {
      name: 'Avventuriero', errors: 2, steps: [
        { n: 6, k: 9,  extra: 0.30, kinds: ['storto', 'doppio', 'conteggio2', 'incrocio'] },
        { n: 7, k: 12, extra: 0.30, kinds: ['doppio', 'conteggio', 'conteggio2', 'incrocio', 'storto'] },
        { n: 8, k: 16, extra: 0.35, kinds: ['conteggio', 'incrocio', 'doppio'] },
        { n: 8, k: 18, extra: 0.35, kinds: ['conteggio', 'incrocio', 'doppio'] }
      ]
    },
    esperto: {
      name: 'Esperto', errors: 3, steps: [
        { n: 7, k: 12, extra: 0.30, kinds: ['conteggio', 'incrocio', 'doppio', 'storto'] },
        { n: 8, k: 16, extra: 0.35, kinds: ['conteggio', 'incrocio', 'doppio', 'gruppi'] },
        { n: 9, k: 20, extra: 0.35, kinds: ['conteggio', 'incrocio', 'doppio', 'gruppi'] },
        { n: 9, k: 23, extra: 0.40, kinds: ['conteggio', 'incrocio', 'doppio', 'gruppi'] }
      ]
    },
    /* Maestro: si apre con un patto (sessione guidata, schemi Avanzato risolti, un obiettivo: vedi levels.js) */
    maestro: {
      name: 'Maestro', errors: 4, steps: [
        { n: 8, k: 16, extra: 0.35, kinds: ['conteggio', 'incrocio', 'doppio', 'gruppi', 'storto'] },
        { n: 9, k: 20, extra: 0.35, kinds: ['conteggio', 'incrocio', 'doppio', 'gruppi'] },
        { n: 9, k: 23, extra: 0.40, kinds: ['conteggio', 'incrocio', 'doppio', 'gruppi'] },
        { n: 9, k: 26, extra: 0.40, kinds: ['conteggio', 'incrocio', 'doppio', 'gruppi'] }
      ]
    }
  };

  return core.create({ maxBridges: 1, levelOrder: LEVEL_ORDER, levels: LEVELS });
});
