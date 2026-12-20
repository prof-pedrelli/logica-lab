/* =========================================================
   Logica Lab – parti comuni dell'interfaccia delle app Sudoku (disegno della griglia, tastiera, aiuti di lettura).
   Gli stili stanno in shared/css/sudoku.css; il motore (regole, generazione) in shared/js/sudoku.js.

   Uso, nel app.js di ogni app Sudoku:
       LogicaLab.settings.registerLocal(APP_ID, [ LogicaLab.coords.field, LogicaLab.sudokuUI.aidField, ... ]);
       const cells = LogicaLab.sudokuUI.render(boardEl, { geo, digits, names, appId });
       LogicaLab.sudokuUI.mountKeys(boardEl, geo.n, key => ...);      // una volta sola

   Ogni cella è un <button class="cell"> con data-key="r,c" (r e c da 0) e data-i (indice r*n+c).
   Classi utili: .odd / .even e .d1 … .d9 (aiuto di lettura), .b-top/.b-right/.b-bottom/.b-left (bordi dei riquadri).
   ========================================================= */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.sudokuUI = (function () {
  'use strict';

  /* Aiuto per riconoscere i numeri a colpo d'occhio: impostazione locale, uguale in tutte le app Sudoku.
     I colori sono quelli delle regioni (themes.css: --r0 … --r7); il numero resta sempre scritto. */
  const aidField = {
    id: 'aiuto', label: 'Aiuto per riconoscere i numeri', type: 'select', default: 'nessuno',
    options: [
      ['nessuno', 'Nessuno'],
      ['parita', 'Pari e dispari: due tinte diverse'],
      ['cifre', 'Un colore per ogni numero']
    ],
    help: 'Aggiunge una tinta alle celle, così i numeri uguali si vedono subito anche da lontano. Il numero resta sempre scritto.'
  };

  /* Dopo aver trovato un errore, si sceglie anche il numero giusto (solo per le app «trova gli errori»). */
  const fixField = {
    id: 'correzione', label: 'Dopo aver trovato un errore, scegli anche il numero giusto', type: 'checkbox', default: false,
    help: 'Quando hai segnato tutte le celle sbagliate, per ognuna ti viene chiesto quale numero ci va davvero.'
  };

  /* Disegna la griglia (n × n celle) dentro boardEl e restituisce l'elenco delle celle in ordine di lettura.
     opts: { geo, digits, names (LogicaLab.coords.names), appId, tail (testo da aggiungere all'etichetta, per indice),
             static (true: celle non interattive, <div class="cell"> senza ruolo né tabindex; serve alle app in cui si
                     agisce su altri elementi, come il «Puzzle delle regioni») }
     Un numero 0 è una cella vuota (classe .empty, nessuna cifra). */
  function render(boardEl, opts) {
    const geo = opts.geo, n = geo.n, digits = opts.digits, names = opts.names, fixed = !!opts.static;
    boardEl.style.setProperty('--n', n);
    if (!fixed) boardEl.setAttribute('role', 'grid');
    boardEl.dataset.aiuto = (opts.appId && LogicaLab.settings.getLocal(opts.appId, 'aiuto')) || 'nessuno';
    boardEl.innerHTML = '';
    const cells = [];
    for (let i = 0; i < geo.N; i++) {
      const r = geo.rowOf[i], c = geo.colOf[i], d = digits[i];
      const btn = document.createElement(fixed ? 'div' : 'button');
      if (!fixed) btn.type = 'button';
      btn.className = 'cell ' + (d ? (d % 2 ? 'odd' : 'even') + ' d' + d : 'empty');
      btn.dataset.key = r + ',' + c;
      btn.dataset.i = i;
      if (!fixed) btn.setAttribute('role', 'gridcell');
      btn.setAttribute('aria-label', names.cellLabel(r, c) + (d ? ', numero ' + d : ', vuota') + (opts.tail ? opts.tail(i) : ''));
      // bordi spessi tra un riquadro e l'altro
      if (r === 0 || geo.boxOf[i - n] !== geo.boxOf[i]) btn.classList.add('b-top');
      if (c === n - 1 || geo.boxOf[i + 1] !== geo.boxOf[i]) btn.classList.add('b-right');
      if (r === n - 1 || geo.boxOf[i + n] !== geo.boxOf[i]) btn.classList.add('b-bottom');
      if (c === 0 || geo.boxOf[i - 1] !== geo.boxOf[i]) btn.classList.add('b-left');
      const dg = document.createElement('span');
      dg.className = 'dg';
      dg.textContent = d || '';
      dg.setAttribute('aria-hidden', 'true');
      btn.appendChild(dg);
      if (fixed) btn.setAttribute('aria-hidden', 'true');
      else btn.tabIndex = i === 0 ? 0 : -1;      // un solo punto di sosta per Tab; poi si naviga con le frecce
      boardEl.appendChild(btn);
      cells.push(btn);
    }
    LogicaLab.coords.mount(boardEl, n, opts.appId ? LogicaLab.coords.styleOf(opts.appId) : 'none');
    return cells;
  }

  /* Cambia il numero scritto in una cella (per esempio dopo la correzione). */
  function setDigit(cell, d, label) {
    cell.querySelector('.dg').textContent = d;
    cell.className = cell.className.replace(/\bd\d\b/g, 'd' + d).replace(/\b(odd|even)\b/, d % 2 ? 'odd' : 'even');
    if (label) cell.setAttribute('aria-label', label);
  }

  /* Tastiera: un solo punto di sosta nella griglia, poi frecce, Home/Fine; Invio o Spazio attivano la cella.
     onActivate(key) riceve la chiave «r,c». Da richiamare una sola volta per griglia. */
  function mountKeys(boardEl, n, onActivate) {
    boardEl.addEventListener('focusin', (e) => {
      const it = e.target.closest && e.target.closest('.cell');
      if (!it) return;
      boardEl.querySelectorAll('.cell').forEach((x) => { x.tabIndex = x === it ? 0 : -1; });
    });
    boardEl.addEventListener('keydown', (e) => {
      const it = e.target.closest && e.target.closest('.cell');
      if (!it) return;
      const i = +it.dataset.i, last = n * n - 1, r = Math.floor(i / n), c = i % n;
      let to = -1;
      if (e.key === 'ArrowRight') to = c < n - 1 ? i + 1 : i;
      else if (e.key === 'ArrowLeft') to = c > 0 ? i - 1 : i;
      else if (e.key === 'ArrowDown') to = r < n - 1 ? i + n : i;
      else if (e.key === 'ArrowUp') to = r > 0 ? i - n : i;
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = last;
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(it.dataset.key); return; }
      if (to >= 0) {
        e.preventDefault();
        const target = boardEl.querySelector('.cell[data-i="' + to + '"]');
        if (target) target.focus();
      }
    });
    boardEl.addEventListener('click', (e) => {
      const it = e.target.closest && e.target.closest('.cell');
      if (it) onActivate(it.dataset.key);
    });
  }

  /* Tastierino dei numeri da 1 a n, per scegliere il numero giusto. Restituisce un oggetto per aggiornarlo. */
  function keypad(host, n, onPick) {
    host.innerHTML = '';
    const btns = [];
    for (let d = 1; d <= n; d++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn keypad__key';
      b.textContent = d;
      b.dataset.digit = d;
      b.setAttribute('aria-label', 'Numero ' + d);
      b.addEventListener('click', () => onPick(d));
      host.appendChild(b);
      btns.push(b);
    }
    return {
      /* Spegne i numeri già provati e non adatti. */
      disable(list) { btns.forEach((b) => { b.disabled = list.indexOf(+b.dataset.digit) >= 0; }); }
    };
  }

  return { aidField, fixField, render, setDigit, mountKeys, keypad };
})();
