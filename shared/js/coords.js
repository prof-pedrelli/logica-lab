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
   Spiegazioni (principio del MetaProgetto: se un testo indica un punto, per quel tempo si mostra come trovarlo).
     I testi si scrivono con textStyle(APP_ID): con «Nessuna» vale lo stile foglio, senza salvare nulla.
     Con «Nessuna» non si riserva spazio: lo schema è centrato e grande quanto il suo posto. Mentre nel messaggio
     (#feedback) o nella domanda di correzione (#fix-title) si legge una cella, una riga o una colonna, lo schema
     si restringe quanto basta per le etichette (il riquadro resta alto uguale, così la pagina non salta) e per un
     istante non accetta tocchi. Le app non devono segnalare nulla. La disposizione è in nucleo (v1/css/base.css,
     attributo data-compact). Con uno stile scelto lo spazio delle etichette c'è sempre.
     Su schermi stretti il messaggio che indica un punto (con uno stile scelto: ogni messaggio) passa sotto lo
     schema, che resta fermo in alto.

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
    help: 'Mostra lettere e numeri ai lati dello schema. Con «Nessuna» compaiono solo mentre leggi una spiegazione. ' +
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
    const saved = normStyle(style);
    const st = textStyleOf(saved);
    let frame = board.parentElement && board.parentElement.classList.contains('coords-frame') ? board.parentElement : null;
    if (!frame) {
      frame = el('div', 'coords-frame');
      board.replaceWith(frame);
      frame.appendChild(board);
    }
    frame.dataset.coords = st;
    frame.dataset.saved = saved;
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
    watch();
    guard(frame);
    refresh();
  }

  /* ---------- Niente tocchi sbagliati mentre lo schema cambia misura ---------- */

  const PAUSE_MS = 400;

  /* Ferma i tocchi sullo schema fino a frame.dataset.until. I comandi da tastiera (clic con detail 0) passano. */
  function guard(frame) {
    if (frame.coordsGuard) return;
    frame.coordsGuard = true;
    const busy = () => Date.now() < Number(frame.dataset.until || 0);
    let swallow = false;   // il clic di un tocco cominciato durante la pausa va fermato anche se arriva dopo
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    frame.addEventListener('pointerdown', (e) => { swallow = busy(); if (swallow) stop(e); }, true);
    frame.addEventListener('click', (e) => {
      if (e.detail === 0) return;
      if (swallow || busy()) stop(e);
      swallow = false;
    }, true);
  }

  const pause = (frame) => { frame.dataset.until = Date.now() + PAUSE_MS; };

  /* ---------- Durante le spiegazioni ---------- */

  const textStyleOf = (style) => (normStyle(style) === 'none' ? 'foglio' : normStyle(style));

  /* Il testo indica un punto? Una cella («B3»), una riga («riga 3») o una colonna («colonna B»).
     Le lettere a, e, i in minuscolo dopo «colonna» sono parole italiane («in ogni colonna i numeri…»). */
  function pointsAt(text) {
    return /\b[A-Ia-i][1-9]\b|\briga [1-9]\b|\bcolonna [A-Ibcdfgh](?![\wàèéìòù])/.test(String(text));
  }

  /* «Cella riga 3, colonna 2» → «Cella B3», per le etichette dei lettori di schermo mentre le lettere si vedono. */
  function shortLabel(text) {
    return String(text).replace(/([Rr])iga (\d+), colonna (\d+)/g,
      (m, first, r, c) => (first === 'R' ? 'Cella ' : '') + String.fromCharCode(64 + Number(c)) + r);
  }

  /* Il testo che si legge davvero: senza le parti nascoste o dentro un «details» chiuso. */
  function shownText(node) {
    if (node.nodeType === 3) return node.nodeValue;
    if (node.nodeType !== 1 || node.hidden) return '';
    const kids = node.tagName === 'DETAILS' && !node.open
      ? [...node.childNodes].filter((k) => k.tagName === 'SUMMARY') : [...node.childNodes];
    return kids.map(shownText).join(' ');
  }

  const explains = (node) => !!node && !node.closest('[hidden]') && pointsAt(shownText(node));

  function relabel(board, on) {
    board.querySelectorAll('[aria-label]').forEach((e) => {
      const now = e.getAttribute('aria-label');
      if (on) {
        const next = shortLabel(now);
        if (next !== now) { e.dataset.labelFull = now; e.dataset.labelShort = next; e.setAttribute('aria-label', next); }
      } else if (e.dataset.labelFull !== undefined) {
        if (now === e.dataset.labelShort) e.setAttribute('aria-label', e.dataset.labelFull);
        delete e.dataset.labelFull; delete e.dataset.labelShort;
      }
    });
  }

  /* Su schermi stretti: il messaggio va sotto lo schema, e lo schema resta in vista. */
  let home = null, lastShown = '', startedAt = 0;
  function place(feedback, frame, on) {
    const wrap = frame.parentElement;
    if (!wrap || !feedback) return;
    const narrow = window.matchMedia('(max-width: 860px)').matches;
    if (on && narrow) {
      if (!home) {
        home = document.createComment('posto del messaggio');
        feedback.before(home);
        wrap.after(feedback);
        Object.assign(wrap.style, { position: 'sticky', top: '0', zIndex: '5', background: 'var(--surface)', padding: '.4rem 0' });
        frame.style.maxWidth = 'min(100%, 44vh)';
        lastShown = '';
      }
      const text = feedback.textContent;
      if (text !== lastShown) {
        lastShown = text;
        /* Porta l'inizio del messaggio subito sotto lo schema fermo (scrollIntoView sullo schema non basta: è «sticky»). */
        if (Date.now() - startedAt > 1500) window.scrollBy(0, feedback.getBoundingClientRect().top - wrap.offsetHeight - 4);
      }
    } else if (home) {
      home.replaceWith(feedback);
      home = null;
      ['position', 'top', 'zIndex', 'background', 'padding'].forEach((k) => { wrap.style[k] = ''; });
      frame.style.maxWidth = '';
    }
  }

  function refresh() {
    const frame = document.querySelector('.coords-frame');
    if (!frame) return;
    const feedback = document.getElementById('feedback');
    const on = explains(feedback) || explains(document.getElementById('fix-title'));
    const off = frame.dataset.saved === 'none' && !on;
    frame.querySelectorAll('.coords-cols, .coords-rows').forEach((e) => {
      const v = off ? 'hidden' : '';
      if (e.style.visibility !== v) e.style.visibility = v;
    });
    const none = frame.dataset.saved === 'none';
    if (none) {
      const next = on ? 'aperto' : 'chiuso';
      if (frame.dataset.compact && frame.dataset.compact !== next) pause(frame);
      if (frame.dataset.compact !== next) frame.dataset.compact = next;
    } else delete frame.dataset.compact;
    relabel(frame, none && on);
    /* Sul telefono il messaggio che indica un punto sta vicino allo schema; con uno stile scelto, ogni messaggio.
       Non durante la correzione del Sudoku, dove il tastierino è più in basso e lo scorrimento porterebbe via. */
    const correcting = document.getElementById('fix-pane');
    const near = none ? explains(feedback) : !!feedback && !feedback.hidden;
    place(feedback, frame, near && !(correcting && !correcting.hidden));
  }

  let watching = false;
  function watch() {
    if (watching || typeof MutationObserver === 'undefined') return;
    watching = true;
    startedAt = Date.now();
    new MutationObserver(refresh).observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'open', 'aria-label']
    });
    window.addEventListener('resize', refresh);
  }

  /* Lo stile scelto per un'app (impostazione locale «coords»). */
  function styleOf(appId) {
    try { return normStyle(LogicaLab.settings.getLocal(appId, 'coords')); }   // eslint-disable-line no-undef
    catch (e) { return 'none'; }
  }

  /* Lo stile con cui scrivere i testi: quello scelto o, con «Nessuna», il foglio di calcolo. */
  function textStyle(appId) { return textStyleOf(styleOf(appId)); }

  return { STYLES: STYLES, field: field, names: names, parse: parse, mount: mount, styleOf: styleOf,
           textStyle: textStyle, pointsAt: pointsAt, shortLabel: shortLabel };
});
