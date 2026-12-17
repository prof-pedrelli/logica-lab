// Test del motore Hashi (due ponti). Uso: node puzzles.test.js
const H = require('./puzzles.js');

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; if (fails <= 40) console.log('  ✗', msg); } }

const SEEDS = 40;
let doppiTotali = 0, corretti = 0;
const ALLOWED = (kinds) => new Set(kinds.map((k) => H.PROBLEM_OF_KIND[k]));

for (const levelId of H.LEVEL_ORDER) {
  const L = H.LEVELS[levelId];
  L.steps.forEach((st, stepIdx) => {
    let worst = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const tag = `${levelId} passo ${stepIdx + 1} seed ${seed}`;
      const wantValid = seed % 5 === 0;
      const t0 = Date.now();
      const p = H.generate(levelId, stepIdx, seed, wantValid);
      worst = Math.max(worst, Date.now() - t0);

      // struttura
      ok(p.n === st.n, `${tag}: dimensione ${p.n}`);
      ok(p.islands.length === st.k, `${tag}: ${p.islands.length} isole invece di ${st.k}`);
      const cells = new Set();
      p.islands.forEach((i) => {
        ok(i.r >= 0 && i.r < p.n && i.c >= 0 && i.c < p.n, `${tag}: isola fuori griglia`);
        ok(i.num >= 1 && i.num <= 8, `${tag}: numero ${i.num} fuori da 1..4`);
        cells.add(i.r * p.n + i.c);
      });
      ok(cells.size === p.islands.length, `${tag}: due isole nella stessa cella`);
      p.islands.forEach((a, i) => p.islands.forEach((b, j) => {
        if (i < j) ok(Math.abs(a.r - b.r) + Math.abs(a.c - b.c) > 1, `${tag}: isole attaccate`);
      }));
      ok(p.islands.every((x, i, arr) => i === 0 || arr[i - 1].r < x.r || (arr[i - 1].r === x.r && arr[i - 1].c < x.c)), `${tag}: isole non in ordine di lettura`);
      p.bridges.forEach((b) => ok(b.a < b.b && b.a >= 0 && b.b < p.islands.length && (b.m === 1 || b.m === 2 || b.m === 3), `${tag}: ponte malformato`));
      const pairs = new Set(p.bridges.map((b) => b.a + '-' + b.b));
      ok(pairs.size === p.bridges.length, `${tag}: due ponti tra le stesse isole`);

      // numero di errori e tipi
      const ev = H.evaluate(p);
      if (wantValid || !p.faults.includes('triplo')) ok(p.bridges.every((b) => b.m <= 2), `${tag}: ponte triplo senza che sia un errore`);
      if (wantValid) {
        ok(ev.valid && ev.problems.length === 0, `${tag}: doveva essere corretto, problemi: ${ev.problems.map((x) => x.id)}`);
        ok(ev.comps === 1, `${tag}: schema corretto ma non connesso`);
        doppiTotali += p.bridges.filter((b) => b.m === 2).length; corretti++;
      } else {
        ok(ev.problems.length === L.errors, `${tag}: ${ev.problems.length} problemi invece di ${L.errors}`);
        const allowed = ALLOWED(st.kinds);
        ev.problems.forEach((pr) => ok(allowed.has(pr.type), `${tag}: tipo di errore non previsto per questo passo (${pr.type})`));
        ok(new Set(ev.problems.map((x) => x.id)).size === ev.problems.length, `${tag}: id duplicati`);
        ok(ev.problems.filter((x) => x.type === 'gruppi').length <= 1, `${tag}: più di un errore di collegamento`);
        if (ev.groups) ok(ev.comps === 2, `${tag}: gruppi ≠ 2 (${ev.comps})`);
      }

      // determinismo: stesso seed = stesso schema
      const q = H.generate(levelId, stepIdx, seed, wantValid);
      ok(JSON.stringify(p) === JSON.stringify(q), `${tag}: non deterministico`);

      // verifica del controllo
      const c0 = H.check(p, []);
      ok(c0.solved === ev.valid, `${tag}: schema senza segni: solved=${c0.solved}`);
      const allEl = [];
      ev.problems.forEach((pr) => allEl.push(...pr.elements));
      ok(H.check(p, allEl).solved === true || ev.valid, `${tag}: segnare tutto non basta`);
      ok(H.check(p, ev.problems.map((pr) => pr.elements[0])).solved === true || ev.valid, `${tag}: un elemento per problema non basta`);
      if (!ev.valid) {
        ok(H.check(p, ev.problems.slice(1).map((pr) => pr.elements[0])).solved === false, `${tag}: bastano meno segni`);
        const extra = p.islands.map((_, i) => 'i' + i).find((k) => !allEl.includes(k));
        if (extra) ok(H.check(p, allEl.concat(extra)).solved === false, `${tag}: un segno in più viene accettato`);
      } else {
        ok(H.check(p, ['i0']).solved === false, `${tag}: schema corretto con un segno viene accettato`);
      }

      // un giocatore che segue sempre l'aiuto 3 arriva alla soluzione
      let marks = [];
      for (let step = 0; step < L.errors + 4; step++) {
        const h = H.hint(p, marks, 3);
        if (H.check(p, marks).solved) break;
        ok(h.target, `${tag}: aiuto 3 senza bersaglio (${h.id})`);
        if (!h.target) break;
        if (h.action === 'add') marks.push(h.target); else marks = marks.filter((k) => k !== h.target);
      }
      ok(H.check(p, marks).solved, `${tag}: gli aiuti non portano alla soluzione`);

      // gli aiuti 1 e 2 hanno sempre un testo
      [1, 2, 3].forEach((lv) => ok(typeof H.hint(p, [], lv).text === 'string' && H.hint(p, [], lv).text.length > 10, `${tag}: aiuto ${lv} vuoto`));
    }
    console.log(`${levelId} passo ${stepIdx + 1} (${st.n}×${st.n}, ${st.k} isole): ok, schema più lento ${worst} ms`);
  });
}

