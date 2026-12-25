/* =========================================================
   Logica Lab – motore comune dei puzzle Hashi «trova gli errori» (nessuna dipendenza dal DOM).
   Funziona nel browser (LogicaLab.hashi) e in Node (require), per i test.

   Uso (nel puzzles.js di ogni app Hashi):
       const Hashi = LogicaLab.hashi.create({ maxBridges: 1, levelOrder: [...], levels: {...} });
   Il risultato espone: LEVELS, LEVEL_ORDER, PROBLEM_OF_KIND, mulberry32, generate, evaluate, check,
   hint, pick, zoneText, setNames, maxBridges.

   Che cosa cambia con maxBridges (numero massimo di ponti tra due isole):
     1  ogni isola ha un numero da 1 a 4; il ponte doppio è un errore                 (tipo «doppio»)
     2  ogni isola ha un numero da 1 a 8; il ponte doppio è regolare, tre ponti sono un errore  (tipo «triplo»)
   Con maxBridges = 1 il comportamento, e quindi lo schema generato da un seed, è identico a quello
   dell'app «un solo ponte» prima del refactoring (lo controlla il test di quell'app).

   Un livello (cfg.levels[id]) ha { name, errors, steps: [{ n, k, extra, kinds, double? }] }:
     n = lato dello schema, k = isole, extra = probabilità di ponti in più (percorsi chiusi),
     kinds = tipi di errore ammessi, double = probabilità che un ponte sia doppio (solo con maxBridges = 2).
   Tipi di errore (kinds):
     conteggio2  un'isola ha 2 ponti in più o in meno del suo numero (si nota subito)
     conteggio   un'isola ha 1 ponte in più o in meno del suo numero (più sottile; con 2 ponti anche
                 un ponte singolo al posto del doppio, o il contrario)
     incrocio    due ponti si attraversano
     doppio      (maxBridges = 1) tra due isole ci sono due ponti
     triplo      (maxBridges = 2) tra due isole ci sono tre ponti
     storto      un ponte in diagonale
     gruppi      le isole formano due gruppi non collegati (solo nei livelli alti)

   Uno schema è:
     { v, level, step, seed, n, faults,
       islands: [{ r, c, num }],          // in ordine di lettura (riga, poi colonna)
       bridges: [{ a, b, m }] }           // a, b = indici delle isole; m = numero di ponti tra a e b

   L'errore non è «dichiarato»: lo schema viene sempre valutato con le regole (evaluate). Il generatore parte
   da uno schema corretto e vi inserisce, uno alla volta, errori di un tipo preciso, controllando che ognuno
   produca ESATTAMENTE un problema in più.

   Elementi che l'utente può segnare (chiavi):
     'i<n>'   l'isola numero n        'b<n>'   il ponte numero n        'split'   «le isole non sono tutte collegate»
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashi = factory(); }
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

  /* ---------- Geometria ---------- */
  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

  function cross(ax, ay, bx, by, cx, cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
  function onSeg(ax, ay, bx, by, px, py) {
    return Math.min(ax, bx) <= px && px <= Math.max(ax, bx) && Math.min(ay, by) <= py && py <= Math.max(ay, by);
  }
  /* I due segmenti (anche solo toccandosi) hanno un punto in comune? */
  function segIntersect(p1, p2, p3, p4) {
    const d1 = cross(p3[0], p3[1], p4[0], p4[1], p1[0], p1[1]);
    const d2 = cross(p3[0], p3[1], p4[0], p4[1], p2[0], p2[1]);
    const d3 = cross(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    const d4 = cross(p1[0], p1[1], p2[0], p2[1], p4[0], p4[1]);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
    if (d1 === 0 && onSeg(p3[0], p3[1], p4[0], p4[1], p1[0], p1[1])) return true;
    if (d2 === 0 && onSeg(p3[0], p3[1], p4[0], p4[1], p2[0], p2[1])) return true;
    if (d3 === 0 && onSeg(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1])) return true;
    if (d4 === 0 && onSeg(p1[0], p1[1], p2[0], p2[1], p4[0], p4[1])) return true;
    return false;
  }
  function segPoint(p1, p2, p3, p4) {     // punto di incrocio (rette)
    const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
    if (!d) return [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
    return [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])];
  }
  function distPointSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  }

  /* Nomi delle celle (shared/js/coords.js): senza coordinate «riga 3, colonna 8», con le coordinate «C3» o «c3».
     L'app li imposta con setNames(); senza setNames (per esempio nei test) restano i testi di sempre. */
  const COORDS = (typeof LogicaLab !== 'undefined' && LogicaLab.coords) ||
                 (typeof require === 'function' ? require('./coords.js') : null);

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function pontiText(d) { return d === 0 ? 'non parte nessun ponte' : d === 1 ? 'parte 1 ponte' : 'partono ' + d + ' ponti'; }

  /* Zona dello schema (per il primo aiuto): «in alto a sinistra», «il centro»... */
  function zoneText(n, x, y) {
    const v = y < n / 3 ? 'alto' : y < 2 * n / 3 ? 'centro' : 'basso';
    const h = x < n / 3 ? 'sinistra' : x < 2 * n / 3 ? 'centro' : 'destra';
    if (v === 'centro' && h === 'centro') return 'il centro dello schema';
    if (v === 'centro') return 'la parte a ' + h + ' dello schema';
    if (h === 'centro') return 'la parte in ' + v + ' dello schema';
    return 'la parte in ' + v + ' a ' + h + ' dello schema';
  }

  /* ---------- Il motore, configurato per una versione dell'Hashi ---------- */
  function create(cfg) {
    const MAXM = cfg.maxBridges || 1;                 // massimo di ponti tra due isole
    const MAXNUM = 4 * MAXM;                          // numero massimo scritto in un'isola
    const EXCESS = MAXM === 1 ? 'doppio' : 'triplo';  // tipo di errore «troppi ponti tra due isole»
    const LEVEL_ORDER = cfg.levelOrder, LEVELS = cfg.levels;
    const PROBLEM_OF_KIND = { conteggio: 'conteggio', conteggio2: 'conteggio', incrocio: 'incrocio', storto: 'storto', gruppi: 'gruppi' };
    PROBLEM_OF_KIND[EXCESS] = EXCESS;

    let NAMES = null;
    function setNames(nm) { NAMES = nm; }
    function N() { return NAMES || COORDS.names('none', 9); }
    function cellText(isl) { return N().cellText(isl.r, isl.c); }
    /* Un'isola in parole brevi: «il 4 in B1» (l'1, l'8). */
    function isolaText(isl) { return (isl.num === 1 || isl.num === 8 ? 'l\'' : 'il ') + isl.num + ' in ' + cellText(isl); }

    /* ---------- Valutazione: quali regole sono violate? ----------
       Restituisce { valid, problems, groups, deg, comps }.
       Ogni problema: { id, type, elements:[chiavi], text, zone }.
       Un problema è «trovato» quando l'utente ha segnato almeno uno dei suoi elementi. */
    function evaluate(p) {
      const I = p.islands, B = p.bridges, n = p.n || 8;
      const deg = I.map(() => 0);
      B.forEach((b) => { if (b.m > 0) { deg[b.a] += b.m; deg[b.b] += b.m; } });
      const problems = [];

      I.forEach((isl, i) => {
        if (deg[i] !== isl.num) {
          problems.push({
            id: 'conteggio:i' + i, type: 'conteggio', elements: ['i' + i],
            text: cap(isolaText(isl)) + ' ha ' + (deg[i] === 0 ? 'nessun ponte' : deg[i] === 1 ? '1 ponte' : deg[i] + ' ponti') + ', ne servono ' + isl.num + '.',
            zone: zoneText(n, isl.c + 0.5, isl.r + 0.5)
          });
        }
      });

      B.forEach((b, i) => {
        if (b.m <= 0) return;
        const A = I[b.a], Z = I[b.b];
        const between = 'tra ' + isolaText(A) + ' e ' + isolaText(Z);
        const mid = [(A.c + Z.c) / 2 + 0.5, (A.r + Z.r) / 2 + 0.5];
        if (b.m > MAXM) {
          problems.push({
            id: EXCESS + ':b' + i, type: EXCESS, elements: ['b' + i],
            text: MAXM === 1
              ? 'Il ponte ' + between + ' è doppio: in questa versione tra due isole ce ne può essere uno solo.'
              : 'Il ponte ' + between + ' è triplo: tra due isole ci possono essere al massimo due ponti.',
            zone: zoneText(n, mid[0], mid[1])
          });
        }
        if (A.r !== Z.r && A.c !== Z.c) {
          problems.push({
            id: 'storto:b' + i, type: 'storto', elements: ['b' + i],
            text: 'Il ponte ' + between + ' non è dritto: i ponti vanno solo in orizzontale o in verticale.',
            zone: zoneText(n, mid[0], mid[1])
          });
        }
      });

      for (let i = 0; i < B.length; i++) {
        if (B[i].m <= 0) continue;
        for (let j = i + 1; j < B.length; j++) {
          if (B[j].m <= 0) continue;
          if (B[i].a === B[j].a || B[i].a === B[j].b || B[i].b === B[j].a || B[i].b === B[j].b) continue;   // si toccano solo in un'isola
          const a1 = I[B[i].a], b1 = I[B[i].b], a2 = I[B[j].a], b2 = I[B[j].b];
          const P1 = [a1.c, a1.r], P2 = [b1.c, b1.r], P3 = [a2.c, a2.r], P4 = [b2.c, b2.r];
          if (segIntersect(P1, P2, P3, P4)) {
            const pt = segPoint(P1, P2, P3, P4);
            problems.push({
              id: 'incrocio:b' + i + ',b' + j, type: 'incrocio', elements: ['b' + i, 'b' + j],
              text: 'Due ponti si incrociano vicino a ' + N().cellText(Math.round(pt[1]), Math.round(pt[0])) +
                    ': i ponti non possono attraversarsi.',
              zone: zoneText(n, pt[0] + 0.5, pt[1] + 0.5)
            });
          }
        }
      }

      /* Collegamento: gli insiemi di isole raggiungibili tra loro */
      const parent = I.map((_, i) => i);
      const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
      B.forEach((b) => { if (b.m > 0) parent[find(b.a)] = find(b.b); });
      const roots = {};
      I.forEach((_, i) => { const r = find(i); (roots[r] = roots[r] || []).push(i); });
      const comps = Object.keys(roots).map((k) => roots[k]).sort((x, y) => (y.length - x.length) || (x[0] - y[0]));
      let groups = null;
      if (comps.length > 1) {
        groups = new Array(I.length).fill(0);
        comps.forEach((members, g) => members.forEach((i) => { groups[i] = g; }));
        const small = comps[comps.length - 1];
        const cx = small.reduce((s, i) => s + I[i].c + 0.5, 0) / small.length;
        const cy = small.reduce((s, i) => s + I[i].r + 0.5, 0) / small.length;
        problems.push({
          id: 'gruppi:split', type: 'gruppi', elements: ['split'],
          text: 'Le isole formano ' + comps.length + ' gruppi separati: tra un gruppo e l\'altro non c\'è nessun ponte, ma le isole devono essere tutte collegate.',
          zone: zoneText(n, cx, cy)
        });
      }

      return { valid: problems.length === 0, problems, groups, deg, comps: comps.length };
    }

    /* ---------- Controllo di ciò che l'utente ha segnato ---------- */
    function check(p, marks) {
      const ev = evaluate(p);
      const set = new Set(marks);
      const all = new Set();
      ev.problems.forEach((pr) => pr.elements.forEach((e) => all.add(e)));
      const extra = [...set].filter((k) => !all.has(k));
      const found = ev.problems.filter((pr) => pr.elements.some((e) => set.has(e)));
      const missing = ev.problems.filter((pr) => !pr.elements.some((e) => set.has(e)));
      const solved = ev.valid ? set.size === 0 : (missing.length === 0 && extra.length === 0);
      return { ev, valid: ev.valid, found, missing, extra, solved };
    }

    /* ---------- Aiuti (tre livelli, ognuno più esplicito del precedente) ---------- */
    const TECHNIQUE = {
      conteggio: 'conta i ponti che partono da ogni isola e confrontali con il numero scritto dentro.',
      incrocio: 'cerca due ponti che si attraversano: i ponti non possono incrociarsi.',
      storto: 'controlla che tutti i ponti siano dritti, in orizzontale o in verticale.',
      gruppi: 'scegli un\'isola e segui i ponti: riesci ad arrivare a tutte le altre?'
    };
    TECHNIQUE[EXCESS] = MAXM === 1
      ? 'guarda se tra due isole c\'è più di un ponte: in questa versione ne basta uno solo.'
      : 'guarda se tra due isole ci sono più di due ponti: ne bastano al massimo due.';

    /* hint(p, marks, level) → { id, text, target, action }
       id = a cosa si riferisce l'aiuto (serve a ripartire dal livello 1 quando cambia);
       target = chiave da evidenziare (solo al livello 3); action = 'add' (segna) o 'remove' (togli il segno). */
    function hint(p, marks, level) {
      const ck = check(p, marks);
      if (ck.valid) {
        const texts = [
          'Aiuto 1: prova a controllare una regola alla volta.',
          'Aiuto 2: confronta il numero di ogni isola con i ponti che partono da lei; poi guarda se i ponti sono dritti, se si incrociano e ' + (MAXM === 1 ? 'se tra due isole ce n\'è uno solo.' : 'se tra due isole non ce ne sono più di due.'),
          'Aiuto 3: in questo schema nessuna regola viene violata. Puoi premere «Zero errori».'
        ];
        return { id: 'valid', text: texts[level - 1], target: null, action: null };
      }
      if (ck.missing.length) {
        const pr = ck.missing[0];
        if (level === 1) return { id: pr.id, text: 'Aiuto 1: prova a guardare con attenzione ' + pr.zone + '.', target: null, action: null };
        if (level === 2) return { id: pr.id, text: 'Aiuto 2: qui funziona questa tecnica: ' + TECHNIQUE[pr.type], target: null, action: null };
        return {
          id: pr.id, target: pr.elements[0], action: 'add',
          text: pr.type === 'gruppi'
            ? 'Aiuto 3: ' + pr.text + ' Premi «Isole non collegate».'
            : 'Aiuto 3: l\'elemento cerchiato in arancione è coinvolto in un errore. ' + pr.text
        };
      }
      if (ck.extra.length) {
        const texts = [
          'Aiuto 1: hai già trovato tutti gli errori, ma qualcosa di ciò che hai segnato rispetta le regole.',
          'Aiuto 2: per ogni cosa segnata chiediti quale regola violerebbe; se non ne trovi nessuna, togli il segno.',
          'Aiuto 3: l\'elemento cerchiato in arancione rispetta le regole: puoi togliere il segno.'
        ];
        return { id: 'extra', text: texts[level - 1], target: level === 3 ? ck.extra[0] : null, action: level === 3 ? 'remove' : null };
      }
      return { id: 'done', text: 'Hai già segnato tutto: premi il pulsante con il numero di errori che hai segnato.', target: null, action: null };
    }

    /* ---------- Che cosa si tocca? ----------
       (x, y) è il punto toccato, in unità di cella (0..n) dall'angolo in alto a sinistra.
       Si sceglie in base alla distanza, non con zone di tocco sovrapposte: così anche i ponti
       più corti (una sola cella tra due isole) hanno a disposizione tutta la loro cella.
         1) un'isola, se il tocco è entro mezza cella dal suo centro;
         2) altrimenti il ponte più vicino, se è entro 0,6 celle;
         3) altrimenti un'isola entro 0,62 celle (tocchi un po' fuori centro).
       Restituisce la chiave ('i3', 'b5') oppure null. */
    const R_ISLAND = 0.5, R_BRIDGE = 0.6, R_ISLAND_FAR = 0.62;
    function pick(p, x, y) {
      const I = p.islands;
      let bi = -1, bd = Infinity;
      I.forEach((isl, i) => {
        const d = Math.hypot(x - (isl.c + 0.5), y - (isl.r + 0.5));
        if (d < bd) { bd = d; bi = i; }
      });
      if (bi >= 0 && bd <= R_ISLAND) return 'i' + bi;
      let bb = -1, bbd = Infinity;
      p.bridges.forEach((b, i) => {
        if (b.m <= 0) return;
        const A = I[b.a], Z = I[b.b];
        const d = distPointSeg([x, y], [A.c + 0.5, A.r + 0.5], [Z.c + 0.5, Z.r + 0.5]);
        if (d < bbd) { bbd = d; bb = i; }
      });
      if (bb >= 0 && bbd <= R_BRIDGE) return 'b' + bb;
      if (bi >= 0 && bd <= R_ISLAND_FAR) return 'i' + bi;
      return null;
    }

    /* =========================================================
       GENERAZIONE
       ========================================================= */

    function cloneS(S) {
      return { n: S.n, islands: S.islands.map((x) => ({ r: x.r, c: x.c, num: x.num })), bridges: S.bridges.map((x) => ({ a: x.a, b: x.b, m: x.m })) };
    }
    function degOf(S) {
      const d = S.islands.map(() => 0);
      S.bridges.forEach((b) => { if (b.m > 0) { d[b.a] += b.m; d[b.b] += b.m; } });
      return d;
    }
    /* Celle occupate da isole e celle attraversate dai ponti dritti */
    function layout(S) {
      const n = S.n;
      const cell = new Array(n * n).fill(-1), claim = new Array(n * n).fill(0);
      S.islands.forEach((I, i) => { cell[I.r * n + I.c] = i; });
      S.bridges.forEach((b) => {
        if (b.m <= 0) return;
        const A = S.islands[b.a], Z = S.islands[b.b];
        if (A.r === Z.r) for (let c = Math.min(A.c, Z.c) + 1; c < Math.max(A.c, Z.c); c++) claim[A.r * n + c] = 1;
        else if (A.c === Z.c) for (let r = Math.min(A.r, Z.r) + 1; r < Math.max(A.r, Z.r); r++) claim[r * n + A.c] = 1;
      });
      return { cell, claim };
    }
    function connected(S, a, b) { return S.bridges.some((x) => x.m > 0 && ((x.a === a && x.b === b) || (x.a === b && x.b === a))); }

    /* Schema corretto: isole sparse, ponti dritti, tutti collegati, numeri = ponti. */
    function buildBase(rng, n, K, pExtra, pDouble) {
      const cell = new Array(n * n).fill(-1), claim = new Array(n * n).fill(0);
      const islands = [], bridges = [];
      const add = (r, c) => { islands.push({ r, c, num: 0 }); cell[r * n + c] = islands.length - 1; return islands.length - 1; };
      const free = (r, c) => r >= 0 && r < n && c >= 0 && c < n && cell[r * n + c] < 0 && !claim[r * n + c];

      add(rng.int(n), rng.int(n));
      let tries = 0;
      while (islands.length < K && tries++ < 4000) {
        const u = rng.int(islands.length);
        const [dr, dc] = rng.pick(DIRS);
        const I = islands[u];
        let maxd = 0;
        for (;;) {
          const r = I.r + dr * (maxd + 1), c = I.c + dc * (maxd + 1);
          if (r < 0 || r >= n || c < 0 || c >= n) break;
          maxd++;
        }
        if (maxd < 2) continue;
        const d = 2 + Math.floor(rng.next() * rng.next() * (maxd - 1));      // preferisce ponti corti
        let ok = true;
        for (let s = 1; s < d && ok; s++) ok = free(I.r + dr * s, I.c + dc * s);
        if (!ok) continue;
        const tr = I.r + dr * d, tc = I.c + dc * d;
        if (!free(tr, tc)) continue;
        let adj = false;                                                      // niente isole attaccate
        for (const [a, b] of DIRS) {
          const r = tr + a, c = tc + b;
          if (r >= 0 && r < n && c >= 0 && c < n && cell[r * n + c] >= 0) { adj = true; break; }
        }
        if (adj) continue;
        const v = add(tr, tc);
        for (let s = 1; s < d; s++) claim[(I.r + dr * s) * n + I.c + dc * s] = 1;
        bridges.push({ a: u, b: v, m: 1 });
      }
      if (islands.length < K) return null;

      // ponti in più (creano percorsi chiusi): solo tra isole vicine in linea, senza incroci
      const linked = new Set(bridges.map((b) => b.a + '-' + b.b));
      const cand = [];
      islands.forEach((I, i) => {
        [[0, 1], [1, 0]].forEach(([dr, dc]) => {
          let r = I.r + dr, c = I.c + dc;
          while (r < n && c < n && cell[r * n + c] < 0) { r += dr; c += dc; }
          if (r < n && c < n && cell[r * n + c] >= 0) cand.push([i, cell[r * n + c], dr, dc]);
        });
      });
      rng.shuffle(cand);
      cand.forEach(([i, j, dr, dc]) => {
        if (linked.has(i + '-' + j) || linked.has(j + '-' + i)) return;
        if (!rng.chance(pExtra)) return;
        const I = islands[i], J = islands[j];
        const len = Math.abs(J.r - I.r) + Math.abs(J.c - I.c);
        if (len < 2) return;
        for (let s = 1; s < len; s++) if (claim[(I.r + dr * s) * n + I.c + dc * s]) return;
        for (let s = 1; s < len; s++) claim[(I.r + dr * s) * n + I.c + dc * s] = 1;
        bridges.push({ a: i, b: j, m: 1 });
        linked.add(i + '-' + j);
      });

      if (MAXM > 1 && pDouble > 0) bridges.forEach((b) => { if (rng.chance(pDouble)) b.m = 2; });   // alcuni ponti doppi

      const S = { n, islands, bridges };
      const deg = degOf(S);
      islands.forEach((I, i) => { I.num = deg[i]; });
      return S;
    }

    /* ---------- Inserimento degli errori ----------
       Ogni funzione prova i candidati in ordine casuale e restituisce { S, protect } oppure null.
       Un candidato vale solo se `accept` conferma che ha aggiunto UN problema del tipo giusto
       e non ha rovinato quelli già presenti. */
    function accept(before, after, type) {
      const A = evaluate(before), B = evaluate(after);
      if (B.problems.length !== A.problems.length + 1) return false;
      if (type === 'gruppi' ? B.comps !== A.comps + 1 : B.comps > A.comps) return false;
      const ids = new Set(B.problems.map((x) => x.id));
      if (!A.problems.every((x) => ids.has(x.id))) return false;
      const old = new Set(A.problems.map((x) => x.id));
      const fresh = B.problems.filter((x) => !old.has(x.id));
      return fresh.length === 1 && fresh[0].type === type;
    }
    const LIMIT = 120;

    function setNums(T, idxs) {
      const d = degOf(T);
      idxs.forEach((i) => { T.islands[i].num = d[i]; });
    }

    /* coppie di isole vicine in linea (anche già collegate) con le celle in mezzo */
    function neighbours(S) {
      const { cell } = layout(S), n = S.n, out = [];
      S.islands.forEach((I, i) => {
        [[0, 1], [1, 0]].forEach(([dr, dc]) => {
          let r = I.r + dr, c = I.c + dc;
          while (r < n && c < n && cell[r * n + c] < 0) { r += dr; c += dc; }
          if (r < n && c < n && cell[r * n + c] >= 0) out.push({ a: i, b: cell[r * n + c], dr, dc });
        });
      });
      return out;
    }

    function faultConteggio(S, rng, prot, diff) {
      const cands = [];
      S.islands.forEach((I, i) => {
        if (prot.has(i)) return;
        let opts = [I.num - diff, I.num + diff].filter((x) => x >= 1 && x <= MAXNUM);
        if (!opts.length && diff === 2) opts = [I.num - 1, I.num + 1].filter((x) => x >= 1 && x <= MAXNUM);
        opts.forEach((x) => cands.push({ kind: 'numero', i, x }));
      });
      if (diff === 1) {
        S.bridges.forEach((b, bi) => {
          if (b.m !== 1 || prot.has(b.a) || prot.has(b.b)) return;
          cands.push({ kind: 'meno', bi, keep: b.a, fix: b.b });
          cands.push({ kind: 'meno', bi, keep: b.b, fix: b.a });
        });
        if (MAXM > 1) {          // ponte doppio disegnato singolo, o singolo disegnato doppio: il numero resta quello giusto
          const dg = degOf(S);
          S.bridges.forEach((b, bi) => {
            if (prot.has(b.a) || prot.has(b.b)) return;
            if (b.m === 2) {
              cands.push({ kind: 'meno2', bi, keep: b.a, fix: b.b });
              cands.push({ kind: 'meno2', bi, keep: b.b, fix: b.a });
            } else if (b.m === 1) {
              if (dg[b.b] < MAXNUM) cands.push({ kind: 'piu2', bi, keep: b.a, fix: b.b });
              if (dg[b.a] < MAXNUM) cands.push({ kind: 'piu2', bi, keep: b.b, fix: b.a });
            }
          });
        }
        const { claim } = layout(S);
        const deg = degOf(S);
        neighbours(S).forEach((q) => {
          if (connected(S, q.a, q.b) || prot.has(q.a) || prot.has(q.b)) return;
          const A = S.islands[q.a], Z = S.islands[q.b];
          const len = Math.abs(Z.r - A.r) + Math.abs(Z.c - A.c);
          if (len < 2) return;
          for (let s = 1; s < len; s++) if (claim[(A.r + q.dr * s) * S.n + A.c + q.dc * s]) return;
          if (deg[q.b] < MAXNUM) cands.push({ kind: 'piu', a: q.a, b: q.b, keep: q.a, fix: q.b });
          if (deg[q.a] < MAXNUM) cands.push({ kind: 'piu', a: q.a, b: q.b, keep: q.b, fix: q.a });
        });
      }
      rng.shuffle(cands);
      for (let k = 0; k < Math.min(cands.length, LIMIT); k++) {
        const c = cands[k], T = cloneS(S);
        let touched;
        if (c.kind === 'numero') { T.islands[c.i].num = c.x; touched = [c.i]; }
        else if (c.kind === 'meno') { T.bridges[c.bi].m = 0; setNums(T, [c.fix]); touched = [c.keep, c.fix]; }
        else if (c.kind === 'meno2') { T.bridges[c.bi].m = 1; setNums(T, [c.fix]); touched = [c.keep, c.fix]; }
        else if (c.kind === 'piu2') { T.bridges[c.bi].m = 2; setNums(T, [c.fix]); touched = [c.keep, c.fix]; }
        else { T.bridges.push({ a: c.a, b: c.b, m: 1 }); setNums(T, [c.fix]); touched = [c.keep, c.fix]; }
        if (accept(S, T, 'conteggio')) return { S: T, protect: touched };
      }
      return null;
    }

    function faultIncrocio(S, rng, prot) {
      const { cell, claim } = layout(S), n = S.n, deg = degOf(S), cands = [];
      S.bridges.forEach((b, bi) => {
        if (b.m < 1 || b.m > MAXM || prot.has(b.a) || prot.has(b.b)) return;
        const A = S.islands[b.a], Z = S.islands[b.b];
        const horiz = A.r === Z.r, vert = A.c === Z.c;
        if (!horiz && !vert) return;
        const cells = [];
        if (horiz) for (let c = Math.min(A.c, Z.c) + 1; c < Math.max(A.c, Z.c); c++) cells.push([A.r, c]);
        else for (let r = Math.min(A.r, Z.r) + 1; r < Math.max(A.r, Z.r); r++) cells.push([r, A.c]);
        const [dr, dc] = horiz ? [1, 0] : [0, 1];
        cells.forEach(([r, c]) => {
          const find = (sg) => {
            let rr = r + sg * dr, cc = c + sg * dc;
            while (rr >= 0 && rr < n && cc >= 0 && cc < n) {
              if (cell[rr * n + cc] >= 0) return cell[rr * n + cc];
              if (claim[rr * n + cc]) return -1;
              rr += sg * dr; cc += sg * dc;
            }
            return -1;
          };
          const p = find(-1), q = find(1);
          if (p >= 0 && q >= 0 && !prot.has(p) && !prot.has(q) && deg[p] < MAXNUM && deg[q] < MAXNUM) cands.push({ bi, p, q });
        });
      });
      rng.shuffle(cands);
      for (let k = 0; k < Math.min(cands.length, LIMIT); k++) {
        const c = cands[k], T = cloneS(S);
        T.bridges.push({ a: Math.min(c.p, c.q), b: Math.max(c.p, c.q), m: 1 });
        setNums(T, [c.p, c.q]);
        if (accept(S, T, 'incrocio')) {
          const old = S.bridges[c.bi];
          return { S: T, protect: [c.p, c.q, old.a, old.b] };
        }
      }
      return null;
    }

    function faultExcess(S, rng, prot) {
      const deg = degOf(S), cands = [];
      S.bridges.forEach((b, bi) => {
        if (b.m !== MAXM || prot.has(b.a) || prot.has(b.b)) return;
        const A = S.islands[b.a], Z = S.islands[b.b];
        if (A.r !== Z.r && A.c !== Z.c) return;
        if (deg[b.a] < MAXNUM && deg[b.b] < MAXNUM) cands.push(bi);
      });
      rng.shuffle(cands);
      for (let k = 0; k < Math.min(cands.length, LIMIT); k++) {
        const T = cloneS(S), b = T.bridges[cands[k]];
        b.m = MAXM + 1;
        setNums(T, [b.a, b.b]);
        if (accept(S, T, EXCESS)) return { S: T, protect: [b.a, b.b] };
      }
      return null;
    }

    function faultStorto(S, rng, prot) {
      const deg = degOf(S), cands = [], I = S.islands;
      for (let x = 0; x < I.length; x++) for (let y = x + 1; y < I.length; y++) {
        if (prot.has(x) || prot.has(y) || I[x].r === I[y].r || I[x].c === I[y].c) continue;
        if (deg[x] >= MAXNUM || deg[y] >= MAXNUM) continue;
        const P = [I[x].c, I[x].r], Q = [I[y].c, I[y].r];
        if (Math.hypot(P[0] - Q[0], P[1] - Q[1]) > 4.3) continue;
        if (I.some((o, k) => k !== x && k !== y && distPointSeg([o.c, o.r], P, Q) < 0.6)) continue;       // non passa vicino ad altre isole
        cands.push([x, y]);
      }
      rng.shuffle(cands);
      for (let k = 0; k < Math.min(cands.length, LIMIT); k++) {
        const [x, y] = cands[k], T = cloneS(S);
        T.bridges.push({ a: x, b: y, m: 1 });
        setNums(T, [x, y]);
        if (accept(S, T, 'storto')) return { S: T, protect: [x, y] };
      }
      return null;
    }

    function faultGruppi(S, rng, prot) {
      const cands = [];
      S.bridges.forEach((b, bi) => { if (b.m >= 1 && b.m <= MAXM && !prot.has(b.a) && !prot.has(b.b)) cands.push(bi); });
      rng.shuffle(cands);
      for (let k = 0; k < Math.min(cands.length, LIMIT); k++) {
        const T = cloneS(S), b = T.bridges[cands[k]];
        b.m = 0;
        setNums(T, [b.a, b.b]);
        const ev = evaluate(T);
        if (ev.comps !== 2) continue;
        const sizes = [0, 0];
        ev.groups.forEach((g) => { sizes[g]++; });
        if (sizes[1] < 2) continue;                       // ogni gruppo deve avere almeno 2 isole
        if (accept(S, T, 'gruppi')) return { S: T, protect: [b.a, b.b] };
      }
      return null;
    }

    function applyKind(kind, S, rng, prot) {
      switch (kind) {
        case 'conteggio2': return faultConteggio(S, rng, prot, 2);
        case 'conteggio':  return faultConteggio(S, rng, prot, 1);
        case 'incrocio':   return faultIncrocio(S, rng, prot);
        case 'storto':     return faultStorto(S, rng, prot);
        case 'gruppi':     return faultGruppi(S, rng, prot);
        default: return kind === EXCESS ? faultExcess(S, rng, prot) : null;
      }
    }

    /* Quali tipi di errore usare: prima tutti diversi, poi (se servono) si ripetono. «gruppi» al massimo una volta. */
    function pickKinds(rng, pool, count) {
      const out = [];
      let bag = [];
      while (out.length < count) {
        if (!bag.length) bag = rng.shuffle(pool.filter((k) => !(k === 'gruppi' && out.includes('gruppi'))));
        out.push(bag.shift());
      }
      // «gruppi» per primo: dopo averlo inserito gli altri errori non devono ricollegare le isole
      out.sort((x, y) => (y === 'gruppi') - (x === 'gruppi'));
      return out;
    }

    /* Ordina le isole in ordine di lettura, toglie i ponti rimossi e ordina i ponti. */
    function finalize(S) {
      const order = S.islands.map((_, i) => i).sort((x, y) => (S.islands[x].r - S.islands[y].r) || (S.islands[x].c - S.islands[y].c));
      const map = {};
      order.forEach((old, nw) => { map[old] = nw; });
      const islands = order.map((old) => ({ r: S.islands[old].r, c: S.islands[old].c, num: S.islands[old].num }));
      const bridges = S.bridges.filter((b) => b.m > 0).map((b) => {
        const a = map[b.a], z = map[b.b];
        return { a: Math.min(a, z), b: Math.max(a, z), m: b.m };
      }).sort((x, y) => (x.a - y.a) || (x.b - y.b));
      return { n: S.n, islands, bridges };
    }

    /* generate(levelId, stepIndex, seed, wantValid) → schema.
       wantValid = true: schema già corretto (nessun errore). Stesso seed = stesso schema. */
    function generate(levelId, stepIndex, seed, wantValid) {
      const L = LEVELS[levelId] || LEVELS[LEVEL_ORDER[0]];
      const stepNo = Math.max(0, Math.min(stepIndex | 0, L.steps.length - 1));
      const st = L.steps[stepNo];
      seed = (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) >>> 0;

      for (let attempt = 0; attempt < 80; attempt++) {
        const rng = makeRng((seed + Math.imul(attempt + 1, 0x9E3779B1)) >>> 0);
        let S = buildBase(rng, st.n, st.k, st.extra, st.double || 0);
        if (!S || evaluate(S).problems.length) continue;
        const kinds = wantValid ? [] : pickKinds(rng, st.kinds, L.errors);
        const prot = new Set();
        let failed = false;
        for (const kind of kinds) {
          const r = applyKind(kind, S, rng, prot);
          if (!r) { failed = true; break; }
          S = r.S;
          r.protect.forEach((i) => prot.add(i));
        }
        if (failed) continue;
        const out = finalize(S);
        const puzzle = { v: 1, level: levelId, step: stepNo, seed, n: out.n, faults: kinds, islands: out.islands, bridges: out.bridges };
        const ev = evaluate(puzzle);
        if (ev.problems.length !== kinds.length) continue;
        const expected = kinds.map((k) => PROBLEM_OF_KIND[k]).sort().join();
        if (ev.problems.map((x) => x.type).sort().join() !== expected) continue;
        return puzzle;
      }
      throw new Error('Hashi: impossibile generare lo schema (' + levelId + ', passo ' + stepNo + ', seed ' + seed + ')');
    }

    /* Solo lo schema corretto (senza errori), nell'ordine di lettura: lo usa l'«apertura» (hashi-apertura.js).
       Stesso seed = stesso schema; null se con quel seed le isole non ci stanno. */
    function base(n, k, extra, double, seed) {
      const S = buildBase(makeRng(seed >>> 0), n, k, extra, double || 0);
      return S && finalize(S);
    }

    return {
      base,
      LEVELS, LEVEL_ORDER, PROBLEM_OF_KIND, mulberry32, generate, evaluate, check, hint, pick, zoneText, setNames,
      maxBridges: MAXM
    };
  }

  return { create: create, mulberry32: mulberry32, zoneText: zoneText };
});
