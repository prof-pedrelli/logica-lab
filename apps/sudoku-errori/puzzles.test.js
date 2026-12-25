// Test del motore «Sudoku: trova gli errori». Uso: node puzzles.test.js
const S = require('./puzzles.js');
const core = require('../../shared/js/sudoku.js');
const C = require('../../shared/js/coords.js');

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; if (fails <= 40) console.log('  ✗', msg); } }

const SEEDS = 40;
const GEO = S.geo;
const swapKinds = new Set(core.SWAP_KINDS);

// ---- Geometria e strumenti di base ----
{
  ok(GEO.n === 6 && GEO.br === 2 && GEO.bc === 3, 'la geometria 6×6 dovrebbe avere riquadri 2×3');
  ok(GEO.boxes.length === 6 && GEO.boxes.every((b) => b.length === 6), 'sei riquadri da sei celle');
  const names = new Set(GEO.boxes.map((_, b) => S.boxName(b)));
  ok(names.size === 6, 'i nomi dei riquadri 6×6 devono essere sei e diversi');
  ok(S.boxName(0) === 'riquadro in alto a sinistra' && S.boxName(5) === 'riquadro in basso a destra' && S.boxName(2) === 'riquadro al centro a sinistra',
     'nomi dei riquadri 6×6: ' + [0, 2, 5].map((b) => S.boxName(b)));
  const g9 = core.geometry(9, 3, 3);
  ok(core.boxName(g9, 4) === 'riquadro centrale' && core.boxName(g9, 1) === 'riquadro in alto al centro', 'nomi dei riquadri 9×9');
  const rng = core.makeRng(7);
  const s9 = core.randomSolution(g9, rng);
  ok(core.isValidGrid(g9, s9) && s9.every((d) => d >= 1 && d <= 9), 'soluzione 9×9 non valida');
  // controllo negativo della ricerca: due schemi validi che differiscono per un rettangolo di 4 celle
  // (cifre a b / b a ai quattro angoli) sono vicini tra loro, quindi lo schema NON è «unico»
  let trovato = false;
  for (let seed = 1; seed <= 200 && !trovato; seed++) {
    const sol = core.randomSolution(GEO, core.makeRng(seed));
    for (let a = 0; a < 36 && !trovato; a++) for (let b = a + 1; b < 36 && !trovato; b++) {
      // due celle nella stessa riga: se si scambiano le due colonne intere resta valido solo in casi particolari
      const alt = core.nearGrids(GEO, sol, 4, 3);
      if (alt.length > 1) trovato = true;
    }
  }
  ok(trovato, 'nearGrids dovrebbe trovare più schemi validi a distanza 4 da qualche schema');
  const una = core.randomSolution(GEO, core.makeRng(3));
  ok(core.nearGrids(GEO, una, 0, 5).length === 1, 'a distanza 0 c\'è solo lo schema stesso');
  const g1 = una.slice(); g1[0] = g1[0] === 1 ? 2 : 1;                       // un solo cambio
  const found = core.nearGrids(GEO, g1, 1, 5);
  ok(found.length === 1 && found[0].every((d, i) => d === una[i]), 'un cambio: l\'unico schema valido a distanza 1 è l\'originale');
}

