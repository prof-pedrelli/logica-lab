/* Logica Lab – percorso a tessere: la sessione vista come una fila di tappe.
   - La logica (build, frase) sta in tiles-core.js, che va caricato prima.
   - mount(): disegna la scheda della sessione e vi porta la riga «Sessione» (.ses-details) (sempre presente; senza sessione invita a iniziarne una) e si aggiorna da sola quando la sessione cambia
     (evento «logicalab:session»). Nessun codice nelle singole app.
     Schermo largo: scheda a sinistra dello schema (colonna in più di .play-layout--3), tessere in griglia.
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
  function render(root, caption) {
    const sum = LogicaLab.session && LogicaLab.session.summary();
    root.hidden = false;
    const slot = root.querySelector('.tiles__slot');        /* la sessione (riga di riepilogo) non si ridisegna: resta dov'è */
    Array.prototype.slice.call(root.children).forEach(function (c) { if (c !== slot) root.removeChild(c); });
    caption.textContent = '';
    if (!sum) {                                   /* la scheda c'è sempre: senza sessione invita a iniziarne una */
      caption.hidden = true;
      root.setAttribute('aria-label', 'Sessione di allenamento: nessuna sessione in corso');
      const head = el('div', 'tiles__head tiles__head--vuota');
      head.appendChild(el('strong', 'tiles__title', 'Nessuna sessione'));
      head.appendChild(el('small', 'tiles__goal', 'Inizia una sessione per tenere traccia dei tuoi schemi.'));
      const b = el('button', 'btn tiles__start', 'Inizia una sessione');
      b.type = 'button';
      b.addEventListener('click', function () { if (LogicaLab.sessionUI && LogicaLab.sessionUI.startDialog) LogicaLab.sessionUI.startDialog(); });
      root.insertBefore(head, slot);
      root.insertBefore(b, slot);
      return;
    }
    caption.hidden = false;
    const r = build(sum, { defaultCount: Number(root.getAttribute('data-default-count')) || 0 });
    root.setAttribute('aria-label', 'Percorso della sessione: ' + frase(r));
    const g = LogicaLab.session.goalStatus(sum);
    const head = el('div', 'tiles__head');
    head.appendChild(el('strong', 'tiles__title', sum.name || 'La tua sessione'));
    if (sum.title) head.appendChild(el('small', 'tiles__goal', sum.title));
    head.appendChild(el('small', 'tiles__goal', g.text || 'Allenamento libero'));
    const intento = LogicaLab.sessionText && LogicaLab.sessionText.intentLine(sum.intent, sum.who && sum.who.pair);
    if (intento) head.appendChild(el('small', 'tiles__goal', intento));
    root.insertBefore(head, slot);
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
    caption.hidden = true;
    col.insertBefore(caption, col.firstChild);
    if (layout) layout.classList.add('play-layout--tiles');
    if (layout) layout.insertBefore(root, col);       /* colonna a sinistra (o striscia sopra, su schermi stretti) */
    else col.insertBefore(root, col.firstChild);
    /* La sessione (riga di riepilogo che si apre sui dettagli: nome, titolo, obiettivo, resoconto, altre sessioni)
       sta in questa scheda, sotto l'intestazione. Su schermi stretti (≤ 860 px, una colonna) torna in fondo al pannello
       delle azioni, come prima, per non spingere in basso lo schema. */
    const slot = el('div', 'tiles__slot');
    root.appendChild(slot);
    const det = document.querySelector('.side-panel .ses-details');
    const panel = det ? det.parentNode : null;
    if (det && panel) {
      const stretto = window.matchMedia('(max-width: 860px)');
      const sposta = function () { if (stretto.matches) panel.appendChild(det); else slot.appendChild(det); };
      if (stretto.addEventListener) stretto.addEventListener('change', sposta); else stretto.addListener(sposta);
      sposta();
    }
    const redraw = function () { render(root, caption); };
    document.addEventListener('logicalab:session', redraw);
    redraw();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  }

  return { build: build, frase: frase, mount: mount };
})();
