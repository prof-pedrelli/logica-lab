/* =========================================================
   Logica Lab – motore comune delle app Sudoku (nessuna dipendenza dal DOM).
   Funziona nel browser (LogicaLab.sudoku) e in Node (require), per i test.

   Che cosa c'è qui
   - strumenti di base per qualunque Sudoku: numeri casuali con seed, geometria dei riquadri
     (6×6 con riquadri 2×3, in futuro anche 9×9 con riquadri 3×3), una soluzione casuale,
     la ricerca dei conflitti e la ricerca di schemi validi «vicini» a uno schema dato;
   - il motore delle app «trova gli errori»: LogicaLab.sudoku.create(cfg).

   Uso (nel puzzles.js di ogni app «trova gli errori»):
       const Sudoku = LogicaLab.sudoku.create({ n: 6, br: 2, bc: 3, levelOrder: [...], levels: {...} });
   Il risultato espone: LEVELS, LEVEL_ORDER, KINDS, generate, evaluate, check, hint, wrongKeys, solutionDigit,
   setNames, boxName, geometry.

   Geometria: n = lato, br × bc = righe × colonne di un riquadro (6×6: 2 righe × 3 colonne).
   Le celle si indicano con un indice i = r * n + c (r = riga dall'alto, c = colonna da sinistra, da 0);
   i segni dell'utente usano la chiave testuale «r,c».

   Un livello (cfg.levels[id]) ha { name, errors, steps: [{ kinds, maxSwaps }] }:
     errors   = quanti «errori» ci sono (cfg: ogni errore è un evento: una cifra cambiata o due cifre scambiate);
     kinds    = tipi di errore ammessi in quel passo;
     maxSwaps = al massimo quanti scambi (ogni scambio sporca due celle).
   Tipi di errore (kinds):
     cambio             una cifra è sostituita da un'altra
     scambio-riga       due cifre della stessa riga sono scambiate (la riga sembra a posto, le colonne no)
     scambio-colonna    due cifre della stessa colonna sono scambiate
     scambio-riquadro   due cifre dello stesso riquadro (non sulla stessa riga né colonna) sono scambiate

   Uno schema è:
     { v, level, step, seed, n, br, bc,
       board: [n*n cifre]       lo schema che l'utente vede
       sol:   [n*n cifre]       lo schema giusto da cui si è partiti
       faults: [{ kind, cells: [indici] }] }   // vuoto = schema corretto

   Garanzia del generatore: lo schema giusto è l'UNICO schema valido a una distanza (numero di celle diverse)
   pari o minore di quella dello schema mostrato. Così le celle sbagliate sono sempre una sola risposta
   possibile: non esistono due «correzioni» diverse con lo stesso numero di cambi.
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.sudoku = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Numeri casuali con seed ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeRng(seed) {
    const f = mulberry32(seed >>> 0);
    return {
      next: f,
      int: (n) => Math.floor(f() * n),
      pick: (a) => a[Math.floor(f() * a.length)],
      chance: (p) => f() < p,
      shuffle(a) {
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(f() * (i + 1));
          const t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
      }
    };
  }
  /* Un seed diverso per ogni tentativo, ma sempre lo stesso per lo stesso (seed, tentativo). */
  function mix(seed, attempt) {
    let h = Math.imul((seed >>> 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(attempt + 1, 0xC2B2AE35);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12;
    return h >>> 0;
  }

  /* ---------- Geometria ---------- */
  function geometry(n, br, bc) {
    const across = n / bc, down = n / br;
    if (n % br || n % bc) throw new Error('Riquadri incompatibili con il lato');
    const N = n * n;
    const rowOf = new Array(N), colOf = new Array(N), boxOf = new Array(N);
    for (let i = 0; i < N; i++) {
      const r = Math.floor(i / n), c = i % n;
      rowOf[i] = r; colOf[i] = c; boxOf[i] = Math.floor(r / br) * across + Math.floor(c / bc);
    }
    // le celle di ogni riga, colonna e riquadro
    const rows = [], cols = [], boxes = [];
    for (let k = 0; k < n; k++) { rows.push([]); cols.push([]); boxes.push([]); }
    for (let i = 0; i < N; i++) { rows[rowOf[i]].push(i); cols[colOf[i]].push(i); boxes[boxOf[i]].push(i); }
    return { n, br, bc, across, down, N, rowOf, colOf, boxOf, rows, cols, boxes };
  }

  /* Nome del riquadro b (da 0, in ordine di lettura): «riquadro in alto a sinistra». */
  function boxName(geo, b) {
    const V = geo.down === 3 ? ['in alto', 'al centro', 'in basso'] : geo.down === 2 ? ['in alto', 'in basso'] : null;
    const H = geo.across === 3 ? ['a sinistra', 'al centro', 'a destra'] : geo.across === 2 ? ['a sinistra', 'a destra'] : null;
    if (!V || !H) return 'riquadro ' + (b + 1);
    const v = V[Math.floor(b / geo.across)], h = H[b % geo.across];
    return v === 'al centro' && h === 'al centro' ? 'riquadro centrale' : 'riquadro ' + v + ' ' + h;
  }

  /* ---------- Soluzione casuale (backtracking con ordine mescolato) ---------- */
  function randomSolution(geo, rng) {
    const n = geo.n, N = geo.N;
    const rows = new Array(n).fill(0), cols = new Array(n).fill(0), boxes = new Array(n).fill(0);
    const grid = new Array(N).fill(0);
    function fill(i) {
      if (i === N) return true;
      const r = geo.rowOf[i], c = geo.colOf[i], b = geo.boxOf[i];
      const used = rows[r] | cols[c] | boxes[b];
      const cand = [];
      for (let d = 1; d <= n; d++) if (!(used & (1 << d))) cand.push(d);
      rng.shuffle(cand);
      for (const d of cand) {
        const bit = 1 << d;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit; grid[i] = d;
        if (fill(i + 1)) return true;
        rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit; grid[i] = 0;
      }
      return false;
    }
    fill(0);
    return grid;
  }

  /* Le cifre ripetute: [{ unit: 'riga'|'colonna'|'riquadro', index, digit, cells: [indici] }]. */
  function conflicts(geo, grid) {
    const out = [];
    const scan = (list, unit) => list.forEach((cells, index) => {
      const seen = {};
      cells.forEach((i) => { (seen[grid[i]] = seen[grid[i]] || []).push(i); });
      Object.keys(seen).forEach((d) => { if (seen[d].length > 1) out.push({ unit, index, digit: +d, cells: seen[d] }); });
    });
    scan(geo.rows, 'riga'); scan(geo.cols, 'colonna'); scan(geo.boxes, 'riquadro');
    return out;
  }
  function isValidGrid(geo, grid) { return conflicts(geo, grid).length === 0; }

  /* Gli schemi VALIDI che differiscono da `board` in al massimo k celle (se ne cercano al più `cap`).
     Ricerca cella per cella, scartando subito i rami con più di k cambi. */
  function nearGrids(geo, board, k, cap) {
    const n = geo.n, N = geo.N;
    const rows = new Array(n).fill(0), cols = new Array(n).fill(0), boxes = new Array(n).fill(0);
    const g = new Array(N).fill(0), out = [];
    function go(i, cost) {
      if (out.length >= cap) return;
      if (i === N) { out.push(g.slice()); return; }
      const r = geo.rowOf[i], c = geo.colOf[i], b = geo.boxOf[i];
      const used = rows[r] | cols[c] | boxes[b];
      const orig = board[i];
      for (let d = 1; d <= n; d++) {
        const bit = 1 << d;
        if (used & bit) continue;
        const nc = cost + (d !== orig ? 1 : 0);
        if (nc > k) continue;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit; g[i] = d;
        go(i + 1, nc);
        rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit; g[i] = 0;
        if (out.length >= cap) return;
      }
    }
    go(0, 0);
    return out;
  }

  const SWAP_KINDS = ['scambio-riga', 'scambio-colonna', 'scambio-riquadro'];
  const KINDS = ['cambio'].concat(SWAP_KINDS);
  const isSwap = (kind) => SWAP_KINDS.indexOf(kind) >= 0;

  const COORDS = (typeof LogicaLab !== 'undefined' && LogicaLab.coords) ||
                 (typeof require === 'function' ? require('./coords.js') : null);

  /* ======================================================================
     Motore «trova gli errori»
     ====================================================================== */
  function create(cfg) {
    const GEO = geometry(cfg.n, cfg.br, cfg.bc);
    const LEVELS = cfg.levels, LEVEL_ORDER = cfg.levelOrder;
    const MAX_ATTEMPTS = 4000;

    /* Nomi delle celle (shared/js/coords.js). Senza setNames (per esempio nei test) restano «riga 3, colonna 8». */
    let NAMES = null;
    function setNames(nm) { NAMES = nm; }
    function N() { return NAMES || COORDS.names('none', GEO.n); }
    const cellText = (i) => N().cellText(GEO.rowOf[i], GEO.colOf[i]);
    const key = (i) => GEO.rowOf[i] + ',' + GEO.colOf[i];
    const indexOfKey = (k) => { const p = k.split(','); return +p[0] * GEO.n + +p[1]; };
    const unitText = (u) => u.unit === 'riga' ? 'nella ' + N().rowText(u.index)
      : u.unit === 'colonna' ? 'nella ' + N().colText(u.index)
      : 'nel ' + boxName(GEO, u.index);
    const unitZone = (u) => u.unit === 'riga' ? 'la ' + N().rowText(u.index)
      : u.unit === 'colonna' ? 'la ' + N().colText(u.index)
      : 'il ' + boxName(GEO, u.index);

    /* Le righe, colonne e riquadri della cella i in cui un'altra cella ha già la cifra d. */
    function dupUnits(board, i, d) {
      const r = GEO.rowOf[i], c = GEO.colOf[i], b = GEO.boxOf[i];
      const out = [];
      if (GEO.rows[r].some((j) => j !== i && board[j] === d)) out.push({ unit: 'riga', index: r });
      if (GEO.cols[c].some((j) => j !== i && board[j] === d)) out.push({ unit: 'colonna', index: c });
      if (GEO.boxes[b].some((j) => j !== i && board[j] === d)) out.push({ unit: 'riquadro', index: b });
      return out;
    }
    const joinUnits = (us) => {
      const t = us.map(unitText);
      return t.length > 1 ? t.slice(0, -1).join(', ') + ' e ' + t[t.length - 1] : t.join('');
    };

    /* ---------- Generazione ---------- */

    function plant(sol, step, errors, rng) {
      const board = sol.slice(), used = new Set(), faults = [];
      let swaps = 0;
      const maxSwaps = step.maxSwaps || 0;
      const free = (i) => !used.has(i);
      for (let e = 0; e < errors; e++) {
        const pool = step.kinds.filter((k) => !isSwap(k) || swaps < maxSwaps);
        const kind = rng.pick(pool);
        if (kind === 'cambio') {
          const cand = []; for (let i = 0; i < GEO.N; i++) if (free(i)) cand.push(i);
          const i = rng.pick(cand);
          const ds = []; for (let d = 1; d <= GEO.n; d++) if (d !== sol[i]) ds.push(d);
          board[i] = rng.pick(ds); used.add(i);
          faults.push({ kind: kind, cells: [i] });
        } else {
          const list = kind === 'scambio-riga' ? GEO.rows : kind === 'scambio-colonna' ? GEO.cols : GEO.boxes;
          const pairs = [];
          list.forEach((cells) => cells.forEach((a) => cells.forEach((b) => {
            if (a >= b || !free(a) || !free(b)) return;
            if (kind === 'scambio-riquadro' && (GEO.rowOf[a] === GEO.rowOf[b] || GEO.colOf[a] === GEO.colOf[b])) return;
            pairs.push([a, b]);
          })));
          if (!pairs.length) return null;
          const p = rng.pick(pairs);
          const t = board[p[0]]; board[p[0]] = board[p[1]]; board[p[1]] = t;
          used.add(p[0]); used.add(p[1]); swaps++;
          faults.push({ kind: kind, cells: p });
        }
      }
      return { board, faults };
    }

    /* generate(levelId, stepIndex, seed, wantValid) → schema. Lo stesso seed dà sempre lo stesso schema. */
    function generate(levelId, stepIdx, seed, wantValid) {
      const L = LEVELS[levelId], step = L.steps[stepIdx];
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const rng = makeRng(mix(seed, attempt));
        const sol = randomSolution(GEO, rng);
        const base = { v: 1, level: levelId, step: stepIdx, seed: seed, n: GEO.n, br: GEO.br, bc: GEO.bc };
        if (wantValid) return Object.assign(base, { board: sol.slice(), sol: sol, faults: [] });
        const pl = plant(sol, step, L.errors, rng);
        if (!pl) continue;
        let wrong = 0;
        for (let i = 0; i < GEO.N; i++) if (pl.board[i] !== sol[i]) wrong++;
        // lo schema giusto deve essere l'unico schema valido entro `wrong` cambi
        if (nearGrids(GEO, pl.board, wrong, 2).length !== 1) continue;
        // ogni errore deve vedersi: almeno una sua cella deve far parte di una cifra ripetuta
        // (a volte due errori vicini si nascondono a vicenda)
        const conf = conflicts(GEO, pl.board);
        if (pl.faults.some((f) => !f.cells.some((i) => conf.some((c) => c.cells.indexOf(i) >= 0)))) continue;
        return Object.assign(base, { board: pl.board, sol: sol, faults: pl.faults });
      }
      throw new Error('Nessuno schema trovato per ' + levelId + ' passo ' + (stepIdx + 1) + ' seed ' + seed);
    }

    /* ---------- Valutazione ---------- */

    const wrongKeys = (p) => {
      const s = new Set();
      for (let i = 0; i < p.board.length; i++) if (p.board[i] !== p.sol[i]) s.add(key(i));
      return s;
    };
    const solutionDigit = (p, k) => p.sol[indexOfKey(k)];

    /* Quale zona guardare: la prima riga, colonna o riquadro in cui si vede la ripetizione. */
    function zoneOf(p, f) {
      const i = f.cells[0];
      const us = dupUnits(p.board, i, p.board[i]);
      // in uno scambio, la zona che contiene entrambe le celle non mostra nulla: la si salta
      const pick = us.find((u) => !(isSwap(f.kind) && f.cells.every((j) =>
        (u.unit === 'riga' ? GEO.rowOf[j] : u.unit === 'colonna' ? GEO.colOf[j] : GEO.boxOf[j]) === u.index))) || us[0];
      return pick ? unitZone(pick) : 'lo schema';
    }

    function textOf(p, f) {
      if (f.kind === 'cambio') {
        const i = f.cells[0], x = p.board[i], a = p.sol[i];
        return 'Nella cella ' + cellText(i) + ' c\'è un ' + x + ' al posto del ' + a + ': il ' + x + ' compare due volte ' + joinUnits(dupUnits(p.board, i, x)) + '.';
      }
      const i = f.cells[0], j = f.cells[1];
      const xi = p.board[i], xj = p.board[j];
      const ui = dupUnits(p.board, i, xi), uj = dupUnits(p.board, j, xj);
      const ripet = (x, us) => us.length ? 'il ' + x + ' si ripete ' + joinUnits(us) : '';
      const parts = [ripet(xi, ui), ripet(xj, uj)].filter(Boolean).join(' e ');
      return 'I numeri nelle celle ' + cellText(i) + ' e ' + cellText(j) + ' sono scambiati: in ' + cellText(i) + ' ci va il ' + p.sol[i] +
             ' e in ' + cellText(j) + ' il ' + p.sol[j] + (parts ? ' (' + parts + ').' : '.');
    }

    /* evaluate(p) → { valid, problems: [{ id, type, elements, text, zone }] }
       elements = chiavi «r,c» delle celle sbagliate di quell'errore. */
    function evaluate(p) {
      const problems = p.faults.map((f, n) => ({
        id: 'f' + n, type: f.kind, elements: f.cells.map(key), text: textOf(p, f), zone: zoneOf(p, f)
      }));
      return { valid: problems.length === 0, problems: problems };
    }

    /* check(p, marks): confronta le celle segnate con le celle sbagliate. */
    function check(p, marks) {
      const ev = evaluate(p);
      const set = new Set(marks);
      const wrong = wrongKeys(p);
      const extra = [...set].filter((k) => !wrong.has(k));
      const found = ev.problems.filter((pr) => pr.elements.every((k) => set.has(k)));
      const partial = ev.problems.filter((pr) => pr.elements.some((k) => set.has(k)) && !pr.elements.every((k) => set.has(k)));
      const missing = ev.problems.filter((pr) => !pr.elements.every((k) => set.has(k)));
      const solved = ev.valid ? set.size === 0 : (missing.length === 0 && extra.length === 0);
      return { ev, valid: ev.valid, found, partial, missing, extra, solved };
    }

    /* ---------- Aiuti (tre livelli, ognuno più esplicito del precedente) ---------- */
    const TECHNIQUE = {
      'cambio': 'in ogni riga, colonna e riquadro i numeri da 1 a ' + GEO.n + ' compaiono una volta sola: cerca un numero che si ripete.',
      'scambio-riga': 'due numeri della stessa riga possono essere stati scambiati di posto: la riga sembra a posto, ma le colonne no.',
      'scambio-colonna': 'due numeri della stessa colonna possono essere stati scambiati di posto: la colonna sembra a posto, ma le righe no.',
      'scambio-riquadro': 'due numeri dello stesso riquadro possono essere stati scambiati di posto: il riquadro sembra a posto, ma le righe e le colonne no.'
    };

    /* hint(p, marks, level) → { id, text, target, action }
       id = a cosa si riferisce l'aiuto (serve a ripartire dal livello 1 quando cambia);
       target = chiave «r,c» da evidenziare (solo al livello 3); action = 'add' (segna) o 'remove' (togli il segno). */
    function hint(p, marks, level) {
      const ck = check(p, marks);
      if (ck.valid) {
        const texts = [
          'Aiuto 1: prova a controllare una regola alla volta.',
          'Aiuto 2: guarda ogni riga, poi ogni colonna, poi ogni riquadro: devono avere tutti i numeri da 1 a ' + GEO.n + ', ciascuno una volta.',
          'Aiuto 3: in questo schema nessuna regola viene violata. Puoi premere «Zero errori».'
        ];
        return { id: 'valid', text: texts[level - 1], target: null, action: null };
      }
      if (ck.missing.length) {
        const pr = ck.partial[0] || ck.missing[0];      // prima l'errore già iniziato (una sola cella di uno scambio)
        const set = new Set(marks);
        const isPartial = pr.elements.some((k) => set.has(k));
        const left = pr.elements.filter((k) => !set.has(k))[0];
        if (level === 1) {
          return { id: pr.id, target: null, action: null, text: isPartial
            ? 'Aiuto 1: una delle celle che hai segnato fa parte di due numeri scambiati: cerca anche l\'altra.'
            : 'Aiuto 1: prova a guardare con attenzione ' + pr.zone + '.' };
        }
        if (level === 2) return { id: pr.id, text: 'Aiuto 2: qui funziona questa tecnica: ' + TECHNIQUE[pr.type], target: null, action: null };
        return { id: pr.id, target: left, action: 'add',
          text: 'Aiuto 3: la cella cerchiata in arancione è coinvolta in un errore. ' + pr.text };
      }
      if (ck.extra.length) {
        const texts = [
          'Aiuto 1: hai già trovato tutti gli errori, ma qualcosa di ciò che hai segnato rispetta le regole.',
          'Aiuto 2: per ogni cella segnata chiediti quale regola violerebbe; se non ne trovi nessuna, togli il segno.',
          'Aiuto 3: la cella cerchiata in arancione rispetta le regole: puoi togliere il segno.'
        ];
        return { id: 'extra', text: texts[level - 1], target: level === 3 ? ck.extra[0] : null, action: level === 3 ? 'remove' : null };
      }
      return { id: 'done', text: 'Hai già segnato tutto: premi il pulsante con il numero di errori che hai segnato.', target: null, action: null };
    }

    return {
      n: GEO.n, geo: GEO, LEVELS, LEVEL_ORDER, KINDS, mulberry32, generate, evaluate, check, hint,
      wrongKeys, solutionDigit, setNames, boxName: (b) => boxName(GEO, b), key, indexOfKey
    };
  }

  return { create, makeRng, mulberry32, mix, geometry, boxName, randomSolution, conflicts, isValidGrid, nearGrids, KINDS, SWAP_KINDS };
});
