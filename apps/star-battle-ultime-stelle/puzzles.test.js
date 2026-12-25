// Test del motore Star Battle. Uso: node puzzles.test.js
const E = require('./puzzles.js');

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; console.log('  ✗', msg); } }

const sizes = [5, 6, 7, 8];
const SEEDS = 40;

for (const n of sizes) {
  for (const k of [1, 2, 3, 4]) {
    const t0 = Date.now();
    let worst = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const s0 = Date.now();
      const p = E.generate(n, k, seed);
      worst = Math.max(worst, Date.now() - s0);

      // struttura
      ok(p.solution.length === n, `n=${n} k=${k} seed=${seed}: soluzione di ${p.solution.length} stelle`);
      ok(p.given.length === n - k, `n=${n} k=${k} seed=${seed}: given sbagliate`);
      ok(E.countSolutions(p.regions, n, 2) === 1, `n=${n} k=${k} seed=${seed}: soluzione non unica`);
      ok(E.findConflicts(p, p.solution).length === 0, `n=${n} k=${k} seed=${seed}: la soluzione ha conflitti`);
      ok(new Set(p.regions).size === n, `n=${n} k=${k} seed=${seed}: numero zone`);

      // determinismo: stesso seed = stesso schema
      const q = E.generate(n, k, seed);
      ok(JSON.stringify(p) === JSON.stringify(q), `n=${n} k=${k} seed=${seed}: non deterministico`);

      // un giocatore che segue sempre l'aiuto di livello 3 completa lo schema
      let player = [];
      for (let step = 0; step < k + 1; step++) {
        const h = E.hint(p, player, 3);
        ok(h.target !== null && h.target !== undefined, `n=${n} k=${k} seed=${seed}: aiuto 3 senza mossa`);
        if (h.action === 'add') player.push(h.target); else player = player.filter((x) => x !== h.target);
        if (E.check(p, player).status === 'solved') break;
      }
      ok(E.check(p, player).status === 'solved', `n=${n} k=${k} seed=${seed}: aiuti non portano alla soluzione`);

      // aiuto con una stella sbagliata nota: deve riuscire a farla togliere
      const wrongCell = [...Array(n * n).keys()].find((i) => !p.solution.includes(i) && !p.given.includes(i));
      let pl = [wrongCell];
      for (let step = 0; step < k + 3; step++) {
        if (E.check(p, pl).status === 'solved') break;
        const h = E.hint(p, pl, 3);
        if (h.action === 'add') pl.push(h.target); else pl = pl.filter((x) => x !== h.target);
      }
      ok(E.check(p, pl).status === 'solved', `n=${n} k=${k} seed=${seed}: recupero da stella sbagliata fallito`);

      // i tre livelli hanno testi diversi
      const t = [1, 2, 3].map((l) => E.hint(p, [], l).text);
      ok(new Set(t).size === 3, `n=${n} k=${k} seed=${seed}: testi aiuto uguali`);
    }
    console.log(`n=${n} k=${k}: ${SEEDS} schemi in ${Date.now() - t0} ms (il più lento ${worst} ms)`);
  }
}

// Coordinate: con gli stili scacchi e foglio i testi nominano le celle con la coordinata giusta
// (e senza coordinate restano «riga N, colonna M»).
{
  const C = require('../../shared/js/coords.js');
  let checked = 0;
  for (const style of ['none', 'scacchi', 'foglio']) {
    for (const n of [5, 6, 8]) {
      for (let seed = 1; seed <= 15; seed++) {
        const p = E.generate(n, 2, seed);
        E.setNames(C.names(style, n));
        // aiuto 3: «Metti una stella qui (c3)»: la coordinata deve essere quella della cella suggerita
        const h = E.hint(p, [], 3);
        const m = /qui \(cella ([^)]+)\)/.exec(h.text);
        if (h.action === 'add' && m) {
          checked++;
          if (style === 'none') {
            ok(m[1] === `riga ${((h.target / n) | 0) + 1}, colonna ${(h.target % n) + 1}`, `none n=${n} seed=${seed}: testo cambiato: ${m[1]}`);
          } else {
            const q = C.parse(style, n, m[1]);
            ok(q && q.r === ((h.target / n) | 0) && q.c === h.target % n, `${style} n=${n} seed=${seed}: «${m[1]}» non è la cella ${h.target}`);
          }
        }
        // riga e colonna negli indizi: «la riga 3» / «la colonna C»
        const t1 = E.hint(p, [], 1).text;
        if (/riga|colonna/.test(t1)) {
          const want = style === 'scacchi' ? /la (riga \d|colonna [a-z])/ : style === 'foglio' ? /la (riga \d|colonna [A-Z])/ : /la (riga|colonna) \d/;
          ok(want.test(t1), `${style} n=${n} seed=${seed}: indizio strano «${t1}»`);
        }
      }
    }
  }
  E.setNames(null);
  ok(checked > 50, `pochi aiuti controllati per le coordinate (${checked})`);
  console.log(`coordinate: ${checked} aiuti con il nome della cella controllati in 3 stili`);
}
console.log(fails ? `\n${fails} controlli falliti` : '\nTutti i controlli superati');
process.exit(fails ? 1 : 0);
