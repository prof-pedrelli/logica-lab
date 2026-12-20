/* Logica Lab – percorso a tessere: la sessione vista come una fila di tappe.
   - La logica (build, frase) sta in tiles-core.js, che va caricato prima.
   - mount(): disegna la fascia di tessere e si aggiorna da sola quando la sessione cambia
     (evento «logicalab:session»). Nessun codice nelle singole app.
     Schermo largo: fascia verticale a sinistra dello schema (colonna in più di .play-layout--3).
     Schermo stretto (≤ 860 px) o pagina senza .play-layout: striscia orizzontale sopra lo schema.
     Toccando una tessera, la sua descrizione compare in una riga piccola in cima alla colonna dello schema.
   Stati (si riconoscono dalla forma e dal segno, non solo dal colore):
     risolto   = piena con ✓          aiutato   = risolto con un aiuto: tenue con •
     esaminato = esaminato, non risolto: tenue con •   corso = la tappa di adesso: bordo spesso
     fare      = ancora da fare: tratteggiata          piu   = tessera «+» (sessione libera: la fila continua)
   Non c'è percentuale e non c'è rosso: la fila mostra il lavoro fatto e quello che resta. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.tiles = (function () {
  const core = LogicaLab.tilesCore;
  const build = core.build, frase = core.frase;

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
  function render(root, caption, layout) {
    const sum = LogicaLab.session && LogicaLab.session.summary();
    if (!sum) { root.hidden = true; root.textContent = ''; caption.hidden = true; caption.textContent = ''; if (layout) layout.classList.remove('play-layout--tiles'); return; }
    root.hidden = false;
    caption.hidden = false;
    if (layout) layout.classList.add('play-layout--tiles');
    const r = build(sum, { defaultCount: Number(root.getAttribute('data-default-count')) || 0 });
    root.textContent = '';
    root.setAttribute('aria-label', 'Percorso della sessione: ' + frase(r));
    const g = LogicaLab.session.goalStatus(sum);
    const head = el('div', 'tiles__head');
    head.appendChild(el('strong', 'tiles__title', sum.title || 'La tua sessione'));
    head.appendChild(el('small', 'tiles__goal', g.text || 'Allenamento libero'));
    root.appendChild(head);
    const list = el('ol', 'tiles__list');
    caption.textContent = '';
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
    root.appendChild(list);
    /* Fascia lunga: resta nell'altezza dello schermo e scorre da sola fino alla tappa in corso */
    const cur = list.querySelector('.tile--corso');
    if (cur && list.scrollHeight > list.clientHeight) {
      list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2);
    }
  }

  function mount() {
    const col = document.querySelector('.game-col');
    if (!col || document.querySelector('.tiles')) return;
    const layout = col.closest('.play-layout');
    const root = el('nav', 'tiles');
    const caption = el('p', 'tiles__caption');
    caption.setAttribute('aria-live', 'polite');
    root.hidden = true;
    caption.hidden = true;
    col.insertBefore(caption, col.firstChild);
    if (layout) layout.insertBefore(root, col);       /* colonna a sinistra (o striscia sopra, su schermi stretti) */
    else col.insertBefore(root, col.firstChild);
    const redraw = function () { render(root, caption, layout); };
    document.addEventListener('logicalab:session', redraw);
    redraw();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  }

  return { build: build, frase: frase, mount: mount };
})();
