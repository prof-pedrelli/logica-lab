/* =========================================================
   Sudoku: trova gli errori – livelli e passi di questa app.
   Il motore (generazione, valutazione, aiuti) è comune a tutte le app Sudoku: shared/js/sudoku.js.
   Funziona sia nel browser (window.Sudoku) sia in Node (require), per i test:
       node puzzles.test.js

   Lo schema è un Sudoku 6×6 (riquadri di 2 righe × 3 colonne) già COMPLETO, ma con qualche errore.
   Il LIVELLO decide quanti errori ci sono (1, 2, 3 o 4); il PASSO (progressione dentro il livello)
   decide che tipo di errori:
     cambio             una cifra è sostituita da un'altra (si vede subito: il numero si ripete)
     scambio-riga       due cifre della stessa riga sono scambiate (la riga sembra a posto, le colonne no)
     scambio-colonna    due cifre della stessa colonna sono scambiate
     scambio-riquadro   due cifre dello stesso riquadro sono scambiate
   Ogni scambio sporca DUE celle e conta come UN errore. maxSwaps limita gli scambi per schema.
   ========================================================= */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const core = isNode ? require('../../shared/js/sudoku.js') : root.LogicaLab.sudoku;
  if (isNode) module.exports = factory(core);
  else root.Sudoku = factory(core);
})(typeof self !== 'undefined' ? self : this, function (core) {
  'use strict';

  const LEVEL_ORDER = ['esploratore', 'avventuriero', 'esperto', 'maestro'];
  const C = 'cambio', SR = 'scambio-riga', SC = 'scambio-colonna', SQ = 'scambio-riquadro';
  const LEVELS = {
    esploratore: {
      name: 'Esploratore', errors: 1, steps: [
        { kinds: [C],               maxSwaps: 0 },
        { kinds: [C, SR],           maxSwaps: 1 },
        { kinds: [C, SR, SC],       maxSwaps: 1 },
        { kinds: [C, SR, SC, SQ],   maxSwaps: 1 }
      ]
    },
    avventuriero: {
      name: 'Avventuriero', errors: 2, steps: [
        { kinds: [C],               maxSwaps: 0 },
        { kinds: [C, SR],           maxSwaps: 1 },
        { kinds: [C, SR, SC],       maxSwaps: 1 },
        { kinds: [C, SR, SC, SQ],   maxSwaps: 2 }
      ]
    },
    esperto: {
      name: 'Esperto', errors: 3, steps: [
        { kinds: [C],               maxSwaps: 0 },
        { kinds: [C, SR],           maxSwaps: 1 },
        { kinds: [C, SR, SC],       maxSwaps: 2 },
        { kinds: [C, SR, SC, SQ],   maxSwaps: 2 }
      ]
    },
    /* Maestro: si apre con un patto (sessione guidata, schemi Avanzato risolti, un obiettivo: vedi levels.js) */
    maestro: {
      name: 'Maestro', errors: 4, steps: [
        { kinds: [C],               maxSwaps: 0 },
        { kinds: [C, SR],           maxSwaps: 1 },
        { kinds: [C, SR, SC],       maxSwaps: 2 },
        { kinds: [C, SR, SC, SQ],   maxSwaps: 2 }
      ]
    }
  };

  return core.create({ n: 6, br: 2, bc: 3, levelOrder: LEVEL_ORDER, levels: LEVELS });
});
