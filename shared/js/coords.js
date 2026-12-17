/* Logica Lab – coordinate intorno allo schema (comuni a tutte le app con uno schema quadrato).

   Tre modi, scelti dall'utente nelle impostazioni LOCALI di ogni app (di base spento):
     none     nessuna etichetta; i testi dicono «riga 3, colonna 8» (come prima)
     scacchi  colonne a, b, c… (minuscole) e righe contate DAL BASSO: la cella in basso a sinistra è «a1»
     foglio   come Google Fogli: colonne A, B, C… (maiuscole) e righe contate DALL'ALTO: la cella in alto a sinistra è «A1»

   Come si usa in un'app (tre cose):
     1. nelle impostazioni locali:  LogicaLab.settings.registerLocal(APP_ID, [ ..., LogicaLab.coords.field ]);
     2. dopo ogni disegno dello schema:  LogicaLab.coords.mount(boardEl, n, LogicaLab.coords.styleOf(APP_ID));
     3. per i testi (messaggi, aiuti, etichette dei lettori di schermo):
          const nm = LogicaLab.coords.names(LogicaLab.coords.styleOf(APP_ID), n);
          nm.cellText(r, c)    →  «riga 3, colonna 8»  oppure «C3»      (da usare dopo «in»)
          nm.cellLabel(r, c)   →  «Riga 3, colonna 8»  oppure «Cella C3» (inizio frase, etichette)
          nm.rowText(r)        →  «riga 3»             nm.colText(c)  →  «colonna C»
        r e c sono indici da 0, con r = 0 la riga in cima, come nei dati delle app.
   Funziona anche in Node (per i test): node shared/js/coords.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.coords = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STYLES = ['none', 'scacchi', 'foglio'];

  /* Campo pronto per registerLocal(): uguale in tutte le app, così le impostazioni sono uniformi. */
  const field = {
    id: 'coords', label: 'Coordinate intorno allo schema', type: 'select', default: 'none',
    options: [
      ['none', 'Nessuna'],
      ['scacchi', 'Stile scacchi (a1 in basso a sinistra)'],
      ['foglio', 'Stile foglio di calcolo (A1 in alto a sinistra)']
    ],
    help: 'Mostra lettere e numeri ai lati dello schema e li usa nei messaggi, per esempio «la stella in C3». ' +
          'Nello stile scacchi le righe si contano dal basso; nello stile foglio di calcolo, dall\'alto.'
  };

  function normStyle(style) { return STYLES.indexOf(style) >= 0 ? style : 'none'; }

  function letter(style, c) {
    return String.fromCharCode((style === 'foglio' ? 65 : 97) + c);
  }

  /* I nomi per uno schema n × n nello stile scelto. */
  function names(style, n) {
    const st = normStyle(style);
    const col = (c) => (st === 'none' ? String(c + 1) : letter(st, c));
    const row = (r) => (st === 'scacchi' ? String(n - r) : String(r + 1));
    const cell = (r, c) => (st === 'none' ? 'riga ' + row(r) + ', colonna ' + col(c) : col(c) + row(r));
    return {
      style: st, n: n,
      row: row, col: col,
      rowText: (r) => 'riga ' + row(r),
      colText: (c) => 'colonna ' + col(c),
      cellText: cell,
      cellLabel: (r, c) => (st === 'none' ? 'Riga ' + row(r) + ', colonna ' + col(c) : 'Cella ' + cell(r, c))
    };
  }

  /* «c4» → { r, c } (indici da 0, r = 0 in cima), oppure null. Solo per gli stili con le lettere. */
  function parse(style, n, text) {
    const st = normStyle(style);
    if (st === 'none') return null;
    const m = /^([a-z])(\d{1,2})$/i.exec(String(text).trim());
    if (!m) return null;
    if ((st === 'foglio') !== (m[1] === m[1].toUpperCase())) return null;
    const c = m[1].toLowerCase().charCodeAt(0) - 97;
    const num = parseInt(m[2], 10);
    if (c < 0 || c >= n || num < 1 || num > n) return null;
    return { r: st === 'scacchi' ? n - num : num - 1, c: c };
  }

  /* ---------- Disegno delle etichette (solo nel browser) ---------- */

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* Mette (o toglie) le etichette attorno a `board`, l'elemento quadrato dello schema.
     Si può richiamare dopo ogni disegno: ricostruisce solo le etichette.
     Le etichette sono nascoste ai lettori di schermo (le celle hanno già il loro nome). */
  function mount(board, n, style) {
    const st = normStyle(style);
    let frame = board.parentElement && board.parentElement.classList.contains('coords-frame') ? board.parentElement : null;
    if (st === 'none') {
      if (frame) frame.replaceWith(board);
      return;
    }
    if (!frame) {
      frame = el('div', 'coords-frame');
      board.replaceWith(frame);
      frame.appendChild(board);
    }
    frame.dataset.coords = st;
    frame.style.setProperty('--n', n);
    frame.querySelectorAll('.coords-cols, .coords-rows').forEach((e) => e.remove());
    const nm = names(st, n);
    const cols = el('div', 'coords-cols');
    const rows = el('div', 'coords-rows');
    cols.setAttribute('aria-hidden', 'true');
    rows.setAttribute('aria-hidden', 'true');
    for (let c = 0; c < n; c++) cols.appendChild(el('span', '', nm.col(c)));
    for (let r = 0; r < n; r++) rows.appendChild(el('span', '', nm.row(r)));
    frame.append(cols, rows);
  }

  /* Lo stile scelto per un'app (impostazione locale «coords»). */
  function styleOf(appId) {
    try { return normStyle(LogicaLab.settings.getLocal(appId, 'coords')); }   // eslint-disable-line no-undef
    catch (e) { return 'none'; }
  }

  return { STYLES: STYLES, field: field, names: names, parse: parse, mount: mount, styleOf: styleOf };
});