ok(corretti > 50 && doppiTotali / corretti > 1, `pochi ponti doppi negli schemi corretti (${doppiTotali} in ${corretti} schemi)`);
console.log(`ponti doppi: ${doppiTotali} in ${corretti} schemi corretti`);

// la progressione non scende mai: schemi più grandi con il passo
for (const levelId of H.LEVEL_ORDER) {
  const s = H.LEVELS[levelId].steps;
  for (let i = 1; i < s.length; i++) ok(s[i].n >= s[i - 1].n && s[i].k >= s[i - 1].k, `${levelId}: il passo ${i + 1} non è più grande del precedente`);
}
// il livello alto è più grande o uguale del livello basso allo stesso passo
for (let i = 0; i < 4; i++) {
  const e = H.LEVELS.esploratore.steps[i], a = H.LEVELS.avventuriero.steps[i], x = H.LEVELS.esperto.steps[i], m = H.LEVELS.maestro.steps[i];
  ok(e.k <= a.k && a.k <= x.k && x.k <= m.k, `passo ${i + 1}: le isole non crescono con il livello`);
}
// i livelli aumentano gli errori
ok(H.LEVEL_ORDER.length === 4, 'i livelli devono essere 4');
ok(H.LEVEL_ORDER.every((id, i, a) => i === 0 || H.LEVELS[a[i - 1]].errors < H.LEVELS[id].errors), 'gli errori non aumentano con il livello');
ok(H.LEVEL_ORDER.map((id) => H.LEVELS[id].errors).join() === '1,2,3,4', 'gli errori dei livelli devono essere 1,2,3,4');
ok(H.maxBridges === 2, 'il motore deve essere a due ponti');

// regole di base di evaluate, su uno schema scritto a mano
{
  const base = {
    n: 5,
    islands: [{ r: 0, c: 0, num: 1 }, { r: 0, c: 2, num: 2 }, { r: 2, c: 2, num: 1 }],
    bridges: [{ a: 0, b: 1, m: 1 }, { a: 1, b: 2, m: 1 }]
  };
  ok(H.evaluate(base).valid, 'schema a mano corretto: dovrebbe essere valido');
  ok(H.evaluate(Object.assign({}, base, { islands: [{ r: 0, c: 0, num: 2 }, base.islands[1], base.islands[2]] })).problems[0].type === 'conteggio', 'numero sbagliato non riconosciuto');
  const sep = { n: 5, islands: [{ r: 0, c: 0, num: 1 }, { r: 0, c: 2, num: 1 }, { r: 3, c: 0, num: 1 }, { r: 3, c: 2, num: 1 }],
                bridges: [{ a: 0, b: 1, m: 1 }, { a: 2, b: 3, m: 1 }] };
  ok(H.evaluate(sep).problems.length === 1 && H.evaluate(sep).problems[0].type === 'gruppi', 'gruppi separati non riconosciuti');
  const inc = { n: 5, islands: [{ r: 0, c: 2, num: 1 }, { r: 2, c: 0, num: 1 }, { r: 2, c: 4, num: 1 }, { r: 4, c: 2, num: 1 }],
                bridges: [{ a: 0, b: 3, m: 1 }, { a: 1, b: 2, m: 1 }] };
  ok(H.evaluate(inc).problems.some((x) => x.type === 'incrocio'), 'incrocio non riconosciuto');

  // ponte doppio: regolare, e conta due per entrambe le isole
  const dbl = { n: 5, islands: [{ r: 0, c: 0, num: 2 }, { r: 0, c: 2, num: 3 }, { r: 2, c: 2, num: 1 }],
                bridges: [{ a: 0, b: 1, m: 2 }, { a: 1, b: 2, m: 1 }] };
  ok(H.evaluate(dbl).valid, 'ponte doppio: lo schema a mano dovrebbe essere valido');
  // ponte doppio disegnato singolo: il numero non torna su entrambe le isole
  const sing = JSON.parse(JSON.stringify(dbl)); sing.bridges[0].m = 1;
  const es = H.evaluate(sing);
  ok(es.problems.length === 2 && es.problems.every((x) => x.type === 'conteggio'), 'ponte doppio disegnato singolo: errore di conteggio non riconosciuto');
  // tre ponti: errore «triplo»
  const tri = JSON.parse(JSON.stringify(dbl)); tri.bridges[0].m = 3; tri.islands[0].num = 3; tri.islands[1].num = 4;
  const et = H.evaluate(tri);
  ok(et.problems.length === 1 && et.problems[0].type === 'triplo' && et.problems[0].elements[0] === 'b0', 'ponte triplo non riconosciuto');
  ok(/triplo/.test(et.problems[0].text) && /due ponti/.test(et.problems[0].text), 'testo del ponte triplo');
  ok(H.PROBLEM_OF_KIND.triplo === 'triplo' && H.PROBLEM_OF_KIND.doppio === undefined, 'con due ponti il tipo di errore è «triplo», non «doppio»');
}

