/* =========================================================
   Star Battle: le ultime stelle – logica pura (nessuna dipendenza dal DOM).
   Funziona sia nel browser (window.StarBattle) sia in Node (require), per i test:
       node puzzles.test.js

   Regole implementate: schema n×n, n zone, 1 stella per riga,
   per colonna e per regione; due stelle non si toccano mai
   (nemmeno in diagonale).

   Le celle sono indici piatti: i = riga * n + colonna.
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StarBattle = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LETTERS = 'ABCDEFGH';

  /* Nomi di righe, colonne e celle (shared/js/coords.js): senza coordinate «riga 3, colonna 8»,
     con le coordinate «C3» o «c3». L'app li imposta con setNames() quando cambia schema o impostazione;
     senza setNames (per esempio nei test) restano i testi di sempre. */
  const COORDS = (typeof LogicaLab !== 'undefined' && LogicaLab.coords) ||
                 (typeof require === 'function' ? require('../../shared/js/coords.js') : null);
  let NAMES = null;
  function setNames(nm) { NAMES = nm; }
  function N() { return NAMES || COORDS.names('none', 8); }
  // Come nella prima app: il colore non è mai l'unico indizio (lettera + nome del colore).
  const COLOR_NAMES = ['rosa', 'azzurro', 'verde', 'giallo', 'viola', 'arancione', 'turchese', 'lilla'];
  function regionName(g) { return LETTERS[g] + ' (' + COLOR_NAMES[g] + ')'; }

  /* ---------- Numeri casuali con seed ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ---------- Generazione ---------- */

  // Una stella per riga e per colonna, senza contatti.
  function genSolution(n, rng) {
    const cols = new Array(n).fill(-1);
    const used = new Array(n).fill(false);
    function rec(r) {
      if (r === n) return true;
      for (const c of shuffle([...Array(n).keys()], rng)) {
        if (used[c]) continue;
        if (r > 0 && Math.abs(cols[r - 1] - c) <= 1) continue;
        used[c] = true; cols[r] = c;
        if (rec(r + 1)) return true;
        used[c] = false; cols[r] = -1;
      }
      return false;
    }
    return rec(0) ? cols.map((c, r) => r * n + c) : null;
  }

  // Fa crescere n zone connesse, ognuna a partire da una stella.
  function growRegions(n, sol, rng) {
    const reg = new Array(n * n).fill(-1);
    const ids = shuffle([...Array(n).keys()], rng);
    sol.forEach((idx, i) => { reg[idx] = ids[i]; });
    let left = n * n - n;
    while (left > 0) {
      const frontier = [];
      for (let i = 0; i < n * n; i++) {
        if (reg[i] !== -1) continue;
        const r = (i / n) | 0, c = i % n, adj = [];
        if (r > 0 && reg[i - n] !== -1) adj.push(reg[i - n]);
        if (r < n - 1 && reg[i + n] !== -1) adj.push(reg[i + n]);
        if (c > 0 && reg[i - 1] !== -1) adj.push(reg[i - 1]);
        if (c < n - 1 && reg[i + 1] !== -1) adj.push(reg[i + 1]);
        if (adj.length) frontier.push([i, adj]);
      }
      const [i, adj] = frontier[Math.floor(rng() * frontier.length)];
      reg[i] = adj[Math.floor(rng() * adj.length)];
      left--;
    }
    return reg;
  }

  // Rinumera le zone in ordine di lettura (A = la prima in alto a sinistra).
  function relabel(reg) {
    const map = new Map();
    return reg.map((g) => {
      if (!map.has(g)) map.set(g, map.size);
      return map.get(g);
    });
  }

  function regionSizes(reg, n) {
    const s = new Array(n).fill(0);
    reg.forEach((g) => { s[g]++; });
    return s;
  }

  // Evita zone minuscole (troppo banali) o enormi (schemi poco interessanti).
  function goodShape(reg, n) {
    const s = regionSizes(reg, n);
    const min = n >= 8 ? 3 : 2;
    const max = Math.ceil(n * n / n * 2.6);
    return s.every((x) => x >= min && x <= max);
  }

  // Conta le soluzioni (si ferma a `limit`).
  function countSolutions(reg, n, limit) {
    let count = 0;
    const usedC = new Array(n).fill(false);
    const usedG = new Array(n).fill(false);
    function rec(r, prev) {
      if (r === n) { count++; return count >= limit; }
      for (let c = 0; c < n; c++) {
        if (usedC[c]) continue;
        if (prev >= 0 && Math.abs(prev - c) <= 1) continue;
        const g = reg[r * n + c];
        if (usedG[g]) continue;
        usedC[c] = usedG[g] = true;
        const stop = rec(r + 1, c);
        usedC[c] = usedG[g] = false;
        if (stop) return true;
      }
      return false;
    }
    rec(0, -1);
    return count;
  }


  // La regione `g` resta connessa se tolgo la cella `cell`?
  function connectedWithout(reg, n, g, cell) {
    const cells = [];
    for (let i = 0; i < n * n; i++) if (reg[i] === g && i !== cell) cells.push(i);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]);
    const stack = [cells[0]];
    while (stack.length) {
      const i = stack.pop(), r = (i / n) | 0, c = i % n;
      const nb = [];
      if (r > 0) nb.push(i - n);
      if (r < n - 1) nb.push(i + n);
      if (c > 0) nb.push(i - 1);
      if (c < n - 1) nb.push(i + 1);
      for (const j of nb) if (j !== cell && reg[j] === g && !seen.has(j)) { seen.add(j); stack.push(j); }
    }
    return seen.size === cells.length;
  }

  // Sposta una cella alla volta tra zone confinanti, tenendo solo gli
  // spostamenti che non aumentano il numero di soluzioni, finché ne resta una.
  // Le celle della soluzione non si toccano mai: la soluzione resta valida.
  function refineToUnique(reg, n, sol, rng, maxSteps) {
    const isSol = new Set(sol);
    const min = n >= 8 ? 3 : 2;
    const CAP = 400;
    let cur = countSolutions(reg, n, CAP);
    for (let step = 0; step < maxSteps && cur > 1; step++) {
      const i = Math.floor(rng() * n * n);
      if (isSol.has(i)) continue;
      const r = (i / n) | 0, c = i % n;
      const nb = [];
      if (r > 0) nb.push(i - n);
      if (r < n - 1) nb.push(i + n);
      if (c > 0) nb.push(i - 1);
      if (c < n - 1) nb.push(i + 1);
      const targets = [...new Set(nb.map((j) => reg[j]).filter((g) => g !== reg[i]))];
      if (!targets.length) continue;
      const from = reg[i];
      if (regionSizes(reg, n)[from] <= min) continue;
      if (!connectedWithout(reg, n, from, i)) continue;
      const to = targets[Math.floor(rng() * targets.length)];
      reg[i] = to;
      const next = countSolutions(reg, n, CAP);
      if (next <= cur) cur = next; else reg[i] = from;
    }
    return cur === 1;
  }

  /* ---------- Analisi di una posizione ---------- */

  function unitsOf(p) {
    const { n, regions } = p;
    const rows = [], cols = [], regs = [];
    for (let i = 0; i < n; i++) { rows.push([]); cols.push([]); regs.push([]); }
    for (let i = 0; i < n * n; i++) {
      rows[(i / n) | 0].push(i);
      cols[i % n].push(i);
      regs[regions[i]].push(i);
    }
    return [
      ...rows.map((cells, index) => ({ kind: 'row', index, cells })),
      ...cols.map((cells, index) => ({ kind: 'col', index, cells })),
      ...regs.map((cells, index) => ({ kind: 'reg', index, cells })),
    ];
  }

  function unitName(u) {
    if (u.kind === 'row') return 'la ' + N().rowText(u.index);
    if (u.kind === 'col') return 'la ' + N().colText(u.index);
    return 'la regione ' + regionName(u.index);
  }

  // "nella riga 2" / "della riga 2": preposizioni articolate corrette
  function unitIn(u) { return 'ne' + unitName(u).replace(/^l/, 'll'); }
  function unitOf(u) { return 'de' + unitName(u).replace(/^l/, 'll'); }

  // Celle in cui, per le regole, una stella potrebbe ancora stare.
  function candidates(p, stars) {
    const { n, regions } = p;
    const attacked = new Uint8Array(n * n);
    const isStar = new Uint8Array(n * n);
    stars.forEach((s) => { isStar[s] = 1; });
    stars.forEach((s) => {
      const r = (s / n) | 0, c = s % n, g = regions[s];
      for (let i = 0; i < n * n; i++) {
        const ri = (i / n) | 0, ci = i % n;
        if (ri === r || ci === c || regions[i] === g ||
            (Math.abs(ri - r) <= 1 && Math.abs(ci - c) <= 1)) attacked[i] = 1;
      }
    });
    const cand = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) cand[i] = (!attacked[i] && !isStar[i]) ? 1 : 0;
    return { cand, isStar };
  }

  function findConflicts(p, stars) {
    const { n } = p;
    const conflicts = [];
    const isStar = new Set(stars);
    for (const u of unitsOf(p)) {
      const inUnit = u.cells.filter((c) => isStar.has(c));
      if (inUnit.length > 1) conflicts.push({ type: 'unit', unit: u, cells: inUnit });
    }
    for (let a = 0; a < stars.length; a++) {
      for (let b = a + 1; b < stars.length; b++) {
        const ra = (stars[a] / n) | 0, ca = stars[a] % n;
        const rb = (stars[b] / n) | 0, cb = stars[b] % n;
        if (Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1) {
          conflicts.push({ type: 'touch', cells: [stars[a], stars[b]] });
        }
      }
    }
    return conflicts;
  }

  // Unità ancora senza stella e relative celle libere.
  function openUnits(p, stars) {
    const { cand, isStar } = candidates(p, stars);
    const out = [];
    for (const u of unitsOf(p)) {
      if (u.cells.some((c) => isStar[c])) continue;
      out.push({ unit: u, cells: u.cells.filter((c) => cand[c]) });
    }
    return out;
  }

  // Il giocatore "tipo" che usa solo l'esclusione: trova da solo le stelle mancanti?
  function solveBySingles(p, startStars) {
    const stars = startStars.slice();
    for (let guard = 0; guard < p.n * 2; guard++) {
      if (stars.length === p.n) return true;
      const open = openUnits(p, stars);
      if (open.some((o) => o.cells.length === 0)) return false;
      const one = open.find((o) => o.cells.length === 1);
      if (!one) return false;
      stars.push(one.cells[0]);
    }
    return stars.length === p.n;
  }

  /* ---------- Creazione di uno schema ---------- */
  // k = numero di stelle mancanti (1, 2 o 3).
  function generate(n, k, seed) {
    const rng = mulberry32(((seed * 2654435761) ^ (n * 7919) ^ (k * 104729)) >>> 0);
    for (let a = 0; a < 800; a++) {
      const sol = genSolution(n, rng);
      if (!sol) continue;
      for (let b = 0; b < 60; b++) {
        let reg = growRegions(n, sol, rng);
        if (!refineToUnique(reg, n, sol, rng, 600)) continue;
        reg = relabel(reg);
        if (!goodShape(reg, n)) continue;
        if (countSolutions(reg, n, 2) !== 1) continue;
        const p = { n, k, seed, regions: reg, solution: sol.slice().sort((x, y) => x - y) };
        // Le stelle da togliere devono poter essere trovate con ragionamento semplice
        // (una sola idea: l'esclusione), così lo schema è alla portata di tutti.
        for (let t = 0; t < 80; t++) {
          const missing = shuffle(sol.slice(), rng).slice(0, k);
          const given = sol.filter((s) => !missing.includes(s));
          if (solveBySingles(p, given)) {
            p.given = given.sort((x, y) => x - y);
            p.missing = missing.sort((x, y) => x - y);
            return p;
          }
        }
      }
    }
    throw new Error('Impossibile generare lo schema');
  }

  /* ---------- Controllo (a richiesta) ---------- */
  // playerStars: solo le stelle messe dal giocatore.
  function check(p, playerStars) {
    const stars = p.given.concat(playerStars);
    const conflicts = findConflicts(p, stars);
    if (conflicts.length) {
      const c = conflicts[0];
      let text;
      if (c.type === 'touch') text = 'Qui c\'è un conflitto: due stelle si toccano (anche in diagonale). Guarda le celle evidenziate.';
      else text = `Qui c'è un conflitto: ${unitIn(c.unit)} ci sono due stelle, ne serve una sola.`;
      return { status: 'conflict', text, cells: [...new Set(conflicts.flatMap((x) => x.cells))] };
    }
    if (stars.length === p.n) return { status: 'solved', text: 'Schema completato.', cells: [] };
    const dead = openUnits(p, stars).find((o) => o.cells.length === 0);
    if (dead) {
      return {
        status: 'deadend',
        text: `Le stelle non si toccano, ma per ${unitName(dead.unit)} non c'è più posto per una stella. Proviamo un altro modo: c'è qualcosa da rivedere.`,
        cells: dead.unit.cells,
      };
    }
    return {
      status: 'ok',
      text: `Per ora non ci sono conflitti. Mancano ${p.n - stars.length} ${p.n - stars.length === 1 ? 'stella' : 'stelle'}.`,
      cells: [],
    };
  }

  /* ---------- Aiuti a tre livelli ---------- */
  // level 1 = un indizio, 2 = la tecnica, 3 = la mossa
  function hint(p, playerStars, level) {
    const solution = new Set(p.solution);
    const stars = p.given.concat(playerStars);
    const n = p.n;
    const cellName = (i) => N().cellText((i / n) | 0, i % n);
    const pick = (texts, o) => Object.assign({ level, text: texts[level - 1], cells: [], target: null }, o);

    // 1) conflitti
    const conflicts = findConflicts(p, stars);
    if (conflicts.length) {
      const c = conflicts[0];
      const cells = [...new Set(conflicts.flatMap((x) => x.cells))];
      const why = c.type === 'touch'
        ? 'Due stelle si toccano, anche in diagonale: due stelle non possono stare vicine.'
        : `${cap(unitIn(c.unit))} ci sono due stelle: ne serve una sola.`;
      const remove = cells.filter((x) => !p.given.includes(x) && !solution.has(x))[0]
        ?? cells.filter((x) => !p.given.includes(x))[0];
      return pick(
        ['C\'è un punto da rivedere: guarda le celle evidenziate.',
          'Controllo dei conflitti: ' + why,
          'Prova a togliere la stella evidenziata.'],
        { type: 'conflict', technique: 'Controllo dei conflitti', cells, target: level === 3 ? remove : null, action: 'remove' });
    }

    // 2) un'unità senza più celle libere
    const open = openUnits(p, stars);
    const dead = open.find((o) => o.cells.length === 0);
    if (dead || playerStars.some((s) => !solution.has(s))) {
      const wrong = playerStars.find((s) => !solution.has(s));
      if (dead) {
        return pick(
          [`Prova a guardare ${unitName(dead.unit)}.`,
            `Ragionare per tentativi: ${unitIn(dead.unit)} non c'è più posto per la stella, quindi una delle stelle messe finora va spostata.`,
            'Questa stella rende impossibile completare lo schema: prova a spostarla.'],
          { type: 'deadend', technique: 'Ragionare per tentativi', cells: dead.unit.cells, target: level === 3 ? wrong : null, action: 'remove' });
      }
      return pick(
        ['Prova a ricontrollare le stelle che hai messo.',
          'Ragionare per tentativi: le stelle non si toccano, ma una non permette di completare lo schema.',
          'Prova a spostare questa stella.'],
        { type: 'rethink', technique: 'Ragionare per tentativi', cells: level === 3 ? [wrong] : [], target: level === 3 ? wrong : null, action: 'remove' });
    }

    // 3) unità con una sola cella libera: l'esclusione
    const single = open.find((o) => o.cells.length === 1);
    if (single) {
      const u = single.unit, t = single.cells[0];
      return pick(
        [`Prova a guardare ${unitName(u)}.`,
          `Qui funziona l'esclusione: le stelle già messe escludono quasi tutte le celle ${unitOf(u)}, e ne resta libera una sola.`,
          `Metti una stella qui (cella ${cellName(t)}).`],
        { type: 'single', technique: 'Esclusione', cells: u.cells, target: level === 3 ? t : null, action: 'add' });
    }

    // 4) nessuna unità "ovvia": si parte da quella con meno scelte
    const best = open.slice().sort((a, b) => a.cells.length - b.cells.length)[0];
    const t = best.unit.cells.find((c) => solution.has(c));
    return pick(
      [`Prova a guardare ${unitName(best.unit)}: ci sono poche celle libere.`,
        'Prova per esclusione: immagina una stella in una cella libera e controlla se le altre righe, colonne e zone hanno ancora posto.',
        `Metti una stella qui (cella ${cellName(t)}).`],
      { type: 'reason', technique: 'Esclusione', cells: best.unit.cells, target: level === 3 ? t : null, action: 'add' });
  }

  return {
    LETTERS, mulberry32, generate, check, hint, findConflicts, openUnits, unitsOf,
    regionName, unitName, solveBySingles, countSolutions, candidates, setNames,
  };
});
