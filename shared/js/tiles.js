/* Logica Lab – percorso a tessere: la sessione vista come una fila di tappe.
   - build(sum, opts): LOGICA PURA. Dal riepilogo della sessione (session.summary()) calcola le tessere e il loro stato.
   - mount(): disegna la striscia sopra lo schema (in .game-col) e si aggiorna da sola quando la sessione cambia
     (evento «logicalab:session»). Nessun codice nelle singole app.
   Stati (si riconoscono dalla forma e dal segno, non solo dal colore):
     risolto   = piena con ✓          aiutato   = risolto con un aiuto: tenue con •
     esaminato = esaminato, non risolto: tenue con •   corso = la tappa di adesso: bordo spesso
     fare      = ancora da fare: tratteggiata          piu   = tessera «+» (sessione libera: la fila continua)
   Non c'è percentuale e non c'è rosso: la fila mostra il lavoro fatto e quello che resta. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.tiles = (function () {
  const AHEAD = 3;          // tessere «da fare» davanti, quando l'obiettivo è a minuti
  const MAX = 40;           // tessere mostrate al massimo (le più vecchie si riassumono)

  function kindOf(e) { return !e.solved ? 'esaminato' : (e.helped ? 'aiutato' : 'risolto'); }

  /* sum: { goal, path:[{solved,helped,level,fascia,app,appTitle}] }. opts: { defaultCount } (app con fila fissa, es. 20). */
  function build(sum, opts) {
    opts = opts || {};
    const path = (sum && sum.path) || [];
    const goal = (sum && sum.goal) || { type: 'libera', n: 0 };
    const done = path.length;
    const tiles = path.map(function (e, i) {
      return { n: i + 1, kind: kindOf(e), level: e.level, fascia: e.fascia || '', app: e.app || '', appTitle: e.appTitle || '' };
    });
    let plus = false;
    const total = goal.type === 'schemi' && goal.n > 0 ? goal.n
      : (goal.type === 'libera' || !goal.n) && opts.defaultCount > 0 ? opts.defaultCount : 0;
    if (total > 0) {
      for (let i = done + 1; i <= Math.max(total, done + 1); i++) tiles.push({ n: i, kind: i === done + 1 ? 'corso' : 'fare' });
    } else if (goal.type === 'minuti' && goal.n > 0) {
      tiles.push({ n: done + 1, kind: 'corso' });
      for (let k = 1; k <= AHEAD; k++) tiles.push({ n: done + 1 + k, kind: 'fare' });
    } else {
      tiles.push({ n: done + 1, kind: 'corso' });
      plus = true;
    }
    const hidden = Math.max(0, tiles.length - MAX);
    const shown = hidden ? tiles.slice(hidden) : tiles;
    return { tiles: shown, hidden: hidden, plus: plus, done: done, total: total || 0 };
  }

  /* Frase per chi usa un lettore di schermo (e come titolo della striscia). */
  function frase(r) {
    const d = r.done;
    const base = d + (d === 1 ? ' schema fatto' : ' schemi fatti');
    return r.total > 0 ? base + ' su ' + r.total : base;
  }

  function nomeFascia(id) {
    const f = LogicaLab.levels && LogicaLab.levels.fascia && LogicaLab.levels.fascia(id);
    return f ? f.nome : '';
  }
  function etichetta(t) {
    const stato = { risolto: 'risolto', aiutato: 'risolto con un aiuto', esaminato: 'esaminato', corso: 'in corso', fare: 'da fare' }[t.kind] || '';
    const parti = ['Schema ' + t.n];
    const f = nomeFascia(t.fascia);
    if (f) parti.push(f);
    if (t.appTitle) parti.push(t.appTitle.replace(/:.*$/, ''));
    return parti.join(' · ') + ' · ' + stato;
  }
  const SEGNO = { risolto: '✓', aiutato: '•', esaminato: '•' };

  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

  /* ---------- Disegno ---------- */
  function render(root) {
    const sum = LogicaLab.session && LogicaLab.session.summary();
    if (!sum) { root.hidden = true; root.textContent = ''; return; }
    root.hidden = false;
    const r = build(sum, { defaultCount: Number(root.getAttribute('data-default-count')) || 0 });
    root.textContent = '';
    root.setAttribute('aria-label', 'Percorso della sessione: ' + frase(r));
    const list = el('ol', 'tiles__list');
    const caption = el('p', 'tiles__caption');
    caption.setAttribute('aria-live', 'polite');
    if (r.hidden) list.appendChild(el('li', 'tiles__more', '…'));
    r.tiles.forEach(function (t) {
      const li = el('li', 'tile tile--' + t.kind);
      const label = etichetta(t);
      const inner = SEGNO[t.kind] ? SEGNO[t.kind] : String(t.n);
      if (SEGNO[t.kind]) {
        const b = el('button', 'tile__btn', inner);
        b.type = 'button';
        b.setAttribute('aria-label', label);
        b.addEventListener('click', function () { caption.textContent = label; });
        li.appendChild(b);
      } else {
        li.appendChild(el('span', 'tile__txt', inner));
        li.setAttribute('aria-label', label);
        if (t.kind === 'corso') li.setAttribute('aria-current', 'step');
      }
      list.appendChild(li);
    });
    if (r.plus) {
      const li = el('li', 'tile tile--piu');
      li.appendChild(el('span', 'tile__txt', '+'));
      li.setAttribute('aria-label', 'La fila continua finché vuoi');
      list.appendChild(li);
    }
    root.append(list, caption);
  }

  function mount() {
    const col = document.querySelector('.game-col');
    if (!col || col.querySelector('.tiles')) return;
    const root = el('nav', 'tiles');
    root.hidden = true;
    col.insertBefore(root, col.firstChild);
    const redraw = function () { render(root); };
    document.addEventListener('logicalab:session', redraw);
    redraw();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  }

  return { build: build, frase: frase, mount: mount };
})();
