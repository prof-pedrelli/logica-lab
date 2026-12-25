/* =========================================================
   Logica Lab – motore del «Puzzle delle Regioni» (Sudoku 6×6), nessuna dipendenza dal DOM.
   Funziona nel browser (LogicaLab.sudokuRegioni) e in Node (require), per i test.
   Usa gli strumenti comuni di shared/js/sudoku.js.

   Il gioco: un Sudoku 6×6 è tagliato nei suoi 6 riquadri (blocchi di 2 righe × 3 colonne). Alcuni riquadri sono
   già al loro posto («fissi»); gli altri sono «pezzi» da rimettere negli slot vuoti, senza ruotarli, in modo che
   nessun numero si ripeta in una riga o in una colonna. Alcune celle degli slot vuoti sono «ancore»: il numero
   giusto è già scritto e dice quale pezzo ci va.

   Uso (nel puzzles.js dell'app):
       const Regioni = LogicaLab.sudokuRegioni.create({ levelOrder: [...], levels: {...} });
   Il risultato espone: LEVELS, LEVEL_ORDER, generate, evaluate, hint, pieceDigits, gridOf, setNames, slotName,
   pieceLetter, geo.

   Un livello (cfg.levels[id]) ha { name, fixed, steps: [{ anchors, guides?, minValid? }] }:
     fixed     = quanti riquadri sono già al loro posto (6 − fixed = pezzi da sistemare);
     anchors   = quante ancore (celle già scritte negli slot vuoti); 0 = la sola regola di righe e colonne basta;
     guides    = (solo interfaccia) mostra le righe e le colonne di uno slot quando lo si guarda;
     minValid  = almeno quante disposizioni rispettano righe e colonne PRIMA delle ancore (più sono, più si deve ragionare).

   Uno schema è:
     { v, level, step, seed, n, sol: [36 cifre], fixed: [slot], anchors: [indici di cella], order: [id dei pezzi, nell'ordine del vassoio] }
   Slot e pezzi si indicano con l'indice del riquadro (0..5, in ordine di lettura): il pezzo p è il riquadro p dello
   schema giusto, quindi il pezzo «giusto» per lo slot s è il pezzo s.
   Lo stato di gioco è `slots`: { slot: pezzo } per gli slot occupati (gli altri mancano o sono null).

   Garanzia del generatore: con i riquadri fissi e le ancore, esiste UNA SOLA disposizione dei pezzi che rispetta
   righe, colonne e ancore: quella dello schema giusto.
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sudoku.js'));
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.sudokuRegioni = factory(root.LogicaLab.sudoku); }
})(typeof self !== 'undefined' ? self : this, function (core) {
  'use strict';

  const COORDS = (typeof LogicaLab !== 'undefined' && LogicaLab.coords) ||
                 (typeof require === 'function' ? require('./coords.js') : null);
  const GEO = core.geometry(6, 2, 3);
  const SLOTS = [0, 1, 2, 3, 4, 5];

  /* Tutte le disposizioni dei pezzi che non ripetono numeri in righe e colonne (ricerca slot per slot, scartando
     subito i rami con una ripetizione).
     Ogni voce: { pieces: [pezzo messo in ogni slot vuoto, nell'ordine di `empty`], grid } */
  function arrangements(sol, fixed) {
    const empty = SLOTS.filter((s) => fixed.indexOf(s) < 0);
    const list = [];
    const rows = new Array(6).fill(0), cols = new Array(6).fill(0);
    const g = new Array(GEO.N).fill(0);
    fixed.forEach((s) => GEO.boxes[s].forEach((c) => {
      const bit = 1 << sol[c];
      rows[GEO.rowOf[c]] |= bit; cols[GEO.colOf[c]] |= bit; g[c] = sol[c];
    }));
    const used = new Array(6).fill(false), chosen = [];
    (function place(i) {
      if (i === empty.length) { list.push({ pieces: chosen.slice(), grid: g.slice() }); return; }
      const to = GEO.boxes[empty[i]];
      for (let piece = 0; piece < 6; piece++) {
        if (used[piece] || fixed.indexOf(piece) >= 0) continue;
        const from = GEO.boxes[piece];
        let ok = true;
        for (let k = 0; k < 6 && ok; k++) {
          const bit = 1 << sol[from[k]];
          if ((rows[GEO.rowOf[to[k]]] & bit) || (cols[GEO.colOf[to[k]]] & bit)) ok = false;
        }
        if (!ok) continue;
        for (let k = 0; k < 6; k++) {
          const bit = 1 << sol[from[k]];
          rows[GEO.rowOf[to[k]]] |= bit; cols[GEO.colOf[to[k]]] |= bit; g[to[k]] = sol[from[k]];
        }
        used[piece] = true; chosen.push(piece);
        place(i + 1);
        chosen.pop(); used[piece] = false;
        for (let k = 0; k < 6; k++) {
          const bit = 1 << sol[from[k]];
          rows[GEO.rowOf[to[k]]] &= ~bit; cols[GEO.colOf[to[k]]] &= ~bit; g[to[k]] = 0;
        }
      }
    })(0);
    return { empty, list };
  }

  /* Gli insiemi di al più k celle (tra quelle degli slot vuoti) che distinguono la soluzione vera da tutte le altre. */
  function anchorSets(sol, empty, list, k, cap) {
    const truth = list.find((a) => a.pieces.every((p, i) => p === empty[i]));
    const others = list.filter((a) => a !== truth);
    if (!others.length) return { min: 0, sets: [[]] };
    const pool = [];
    empty.forEach((s) => GEO.boxes[s].forEach((c) => pool.push(c)));
    const kills = pool.map((c) => others.map((o) => o.grid[c] !== sol[c]));
    for (let m = 1; m <= k; m++) {
      const found = [];
      (function rec(start, chosen, covered) {
        if (found.length >= cap) return;
        if (chosen.length === m) { if (covered.every(Boolean)) found.push(chosen.slice()); return; }
        for (let i = start; i < pool.length; i++) {
          const next = covered.map((v, j) => v || kills[i][j]);
          chosen.push(pool[i]); rec(i + 1, chosen, next); chosen.pop();
          if (found.length >= cap) return;
        }
      })(0, [], others.map(() => false));
      if (found.length) return { min: m, sets: found };
    }
    return null;
  }

  function create(cfg) {
    const LEVELS = cfg.levels, LEVEL_ORDER = cfg.levelOrder;
    const MAX_ATTEMPTS = 4000;

    /* Nomi delle celle (shared/js/coords.js). Senza setNames (per esempio nei test) restano «riga 3, colonna 8». */
    let NAMES = null;
    function setNames(nm) { NAMES = nm; }
    function N() { return NAMES || COORDS.names('none', 6); }
    const cellText = (i) => N().cellText(GEO.rowOf[i], GEO.colOf[i]);
    const slotName = (s) => core.boxName(GEO, s);
    const emptySlots = (p) => SLOTS.filter((s) => p.fixed.indexOf(s) < 0);
    const pieceLetter = (p, piece) => String.fromCharCode(65 + p.order.indexOf(piece));

    /* ---------- Generazione ---------- */

    /* generate(levelId, stepIdx, seed) → schema. Lo stesso seed dà sempre lo stesso schema. */
    function generate(levelId, stepIdx, seed) {
      const L = LEVELS[levelId], st = L.steps[stepIdx];
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const rng = core.makeRng(core.mix(seed, attempt));
        const sol = core.randomSolution(GEO, rng);
        const fixed = rng.shuffle(SLOTS.slice()).slice(0, L.fixed).sort((a, b) => a - b);
        const { empty, list } = arrangements(sol, fixed);
        if (list.length < (st.minValid || 1)) continue;
        const res = anchorSets(sol, empty, list, st.anchors, 40);
        if (!res) continue;
        const anchors = rng.pick(res.sets).slice();
        // ancore in più, se il passo ne chiede più del minimo (cifre giuste, scelte a caso)
        const pool = [];
        empty.forEach((s) => GEO.boxes[s].forEach((c) => { if (anchors.indexOf(c) < 0) pool.push(c); }));
        rng.shuffle(pool);
        while (anchors.length < st.anchors) anchors.push(pool.pop());
        anchors.sort((a, b) => a - b);
        return { v: 1, level: levelId, step: stepIdx, seed: seed, n: 6, sol: sol, fixed: fixed, anchors: anchors,
                 order: rng.shuffle(empty.slice()) };
      }
      throw new Error('Nessuno schema trovato per ' + levelId + ' passo ' + (stepIdx + 1) + ' seed ' + seed);
    }

    /* ---------- Stato di gioco ---------- */

    /* Le 6 cifre di un pezzo, in ordine di lettura (2 righe × 3 colonne). */
    const pieceDigits = (p, piece) => GEO.boxes[piece].map((c) => p.sol[c]);

    /* Lo schema com'è adesso: 0 = cella vuota. */
    function gridOf(p, slots) {
      const g = new Array(GEO.N).fill(0);
      p.fixed.forEach((s) => GEO.boxes[s].forEach((c) => { g[c] = p.sol[c]; }));
      emptySlots(p).forEach((s) => {
        const piece = slots && slots[s];
        if (piece === undefined || piece === null) return;
        const from = GEO.boxes[piece], to = GEO.boxes[s];
        for (let k = 0; k < 6; k++) g[to[k]] = p.sol[from[k]];
      });
      return g;
    }

    /* evaluate(p, slots) → { grid, placed, total, complete, conflicts: [celle], anchorMiss: [celle], solved }
       conflicts = celle il cui numero si ripete nella riga o nella colonna; anchorMiss = ancore coperte da un numero diverso. */
    function evaluate(p, slots) {
      const grid = gridOf(p, slots);
      const empties = emptySlots(p);
      const placed = empties.filter((s) => slots && slots[s] !== undefined && slots[s] !== null).length;
      const bad = new Set();
      [GEO.rows, GEO.cols].forEach((units) => units.forEach((cells) => {
        const seen = {};
        cells.forEach((i) => { if (grid[i]) (seen[grid[i]] = seen[grid[i]] || []).push(i); });
        Object.keys(seen).forEach((d) => { if (seen[d].length > 1) seen[d].forEach((i) => bad.add(i)); });
      }));
      const anchorMiss = p.anchors.filter((c) => grid[c] && grid[c] !== p.sol[c]);
      const complete = placed === empties.length;
      return { grid, placed, total: empties.length, complete, conflicts: [...bad].sort((a, b) => a - b), anchorMiss,
               solved: complete && bad.size === 0 && anchorMiss.length === 0 };
    }

    /* Una frase che spiega perché lo schema (completo) non va ancora. */
    function explain(p, ev) {
      const lines = [];
      const rows = new Set(), cols = new Set();
      ev.conflicts.forEach((i) => { rows.add(GEO.rowOf[i]); cols.add(GEO.colOf[i]); });
      // le righe e le colonne in cui un numero si ripete davvero
      const repRows = [], repCols = [];
      GEO.rows.forEach((cells, r) => { const s = cells.map((i) => ev.grid[i]).filter(Boolean); if (new Set(s).size < s.length) repRows.push(r); });
      GEO.cols.forEach((cells, c) => { const s = cells.map((i) => ev.grid[i]).filter(Boolean); if (new Set(s).size < s.length) repCols.push(c); });
      if (repRows.length) lines.push('in ' + (repRows.length === 1 ? 'una riga' : 'alcune righe') + ' un numero si ripete (' + repRows.map((r) => N().rowText(r)).join(', ') + ')');
      if (repCols.length) lines.push('in ' + (repCols.length === 1 ? 'una colonna' : 'alcune colonne') + ' un numero si ripete (' + repCols.map((c) => N().colText(c)).join(', ') + ')');
      if (ev.anchorMiss.length) lines.push(ev.anchorMiss.length === 1
        ? 'un indizio è coperto da un numero diverso (nella cella ' + cellText(ev.anchorMiss[0]) + ')'
        : 'alcuni indizi sono coperti da numeri diversi (nelle celle ' + ev.anchorMiss.map(cellText).join(', ') + ')');
      return lines;
    }

    /* ---------- Aiuti (tre livelli, ognuno più esplicito del precedente) ---------- */

    /* hint(p, slots, level) → { id, text, slot, piece }
       slot e piece (indici) compaiono solo al livello 3: sono lo slot da evidenziare e il pezzo giusto per lui. */
    function hint(p, slots, level) {
      const wrongSlots = emptySlots(p).filter((s) => !slots || slots[s] !== s);
      if (!wrongSlots.length) return { id: 'done', text: 'Hai già messo tutti i pezzi al loro posto: premi «Controlla lo schema».', slot: null, piece: null };
      // prima gli slot che hanno un'ancora (si spiegano meglio)
      const withAnchor = wrongSlots.filter((s) => p.anchors.some((c) => GEO.boxOf[c] === s));
      const slot = (withAnchor.length ? withAnchor : wrongSlots)[0];
      const id = 's' + slot;
      const name = slotName(slot);
      if (level === 1) return { id, slot: null, piece: null, text: 'Aiuto 1: prova a guardare con attenzione il ' + name + '.' };
      if (level === 2) {
        const a = p.anchors.find((c) => GEO.boxOf[c] === slot);
        return { id, slot: null, piece: null, text: a !== undefined
          ? 'Aiuto 2: nel ' + name + ' c\'è un indizio (il ' + p.sol[a] + ' nella cella ' + cellText(a) + '): cerca il pezzo che ha proprio quel numero in quella posizione.'
          : 'Aiuto 2: guarda i numeri che ci sono già nelle righe e nelle colonne del ' + name + ': il pezzo giusto non li ripete.' };
      }
      return { id, slot, piece: slot,
        text: 'Aiuto 3: il pezzo ' + pieceLetter(p, slot) + ' (cerchiato in arancione) va nel ' + name + '.' };
    }

    return { n: 6, geo: GEO, LEVELS, LEVEL_ORDER, generate, evaluate, explain, hint, pieceDigits, gridOf, emptySlots,
             setNames, slotName, pieceLetter };
  }

  return { create, arrangements, anchorSets, SLOTS };
});
