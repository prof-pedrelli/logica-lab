// Test dell'apertura Hashi. Uso: node puzzles.test.js
const H = require('./puzzles.js');

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; if (fails <= 40) console.log('  ✗', msg); } }

/* ---------- La regola, su casi a mano ---------- */
function caso(centro, vicine, n, pos) {
  const islands = [{ r: pos[0], c: pos[1], num: centro }].concat(vicine.map((v) => ({ r: v[0], c: v[1], num: v[2] })));
  const p = { n, islands, edges: H.edgesOf(n, islands) };
  const an = H.analyse(p, 0);
  return vicine.map((_, k) => {
    const e = p.edges.findIndex((x) => (x.a === 0 && x.b === k + 1) || (x.b === 0 && x.a === k + 1));
    return { m: an.certain[e], why: an.why[e] };
  });
}
let r = caso(4, [[0, 2, 2], [2, 0, 3]], 3, [0, 0]);
ok(r[0].m === 2 && r[1].m === 2 && r[0].why.type === 1, '4 in un angolo: 2 ponti per lato, tipo 1');
r = caso(3, [[0, 2, 2], [2, 0, 2]], 3, [0, 0]);
ok(r[0].m === 1 && r[1].m === 1 && r[0].why.type === 2 && r[0].why.coord === 1, '3 in un angolo: 1 per lato, tipo 2');
r = caso(3, [[0, 2, 2], [2, 0, 1]], 3, [0, 0]);
ok(r[0].m === 2 && r[0].why.type === 3 && r[0].why.coord === 2, '3 tra un 2 e un 1: 2 verso il 2, coordinazione 2');
r = caso(3, [[0, 2, 2], [2, 0, 1], [2, 4, 1]], 5, [2, 2]);
ok(r.map((x) => x.m).filter((m) => m > 0).length === 1, '3 tra un 2 e due 1: certo un solo lato');

/* Quattro «3» in quadrato: due soluzioni, il risolutore deve vederle. */
const quad = [[0, 0], [0, 2], [2, 0], [2, 2]].map(([a, b]) => ({ r: a, c: b, num: 3 }));
ok(H.solve({ n: 3, islands: quad, edges: H.edgesOf(3, quad) }, 5).length === 2, 'quadrato di 3: due soluzioni');

/* ---------- Schemi generati ---------- */
const SEEDS = 40;
for (const levelId of H.LEVEL_ORDER) {
  H.LEVELS[levelId].steps.forEach((st, stepIdx) => {
    let worst = 0; const vol = [], coord = [];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const tag = `${levelId} passo ${stepIdx + 1} seed ${seed}`;
      const t0 = Date.now();
      let p;
      try { p = H.generate(levelId, stepIdx, seed); } catch (e) { ok(false, e.message); continue; }
      worst = Math.max(worst, Date.now() - t0);
      vol.push(p.carico.volume); coord.push(p.carico.coordinazione);
      ok(p.n === st.n && p.islands.length === st.k, tag + ': dimensioni');
      ok(H.solve(p, 2).length === 1, tag + ': soluzione non unica');
      ok(p.certain.every((c, k) => c <= p.solution[k]), tag + ': un ponte certo non è nella soluzione');
      ok(p.carico.volume >= st.volume[0] && p.carico.volume <= st.volume[1], tag + ': volume');
      const an = H.analyse(p);
      ok(an.why.every((w) => !w || st.types.includes(w.type)), tag + ': tipo non ammesso');

      // controllo: la risposta giusta è fatta di tutti e soli i ponti certi
      ok(H.check(p, p.certain).solved, tag + ': i certi devono bastare');
      ok(!H.check(p, p.certain.map(() => 0)).solved, tag + ': schema vuoto');
      const early = p.certain.findIndex((c, k) => p.solution[k] > c);
      if (early >= 0) {
        const d = p.certain.slice(); d[early]++;
        const ck = H.check(p, d);
        ok(!ck.solved && ck.early.includes(early) && !ck.wrong.length, tag + ': ponte non ancora certo');
      }
      const no = p.solution.findIndex((m) => m < 2);
      if (no >= 0) {
        const d = p.certain.slice(); d[no] = p.solution[no] + 1;
        ok(H.check(p, d).wrong.includes(no), tag + ': ponte da rivedere');
      }
      // seguendo sempre il terzo aiuto si arriva in fondo
      const d = p.certain.map(() => 0); if (no >= 0) d[no] = p.solution[no] + 1;
      for (let g = 0; g < 200 && !H.check(p, d).solved; g++) {
        const h = H.hint(p, d, 3), ck = H.check(p, d);
        if (h.edge !== null) d[h.edge] = p.certain[h.edge];
        else H.analyse(p).why.forEach((w, k) => { if (w && w.i === h.island) d[k] = p.certain[k]; });
        ok(h.text.length > 10 && ck, tag + ': aiuto vuoto');
      }
      ok(H.check(p, d).solved, tag + ': gli aiuti non portano alla fine');
      ok(JSON.stringify(H.generate(levelId, stepIdx, seed)) === JSON.stringify(p), tag + ': stesso seme, stesso schema');
    }
    const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    console.log(`${H.LEVELS[levelId].name} passo ${stepIdx + 1}: ${st.n}×${st.n}, volume mediano ${med(vol)}, coordinazione fino a ${Math.max(...coord)}, al più ${worst} ms`);
  });
}

/* Evidenziazione finale: le isole toccate dai ponti certi e quelle da cui si poteva partire. */
H.LEVEL_ORDER.forEach(id => {
  for (let seed = 1; seed <= 40; seed++) {
    const p = H.generate(id, 1, seed), h = H.highlights(p), certain = H.analyse(p).certain;
    const ends = new Set();
    p.edges.forEach((e, k) => { if (certain[k]) { ends.add(e.a); ends.add(e.b); } });
    ok(h.touched.length === ends.size && h.touched.every(i => ends.has(i)), id + ' ' + seed + ': isole toccate');
    ok(h.starters.every(i => ends.has(i)), id + ' ' + seed + ': chi parte è tra le toccate');
    ok(H.sources(p).every(i => h.starters.includes(i)), id + ' ' + seed + ': le isole spiegate hanno l\'anello');
  }
});

console.log(fails ? `\n${fails} controlli non superati.` : '\nTutti i controlli sono passati.');
process.exit(fails ? 1 : 0);