// Tocco: ogni ponte, anche il più corto, si prende a metà e a metà tra il centro e l'isola; le isole al centro.
{
  let corti = 0, controllati = 0;
  for (const levelId of H.LEVEL_ORDER) {
    H.LEVELS[levelId].steps.forEach((st, stepIdx) => {
      for (let seed = 1; seed <= 25; seed++) {
        const p = H.generate(levelId, stepIdx, seed, true);      // schema corretto: nessun incrocio
        const tag = `tocco ${levelId} passo ${stepIdx + 1} seed ${seed}`;
        p.islands.forEach((i, k) => {
          ok(H.pick(p, i.c + 0.5, i.r + 0.5) === 'i' + k, `${tag}: il centro dell'isola ${k} non seleziona l'isola`);
          ok(H.pick(p, i.c + 0.5 + 0.4, i.r + 0.5) === 'i' + k, `${tag}: tocco vicino all'isola ${k}`);
        });
        p.bridges.forEach((b, k) => {
          const A = p.islands[b.a], Z = p.islands[b.b];
          const len = Math.abs(Z.r - A.r) + Math.abs(Z.c - A.c);
          if (len === 2) corti++;
          // punti lungo il ponte, fuori dai cerchi delle isole (0,5 dal centro), e un po' di lato (0,3)
          for (let d = 0.55; d <= len - 0.55 + 1e-9; d += 0.25) {
            const t = d / len;
            const x = A.c + 0.5 + (Z.c - A.c) * t, y = A.r + 0.5 + (Z.r - A.r) * t;
            [[0, 0], [0.3, 0], [0, 0.3], [-0.3, 0], [0, -0.3]].forEach(([dx, dy]) => {
              // il lato giusto è quello perpendicolare al ponte
              const horiz = A.r === Z.r;
              if ((horiz && dx !== 0) || (!horiz && dy !== 0)) return;
              controllati++;
              ok(H.pick(p, x + dx, y + dy) === 'b' + k, `${tag}: il ponte ${k} (lungo ${len}) non si seleziona a ${d} dall'isola, scarto ${dx},${dy}`);
            });
          }
        });
        ok(H.pick(p, -1, -1) === null, `${tag}: un tocco fuori dallo schema seleziona qualcosa`);
      }
    });
  }
  ok(corti > 100 && controllati > 1000, `pochi ponti corti nei test (${corti}) o pochi punti (${controllati})`);
  console.log(`tocco: ${controllati} punti su ${corti} ponti corti, tutti riconosciuti`);
}

// Coordinate: i testi nominano l'isola con la coordinata giusta, in ogni stile (e senza coordinate restano quelli di sempre)
{
  const C = require('../../shared/js/coords.js');
  let checked = 0;
  for (const style of ['none', 'scacchi', 'foglio']) {
    for (const levelId of H.LEVEL_ORDER) {
      H.LEVELS[levelId].steps.forEach((st, stepIdx) => {
        for (let seed = 1; seed <= 12; seed++) {
          const p = H.generate(levelId, stepIdx, seed, false);
          H.setNames(C.names(style, p.n));
          H.evaluate(p).problems.forEach((pr) => {
            if (pr.type !== 'conteggio') return;
            const isl = p.islands[Number(pr.id.split(':i')[1])];
            const m = /^L'isola in (.+) ha il numero/.exec(pr.text);
            ok(m, `${style}: testo inatteso «${pr.text}»`);
            if (!m) return;
            checked++;
            if (style === 'none') ok(m[1] === `riga ${isl.r + 1}, colonna ${isl.c + 1}`, `none: testo cambiato «${m[1]}»`);
            else { const q = C.parse(style, p.n, m[1]); ok(q && q.r === isl.r && q.c === isl.c, `${style} ${levelId} passo ${stepIdx + 1} seed ${seed}: «${m[1]}» non è (${isl.r},${isl.c})`); }
          });
        }
      });
    }
  }
  H.setNames(null);
  ok(checked > 200, `pochi testi controllati per le coordinate (${checked})`);
  console.log(`coordinate: ${checked} testi con il nome dell'isola controllati in 3 stili`);
}

if (fails) { console.log(`\n${fails} controlli falliti`); process.exit(1); }
console.log('\nTutti i controlli sono passati.');
