/* =========================================================
   Logica Lab – motore dell'«apertura» Hashi (nessuna dipendenza dal DOM).
   Si parte dallo schema vuoto, si tracciano solo i ponti già certi e ci si ferma.

   PONTE CERTO (prima versione): si deduce guardando UNA sola isola e le sue vicine.
     certi verso una direzione = numero dell'isola − massimo che possono ricevere le altre direzioni
     (per ciascuna, il minore tra il massimo di ponti e il numero della vicina).
   Se i due capi di un collegamento danno valori diversi vale il più alto.
   I certi si calcolano SEMPRE con la regola, mai copiando la soluzione.

   CARICO della prova (metaprogetto: didattica/carico-ed-esercizi.md):
     volume         ponti certi in tutto (un ponte doppio conta 2)
     coordinazione  l'isola più le vicine «1» che bisogna notare per concludere
     spunti         mosse possibili subito: con catena 1 coincidono con il volume
     isole          (dato di questa app) isole da cui si può partire
     catena         sempre 1

   TIPI di deduzione (quanto è nascosta): 1 piena · 2 quasi piena · 3 piena grazie alle vicine «1» ·
     4 certa solo in parte. Il GRADO decide i tipi ammessi e richiesti; il PASSO il lato dello schema.

   Si generano solo schemi con UNA soluzione: così «non ancora certo» e «da rivedere» sono ben distinti.

   Schema:  { v, level, step, seed, n, islands:[{r,c,num}], edges:[{a,b}], solution:[m], certain:[m], carico }
   edges = tutte le coppie di isole vicine (le prime che si incontrano in riga o in colonna).
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./hashi.js'), require('./coords.js'));
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.hashiApertura = factory(root.LogicaLab.hashi, root.LogicaLab.coords); }
})(typeof self !== 'undefined' ? self : this, function (core, COORDS) {
  'use strict';

  function create(cfg) {
    const MAXM = cfg.maxBridges || 2;
    const LEVELS = cfg.levels, LEVEL_ORDER = cfg.levelOrder;
    const engine = core.create({ maxBridges: MAXM, levelOrder: LEVEL_ORDER, levels: LEVELS });

    let NAMES = null;
    const setNames = (nm) => { NAMES = nm; };
    const cellText = (i) => (NAMES || COORDS.names('none', 9)).cellText(i.r, i.c);
    /* Un'isola in parole brevi: «il 4 in B1» (l'1, l'8). */
    const isola = (p, i) => {
      const s = p.islands[i];
      return (s.num === 1 || s.num === 8 ? 'l\'' : 'il ') + s.num + ' in ' + cellText(s);
    };
    const ponti = (m) => m === 1 ? '1 ponte' : m + ' ponti';

    /* ---------- Geometria ---------- */
    function edgesOf(n, islands) {
      const at = {};
      islands.forEach((s, i) => { at[s.r * n + s.c] = i; });
      const out = [];
      islands.forEach((s, i) => {
        [[0, 1], [1, 0]].forEach(([dr, dc]) => {
          for (let r = s.r + dr, c = s.c + dc; r < n && c < n; r += dr, c += dc) {
            if (at[r * n + c] !== undefined) { out.push({ a: i, b: at[r * n + c] }); break; }
          }
        });
      });
      return out;
    }

    /* crosses(p)[e] = collegamenti che incrociano il collegamento e */
    function crosses(p) {
      const I = p.islands;
      const seg = p.edges.map((e) => {
        const A = I[e.a], Z = I[e.b];
        return A.r === Z.r ? { h: true, at: A.r, from: A.c, to: Z.c } : { h: false, at: A.c, from: A.r, to: Z.r };
      });
      return seg.map((s) => seg.map((t, j) =>
        (s.h !== t.h && t.at > s.from && t.at < s.to && s.at > t.from && s.at < t.to) ? j : -1).filter((j) => j >= 0));
    }

    function linksOf(p) {
      const links = p.islands.map(() => []);
      p.edges.forEach((e, k) => { links[e.a].push({ e: k, j: e.b }); links[e.b].push({ e: k, j: e.a }); });
      return links;
    }

    /* ---------- La regola ---------- */
    function typeOf(num, caps) {
      const d = caps.length;
      if (d === 1 || num === MAXM * d) return 1;
      const sum = caps.reduce((s, x) => s + x, 0);
      if (num === MAXM * d - 1 && sum === MAXM * d) return 2;
      return num === sum ? 3 : 4;
    }

    /* analyse(p) → { certain:[m per collegamento], why:[ {i, type, coord} | null per collegamento ] }
       why = l'isola da cui la deduzione è più facile (quella che dà il valore più alto).
       solo (facoltativo) = guarda soltanto l'isola con quel numero (serve ai test). */
    function analyse(p, solo) {
      const links = linksOf(p);
      const certain = p.edges.map(() => 0), why = p.edges.map(() => null);
      p.islands.forEach((isl, i) => {
        if (solo !== undefined && i !== solo) return;
        const caps = links[i].map((l) => Math.min(MAXM, p.islands[l.j].num));
        const sum = caps.reduce((s, x) => s + x, 0);
        const type = typeOf(isl.num, caps);
        links[i].forEach((l, k) => {
          const m = isl.num - (sum - caps[k]);
          if (m <= 0) return;
          const lb0 = isl.num - MAXM * (caps.length - 1);           // senza leggere nessuna vicina
          const coord = type <= 2 ? 1 : 1 + Math.max(0, m - Math.max(0, lb0));
          const w = { i: i, type: type, coord: coord };
          const old = why[l.e];
          if (m > certain[l.e] || (m === certain[l.e] && (type < old.type || (type === old.type && coord < old.coord)))) {
            certain[l.e] = m; why[l.e] = w;
          }
        });
      });
      return { certain, why };
    }

    function caricoOf(an) {
      const volume = an.certain.reduce((s, x) => s + x, 0);
      const used = an.why.filter(Boolean);
      return {
        volume: volume, spunti: volume, catena: 1,
        coordinazione: used.reduce((s, w) => Math.max(s, w.coord), 0),
        isole: new Set(used.map((w) => w.i)).size
      };
    }

    /* ---------- Risolutore: quante soluzioni (fino a `limit`)? ---------- */
    function solve(p, limit) {
      const links = linksOf(p), X = crosses(p), found = [];
      let budget = 20000;

      function propagate(lo, hi) {
        let changed = true;
        while (changed) {
          changed = false;
          for (let i = 0; i < p.islands.length; i++) {
            const num = p.islands[i].num;
            let sl = 0, sh = 0;
            for (const l of links[i]) { sl += lo[l.e]; sh += hi[l.e]; }
            if (sl > num || sh < num) return false;
            for (const l of links[i]) {
              const min = num - (sh - hi[l.e]), max = num - (sl - lo[l.e]);
              if (min > lo[l.e]) { sh += 0; sl += min - lo[l.e]; lo[l.e] = min; changed = true; }
              if (max < hi[l.e]) { sh -= hi[l.e] - max; hi[l.e] = max; changed = true; }
              if (lo[l.e] > hi[l.e]) return false;
            }
          }
          for (let e = 0; e < p.edges.length; e++) {
            if (!lo[e]) continue;
            for (const f of X[e]) {
              if (lo[f]) return false;
              if (hi[f]) { hi[f] = 0; changed = true; }
            }
          }
        }
        return true;
      }
      function connected(hi) {
        const seen = new Set([0]), stack = [0];
        while (stack.length) {
          const i = stack.pop();
          for (const l of links[i]) if (hi[l.e] > 0 && !seen.has(l.j)) { seen.add(l.j); stack.push(l.j); }
        }
        return seen.size === p.islands.length;
      }
      (function search(lo, hi) {
        if (found.length >= limit || budget-- <= 0) return;
        if (!propagate(lo, hi) || !connected(hi)) return;
        let e = -1;
        for (let k = 0; k < lo.length; k++) if (lo[k] < hi[k] && (e < 0 || hi[k] - lo[k] < hi[e] - lo[e])) e = k;
        if (e < 0) { found.push(lo); return; }
        for (let v = lo[e]; v <= hi[e]; v++) {
          const a = lo.slice(), b = hi.slice();
          a[e] = b[e] = v;
          search(a, b);
        }
      })(p.edges.map(() => 0), p.edges.map(() => MAXM));
      found.complete = budget > 0;
      return found;
    }

    /* ---------- Generazione ---------- */
    function fits(st, an) {
      const count = [0, 0, 0, 0, 0];
      an.why.forEach((w) => { if (w) count[w.type]++; });
      const volume = an.certain.reduce((s, x) => s + x, 0);
      if (volume < st.volume[0] || volume > st.volume[1]) return false;
      for (let t = 1; t <= 4; t++) {
        const min = (st.need || {})[t] || 0, max = st.types.indexOf(t) < 0 ? 0 : ((st.max || {})[t] === undefined ? Infinity : st.max[t]);
        if (count[t] < min || count[t] > max) return false;
      }
      return true;
    }

    function generate(levelId, stepIndex, seed) {
      const id = LEVELS[levelId] ? levelId : LEVEL_ORDER[0], L = LEVELS[id];
      const stepNo = Math.max(0, Math.min(stepIndex | 0, L.steps.length - 1));
      const st = L.steps[stepNo];
      seed = (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) >>> 0;
      for (let attempt = 0; attempt < 20000; attempt++) {
        const S = engine.base(st.n, st.k, st.extra, st.double, (seed + Math.imul(attempt + 1, 0x9E3779B1)) >>> 0);
        if (!S) continue;
        const p = { v: 1, level: id, step: stepNo, seed: seed, n: S.n, islands: S.islands, edges: edgesOf(S.n, S.islands) };
        const an = analyse(p);
        if (!fits(st, an)) continue;
        const sols = solve(p, 2);
        if (!sols.complete || sols.length !== 1) continue;
        p.solution = sols[0];
        p.certain = an.certain;
        p.carico = caricoOf(an);
        return p;
      }
      throw new Error('Hashi apertura: impossibile generare lo schema (' + id + ', passo ' + stepNo + ', seed ' + seed + ')');
    }

    /* ---------- Controllo di ciò che è stato tracciato ---------- */
    /* drawn = [m per collegamento]. wrong = non sta nella soluzione; early = sta nella soluzione ma la regola
       non lo deduce ancora; missing = certo e non (ancora del tutto) tracciato. */
    function check(p, drawn) {
      const certain = analyse(p).certain;
      const wrong = [], early = [], missing = [];
      p.edges.forEach((e, k) => {
        const d = drawn[k] || 0;
        if (d > p.solution[k]) wrong.push(k);
        else if (d > certain[k]) early.push(k);
        if (d < certain[k]) missing.push(k);
      });
      return { wrong, early, missing, solved: !wrong.length && !early.length && !missing.length };
    }

    function between(p, k) { return 'tra ' + isola(p, p.edges[k].a) + ' e ' + isola(p, p.edges[k].b); }

    /* La spiegazione di una deduzione, a partire dall'isola i. */
    function explain(p, i) {
      const an = analyse(p), links = linksOf(p)[i], isl = p.islands[i];
      const caps = links.map((l) => Math.min(MAXM, p.islands[l.j].num));
      const sum = caps.reduce((s, x) => s + x, 0);
      const me = isola(p, i), head = me.charAt(0).toUpperCase() + me.slice(1);
      if (links.length === 1) return head + ' ha una sola vicina: tutti i suoi ponti vanno verso ' + isola(p, links[0].j) + '.';
      const parts = links.map((l, k) => {
        const m = isl.num - (sum - caps[k]);
        return m > 0 ? '<li>verso ' + cellText(p.islands[l.j]) + ': le altre direzioni danno al massimo ' +
          (sum - caps[k]) + ((sum - caps[k]) === 1 ? ' ponte' : ' ponti') + ', quindi qui almeno ' + m + '.</li>' : '';
      }).join('');
      return head + ':<ul>' + parts + '</ul>';
    }

    /* Le isole da cui si deducono i collegamenti indicati (tutti quelli certi se non si indica nulla). */
    function sources(p, keys) {
      const why = analyse(p).why;
      const list = keys || why.map((w, k) => (w ? k : -1)).filter((k) => k >= 0);
      return [...new Set(list.map((k) => why[k].i))].sort((a, b) => a - b);
    }

    /* Per l'evidenziazione finale: le isole toccate dai ponti certi, e tra queste quelle da cui, guardando
       solo loro e le vicine, si deduce almeno un ponte (tutte, non solo la più facile per ogni ponte). */
    function highlights(p) {
      const certain = analyse(p).certain, touched = new Set();
      p.edges.forEach((e, k) => { if (certain[k]) { touched.add(e.a); touched.add(e.b); } });
      const all = [...touched].sort((a, b) => a - b);
      return { touched: all, starters: all.filter((i) => analyse(p, i).certain.some(Boolean)) };
    }

    /* Tre aiuti sempre più espliciti. Un ponte di troppo viene prima di quelli mancanti.
       → { id, text, island, edge } */
    function hint(p, drawn, level) {
      const ck = check(p, drawn);
      const bad = ck.wrong.length ? ck.wrong : ck.early;
      if (bad.length) {
        const k = bad[0];
        const texts = [
          'Aiuto 1: prima di aggiungere altro, ricontrolla i ponti che hai già tracciato.',
          'Aiuto 2: per ogni ponte chiediti: se le altre direzioni ricevessero il massimo, questo servirebbe ancora?',
          'Aiuto 3: guarda il ponte cerchiato in arancione, ' + between(p, k) + '. ' +
            (ck.wrong.length ? 'Ne hai tracciati più di quanti ce ne possono essere.' : 'Guardando una sola isola e le sue vicine, per ora non si deduce.')
        ];
        return { id: 'bad:' + k, text: texts[level - 1], island: null, edge: level === 3 ? k : null };
      }
      if (ck.missing.length) {
        const i = sources(p, [ck.missing[0]])[0], s = p.islands[i];
        const texts = [
          'Aiuto 1: prova a guardare con attenzione ' + core.zoneText(p.n, s.c + 0.5, s.r + 0.5) + '.',
          'Aiuto 2: scegli un\'isola e immagina che le altre direzioni ricevano il massimo possibile: quanti ponti restano per questa?',
          'Aiuto 3: guarda l\'isola cerchiata. ' + explain(p, i)
        ];
        return { id: 'miss:' + i, text: texts[level - 1], island: level === 3 ? i : null, edge: null };
      }
      return { id: 'done', text: 'Quello che hai tracciato basta: premi «Controlla lo schema».', island: null, edge: null };
    }

    /* Che cosa si tocca? (x, y) in unità di cella. Prima l'isola, poi il collegamento più vicino (tra due che si
       incrociano vince quello già tracciato), infine un'isola toccata un po' fuori centro. → 'i3', 'b5' o null. */
    function pick(p, drawn, x, y) {
      let bi = -1, bd = Infinity;
      p.islands.forEach((s, i) => { const d = Math.hypot(x - s.c - 0.5, y - s.r - 0.5); if (d < bd) { bd = d; bi = i; } });
      if (bd <= 0.45) return 'i' + bi;
      let be = -1, best = Infinity;
      p.edges.forEach((e, k) => {
        const A = p.islands[e.a], Z = p.islands[e.b];
        const px = Math.max(A.c + 0.5, Math.min(Z.c + 0.5, x)), py = Math.max(A.r + 0.5, Math.min(Z.r + 0.5, y));
        const d = Math.hypot(x - px, y - py);
        if (d > 0.5) return;
        const score = d - (drawn[k] ? 1 : 0);
        if (score < best) { best = score; be = k; }
      });
      if (be >= 0) return 'b' + be;
      return bd <= 0.62 ? 'i' + bi : null;
    }

    return { LEVELS, LEVEL_ORDER, maxBridges: MAXM, edgesOf, crosses, analyse, caricoOf, solve, generate, check, hint, explain,
             sources, highlights, between, pick, setNames };
  }

  return { create: create };
});
