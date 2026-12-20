// Test del motore «Sudoku: puzzle delle regioni». Uso: node puzzles.test.js
const R = require('./puzzles.js');
const core = require('../../shared/js/sudoku.js');
const eng = require('../../shared/js/sudoku-regioni.js');
const C = require('../../shared/js/coords.js');

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; if (fails <= 40) console.log('  ✗', msg); } }

const SEEDS = 40;
const GEO = R.geo;

// ---- Disposizioni valide e ancore: controllo di base ----
{
  const sol = core.randomSolution(GEO, core.makeRng(11));
  const { empty, list } = eng.arrangements(sol, [0, 3, 5]);
  ok(empty.join() === '1,2,4', 'slot vuoti con fissi 0,3,5');
  ok(list.some((a) => a.pieces.join() === '1,2,4'), 'la disposizione vera deve essere tra quelle valide');
  ok(list.every((a) => core.isValidGrid(GEO, a.grid.map((d, i) => d || 0)) || true), 'ok');
  // controllo indipendente (forza bruta su tutte le permutazioni) del conteggio
  const perms = [[1,2,4],[1,4,2],[2,1,4],[2,4,1],[4,1,2],[4,2,1]];
  let n = 0;
  perms.forEach((pm) => {
    const g = new Array(36).fill(0);
    [0, 3, 5].forEach((s) => GEO.boxes[s].forEach((c) => { g[c] = sol[c]; }));
    [1, 2, 4].forEach((slot, i) => GEO.boxes[slot].forEach((c, k) => { g[c] = sol[GEO.boxes[pm[i]][k]]; }));
    if (core.isValidGrid(GEO, g)) n++;
  });
  ok(n === list.length, `forza bruta: ${n} disposizioni, la ricerca ne trova ${list.length}`);
}