// ---- Livelli e passi ----
for (const levelId of S.LEVEL_ORDER) {
  const L = S.LEVELS[levelId];
  L.steps.forEach((st, stepIdx) => {
    let worst = 0;
    const seen = new Set();
    for (let seed = 1; seed <= SEEDS; seed++) {
      const tag = `${levelId} passo ${stepIdx + 1} seed ${seed}`;
      const wantValid = seed % 5 === 0;
      const t0 = Date.now();
      const p = S.generate(levelId, stepIdx, seed, wantValid);
      worst = Math.max(worst, Date.now() - t0);

      // struttura
      ok(p.n === 6 && p.board.length === 36 && p.sol.length === 36, `${tag}: dimensioni`);
      ok(p.board.every((d) => d >= 1 && d <= 6) && p.sol.every((d) => d >= 1 && d <= 6), `${tag}: cifre fuori da 1..6`);
      ok(core.isValidGrid(GEO, p.sol), `${tag}: lo schema giusto non è valido`);

      const wrong = [];
      p.board.forEach((d, i) => { if (d !== p.sol[i]) wrong.push(i); });
      const ev = S.evaluate(p);
      const keys = S.wrongKeys(p);
      ok(keys.size === wrong.length, `${tag}: wrongKeys non coincide con le celle diverse`);

      if (wantValid) {
        ok(ev.valid && p.faults.length === 0 && wrong.length === 0, `${tag}: doveva essere corretto`);
        ok(core.conflicts(GEO, p.board).length === 0, `${tag}: schema corretto ma con ripetizioni`);
      } else {
        ok(p.faults.length === L.errors && ev.problems.length === L.errors, `${tag}: ${p.faults.length} errori invece di ${L.errors}`);
        const swaps = p.faults.filter((f) => swapKinds.has(f.kind)).length;
        ok(swaps <= st.maxSwaps, `${tag}: ${swaps} scambi, il passo ne ammette ${st.maxSwaps}`);
        ok(wrong.length === L.errors + swaps, `${tag}: ${wrong.length} celle sbagliate, attese ${L.errors + swaps}`);
        const all = [];
        p.faults.forEach((f) => {
          ok(st.kinds.includes(f.kind), `${tag}: tipo non previsto per questo passo (${f.kind})`);
          ok(f.cells.length === (swapKinds.has(f.kind) ? 2 : 1), `${tag}: numero di celle dell'errore`);
          f.cells.forEach((i) => all.push(i));
          if (f.kind === 'scambio-riga') ok(GEO.rowOf[f.cells[0]] === GEO.rowOf[f.cells[1]], `${tag}: scambio-riga non sulla stessa riga`);
          if (f.kind === 'scambio-colonna') ok(GEO.colOf[f.cells[0]] === GEO.colOf[f.cells[1]], `${tag}: scambio-colonna non sulla stessa colonna`);
          if (f.kind === 'scambio-riquadro') {
            const [a, b] = f.cells;
            ok(GEO.boxOf[a] === GEO.boxOf[b] && GEO.rowOf[a] !== GEO.rowOf[b] && GEO.colOf[a] !== GEO.colOf[b], `${tag}: scambio-riquadro fuori posto`);
          }
          if (swapKinds.has(f.kind)) ok(p.board[f.cells[0]] === p.sol[f.cells[1]] && p.board[f.cells[1]] === p.sol[f.cells[0]], `${tag}: lo scambio non scambia`);
          else ok(p.board[f.cells[0]] !== p.sol[f.cells[0]], `${tag}: il cambio non cambia`);
        });
        ok(new Set(all).size === all.length, `${tag}: due errori sulla stessa cella`);
        ok(all.length === wrong.length && all.every((i) => wrong.includes(i)), `${tag}: le celle degli errori non coincidono con quelle diverse`);
        // ogni errore si vede: la cifra messa male si ripete in una riga, colonna o riquadro
        const conf = core.conflicts(GEO, p.board);
        ok(conf.length > 0, `${tag}: schema sbagliato ma senza ripetizioni`);
        p.faults.forEach((f) => ok(f.cells.some((i) => conf.some((c) => c.cells.includes(i))), `${tag}: errore invisibile (nessuna ripetizione)`));
        // l'unico schema valido entro «celle sbagliate» cambi è quello giusto
        const near = core.nearGrids(GEO, p.board, wrong.length, 3);
        ok(near.length === 1 && near[0].every((d, i) => d === p.sol[i]), `${tag}: correzione non unica (${near.length})`);
        // testi
        ok(new Set(ev.problems.map((x) => x.id)).size === ev.problems.length, `${tag}: id duplicati`);
        ev.problems.forEach((pr) => ok(pr.text.length > 20 && /[.)]$/.test(pr.text) && pr.zone.length > 3, `${tag}: testo o zona vuoti: ${pr.text}`));
        ok(!ev.problems.some((pr) => /undefined|NaN/.test(pr.text + pr.zone)), `${tag}: testo con undefined`);
      }

      // determinismo: stesso seed = stesso schema
      const q = S.generate(levelId, stepIdx, seed, wantValid);
      ok(JSON.stringify(p) === JSON.stringify(q), `${tag}: non deterministico`);
      seen.add(p.board.join(''));

      // check()
      const c0 = S.check(p, []);
      ok(c0.solved === ev.valid, `${tag}: schema senza segni: solved=${c0.solved}`);
      ok(c0.extra.length === 0, `${tag}: extra senza segni`);
      const c1 = S.check(p, [...keys]);
      ok(c1.solved === !ev.valid || (ev.valid && keys.size === 0), `${tag}: segnando le celle giuste non è risolto`);
      if (!ev.valid) {
        ok(c1.solved && c1.extra.length === 0 && c1.missing.length === 0, `${tag}: celle giuste → dovrebbe essere risolto`);
        // una cella corretta in più
        const good = []; for (let i = 0; i < 36; i++) if (!wrong.includes(i)) good.push(S.key(i));
        const c2 = S.check(p, [...keys, good[0]]);
        ok(!c2.solved && c2.extra.length === 1 && c2.missing.length === 0, `${tag}: una cella in più dovrebbe impedire la soluzione`);
        // una cella sbagliata di meno
        const c3 = S.check(p, [...keys].slice(1));
        ok(!c3.solved && c3.missing.length === 1, `${tag}: una cella in meno dovrebbe lasciare un errore mancante`);
        // un errore a metà (scambio con una sola cella segnata)
        const sw = p.faults.find((f) => swapKinds.has(f.kind));
        if (sw) {
          const c4 = S.check(p, [S.key(sw.cells[0])]);
          ok(c4.partial.length === 1 && c4.found.length === 0, `${tag}: scambio con una sola cella segnata dovrebbe essere parziale`);
        }
        // aiuti: ogni livello dà un testo; il terzo indica una cella da segnare
        for (let lv = 1; lv <= 3; lv++) {
          const h = S.hint(p, [], lv);
          ok(h.text && h.text.startsWith('Aiuto ' + lv), `${tag}: aiuto ${lv} senza testo`);
          if (lv === 3) ok(h.action === 'add' && keys.has(h.target), `${tag}: aiuto 3 dovrebbe indicare una cella sbagliata`);
          else ok(h.target === null, `${tag}: aiuto ${lv} non deve indicare celle`);
        }
        const hx = S.hint(p, [...keys, good[0]], 3);
        ok(hx.action === 'remove' && hx.target === good[0], `${tag}: aiuto 3 dovrebbe far togliere il segno in più`);
        const hd = S.hint(p, [...keys], 1);
        ok(hd.id === 'done', `${tag}: tutto segnato → «verifica»`);
        if (sw) {
          const hp = S.hint(p, [S.key(sw.cells[0])], 1);
          ok(/due numeri scambiati/.test(hp.text), `${tag}: l'aiuto 1 dopo mezza coppia dovrebbe dirlo`);
        }
      } else {
        const h = S.hint(p, [], 3);
        ok(h.id === 'valid' && /Zero errori/.test(h.text), `${tag}: schema corretto: aiuto 3`);
      }
      // correzione: la cifra giusta di ogni cella sbagliata
      keys.forEach((k) => ok(S.solutionDigit(p, k) === p.sol[S.indexOfKey(k)] && S.solutionDigit(p, k) !== p.board[S.indexOfKey(k)], `${tag}: cifra giusta di ${k}`));
    }
    ok(seen.size >= SEEDS * 0.9, `${levelId} passo ${stepIdx + 1}: schemi troppo simili tra loro (${seen.size} diversi su ${SEEDS})`);
    ok(worst < 1500, `${levelId} passo ${stepIdx + 1}: generazione lenta (${worst} ms)`);
  });
}

