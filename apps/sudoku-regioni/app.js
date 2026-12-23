/* Sudoku: puzzle delle regioni – logica dell'interfaccia.
   Lo schema (6 × 6 tagliato in 6 regioni) viene generato e controllato dal motore (shared/js/sudoku-regioni.js,
   configurato da puzzles.js); la griglia si disegna con shared/js/sudoku-ui.js (celle non interattive);
   i progressi sono in shared/js/progress.js, la sessione e il certificato in session.js e certificate.js.

   Il LIVELLO decide quanti riquadri sono già fissi (quindi quanti pezzi ci sono da sistemare); il PASSO è la progressione
   dentro il livello (meno indizi, niente guide): avanza da solo ogni volta che si conclude uno schema, senza mai tornare indietro.

   I pezzi si muovono in tre modi: si sceglie un pezzo e poi il posto (tocco o clic), si trascina (Pointer Events, anche col dito),
   oppure da tastiera (Tab, Invio/Spazio; le lettere A–F scelgono un pezzo, Esc lascia la scelta).
   Lo schema si controlla solo quando si preme «Controlla lo schema»: nessun avviso prima. */
(function () {
  'use strict';

  const APP_ID = 'sudoku-regioni';
  const APP_TITLE = 'Sudoku: puzzle delle regioni';
  const UI = LogicaLab.sudokuUI;
  const GEO = Regioni.geo;
  const DRAG_PX = 6;                    // sotto questa distanza un tocco è un tocco, non un trascinamento

  const LEVELS = Regioni.LEVEL_ORDER.map(id => ({
    id: id, name: Regioni.LEVELS[id].name, fixed: Regioni.LEVELS[id].fixed,
    pieces: 6 - Regioni.LEVELS[id].fixed, steps: Regioni.LEVELS[id].steps.length
  }));
  const PAUSE_EVERY = 5;                // messaggio gentile ogni 5 schemi

  // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
  LogicaLab.settings.registerLocal(APP_ID, [
    LogicaLab.coords.field,
    UI.aidField,
    { id: 'passo', label: 'Progressione dentro il grado di difficoltà', type: 'select', default: 'auto',
      options: [['auto', 'Cresce da sola, passo dopo passo'], ['1', 'Sempre il passo 1 (il più facile)'],
                ['2', 'Sempre il passo 2'], ['3', 'Sempre il passo 3'], ['4', 'Sempre il passo 4 (il più difficile)']],
      help: 'Vale dal prossimo schema. «Cresce da sola»: dopo ogni schema concluso, il successivo è un po\' più impegnativo.' },
    { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
      options: [['si', 'Dissolvenza'], ['no', 'Nessun effetto']] }
  ]);

  const $ = sel => document.querySelector(sel);
  const boardEl = $('#board');
  const dockEl = $('#dock');
  const feedbackEl = $('#feedback');
  const levelEl = $('#level');
  const timerEl = $('#timer');
  const statusEl = $('#status');
  const emptyEl = $('#side-empty');
  const paneSes = $('#pane-ses');
  const btnCheck = $('#btn-check'), btnUndo = $('#btn-undo');

  let puzzle = null;
  let slots = {};             // { slot: pezzo } per i posti occupati
  let selected = null;        // pezzo scelto, in attesa del posto (o null)
  let history = [];           // stati precedenti di `slots`, per «Annulla»
  let wrongCells = [];        // celle da mostrare in arancione dopo il controllo (spariscono alla prossima mossa)
  let hinted = null;          // { slots: [...], piece } evidenziati dall'aiuto 3
  let finished = false;       // schema già concluso (risolto o rivelato)
  let recorded = false;       // progressi già registrati per questo schema
  let hintStep = 0, hintFor = null;
  let helped = false;         // in questo schema è stato usato «Aiuto» o la soluzione (per il livello suggerito)
  let tally = LogicaLab.progress.newTally('');   // conto della prova in corso (vedi progress.js)
  let elapsed = 0;            // secondi passati su questo schema
  let sessionDone = 0;        // schemi conclusi in questa visita
  let ladder = {};            // passo raggiunto in ogni livello (0 = primo)
  let cells = [];             // le celle disegnate, in ordine di lettura
  let revealing = false, openTimer = null;
  let drag = null;            // trascinamento in corso

  const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  const styleNow = () => LogicaLab.coords.styleOf(APP_ID);
  const namesNow = () => LogicaLab.coords.names(styleNow(), GEO.n);
  const stepCfg = () => Regioni.LEVELS[puzzle.level].steps[puzzle.step];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const empties = () => Regioni.emptySlots(puzzle);
  const placedPieces = () => empties().map(s => slots[s]).filter(v => v !== undefined && v !== null);
  const slotOf = piece => empties().find(s => slots[s] === piece);
  const isPlaced = piece => slotOf(piece) !== undefined;

  /* Imposta i nomi delle celle usati nei testi, secondo l'impostazione «Coordinate». */
  function applyNames() { if (puzzle) Regioni.setNames(namesNow()); }

  /* ---------- Interfaccia ---------- */

  function setFeedback(kind, html) {
    feedbackEl.className = 'feedback feedback--' + kind;
    feedbackEl.innerHTML = html;
    feedbackEl.hidden = false;
    emptyEl.hidden = true;
  }
  function clearFeedback() { feedbackEl.hidden = true; feedbackEl.innerHTML = ''; emptyEl.hidden = false; }

  function updateProgress() { LogicaLab.sessionUI.renderLine($('#progress')); }

  function fmtTime(s) {
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  const bucketOf = () => levelEl.value + '-' + ((puzzle ? puzzle.step : 0) + 1);

  /* Il tempo è nascosto di default: si vede solo se lo attivi nelle Impostazioni. */
  function updateTimer() {
    const show = LogicaLab.settings.getGlobal('showTimer');
    timerEl.hidden = !show;
    if (!show) return;
    const best = (LogicaLab.progress.get(APP_ID).best || {})[bucketOf()];
    timerEl.textContent = '⏱ ' + fmtTime(elapsed) + (best != null ? ' · il tuo record: ' + fmtTime(best) : '');
  }

  function updateStatus() {
    if (!puzzle) return;
    const lvl = levelOf(puzzle.level);
    const left = lvl.pieces - placedPieces().length;
    statusEl.textContent = 'Passo ' + (puzzle.step + 1) + ' di ' + lvl.steps + ' · ' +
      (left === 0 ? 'tutti i pezzi sono sullo schema' : left === 1 ? 'manca 1 pezzo' : 'mancano ' + left + ' pezzi');
  }

  /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
  function saveState() {
    if (history.length) tally.moved = true;
    LogicaLab.progress.saveGame(APP_ID, {
      level: levelEl.value, puzzle: puzzle, slots: slots, history: history,
      finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, hintFor: hintFor,
      elapsed: elapsed, ladder: ladder
    });
  }

  /* ---------- Disegno ---------- */

  /* Dopo ogni disegno il focus torna dov'era (i bottoni vengono ricreati). */
  function withFocus(fn) {
    const a = document.activeElement;
    const sel = a && a.dataset && (a.dataset.slot !== undefined ? '.slot[data-slot="' + a.dataset.slot + '"]'
      : a.dataset.piece !== undefined ? '.piece[data-piece="' + a.dataset.piece + '"]' : null);
    fn();
    if (sel) { const e = document.querySelector(sel); if (e && !e.disabled && e.getAttribute('aria-hidden') !== 'true') e.focus({ preventScroll: true }); }
  }

  const anchorSet = () => new Set(puzzle.anchors);

  function listDigits(piece) {
    const d = Regioni.pieceDigits(puzzle, piece);
    return 'riga sopra ' + d.slice(0, 3).join(' ') + ', riga sotto ' + d.slice(3).join(' ');
  }

  function slotLabel(s) {
    const nm = namesNow();
    const name = cap(Regioni.slotName(s));
    const piece = slots[s];
    const anchors = puzzle.anchors.filter(c => GEO.boxOf[c] === s);
    const notes = anchors.length ? ' Indizi: ' + anchors.map(c => puzzle.sol[c] + ' in ' + nm.cellText(GEO.rowOf[c], GEO.colOf[c])).join('; ') + '.' : '';
    let t;
    if (piece !== undefined && piece !== null) t = name + ': pezzo ' + Regioni.pieceLetter(puzzle, piece) + ', ' + listDigits(piece) + '.' + notes +
      (selected !== null ? ' Premi per mettere qui il pezzo ' + Regioni.pieceLetter(puzzle, selected) + '.' : ' Premi per riprendere il pezzo.');
    else t = name + ': posto vuoto.' + notes + (selected !== null ? ' Premi per mettere qui il pezzo ' + Regioni.pieceLetter(puzzle, selected) + '.' : ' Scegli prima un pezzo.');
    return t;
  }

  function renderBoard() {
    const grid = Regioni.gridOf(puzzle, slots);
    const anchors = anchorSet();
    const digits = grid.map((d, i) => d || (anchors.has(i) ? puzzle.sol[i] : 0));
    const names = namesNow();
    cells = UI.render(boardEl, { geo: GEO, digits: digits, names: names, appId: APP_ID, static: true,
      tail: i => (anchors.has(i) ? ' (indizio)' : '') });
    const bad = new Set(wrongCells);
    cells.forEach((el, i) => {
      const s = GEO.boxOf[i];
      const fixed = puzzle.fixed.indexOf(s) >= 0;
      const hasPiece = slots[s] !== undefined && slots[s] !== null;
      if (fixed) el.classList.add('in-fixed');
      if (anchors.has(i)) { el.classList.add('is-anchor'); if (!fixed && !hasPiece) el.classList.add('ghost'); }
      if (bad.has(i)) el.classList.add('is-wrong');
    });

    // rivestimento con i posti: uno per ogni riquadro, in ordine di lettura (2 colonne × 3 righe)
    const wrap = document.createElement('div');
    wrap.className = 'slots';
    for (let s = 0; s < 6; s++) {
      const col = (s % 2) + 1, row = Math.floor(s / 2) + 1;
      if (puzzle.fixed.indexOf(s) >= 0) {
        const f = document.createElement('div');
        f.setAttribute('role', 'img');
        f.setAttribute('aria-label', cap(Regioni.slotName(s)) + ': già al suo posto, ' + listDigits(s));
        f.style.cssText = 'grid-column:' + col + ';grid-row:' + row + ';pointer-events:none';
        wrap.appendChild(f);
        continue;
      }
      const piece = slots[s];
      const has = piece !== undefined && piece !== null;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot' + (has ? ' has-piece' : '') + (selected !== null ? ' is-ready' : '');
      b.dataset.slot = s;
      b.style.gridColumn = col; b.style.gridRow = row;
      b.setAttribute('aria-label', slotLabel(s));
      if (has) {
        const badge = document.createElement('span');
        badge.className = 'slot__badge';
        badge.textContent = Regioni.pieceLetter(puzzle, piece);
        badge.setAttribute('aria-hidden', 'true');
        b.appendChild(badge);
      }
      if (hinted && (hinted.slots.indexOf(s) >= 0)) b.classList.add('is-hinted');
      wrap.appendChild(b);
    }
    boardEl.appendChild(wrap);
  }

  function pieceGrid(piece) {
    const g = document.createElement('div');
    g.className = 'piece__grid';
    Regioni.pieceDigits(puzzle, piece).forEach(d => {
      const c = document.createElement('div');
      c.className = 'cell ' + (d % 2 ? 'odd' : 'even') + ' d' + d;
      const dg = document.createElement('span');
      dg.className = 'dg'; dg.textContent = d;
      c.appendChild(dg);
      g.appendChild(c);
    });
    return g;
  }

  function renderDock() {
    dockEl.dataset.aiuto = LogicaLab.settings.getLocal(APP_ID, 'aiuto') || 'nessuno';
    dockEl.innerHTML = '';
    puzzle.order.forEach(piece => {
      const letter = Regioni.pieceLetter(puzzle, piece);
      const placed = isPlaced(piece);
      const wrap = document.createElement('div');
      wrap.className = 'piece-wrap';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'piece' + (placed ? ' is-gone' : '') + (selected === piece ? ' is-selected' : '') +
        (hinted && hinted.piece === piece && !placed ? ' is-hinted' : '');
      b.dataset.piece = piece;
      if (placed) {
        b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1;
        const note = document.createElement('span');
        note.className = 'piece__note'; note.textContent = 'sullo schema';
        b.appendChild(pieceGrid(piece)); b.appendChild(note);
      } else {
        b.setAttribute('aria-label', 'Pezzo ' + letter + ': ' + listDigits(piece) + (selected === piece ? ' (scelto)' : ''));
        b.setAttribute('aria-pressed', selected === piece ? 'true' : 'false');
        b.appendChild(pieceGrid(piece));
      }
      const tag = document.createElement('span');
      tag.className = 'piece__letter'; tag.textContent = letter; tag.setAttribute('aria-hidden', 'true');
      wrap.append(b, tag);
      dockEl.appendChild(wrap);
    });
  }

  function paint() {
    withFocus(() => { renderBoard(); renderDock(); });
    updateStatus();
  }

  /* Annulla senza mosse e a schema concluso i pulsanti non sono «disponibili»: lo gestisce shared/js/actions-zone.js. */

  /* ---------- Mosse ---------- */

  function snapshot() { history.push(JSON.stringify(slots)); if (history.length > 200) history.shift(); }

  /* Dopo ogni mossa spariscono le segnalazioni del controllo e dell'aiuto. */
  function afterMove() {
    wrongCells = []; hinted = null; selected = null;
    setGuide(null);
    paint();
    saveState();
  }

  /* Mette `piece` nel posto `slot`. Se il posto è occupato, i due pezzi si scambiano
     (chi era nel posto va dove stava il pezzo mosso, oppure torna nel vassoio). */
  function moveTo(piece, slot) {
    const from = slotOf(piece);
    if (from === slot) { selected = null; paint(); return; }
    snapshot();
    const other = slots[slot];
    if (from !== undefined) {
      if (other !== undefined && other !== null) slots[from] = other; else delete slots[from];
    }
    slots[slot] = piece;
    afterMove();
  }

  function toDock(piece) {
    const from = slotOf(piece);
    if (from === undefined) return;
    snapshot();
    delete slots[from];
    afterMove();
  }

  /* Tocco o clic su un pezzo del vassoio (from = null) o su un pezzo già sullo schema (from = posto). */
  function tapPiece(piece, from) {
    if (finished || revealing) return;
    if (from === null) {
      selected = selected === piece ? null : piece;
      hinted = null;
      paint();
      return;
    }
    if (selected !== null && selected !== piece) { moveTo(selected, from); return; }
    // senza altra scelta, il pezzo torna nel vassoio e resta scelto, pronto per un altro posto
    snapshot();
    delete slots[from];
    wrongCells = []; hinted = null; selected = piece;
    paint();
    saveState();
  }

  function tapSlot(s) {
    if (finished || revealing) return;
    const piece = slots[s];
    if (piece !== undefined && piece !== null) { tapPiece(piece, s); return; }
    if (selected === null) {
      setFeedback('info', 'Scegli prima un pezzo dal vassoio, poi tocca il posto dove vuoi metterlo.');
      return;
    }
    moveTo(selected, s);
  }

  function undo() {
    if (finished || history.length === 0) return;
    slots = JSON.parse(history.pop());
    wrongCells = []; hinted = null; selected = null;
    paint();
    saveState();
  }

  /* Ricomincia lo stesso schema da capo. */
  function restart() {
    slots = {}; history = []; selected = null; wrongCells = []; hinted = null;
    hintStep = 0; hintFor = null; elapsed = 0; finished = false;
    clearFeedback();
    paint();
    updateTimer();
    saveState();
  }

  /* ---------- Guide: righe e colonne di un posto (solo nei passi che le prevedono) ---------- */

  function setGuide(slot) {
    cells.forEach(c => c.classList.remove('guide'));
    if (slot === null || slot === undefined || !puzzle || !stepCfg().guides || finished) return;
    GEO.boxes[slot].forEach(i => {
      [GEO.rows[GEO.rowOf[i]], GEO.cols[GEO.colOf[i]]].forEach(u => u.forEach(j => {
        if (GEO.boxOf[j] !== slot) cells[j].classList.add('guide');
      }));
    });
  }

  /* ---------- Trascinamento (Pointer Events: mouse, dito, penna) ---------- */

  function slotUnder(x, y) {
    const els = document.elementsFromPoint(x, y);
    const el = els.find(e => e.classList && e.classList.contains('slot'));
    return el ? +el.dataset.slot : null;
  }

  function onPointerDown(e) {
    if (finished || revealing || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const pieceEl = e.target.closest('.piece:not(.is-gone)');
    const slotEl = e.target.closest('.slot');
    let piece, from;
    if (pieceEl) { piece = +pieceEl.dataset.piece; from = null; }
    else if (slotEl) {
      from = +slotEl.dataset.slot;
      piece = slots[from];
      if (piece === undefined || piece === null) {      // posto vuoto: solo un tocco, nessun trascinamento
        drag = { piece: null, from: from, empty: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false };
        return;
      }
    } else return;
    drag = { piece: piece, from: from, id: e.pointerId, x0: e.clientX, y0: e.clientY, moving: false, ghost: null,
             type: e.pointerType, src: pieceEl || slotEl, target: null };
    try { (pieceEl || slotEl).setPointerCapture(e.pointerId); } catch (err) { /* non è un problema */ }
  }

  function startDrag(e) {
    drag.moving = true;
    document.body.classList.add('is-dragging');
    const ghost = document.createElement('div');
    ghost.className = 'ghost-piece';
    ghost.dataset.aiuto = LogicaLab.settings.getLocal(APP_ID, 'aiuto') || 'nessuno';
    ghost.appendChild(pieceGrid(drag.piece));
    document.body.appendChild(ghost);
    drag.ghost = ghost;
    drag.src.classList.add('is-lifted');
    if (drag.from !== null) drag.src.style.opacity = '.35';
  }

  function moveGhost(x, y) {
    const g = drag.ghost, w = g.offsetWidth, h = g.offsetHeight;
    const up = drag.type === 'touch' ? h * 0.9 : h / 2;            // col dito il pezzo resta visibile sopra il dito
    g.style.left = Math.max(0, Math.min(x - w / 2, window.innerWidth - w)) + 'px';
    g.style.top = Math.max(0, y - up) + 'px';
  }

  function setTarget(slot) {
    if (drag.target === slot) return;
    boardEl.querySelectorAll('.slot.is-target').forEach(b => b.classList.remove('is-target'));
    drag.target = slot;
    if (slot !== null) {
      const b = boardEl.querySelector('.slot[data-slot="' + slot + '"]');
      if (b) b.classList.add('is-target');
    }
    setGuide(slot);
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.empty) {                                     // un movimento lungo non è un tocco (per esempio si sta scorrendo la pagina)
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) >= DRAG_PX) drag = null;
      return;
    }
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < DRAG_PX) return;
      startDrag(e);
    }
    e.preventDefault();
    moveGhost(e.clientX, e.clientY);
    setTarget(slotUnder(e.clientX, e.clientY));
  }

  function endDrag() {
    if (!drag) return;
    if (drag.empty) { drag = null; return; }
    if (drag.ghost) drag.ghost.remove();
    document.body.classList.remove('is-dragging');
    if (drag.src) { drag.src.classList.remove('is-lifted'); drag.src.style.opacity = ''; }
    try { drag.src.releasePointerCapture(drag.id); } catch (err) { /* già rilasciato */ }
    boardEl.querySelectorAll('.slot.is-target').forEach(b => b.classList.remove('is-target'));
    setGuide(null);
    drag = null;
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    if (d.empty) { drag = null; tapSlot(d.from); return; }
    const target = d.moving ? slotUnder(e.clientX, e.clientY) : null;
    endDrag();
    if (!d.moving) { tapPiece(d.piece, d.from); return; }          // un tocco
    if (target !== null) moveTo(d.piece, target);
    else if (d.from !== null) toDock(d.piece);                     // lasciato fuori dai posti: torna nel vassoio
    else { selected = null; paint(); }
  }

  function onPointerCancel(e) { if (drag && e.pointerId === drag.id) endDrag(); }

  /* ---------- Progressione dentro il livello ---------- */

  const autoLadder = () => LogicaLab.settings.getLocal(APP_ID, 'passo') === 'auto';

  /* Il passo con cui nasce il prossimo schema. */
  function stepForNext() {
    const lvl = levelOf(levelEl.value);
    if (!autoLadder()) return Math.max(0, Math.min(parseInt(LogicaLab.settings.getLocal(APP_ID, 'passo'), 10) - 1 || 0, lvl.steps - 1));
    return Math.max(0, Math.min(ladder[lvl.id] || 0, lvl.steps - 1));
  }

  /* Dopo uno schema risolto si sale di un passo (mai si scende). Restituisce una frase per il messaggio. */
  function advanceLadder() {
    if (!autoLadder() || LogicaLab.replay.active()) return '';
    const lvl = levelOf(puzzle.level);
    const cur = ladder[lvl.id] || 0;
    if (puzzle.step < cur) return '';
    if (cur < lvl.steps - 1) {
      ladder[lvl.id] = cur + 1;
      return '<p>Il prossimo schema sarà un po\' più impegnativo (passo ' + (cur + 2) + ' di ' + lvl.steps + ').</p>';
    }
    const idx = LEVELS.indexOf(lvl);
    return '<p>Hai completato tutti i passi di questo grado di difficoltà: i prossimi schemi restano così.' +
           (idx < LEVELS.length - 1 ? ' Quando ti va, prova il grado di difficoltà successivo.' : '') + '</p>';
  }

  /* ---------- Conclusione di uno schema ---------- */

  /* Una risposta da rivedere. */
  function wrongAnswer() { tally.errors++; saveState(); }

  /* Una prova cambiata senza concluderla, dopo averci lavorato, resta segnata come «lasciata». */
  function leaveProof() {
    if (recorded || !LogicaLab.progress.touched(tally)) return;
    LogicaLab.session.leave({ app: APP_ID, appTitle: APP_TITLE, level: tally.level, hints: tally.hints, errors: tally.errors });
  }

  /* Restituisce true se è il tuo nuovo tempo migliore. */
  function finish(solved) {
    finished = true;
    let newBest = false;
    if (!recorded) {
      recorded = true;
      const r = LogicaLab.progress.record(APP_ID, solved, elapsed, bucketOf());
      newBest = r.newBest;
      sessionDone++;
      LogicaLab.session.record({ app: APP_ID, appTitle: APP_TITLE, level: levelOf(puzzle.level).name, solved: solved, helped: helped,
        hints: tally.hints, errors: tally.errors, solution: tally.solution, puzzle: puzzle });
    }
    if (LogicaLab.replay.active()) LogicaLab.replay.done(solved && !tally.solution);
    selected = null; hinted = null;
    paint();
    updateProgress();
    updateTimer();
    saveState();
    return newBest;
  }

  function pauseNote() {
    if (sessionDone > 0 && sessionDone % PAUSE_EVERY === 0) {
      return '<p>Hai fatto ' + sessionDone + ' prove: è un ottimo allenamento. Se ti va, puoi fermarti qui: ' +
             'quando torni ritrovi tutto com\'era.</p>';
    }
    return '';
  }

  function recordNote(newBest) {
    return newBest && LogicaLab.settings.getGlobal('showTimer') ? '<p>È il tuo tempo migliore finora.</p>' : '';
  }

  /* ---------- Controllo finale ---------- */

  function checkBoard() {
    if (finished || revealing) return;
    const ev = Regioni.evaluate(puzzle, slots);
    wrongCells = ev.conflicts.concat(ev.anchorMiss.filter(c => ev.conflicts.indexOf(c) < 0));
    hinted = null;
    if (ev.solved) {
      wrongCells = [];
      const nb = finish(true);
      setFeedback('ok', '<strong>Ottimo lavoro!</strong> Tutti i pezzi sono al posto giusto: in ogni riga e in ogni colonna i numeri non si ripetono, e gli indizi tornano.' +
                        recordNote(nb) + advanceLadder() + pauseNote());
      return;
    }
    const left = ev.total - ev.placed;
    const why = Regioni.explain(puzzle, ev);
    if (ev.complete || why.length) wrongAnswer();   // pezzi mancanti senza contrasti non è un errore
    if (!ev.complete && !why.length) {
      setFeedback('hint', 'Finora i pezzi che hai messo vanno d\'accordo tra loro, ma ' +
        (left === 1 ? 'manca ancora 1 pezzo' : 'mancano ancora ' + left + ' pezzi') + '. Quando li hai messi tutti, controlla di nuovo.');
    } else if (!ev.complete) {
      setFeedback('hint', 'Non ancora: tra i pezzi che hai messo qualcosa non torna (le celle in arancione). ' +
        '<ul>' + why.map(w => '<li>' + w + '</li>').join('') + '</ul>' +
        '<p>Mancano anche ' + left + (left === 1 ? ' pezzo' : ' pezzi') + '. Puoi spostare i pezzi quante volte vuoi.</p>');
    } else {
      setFeedback('hint', 'Non ancora: i pezzi sono tutti sullo schema, ma qualcosa non torna (le celle in arancione). ' +
        '<ul>' + why.map(w => '<li>' + w + '</li>').join('') + '</ul>' +
        '<p>Prova a spostare o scambiare qualche pezzo, poi controlla di nuovo. Se vuoi, usa «Fornisci aiuto».</p>');
    }
    paint();
  }

  /* ---------- Aiuto e soluzione ---------- */

  /* Tre livelli di aiuto, ognuno più esplicito del precedente (la logica è in sudoku-regioni.js).
     Nessuna penalità: chiedere aiuto è una strategia normale. Quando il tema dell'aiuto cambia, si riparte dal primo. */
  function giveHint() {
    if (finished || revealing) return;
    helped = true;
    tally.hints++;
    const probe = Regioni.hint(puzzle, slots, 1);
    if (probe.id !== hintFor) { hintFor = probe.id; hintStep = 0; }
    hintStep = Math.min(hintStep + 1, 3);
    const h = Regioni.hint(puzzle, slots, hintStep);
    wrongCells = [];
    hinted = null;
    if (h.slot !== null) {
      const where = slotOf(h.piece);
      hinted = { slots: where === undefined ? [h.slot] : [h.slot, where], piece: h.piece };
    }
    setFeedback('info', h.text);
    paint();
    saveState();
  }

  /* Chiede conferma prima di mostrare la soluzione, per evitare clic involontari. */
  function askReveal() {
    if (finished) return;
    const box = document.createElement('div');
    box.className = 'stack';
    box.innerHTML = '<p>Vuoi vedere la soluzione? Questo schema finisce qui: non conta come risolto e i tuoi tentativi non vengono mostrati. ' +
                    'Con «Ricomincia» potrai riprovarlo; se preferisci, continua a provare.</p>';
    const row = document.createElement('div');
    row.className = 'row';
    const yes = document.createElement('button');
    yes.type = 'button'; yes.className = 'btn'; yes.textContent = 'Sì, mostra la soluzione';
    const no = document.createElement('button');
    no.type = 'button'; no.className = 'btn btn--primary'; no.textContent = 'Continuo a provare';
    row.append(no, yes);
    box.appendChild(row);
    const d = LogicaLab.ui.dialog('Mostra la soluzione', box);
    no.addEventListener('click', () => d.close());
    yes.addEventListener('click', () => { d.close(); reveal(); });
  }

  function reveal() {
    if (finished) return;
    LogicaLab.actions.solution(true);      // cornice «Soluzione» (shared/js/actions-zone.js)
    helped = true;
    tally.solution = true;
    slots = {};
    empties().forEach(s => { slots[s] = s; });
    wrongCells = [];
    finish(false);
    setFeedback('info feedback--fine', '<strong>Ecco la soluzione.</strong> Ogni pezzo è nel suo posto: le lettere sui pezzi ti dicono quali erano. Se vuoi, prova con un nuovo schema.');
  }

  /* ---------- Effetto di apertura di un nuovo schema ---------- */

  const OPEN_MS = 800;                    // deve coincidere con style.css

  function effectsOn() {
    return LogicaLab.settings.getLocal(APP_ID, 'openEffect') !== 'no'
      && !LogicaLab.settings.getGlobal('reduceMotion')
      && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function setInert(on) {
    document.querySelectorAll('#board-wrap, #dock-box, .btn-row, .link-row').forEach(e => { e.inert = on; });
  }

  function endOpening() {
    clearTimeout(openTimer);
    revealing = false;
    boardEl.classList.remove('is-opening');
    void boardEl.offsetWidth;
    setInert(false);
  }

  function playOpenEffect() {
    if (!effectsOn()) return;
    revealing = true;
    setInert(true);
    boardEl.classList.add('is-opening');
    setFeedback('info', 'Preparo il nuovo schema…');
    openTimer = setTimeout(() => { endOpening(); clearFeedback(); }, OPEN_MS + 50);
  }

  /* ---------- Avvio di uno schema ---------- */

  function newPuzzle(byUser) {
    endOpening();
    endDrag();
    const lvl = levelOf(levelEl.value);
    const step = stepForNext();
    let p = null;
    for (let k = 0; k < 5 && !p; k++) {
      try { p = Regioni.generate(lvl.id, step, Math.floor(Math.random() * 2147483647)); }
      catch (e) { /* un altro seme */ }
    }
    if (!p) { setFeedback('info', 'Non sono riuscito a preparare lo schema. Riprova con «Cambia schema».'); return; }
    puzzle = p;
    applyNames();
    slots = {}; history = []; selected = null; wrongCells = []; hinted = null;
    leaveProof();                    // prima di azzerare: la prova di prima era a metà?
    tally = LogicaLab.progress.newTally(lvl.name);
    finished = false; recorded = false; helped = false;
    hintStep = 0; hintFor = null;
    elapsed = 0;
    clearFeedback();
    paint();
    updateTimer();
    saveState();
    playOpenEffect();
  }

  /* Riprende lo schema lasciato a metà (se c'è). Restituisce true se l'ha ripreso. */
  function restore() {
    const s = LogicaLab.progress.loadGame(APP_ID);
    if (!s || !s.puzzle || s.puzzle.v !== 1 || !s.puzzle.sol || !s.puzzle.order || s.puzzle.n !== GEO.n ||
        !LEVELS.some(l => l.id === s.level) || s.puzzle.level !== s.level) return false;
    levelEl.value = s.level;
    puzzle = s.puzzle;
    applyNames();
    slots = {};
    empties().forEach(sl => { const v = s.slots && s.slots[sl]; if (v !== undefined && v !== null && puzzle.order.indexOf(v) >= 0) slots[sl] = v; });
    history = Array.isArray(s.history) ? s.history : [];
    selected = null; wrongCells = []; hinted = null;
    finished = !!s.finished;
    recorded = !!s.recorded; helped = !!s.helped;
    tally = LogicaLab.progress.newTally(levelOf(s.level).name, s.tally);
    if (s.history && s.history.length) tally.moved = true;
    hintStep = s.hintStep || 0;
    hintFor = s.hintFor || null;
    elapsed = s.elapsed || 0;
    ladder = s.ladder || {};
    paint();
    updateTimer();
    return true;
  }

  /* ---------- Regole e collegamenti ---------- */

  LEVELS.forEach(l => {
    const opt = document.createElement('option');
    opt.value = l.id;
    opt.textContent = l.name;
    levelEl.appendChild(opt);
  });

  function showGeneralRules() {
    const box = document.createElement('div');
    box.innerHTML =
      '<p>Questo Sudoku ha una griglia di 6 × 6 celle, divisa in 6 riquadri di 2 righe per 3 colonne (quelli con il bordo più spesso). ' +
      'Ogni cella contiene un numero da 1 a 6:</p>' +
      '<ul>' +
        '<li>in ogni <strong>riga</strong> i numeri da 1 a 6 compaiono una volta sola;</li>' +
        '<li>in ogni <strong>colonna</strong> i numeri da 1 a 6 compaiono una volta sola;</li>' +
        '<li>in ogni <strong>riquadro</strong> i numeri da 1 a 6 compaiono una volta sola.</li>' +
      '</ul>' +
      '<p>In questo allenamento ogni riquadro è già completo: è un <strong>pezzo</strong> che non si può cambiare né girare. ' +
      'Il tuo compito è sceglierne il posto: quando tutti i pezzi sono sullo schema, anche le righe e le colonne devono avere i numeri da 1 a 6 senza ripetizioni.</p>' +
      '<p>I numeri con un puntino sono indizi: dicono quale numero va in quella cella, e quindi aiutano a riconoscere il pezzo giusto.</p>';
    LogicaLab.ui.dialog('Regole del Sudoku', box);
  }

  /* Su schermi stretti (una colonna sola) pezzi e pulsanti stanno subito sotto lo schema, così si vedono insieme. */
  const narrow = window.matchMedia('(max-width: 860px)');
  function placeDock() {
    const box = $('#dock-box');
    if (narrow.matches) $('#board-wrap').after(box); else $('.side-panel').prepend(box);
  }
  narrow.addEventListener('change', placeDock);
  placeDock();

  // Tocco, clic e trascinamento
  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('pointermove', onPointerMove, { passive: false });
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerCancel);
  document.addEventListener('dragstart', e => { if (drag) e.preventDefault(); });

  // Tastiera (e tecnologie assistive): il clic con detail 0 arriva da Invio, Spazio o da uno screen reader.
  // Mouse e dito passano dagli eventi pointer qui sopra: il loro clic (detail > 0) si ignora, per non fare le cose due volte.
  dockEl.addEventListener('click', e => {
    const b = e.target.closest('.piece:not(.is-gone)');
    if (b && e.detail === 0) tapPiece(+b.dataset.piece, null);
  });
  boardEl.addEventListener('click', e => {
    const b = e.target.closest('.slot');
    if (!b) return;
    if (e.detail === 0) tapSlot(+b.dataset.slot);
  });

  // Guide: righe e colonne del posto su cui ti trovi (solo nei passi che le prevedono)
  boardEl.addEventListener('pointerover', e => {
    if (drag && drag.moving) return;
    const b = e.target.closest && e.target.closest('.slot');
    setGuide(b ? +b.dataset.slot : null);
  });
  boardEl.addEventListener('pointerleave', () => { if (!(drag && drag.moving)) setGuide(null); });
  boardEl.addEventListener('focusin', e => { const b = e.target.closest && e.target.closest('.slot'); setGuide(b ? +b.dataset.slot : null); });
  boardEl.addEventListener('focusout', () => setGuide(null));

  document.addEventListener('keydown', e => {
    if (finished || revealing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target.tagName || ''))) return;
    if (e.key === 'Escape' && selected !== null) { selected = null; paint(); return; }
    // le lettere A, B, C… scelgono il pezzo corrispondente nel vassoio
    if (/^[a-f]$/i.test(e.key) && puzzle) {
      const idx = e.key.toUpperCase().charCodeAt(0) - 65;
      const piece = puzzle.order[idx];
      if (piece !== undefined && !isPlaced(piece)) { e.preventDefault(); tapPiece(piece, null); }
    }
  });

  $('#btn-new').addEventListener('click', () => newPuzzle(true));
  levelEl.addEventListener('change', () => newPuzzle(true));
  btnUndo.addEventListener('click', undo);
  $('#btn-restart').addEventListener('click', restart);
  btnCheck.addEventListener('click', checkBoard);
  $('#btn-hint').addEventListener('click', giveHint);
  $('#btn-reveal').addEventListener('click', askReveal);
  $('#btn-rules').addEventListener('click', showGeneralRules);

  // Fascia di destra: schede e pannello della sessione
  LogicaLab.session.mountPanel(paneSes);
  document.addEventListener('logicalab:session', updateProgress);

  // Quando cambiano le impostazioni, l'app si aggiorna subito.
  document.addEventListener('logicalab:settings', e => {
    if (e.detail.id === 'showTimer') updateTimer();
    if ((e.detail.id === 'coords' || e.detail.id === 'aiuto') && puzzle) {
      applyNames();
      paint();
    }
  });

  // Il tempo scorre solo quando la pagina è visibile e lo schema non è concluso.
  setInterval(() => {
    if (finished || revealing || document.hidden || !puzzle) return;
    elapsed++;
    updateTimer();
    if (elapsed % 10 === 0) saveState();
  }, 1000);

  updateProgress();
  if (!restore()) newPuzzle();

  /* «Rifai questa prova» (shared/js/replay.js): lo stesso schema, da capo. recorded = true: non conta di nuovo. */
  LogicaLab.replay.register(APP_ID, {
    save: saveState,
    open: function (p) {
      endOpening(); endDrag();
      levelEl.value = p.level;
      puzzle = p;
      applyNames();
      slots = {}; history = []; selected = null; wrongCells = []; hinted = null;
      tally = LogicaLab.progress.newTally(levelOf(p.level).name);
      finished = false; recorded = true; helped = false; hintStep = 0; hintFor = null; elapsed = 0;
      clearFeedback();
      paint(); updateTimer(); saveState();
    },
    close: function () {
      endOpening(); endDrag();
      clearFeedback();
      if (!restore()) newPuzzle();
    }
  });
})();
