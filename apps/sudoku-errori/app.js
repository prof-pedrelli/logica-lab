/* Sudoku: trova gli errori – logica dell'interfaccia.
   Lo schema (6 × 6, già completo ma con qualche errore) viene generato e controllato dal motore comune
   (shared/js/sudoku.js, configurato da puzzles.js); la griglia si disegna con shared/js/sudoku-ui.js;
   i progressi sono in shared/js/progress.js, la sessione e il certificato in session.js e certificate.js.

   Il LIVELLO decide quanti errori ci sono; il PASSO è la progressione dentro il livello (prima cifre cambiate,
   poi cifre scambiate): avanza da solo ogni volta che si conclude uno schema, senza mai tornare indietro.
   Opzionale (impostazione locale «correzione»): dopo aver segnato le celle sbagliate si sceglie anche il numero giusto. */
(function () {
  'use strict';

  const APP_ID = 'sudoku-errori';
  const APP_TITLE = 'Sudoku: trova gli errori';
  const UI = LogicaLab.sudokuUI;
  const GEO = Sudoku.geo;

  // Livelli con gli stessi nomi (non giudicanti) delle altre app, tutti sbloccati fin dall'inizio.
  const LEVELS = Sudoku.LEVEL_ORDER.map(id => ({
    id: id, name: Sudoku.LEVELS[id].name, errors: Sudoku.LEVELS[id].errors, steps: Sudoku.LEVELS[id].steps.length
  }));
  const P_VALID = { rara: 0.12, media: 0.25, frequente: 0.4 };   // quanti schemi sono già corretti (come le altre app)
  const PAUSE_EVERY = 5;                                          // messaggio gentile ogni 5 schemi

  // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
  LogicaLab.settings.registerLocal(APP_ID, [
    LogicaLab.coords.field,
    UI.aidField,
    UI.fixField,
    { id: 'passo', label: 'Progressione dentro il grado di difficoltà', type: 'select', default: 'auto',
      options: [['auto', 'Cresce da sola, passo dopo passo'], ['1', 'Sempre il passo 1 (il più facile)'],
                ['2', 'Sempre il passo 2'], ['3', 'Sempre il passo 3'], ['4', 'Sempre il passo 4 (il più difficile)']],
      help: 'Vale dal prossimo schema. «Cresce da sola»: dopo ogni schema concluso, il successivo è un po\' più impegnativo.' },
    { id: 'correctFreq', label: 'Quanto spesso lo schema è già corretto', type: 'select', default: 'media',
      options: [['rara', 'Raramente'], ['media', 'A volte'], ['frequente', 'Spesso']] },
    { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
      options: [['si', 'Dissolvenza e numeri riga per riga'], ['no', 'Nessun effetto']] },
    { id: 'sounds', label: 'Suoni leggeri durante l\'effetto', type: 'checkbox', default: false }
  ]);

  const $ = sel => document.querySelector(sel);
  const boardEl = $('#board');
  const feedbackEl = $('#feedback');
  const levelEl = $('#level');
  const timerEl = $('#timer');
  const statusEl = $('#status');
  const emptyEl = $('#side-empty');
  const paneSes = $('#pane-ses');
  const fixPane = $('#fix-pane');
  const fixTitle = $('#fix-title');
  const btnCheck = $('#btn-check'), btnNone = $('#btn-none'), btnUndo = $('#btn-undo');

  let puzzle = null;
  let result = null;          // esito di Sudoku.evaluate
  let wrong = new Set();      // chiavi «r,c» delle celle sbagliate
  let marks = new Set();      // chiavi segnate dall'utente
  let history = [];           // ordine delle segnalazioni, per «Annulla»
  let finished = false;       // schema già concluso (risolto o rivelato)
  let recorded = false;       // progressi già registrati per questo schema
  let hintStep = 0, hintFor = null;
  let helped = false;         // in questo schema è stato usato «Aiuto» o la soluzione (per il livello suggerito)
  let tally = LogicaLab.progress.newTally('');   // conto della prova in corso (vedi progress.js)
  let elapsed = 0;            // secondi passati su questo schema
  let sessionDone = 0;        // schemi conclusi in questa visita
  let ladder = {};            // passo raggiunto in ogni livello (0 = primo)
  let fix = null;             // fase «scegli il numero giusto»: { digits: {chiave: cifra}, tried: {chiave: [cifre]}, active: chiave }
  let cells = [];             // le celle disegnate, in ordine di lettura
  let pad = null;             // tastierino

  const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  const styleNow = () => LogicaLab.coords.styleOf(APP_ID);
  const namesNow = () => LogicaLab.coords.names(styleNow(), puzzle.n);
  const cellEl = key => boardEl.querySelector('[data-key="' + key + '"]');

  /* Imposta i nomi delle celle usati nei testi, secondo l'impostazione «Coordinate». */
  function applyNames() { if (puzzle) Sudoku.setNames(namesNow()); }

  /* ---------- Interfaccia ---------- */

  function setFeedback(kind, html) {
    feedbackEl.className = 'feedback feedback--' + kind;
    feedbackEl.innerHTML = html;
    feedbackEl.hidden = false;
    emptyEl.hidden = true;
  }
  function clearFeedback() { feedbackEl.hidden = true; feedbackEl.innerHTML = ''; emptyEl.hidden = false; }

  /* Riga di riepilogo della sessione (nel pannello a destra): vedi session-ui.js. */
  function updateProgress() { LogicaLab.sessionUI.renderLine($('#progress')); }

  function fmtTime(s) {
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  const bucketOf = () => levelEl.value + '-' + ((puzzle ? puzzle.step : 0) + 1);

  /* Il tempo è nascosto di default: si vede solo se lo attivi nelle Impostazioni.
     Si confronta solo con il tuo record (per livello e passo). */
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
    statusEl.textContent = 'Passo ' + (puzzle.step + 1) + ' di ' + lvl.steps + ' · al massimo ' +
      lvl.errors + (lvl.errors === 1 ? ' errore' : ' errori');
  }

  /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
  function saveState() {
    if (history.length) tally.moved = true;
    LogicaLab.progress.saveGame(APP_ID, {
      level: levelEl.value, puzzle: puzzle, marks: [...marks], history: history,
      finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, hintFor: hintFor,
      elapsed: elapsed, ladder: ladder, fix: fix
    });
  }

  /* ---------- Disegno dello schema ---------- */

  const digitAt = i => (fix && fix.digits[Sudoku.key(i)]) || puzzle.board[i];

  function cellLabelTail(i) {
    const k = Sudoku.key(i);
    return fix && fix.digits[k] ? ' (corretto)' : '';
  }

  function render() {
    const digits = puzzle.board.map((_, i) => digitAt(i));
    cells = UI.render(boardEl, { geo: GEO, digits: digits, names: namesNow(), appId: APP_ID, tail: cellLabelTail });
    paintAll();
  }

  /* Le cerchiate in arancione si vedono dopo la verifica, durante la correzione e a schema concluso. */
  const showWrong = () => !result.valid && (finished || !!fix);

  function paintCell(el) {
    const key = el.dataset.key;
    const fixed = !!(fix && fix.digits[key]);
    const on = marks.has(key) && !showWrong();
    el.classList.toggle('marked', on);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.classList.toggle('is-wrong', showWrong() && wrong.has(key) && !fixed);
    el.classList.toggle('is-fixed', fixed);
    el.classList.toggle('is-active', !!fix && !finished && fix.active === key);
  }
  function paintAll() { cells.forEach(paintCell); }

  /* Durante la correzione e a schema concluso i pulsanti non sono «disponibili»: lo gestisce shared/js/actions-zone.js. */

  function setMark(key, on) {
    if (on) marks.add(key); else marks.delete(key);
    const el = cellEl(key);
    if (el) paintCell(el);
  }

  function toggleMark(key) {
    if (finished || revealing || fix) return;
    setMark(key, !marks.has(key));
    history.push(key);
    saveState();
  }

  /* Annulla l'ultima segnalazione (nessuna conseguenza). */
  function undo() {
    if (finished || fix || history.length === 0) return;
    const key = history.pop();
    setMark(key, !marks.has(key));
    saveState();
  }

  /* Ricomincia lo stesso schema da capo. */
  function restart() {
    marks.clear(); history = []; hintStep = 0; hintFor = null; elapsed = 0;
    finished = false; fix = null;
    fixPane.hidden = true;
    clearFeedback();
    render();
    updateStatus();
    updateTimer();
    saveState();
  }

  function clearHinted() {
    boardEl.querySelectorAll('.is-hinted').forEach(e => e.classList.remove('is-hinted'));
  }

  function reasonsHtml() {
    return '<ul>' + result.problems.map(r => '<li>' + r.text + '</li>').join('') + '</ul>';
  }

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
    if (puzzle.step < cur) return '';                        // schema più facile del passo raggiunto: niente da cambiare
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
    fixPane.hidden = true;
    paintAll();
    updateProgress();
    updateTimer();
    saveState();
    return newBest;
  }

  /* Dopo qualche sfida, un messaggio gentile: fermarsi va benissimo. */
  function pauseNote() {
    if (sessionDone > 0 && sessionDone % PAUSE_EVERY === 0) {
      return '<p>Hai fatto ' + sessionDone + ' prove: è un ottimo allenamento. Se ti va, puoi fermarti qui: ' +
             'quando torni ritrovi tutto com\'era.</p>';
    }
    return '';
  }

  function recordNote(newBest) {
    return newBest && LogicaLab.settings.getGlobal('showTimer')
      ? '<p>È il tuo tempo migliore finora.</p>' : '';
  }

  /* ---------- Effetto di apertura di un nuovo schema ---------- */

  const OPEN_BOARD_MS = 800, OPEN_STEP_MS = 25, OPEN_POP_MS = 300;   // devono coincidere con style.css
  const NOTES = [523, 587, 659, 784, 880];    // scala pentatonica: suoni morbidi, mai stonati
  let revealing = false, openTimer = null, audioCtx = null;

  /* L'effetto si spegne da solo se hai scelto "riduci animazioni" o "nessun effetto". */
  function effectsOn() {
    return LogicaLab.settings.getLocal(APP_ID, 'openEffect') !== 'no'
      && !LogicaLab.settings.getGlobal('reduceMotion')
      && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* Un suono breve e morbido (volume basso), solo se attivato nelle impostazioni. */
  function tick(delayMs, i) {
    if (!LogicaLab.settings.getLocal(APP_ID, 'sounds')) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t = audioCtx.currentTime + delayMs / 1000;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = NOTES[i % NOTES.length];
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.04, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t); osc.stop(t + 0.3);
    } catch (e) { /* senza audio si va avanti lo stesso */ }
  }

  /* Durante l'effetto griglia e pulsanti di gioco sono bloccati (inert). */
  function setInert(on) {
    document.querySelectorAll('#board-wrap, .btn-row, .link-row').forEach(e => { e.inert = on; });
  }

  function endOpening() {
    clearTimeout(openTimer);
    revealing = false;
    boardEl.classList.remove('is-opening');
    void boardEl.offsetWidth;          // così l'animazione può ripartire al prossimo schema
    setInert(false);
  }

  function playOpenEffect(withSound) {
    if (!effectsOn()) return;
    revealing = true;
    setInert(true);
    boardEl.classList.add('is-opening');
    setFeedback('info', 'Preparo il nuovo schema…');
    cells.forEach((c, i) => {
      c.querySelector('.dg').style.setProperty('--i', i);
      if (withSound && i % GEO.n === 0) tick(OPEN_BOARD_MS + i * OPEN_STEP_MS, i / GEO.n);
    });
    openTimer = setTimeout(() => { endOpening(); clearFeedback(); },
                           OPEN_BOARD_MS + cells.length * OPEN_STEP_MS + OPEN_POP_MS);
  }

  /* ---------- Azioni ---------- */

  function prepare(p) {
    puzzle = p;
    applyNames();
    result = Sudoku.evaluate(puzzle);
    wrong = Sudoku.wrongKeys(puzzle);
  }

  function newPuzzle(byUser) {
    endOpening();
    const lvl = levelOf(levelEl.value);
    const step = stepForNext();
    const freq = LogicaLab.settings.getLocal(APP_ID, 'correctFreq');
    const wantValid = Math.random() < (P_VALID[freq] || P_VALID.media);
    let p = null;
    for (let k = 0; k < 5 && !p; k++) {
      try { p = Sudoku.generate(lvl.id, step, Math.floor(Math.random() * 2147483647), wantValid); }
      catch (e) { /* un altro seme */ }
    }
    if (!p) { setFeedback('info', 'Non sono riuscito a preparare lo schema. Riprova con «Cambia schema».'); return; }
    prepare(p);
    marks = new Set();
    history = [];
    finished = false; fix = null;
    fixPane.hidden = true;
    leaveProof();                    // prima di azzerare: la prova di prima era a metà?
    tally = LogicaLab.progress.newTally(lvl.name);
    recorded = false; helped = false;
    hintStep = 0; hintFor = null;
    elapsed = 0;
    clearFeedback();
    render();
    updateStatus();
    updateTimer();
    saveState();
    playOpenEffect(!!byUser);      // il suono parte solo dopo un clic dell'utente
  }

  /* Riprende lo schema lasciato a metà (se c'è). Restituisce true se l'ha ripreso. */
  function restore() {
    const s = LogicaLab.progress.loadGame(APP_ID);
    if (!s || !s.puzzle || s.puzzle.v !== 1 || !s.puzzle.board || s.puzzle.n !== GEO.n ||
        !LEVELS.some(l => l.id === s.level) || s.puzzle.level !== s.level) return false;
    levelEl.value = s.level;
    prepare(s.puzzle);
    marks = new Set(s.marks || []);
    history = s.history || [];
    finished = !!s.finished;
    recorded = !!s.recorded; helped = !!s.helped;
    tally = LogicaLab.progress.newTally(levelOf(s.level).name, s.tally);
    if (s.history && s.history.length) tally.moved = true;
    hintStep = s.hintStep || 0;
    hintFor = s.hintFor || null;
    elapsed = s.elapsed || 0;
    ladder = s.ladder || {};
    fix = s.fix && s.fix.digits ? s.fix : null;
    render();
    updateStatus();
    updateTimer();
    if (fix && !finished) showFixPane();
    return true;
  }

  function solvedMessage(nb, fixed) {
    return '<strong>Ottimo lavoro!</strong> ' +
      (fixed ? 'Hai trovato gli errori e rimesso i numeri giusti.' : 'Hai trovato tutti gli errori.') +
      reasonsHtml() + recordNote(nb) + advanceLadder() + pauseNote();
  }

  function checkMarks() {
    if (finished || fix) return;
    const ck = Sudoku.check(puzzle, [...marks]);
    if (ck.valid) {
      if (marks.size === 0) { setFeedback('hint', 'Non hai segnato nulla. Se pensi che lo schema sia giusto, premi «Zero errori».'); return; }
      wrongAnswer();
      setFeedback('hint', 'Non ancora: in questo schema tutto è al suo posto. Proviamo a ricontrollare con calma, riga per riga.');
      return;
    }
    if (marks.size === 0) {
      setFeedback('hint', 'Non hai ancora segnato nulla. Tocca i numeri che secondo te non vanno.');
      return;
    }
    if (ck.solved) {
      if (LogicaLab.settings.getLocal(APP_ID, 'correzione')) { startFix(); return; }
      const nb = finish(true);
      setFeedback('ok', solvedMessage(nb, false));
    } else if (ck.extra.length === 0) {
      wrongAnswer();
      setFeedback('hint', ck.partial.length
        ? 'Una delle celle che hai segnato fa parte di due numeri scambiati: manca l\'altra. Se vuoi, usa «Fornisci aiuto».'
        : 'Quello che hai segnato va davvero rivisto, ma manca ancora qualcosa. Prova a controllare un\'altra riga, colonna o riquadro: ogni numero deve comparire una volta sola.');
    } else {
      wrongAnswer();
      setFeedback('hint', 'Qualche cella che hai segnato è in realtà al suo posto. Proviamo un altro modo: controlla riga per riga, poi colonna per colonna. Se vuoi, usa «Fornisci aiuto».');
    }
  }

  function claimNoErrors() {
    if (finished || fix) return;
    if (result.valid) {
      const nb = finish(true);
      setFeedback('ok', '<strong>Esatto!</strong> Questo schema è corretto: in ogni riga, colonna e riquadro i numeri da 1 a ' + GEO.n + ' compaiono una volta sola.' +
                        recordNote(nb) + advanceLadder() + pauseNote());
    } else {
      wrongAnswer();
      setFeedback('hint', 'Non ancora: in questo schema c\'è almeno un errore. Riprova a controllare con calma, oppure chiedi un aiuto.');
    }
  }

  /* ---------- Scegli il numero giusto (impostazione «correzione») ---------- */

  const orderedWrong = () => [...wrong].sort((a, b) => Sudoku.indexOfKey(a) - Sudoku.indexOfKey(b));

  function startFix() {
    fix = { digits: {}, tried: {}, active: orderedWrong()[0] };
    hintStep = 0; hintFor = null; clearHinted();
    paintAll();
    showFixPane();
    setFeedback('info', '<strong>Hai trovato tutte le celle da rivedere!</strong> Ora rimetti i numeri giusti: tocca una cella cerchiata in arancione e scegli il numero.');
    saveState();
  }

  function showFixPane() {
    fixPane.hidden = false;
    if (!pad) pad = UI.keypad($('#keypad'), GEO.n, pickDigit);
    updateFixPane();
  }

  function updateFixPane() {
    if (!fix) return;
    const left = orderedWrong().filter(k => !fix.digits[k]);
    const k = fix.active;
    fixTitle.textContent = k
      ? 'Quale numero va in ' + namesNow().cellText(Sudoku.geo.rowOf[Sudoku.indexOfKey(k)], Sudoku.geo.colOf[Sudoku.indexOfKey(k)]) +
        '? (ancora ' + left.length + (left.length === 1 ? ' cella' : ' celle') + ')'
      : '';
    pad.disable(k ? (fix.tried[k] || []) : []);
  }

  function selectFix(key) {
    if (!fix || finished || !wrong.has(key) || fix.digits[key]) return;
    fix.active = key;
    hintStep = 0; hintFor = null;
    paintAll();
    updateFixPane();
    saveState();
  }

  function pickDigit(d) {
    if (!fix || finished || !fix.active) return;
    const k = fix.active;
    const idx = Sudoku.indexOfKey(k);
    const where = namesNow().cellText(GEO.rowOf[idx], GEO.colOf[idx]);
    if (d === Sudoku.solutionDigit(puzzle, k)) {
      fix.digits[k] = d;
      const el = cellEl(k);
      if (el) UI.setDigit(el, d, namesNow().cellLabel(GEO.rowOf[idx], GEO.colOf[idx]) + ', numero ' + d + ' (corretto)');
      const left = orderedWrong().filter(x => !fix.digits[x]);
      if (!left.length) {
        fix.active = null;
        const nb = finish(true);
        setFeedback('ok', solvedMessage(nb, true));
        return;
      }
      fix.active = left.find(x => Sudoku.indexOfKey(x) > idx) || left[0];
      hintStep = 0; hintFor = null;
      setFeedback('info', '<strong>Giusto!</strong> In ' + where + ' va il ' + d + '. Passiamo alla prossima cella.');
    } else {
      wrongAnswer();
      fix.tried[k] = (fix.tried[k] || []).concat([d]);
      setFeedback('hint', 'Il ' + d + ' non va in ' + where + '. Guarda quali numeri mancano nella riga, nella colonna e nel riquadro, poi riprova: puoi farlo quante volte vuoi.');
    }
    paintAll();
    updateFixPane();
    saveState();
  }

  /* I numeri che possono andare in una cella da sistemare, tenendo conto delle celle già note. */
  function candidates(idx) {
    const known = j => (wrong.has(Sudoku.key(j)) ? (fix.digits[Sudoku.key(j)] || 0) : puzzle.board[j]);
    const seen = new Set();
    [GEO.rows[GEO.rowOf[idx]], GEO.cols[GEO.colOf[idx]], GEO.boxes[GEO.boxOf[idx]]].forEach(u => u.forEach(j => { if (j !== idx) seen.add(known(j)); }));
    const out = [];
    for (let d = 1; d <= GEO.n; d++) if (!seen.has(d)) out.push(d);
    return out;
  }

  function giveFixHint() {
    const k = fix.active;
    if (!k) return;
    helped = true;
    tally.hints++;
    if (hintFor !== k) { hintFor = k; hintStep = 0; }
    hintStep = Math.min(hintStep + 1, 3);
    const idx = Sudoku.indexOfKey(k);
    const nm = namesNow(), where = nm.cellText(GEO.rowOf[idx], GEO.colOf[idx]);
    if (hintStep === 1) {
      setFeedback('info', 'Aiuto 1: per ' + where + ' guarda i numeri che mancano nella ' + nm.rowText(GEO.rowOf[idx]) + ', nella ' +
                  nm.colText(GEO.colOf[idx]) + ' e nel ' + Sudoku.boxName(GEO.boxOf[idx]) + '.');
    } else if (hintStep === 2) {
      const c = candidates(idx);
      setFeedback('info', 'Aiuto 2: in ' + where + ' può andare ' + (c.length === 1 ? 'solo il ' + c[0] + '.' : 'uno tra questi numeri: ' + c.join(', ') + '.'));
    } else {
      setFeedback('info', 'Aiuto 3: in ' + where + ' va il ' + Sudoku.solutionDigit(puzzle, k) + '.');
    }
    saveState();
  }

  /* ---------- Aiuto e soluzione ---------- */

  /* Tre livelli di aiuto, ognuno più esplicito del precedente (la logica è in puzzles.js).
     Nessuna penalità: chiedere aiuto è una strategia normale. Quando il tema dell'aiuto cambia, si riparte dal primo. */
  function giveHint() {
    if (finished) return;
    if (fix) { giveFixHint(); return; }
    helped = true;
    tally.hints++;
    const probe = Sudoku.hint(puzzle, [...marks], 1);
    if (probe.id !== hintFor) { hintFor = probe.id; hintStep = 0; }
    hintStep = Math.min(hintStep + 1, 3);
    const h = Sudoku.hint(puzzle, [...marks], hintStep);
    clearHinted();
    if (h.target) {
      const el = cellEl(h.target);
      if (el) el.classList.add('is-hinted');
    }
    setFeedback('info', h.text);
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
    finish(false);
    clearHinted();
    if (result.valid) {
      setFeedback('info feedback--fine', 'Questo schema era corretto: nessuna regola viene violata.');
    } else {
      setFeedback('info feedback--fine', '<strong>Ecco gli errori</strong> (celle cerchiate in arancione):' + reasonsHtml() + '<p>Se vuoi, prova con un nuovo schema.</p>');
    }
  }

  /* ---------- Avvio ---------- */

  LEVELS.forEach(l => {
    const opt = document.createElement('option');
    opt.value = l.id;
    opt.textContent = l.name;
    levelEl.appendChild(opt);
  });

  /* Regole generali del gioco (il pulsante nel pannello a sinistra) */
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
      '<p>In questo allenamento la griglia è già piena: tocca a te scoprire se qualche numero è fuori posto. ' +
      'Un numero cambiato fa ripetere un altro numero nella sua riga, colonna o riquadro; due numeri scambiati di posto, invece, ' +
      'possono lasciare a posto la riga e mettere in disordine le colonne (o il contrario).</p>';
    LogicaLab.ui.dialog('Regole del Sudoku', box);
  }

  function onCell(key) {
    if (revealing) return;
    if (fix) selectFix(key); else toggleMark(key);
  }
  UI.mountKeys(boardEl, GEO.n, onCell);

  /* Durante la correzione i numeri da 1 a 6 si possono digitare anche sulla tastiera. */
  document.addEventListener('keydown', e => {
    if (!fix || finished || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target.tagName || ''))) return;
    const d = parseInt(e.key, 10);
    if (d >= 1 && d <= GEO.n) { e.preventDefault(); pickDigit(d); }
  });

  $('#btn-new').addEventListener('click', () => newPuzzle(true));
  levelEl.addEventListener('change', () => newPuzzle(true));
  btnUndo.addEventListener('click', undo);
  $('#btn-restart').addEventListener('click', restart);
  btnCheck.addEventListener('click', checkMarks);
  btnNone.addEventListener('click', claimNoErrors);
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
      if (e.detail.id === 'coords') { applyNames(); result = Sudoku.evaluate(puzzle); }   // i testi cambiano nome alle celle
      render();
      if (fix && !finished) updateFixPane();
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
      endOpening();
      levelEl.value = p.level;
      prepare(p);
      marks = new Set(); history = []; finished = false; fix = null;
      fixPane.hidden = true;
      tally = LogicaLab.progress.newTally(levelOf(p.level).name);
      recorded = true; helped = false; hintStep = 0; hintFor = null; elapsed = 0;
      clearFeedback();
      render(); updateStatus(); updateTimer(); saveState();
    },
    close: function () {
      endOpening();
      fixPane.hidden = true;
      clearFeedback();
      if (!restore()) newPuzzle();
    }
  });
})();
