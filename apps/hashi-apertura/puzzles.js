/* =========================================================
   Hashi (2 ponti): l'apertura – gradi e passi di questa app.
   La regola, il generatore, il controllo e gli aiuti stanno in shared/js/hashi-apertura.js.
   Funziona sia nel browser (window.HashiApertura) sia in Node: node puzzles.test.js

   Il GRADO decide quali deduzioni servono (quanto sono nascoste le isole decisive):
     Passeggiata  solo isole piene (tipo 1)
     Sfida        anche quasi piene (tipo 2)
     Impresa      anche piene grazie alle vicine «1» (tipo 3)
     Leggenda     anche certe solo in parte (tipo 4), con poche isole piene
   Il PASSO (progressione dentro il grado, ladder.js) decide il lato dello schema.
     n = lato, k = isole, extra/double = ponti in più e doppi dello schema di partenza,
     volume = [minimo, massimo] di ponti certi, types = tipi ammessi,
     need = quanti collegamenti certi di un tipo servono almeno, max = quanti al massimo.
   ========================================================= */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const motore = isNode ? require('../../shared/js/hashi-apertura.js') : root.LogicaLab.hashiApertura;
  if (isNode) module.exports = factory(motore);
  else root.HashiApertura = factory(motore);
})(typeof self !== 'undefined' ? self : this, function (motore) {
  'use strict';

  const LEVEL_ORDER = ['esploratore', 'avventuriero', 'esperto', 'maestro'];
  const s = (n, k, double, volume, types, need, max) => ({ n, k, extra: 0.35, double, volume, types, need, max });
  const LEVELS = {
    esploratore: { name: 'Passeggiata', steps: [
      s(6, 8, 0.55, [4, 9], [1]),
      s(6, 9, 0.6, [6, 11], [1]),
      s(7, 11, 0.65, [8, 14], [1]),
      s(7, 12, 0.65, [10, 16], [1])
    ] },
    avventuriero: { name: 'Sfida', steps: [
      s(6, 9, 0.5, [7, 12], [1, 2], { 2: 1 }),
      s(7, 11, 0.55, [9, 15], [1, 2], { 2: 1 }),
      s(7, 13, 0.55, [11, 17], [1, 2], { 2: 2 }),
      s(8, 16, 0.55, [13, 20], [1, 2], { 2: 2 })
    ] },
    esperto: { name: 'Impresa', steps: [
      s(7, 12, 0.55, [10, 17], [1, 2, 3], { 3: 2 }),
      s(8, 16, 0.55, [13, 21], [1, 2, 3], { 3: 2 }),
      s(8, 18, 0.55, [15, 24], [1, 2, 3], { 3: 3 }),
      s(9, 22, 0.55, [18, 28], [1, 2, 3], { 3: 3 })
    ] },
    maestro: { name: 'Leggenda', steps: [
      s(8, 16, 0.55, [17, 25], [1, 2, 3, 4], { 4: 3 }, { 1: 5 }),
      s(8, 18, 0.55, [19, 28], [1, 2, 3, 4], { 4: 3 }, { 1: 5 }),
      s(9, 20, 0.55, [22, 31], [1, 2, 3, 4], { 4: 4 }, { 1: 6 }),
      s(9, 23, 0.55, [23, 35], [1, 2, 3, 4], { 4: 5 }, { 1: 6 })
    ] }
  };

  return motore.create({ maxBridges: 2, levelOrder: LEVEL_ORDER, levels: LEVELS });
});
