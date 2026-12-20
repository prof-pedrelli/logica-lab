/* =========================================================
   Sudoku: puzzle delle regioni – livelli e passi di questa app.
   Il motore (generazione, controllo, aiuti) sta in shared/js/sudoku-regioni.js, sopra gli strumenti comuni
   di shared/js/sudoku.js. Funziona sia nel browser (window.Regioni) sia in Node (require), per i test:
       node puzzles.test.js

   Un Sudoku 6×6 è tagliato nei suoi 6 riquadri (2 righe × 3 colonne). Alcuni sono già al loro posto; gli altri sono
   pezzi da rimettere negli slot vuoti, senza ruotarli, così che nessun numero si ripeta in una riga o in una colonna.
   Il LIVELLO decide quanti riquadri sono già fissi (e quindi quanti pezzi ci sono da sistemare); il PASSO
   (progressione dentro il livello) toglie via via gli aiuti:
     anchors   quanti numeri-ancora (celle già scritte negli slot vuoti) dicono dove va un pezzo
     guides    nell'interfaccia, quando guardi uno slot si evidenziano le sue righe e colonne
     minValid  schemi in cui, prima delle ancore, più disposizioni rispettano righe e colonne (serve più ragionamento)
   ========================================================= */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const core = isNode ? require('../../shared/js/sudoku-regioni.js') : root.LogicaLab.sudokuRegioni;
  if (isNode) module.exports = factory(core);
  else root.Regioni = factory(core);
})(typeof self !== 'undefined' ? self : this, function (core) {
  'use strict';

  const LEVEL_ORDER = ['esploratore', 'avventuriero', 'esperto', 'maestro'];
  const LEVELS = {
    esploratore: {
      name: 'Esploratore', fixed: 3, steps: [      // 3 pezzi da sistemare
        { anchors: 2, guides: true },
        { anchors: 1, guides: true },
        { anchors: 1 },
        { anchors: 0 }
      ]
    },
    avventuriero: {
      name: 'Avventuriero', fixed: 2, steps: [     // 4 pezzi
        { anchors: 2, guides: true },
        { anchors: 1 },
        { anchors: 1, minValid: 2 },
        { anchors: 0 }
      ]
    },
    esperto: {
      name: 'Esperto', fixed: 1, steps: [          // 5 pezzi
        { anchors: 3 },
        { anchors: 2 },
        { anchors: 1 },
        { anchors: 1, minValid: 4 }
      ]
    },
    /* Maestro: si apre con un patto (sessione guidata, schemi Avanzato risolti, un obiettivo: vedi levels.js) */
    maestro: {
      name: 'Maestro', fixed: 0, steps: [          // 6 pezzi, nessun riquadro già fisso
        { anchors: 3 },
        { anchors: 2 },
        { anchors: 2, minValid: 24 },
        { anchors: 2, minValid: 48 }
      ]
    }
  };

  return core.create({ levelOrder: LEVEL_ORDER, levels: LEVELS });
});
