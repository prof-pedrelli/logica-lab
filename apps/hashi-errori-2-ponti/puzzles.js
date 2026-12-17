/* =========================================================
   Hashi (2 ponti): trova gli errori – livelli e passi di questa app.
   Il motore (generazione, valutazione, aiuti, tocco) è comune a tutte le app Hashi: shared/js/hashi.js.
   Funziona sia nel browser (window.Hashi) sia in Node (require), per i test:
       node puzzles.test.js

   Versione «due ponti»: ogni isola ha un numero (da 1 a 8) che dice quanti ponti partono da lei,
   contando due volte il ponte doppio; i ponti sono dritti (orizzontali o verticali), tra due isole vicine,
   al massimo due tra due isole; non si incrociano; tutte le isole formano un unico gruppo.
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
     Il LIVELLO decide quanti errori ci sono (al massimo 1, 2, 3 o 4).
     Il PASSO (progressione dentro il livello) decide quanto sono difficili da notare:
     schema più grande, errori meno vistosi, più tipi di errore.
     `double` = probabilità che un ponte dello schema corretto sia doppio.
     Tipi di errore (kinds): vedi shared/js/hashi.js. Con due ponti l'errore «troppi ponti» è il ponte triplo,
     e «conteggio» comprende anche il ponte doppio disegnato singolo (o il contrario). */
  const LEVEL_ORDER = ['esploratore', 'avventuriero', 'esperto', 'maestro'];
  const LEVELS = {
    esploratore: {
      name: 'Esploratore', errors: 1, steps: [
        { n: 6, k: 8,  extra: 0.25, double: 0.30, kinds: ['storto', 'triplo', 'conteggio2'] },
        { n: 6, k: 9,  extra: 0.30, double: 0.35, kinds: ['storto', 'triplo', 'conteggio2', 'incrocio'] },
        { n: 7, k: 11, extra: 0.30, double: 0.35, kinds: ['triplo', 'conteggio', 'incrocio'] },
        { n: 7, k: 13, extra: 0.35, double: 0.40, kinds: ['conteggio', 'incrocio', 'triplo'] }
      ]
    },
    avventuriero: {
      name: 'Avventuriero', errors: 2, steps: [
        { n: 6, k: 9,  extra: 0.30, double: 0.35, kinds: ['storto', 'triplo', 'conteggio2', 'incrocio'] },
        { n: 7, k: 12, extra: 0.30, double: 0.35, kinds: ['triplo', 'conteggio', 'conteggio2', 'incrocio', 'storto'] },
        { n: 8, k: 16, extra: 0.35, double: 0.40, kinds: ['conteggio', 'incrocio', 'triplo'] },
        { n: 8, k: 18, extra: 0.35, double: 0.40, kinds: ['conteggio', 'incrocio', 'triplo'] }
      ]
    },
    esperto: {
      name: 'Esperto', errors: 3, steps: [
        { n: 7, k: 12, extra: 0.30, double: 0.35, kinds: ['conteggio', 'incrocio', 'triplo', 'storto'] },
        { n: 8, k: 16, extra: 0.35, double: 0.40, kinds: ['conteggio', 'incrocio', 'triplo', 'gruppi'] },
        { n: 9, k: 20, extra: 0.35, double: 0.40, kinds: ['conteggio', 'incrocio', 'triplo', 'gruppi'] },
        { n: 9, k: 23, extra: 0.40, double: 0.40, kinds: ['conteggio', 'incrocio', 'triplo', 'gruppi'] }
      ]
    },
    maestro: {
      name: 'Maestro', errors: 4, steps: [
        { n: 8, k: 16, extra: 0.35, double: 0.40, kinds: ['conteggio', 'incrocio', 'triplo', 'gruppi', 'storto'] },
        { n: 9, k: 20, extra: 0.35, double: 0.45, kinds: ['conteggio', 'incrocio', 'triplo', 'gruppi'] },
        { n: 9, k: 23, extra: 0.40, double: 0.45, kinds: ['conteggio', 'incrocio', 'triplo', 'gruppi'] },
        { n: 9, k: 26, extra: 0.40, double: 0.45, kinds: ['conteggio', 'incrocio', 'triplo', 'gruppi'] }
      ]
    }
  };

  return core.create({ maxBridges: 2, levelOrder: LEVEL_ORDER, levels: LEVELS });
});