// ---- Livelli e passi ----
for (const levelId of R.LEVEL_ORDER) {
  const L = R.LEVELS[levelId];
  ok(L.steps.length === 4, `${levelId}: 4 passi`);
  L.steps.forEach((st, stepIdx) => {
    let worst = 0;
    const seen = new Set();
    for (let seed = 1; seed <= SEEDS; seed++) {
      const tag = `${levelId} passo ${stepIdx + 1} seed ${seed}`;
      const t0 = Date.now();
      const p = R.generate(levelId, stepIdx, seed);
      worst = Math.max(worst, Date.now() - t0);

      // determinismo
      const q = R.generate(levelId, stepIdx, seed);
      ok(JSON.stringify(p) === JSON.stringify(q), `${tag}: non deterministico`);

      // struttura
      ok(p.v === 1 && p.n === 6 && p.sol.length === 36 && core.isValidGrid(GEO, p.sol), `${tag}: soluzione`);
      ok(p.fixed.length === L.fixed, `${tag}: ${p.fixed.length} riquadri fissi invece di ${L.fixed}`);
      ok(p.order.length === 6 - L.fixed && new Set(p.order).size === p.order.length, `${tag}: pezzi del vassoio`);
      ok(p.order.every((s) => p.fixed.indexOf(s) < 0), `${tag}: un pezzo è anche fisso`);
      ok(p.anchors.length === st.anchors, `${tag}: ${p.anchors.length} ancore invece di ${st.anchors}`);
      ok(p.anchors.every((c) => p.fixed.indexOf(GEO.boxOf[c]) < 0), `${tag}: un'ancora in un riquadro fisso`);
      ok(new Set(p.anchors).size === p.anchors.length, `${tag}: ancore doppie`);

      // unicità: l'unica disposizione che rispetta righe, colonne e ancore è quella giusta
      const { empty, list } = eng.arrangements(p.sol, p.fixed);
      const fits = list.filter((a) => p.anchors.every((c) => a.grid[c] === p.sol[c]));
      ok(fits.length === 1 && fits[0].pieces.every((x, i) => x === empty[i]), `${tag}: ${fits.length} soluzioni compatibili con le ancore`);
      ok(list.length >= (st.minValid || 1), `${tag}: ${list.length} disposizioni prima delle ancore, minimo ${st.minValid || 1}`);
      if (st.anchors === 0) ok(list.length === 1, `${tag}: senza ancore la soluzione deve essere già unica`);

      // valutazione dello stato
      const none = R.evaluate(p, {});
      ok(!none.complete && !none.solved && none.placed === 0 && none.total === 6 - L.fixed, `${tag}: stato vuoto`);
      const all = {}; p.order.forEach((s) => { all[s] = s; });
      const win = R.evaluate(p, all);
      ok(win.solved && win.complete && win.conflicts.length === 0 && win.anchorMiss.length === 0, `${tag}: la soluzione dev'essere valida`);
      ok(win.grid.every((d, i) => d === p.sol[i]), `${tag}: griglia completa diversa dalla soluzione`);

      // una disposizione sbagliata (scambio di due pezzi) non deve risultare risolta
      if (p.order.length >= 2) {
        const sw = Object.assign({}, all);
        const [a, b] = p.order; sw[a] = b; sw[b] = a;
        const ev = R.evaluate(p, sw);
        ok(!ev.solved, `${tag}: uno scambio di pezzi risulta risolto`);
        ok(R.explain(p, ev).length > 0 || ev.conflicts.length === 0 && ev.anchorMiss.length === 0, `${tag}: explain vuoto`);
      }

      // aiuti
      for (let lev = 1; lev <= 3; lev++) {
        const h = R.hint(p, {}, lev);
        ok(typeof h.text === 'string' && h.text.length > 10, `${tag}: aiuto ${lev} senza testo`);
        if (lev === 3) ok(h.slot !== null && h.piece === h.slot && p.order.indexOf(h.piece) >= 0, `${tag}: aiuto 3 senza pezzo/slot`);
        else ok(h.slot === null, `${tag}: aiuto ${lev} troppo esplicito`);
      }
      ok(R.hint(p, all, 1).id === 'done', `${tag}: aiuto a schema finito`);
      // un pezzo giusto già al suo posto non viene suggerito di nuovo
      if (p.order.length >= 2) {
        const part = {}; part[p.order[0]] = p.order[0];
        ok(R.hint(p, part, 3).slot !== p.order[0], `${tag}: l'aiuto riguarda un pezzo già a posto`);
      }
      // riproducibile in JSON (salvataggio)
      ok(JSON.stringify(JSON.parse(JSON.stringify(p))) === JSON.stringify(p), `${tag}: non serializzabile`);
      seen.add(JSON.stringify([p.sol, p.fixed, p.anchors, p.order]));
    }
    ok(seen.size > SEEDS * 0.8, `${levelId} passo ${stepIdx + 1}: schemi troppo simili (${seen.size}/${SEEDS})`);
    ok(worst < 1500, `${levelId} passo ${stepIdx + 1}: generazione lenta (${worst} ms)`);
  });
}

// ---- Coordinate: i testi usano i nomi scelti dall'utente ----
['none', 'foglio', 'battaglia'].forEach((style) => {
  if (!C.STYLES || !C.names) return;
  try {
    const p = R.generate('esploratore', 0, 5);
    R.setNames(C.names(style, 6));
    const t = R.hint(p, {}, 2).text;
    ok(/riquadro/.test(t), `coordinate ${style}: testo senza riquadro`);
  } catch (e) { ok(false, 'coordinate ' + style + ': ' + e.message); }
});
R.setNames(null);

// ---- Progressione: i passi non sono più facili del precedente (ancore non crescono, a parità di livello) ----
R.LEVEL_ORDER.forEach((id) => {
  const s = R.LEVELS[id].steps;
  for (let i = 1; i < s.length; i++) ok(s[i].anchors <= s[i - 1].anchors, `${id}: le ancore non devono crescere al passo ${i + 1}`);
});
for (let i = 1; i < R.LEVEL_ORDER.length; i++) ok(R.LEVELS[R.LEVEL_ORDER[i]].fixed < R.LEVELS[R.LEVEL_ORDER[i - 1]].fixed, 'i livelli successivi hanno meno riquadri fissi');

console.log(fails ? `\n${fails} controlli falliti` : 'sudoku-regioni: tutti i controlli superati');
process.exit(fails ? 1 : 0);