// i livelli aumentano gli errori; dentro il livello i passi non tolgono tipi di errore
{
  const e = S.LEVEL_ORDER.map((id) => S.LEVELS[id].errors);
  ok(e.every((x, i) => i === 0 || x > e[i - 1]), 'gli errori non aumentano con il livello: ' + e);
  S.LEVEL_ORDER.forEach((id) => {
    const steps = S.LEVELS[id].steps;
    ok(steps.length === 4, `${id}: servono 4 passi`);
    steps.forEach((st, i) => {
      if (i === 0) return;
      ok(steps[i - 1].kinds.every((k) => st.kinds.includes(k)), `${id} passo ${i + 1}: perde dei tipi di errore`);
      ok(steps[i - 1].maxSwaps <= st.maxSwaps, `${id} passo ${i + 1}: gli scambi diminuiscono`);
    });
  });
}

// Coordinate: i testi nominano la cella giusta, in ogni stile (e senza coordinate restano «riga 3, colonna 8»)
{
  let checked = 0;
  for (const style of ['none', 'scacchi', 'foglio']) {
    for (const levelId of S.LEVEL_ORDER) {
      S.LEVELS[levelId].steps.forEach((st, stepIdx) => {
        for (let seed = 1; seed <= 8; seed++) {
          const p = S.generate(levelId, stepIdx, seed, false);
          S.setNames(C.names(style, p.n));
          S.evaluate(p).problems.forEach((pr, k) => {
            if (pr.type !== 'cambio') return;
            const i = p.faults[k].cells[0];
            const m = /^Nella cella (.+?) c'è un (\d) al posto del (\d):/.exec(pr.text);
            ok(m, `${style}: testo inatteso «${pr.text}»`);
            if (!m) return;
            checked++;
            ok(+m[2] === p.board[i] && +m[3] === p.sol[i], `${style}: cifre del testo`);
            const r = GEO.rowOf[i], c = GEO.colOf[i];
            if (style === 'none') ok(m[1] === `riga ${r + 1}, colonna ${c + 1}`, `none: «${m[1]}»`);
            else { const q = C.parse(style, p.n, m[1]); ok(q && q.r === r && q.c === c, `${style}: «${m[1]}» non è (${r},${c})`); }
          });
        }
      });
    }
  }
  S.setNames(null);
  ok(checked > 200, `pochi testi controllati per le coordinate (${checked})`);
  console.log(`coordinate: ${checked} testi con il nome della cella controllati in 3 stili`);
}

if (fails) { console.log(`\n${fails} controlli falliti`); process.exit(1); }
console.log('\nTutti i controlli sono passati.');
