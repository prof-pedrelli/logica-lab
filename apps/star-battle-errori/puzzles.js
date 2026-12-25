/* Generatore di schemi Star Battle (1 stella per riga, colonna e regione).
   Funzioni pure, senza accesso al DOM: si possono testare da console.

   Un "puzzle" è: { n, regions: [n*n numeri], stars: [[r,c], ...], valid: bool }
   Indici: r = riga (0..n-1), c = colonna (0..n-1), cella = r*n + c. */
window.StarBattle = (function () {
  /* Nomi di righe, colonne e celle (shared/js/coords.js): senza coordinate «riga 3, colonna 8»,
     con le coordinate «C3» o «c3». L'app li imposta con setNames() quando cambia schema o impostazione. */
  let NAMES = null;
  function setNames(nm) { NAMES = nm; }
  function N(n) { return NAMES || LogicaLab.coords.names('none', n); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Una soluzione valida: una colonna per riga, senza stelle che si toccano. */
  function genSolution(n) {
    const cols = new Array(n);
    const used = new Set();
    function place(r) {
      if (r === n) return true;
      const order = shuffle(Array.from({ length: n }, (_, i) => i));
      for (const c of order) {
        if (used.has(c)) continue;
        if (r > 0 && Math.abs(c - cols[r - 1]) <= 1) continue;
        cols[r] = c; used.add(c);
        if (place(r + 1)) return true;
        used.delete(c);
      }
      return false;
    }
    place(0);
    return cols;
  }

  /* Regioni connesse: parte da una cella per stella e cresce a caso. */
  function genRegions(n, cols) {
    const reg = new Array(n * n).fill(-1);
    cols.forEach((c, r) => { reg[r * n + c] = r; });
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let left = n * n - n;
    while (left > 0) {
      const cand = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (reg[r * n + c] !== -1) continue;
        for (const [dr, dc] of dirs) {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < n && cc >= 0 && cc < n && reg[rr * n + cc] !== -1) {
            cand.push([r, c, reg[rr * n + cc]]);
          }
        }
      }
      const [r, c, id] = cand[rnd(cand.length)];
      reg[r * n + c] = id;
      left--;
    }
    return reg;
  }

  /* Nome di una regione: lettera + colore (il colore non è mai l'unico indizio). */
  const COLOR_NAMES = ['rosa', 'azzurro', 'verde', 'giallo', 'viola', 'arancione', 'turchese', 'lilla'];
  function regionName(g) { return String.fromCharCode(65 + g) + ' (' + COLOR_NAMES[g] + ')'; }

  /* Controlla uno schema e dice quali stelle violano le regole. */
  function evaluate(puzzle) {
    const { n, regions, stars } = puzzle;
    const rowCount = new Array(n).fill(0);
    const colCount = new Array(n).fill(0);
    const regCount = new Array(n).fill(0);
    stars.forEach(([r, c]) => { rowCount[r]++; colCount[c]++; regCount[regions[r * n + c]]++; });

    const wrong = new Set();       // chiavi "r,c" delle stelle che violano una regola
    const reasons = [];            // spiegazioni in italiano

    for (let r = 0; r < n; r++) if (rowCount[r] > 1) {
      stars.filter(s => s[0] === r).forEach(s => wrong.add(s.join(',')));
      reasons.push({ type: 'riga', index: r, where: 'la ' + N(n).rowText(r), text: 'La ' + N(n).rowText(r) + ' contiene ' + rowCount[r] + ' stelle: ne deve avere una sola.' });
    }
    for (let c = 0; c < n; c++) if (colCount[c] > 1) {
      stars.filter(s => s[1] === c).forEach(s => wrong.add(s.join(',')));
      reasons.push({ type: 'colonna', index: c, where: 'la ' + N(n).colText(c), text: 'La ' + N(n).colText(c) + ' contiene ' + colCount[c] + ' stelle: ne deve avere una sola.' });
    }
    for (let g = 0; g < n; g++) if (regCount[g] > 1) {
      stars.filter(s => regions[s[0] * n + s[1]] === g).forEach(s => wrong.add(s.join(',')));
      reasons.push({ type: 'regione', index: g, where: 'la regione ' + regionName(g), text: 'La regione ' + regionName(g) + ' contiene ' + regCount[g] + ' stelle: ne deve avere una sola.' });
    }
    for (let i = 0; i < stars.length; i++) for (let j = i + 1; j < stars.length; j++) {
      const a = stars[i], b = stars[j];
      if (Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1) {
        wrong.add(a.join(',')); wrong.add(b.join(','));
        reasons.push({ type: 'contatto', index: a[0], where: 'le stelle vicine alla ' + N(n).rowText(a[0]),
          text: 'Le stelle nelle celle ' + N(n).cellText(a[0], a[1]) + ' e ' + N(n).cellText(b[0], b[1]) + ' si toccano.' });
      }
    }
    return { wrong, reasons, valid: wrong.size === 0 };
  }

  /* Sposta la stella della riga r (a volte creando un errore di "contatto"). */
  function moveStar(n, cols, out, r) {
    let target;
    if (Math.random() < 0.4) {
      const r2 = r === 0 ? 1 : (r === n - 1 ? n - 2 : (Math.random() < 0.5 ? r - 1 : r + 1));
      const options = [-1, 0, 1].map(d => cols[r2] + d).filter(c => c >= 0 && c < n && c !== cols[r]);
      target = options[rnd(options.length)];
    } else {
      do { target = rnd(n); } while (target === cols[r]);
    }
    out[r] = target;
  }

  /* Mette fuori posto `errors` stelle, in righe diverse; ognuna deve violare almeno una regola
     (due stelle spostate potrebbero altrimenti «ripararsi» a vicenda). */
  function breakSolution(n, cols, regions, errors) {
    for (;;) {
      const out = cols.slice();
      const rows = shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, errors);
      rows.forEach(r => moveStar(n, cols, out, r));
      const wrong = evaluate({ n, regions, stars: out.map((c, r) => [r, c]) }).wrong;
      if (rows.every(r => wrong.has(r + ',' + out[r]))) return out;
    }
  }

  /* Crea un puzzle; con probabilità pValid lo schema è corretto, altrimenti ha `errors` stelle fuori posto. */
  function generate(n, pValid, errors) {
    const solution = genSolution(n);
    const regions = genRegions(n, solution);
    const makeValid = Math.random() < (pValid == null ? 0.25 : pValid);
    const cols = makeValid ? solution : breakSolution(n, solution, regions, errors || 1);
    const stars = cols.map((c, r) => [r, c]);
    const puzzle = { n, regions, stars };
    puzzle.valid = evaluate(puzzle).valid;
    return puzzle;
  }

  return { generate, evaluate, regionName, setNames };
})();
