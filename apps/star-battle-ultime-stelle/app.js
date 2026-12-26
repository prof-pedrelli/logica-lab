/* Star Battle: le ultime stelle – logica dell'interfaccia.
   Lo schema è quasi completo: mancano da 1 a 4 stelle (a seconda del grado di difficoltà).
   La generazione e gli aiuti stanno in puzzles.js, i progressi in shared/js/progress.js,
   la sessione e il certificato in shared/js/session.js e certificate.js. */
(function () {
  'use strict';

  const APP_ID = 'star-battle-ultime-stelle';
  const APP_TITLE = 'Star Battle: le ultime stelle';

  // Stessi nomi dei livelli della prima app, tutti sbloccati fin dall'inizio.
  // Qui il livello decide quante stelle mancano (k); la dimensione (sizes) segue il passo (ladder.js).
  const LEVELS = [
    { id: 'esploratore',  name: 'Passeggiata',  k: 1, sizes: [5, 6] },
    { id: 'avventuriero', name: 'Sfida', k: 2, sizes: [5, 6, 7] },
    { id: 'esperto',      name: 'Impresa',      k: 3, sizes: [6, 7, 8] },
    { id: 'maestro',      name: 'Leggenda',      k: 4, sizes: [7, 8] }   // si apre con un patto (levels.js)
  ];
  const PAUSE_EVERY = 5;      // messaggio gentile ogni 5 schemi (come nella prima app)

  // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
  LogicaLab.settings.registerLocal(APP_ID, [
    { id: 'showLetters', label: 'Mostra le lettere sulle regioni', type: 'checkbox', default: true },
    LogicaLab.coords.field,
    { id: 'autoCheck', label: 'Mostra subito i conflitti', type: 'checkbox', default: false,
      help: 'Di solito conviene controllare quando vuoi tu, con «Controlla lo schema».' },
    { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
      options: [['si', 'Dissolvenza e stelle una alla volta'], ['no', 'Nessun effetto']] },
    { id: 'sounds', label: 'Suoni leggeri durante l\'effetto', type: 'checkbox', default: false }
  ]);

  const $ = sel => document.querySelector(sel);
  const boardEl = $('#board');
  const feedbackEl = $('#feedback');
  const levelEl = $('#level');
  const timerEl = $('#timer');
  const statusEl = $('#status');
  const emptyEl = $('#side-empty');
  const gameEl = $('.game-col');
  const modeBtn = $('#btn-mode');
  const paneSes = $('#pane-ses');

  let puzzle = null;            // { n, k, seed, regions, solution, given, missing }
  let marks = [];               // per cella: 0 vuota, 1 segno (•), 2 stella dell'utente
  let history = [];             // mosse, per «Annulla»
  let finished = false;         // schema già concluso (risolto o rivelato)
  let recorded = false;         // progressi già registrati per questo schema
  let hintStep = 0;
  let helped = false;           // in questo schema è stato usato «Aiuto» o la soluzione (per il livello suggerito)
  let tally = LogicaLab.progress.newTally('');   // conto della prova in corso (vedi progress.js)
  let elapsed = 0;              // secondi passati su questo schema
  let sessionDone = 0;          // schemi conclusi in questa visita
  let lastMove = null;          // come si è mosso il passo dopo l'ultima prova (ladder.js)
  let mode = 'star';            // cosa mette il tocco: 'star' | 'mark'
  let focusIdx = 0;
  let view = emptyView();       // evidenziazioni temporanee (conflitti, aiuti)

  function emptyView() { return { wrong: new Set(), unit: new Set(), target: null, revealed: new Set() }; }
  const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  const playerStars = () => marks.reduce((a, m, i) => (m === 2 ? (a.push(i), a) : a), []);
  const lowerFirst = t => t.charAt(0).toLowerCase() + t.slice(1);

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

  /* Il tempo è nascosto di default: si vede solo se lo attivi nelle Impostazioni.
     Si confronta solo con il tuo record. */
  function updateTimer() {
    const show = LogicaLab.settings.getGlobal('showTimer');
    timerEl.hidden = !show;
    if (!show) return;
    const best = (LogicaLab.progress.get(APP_ID).best || {})[bucketOf()];
    timerEl.textContent = '⏱ ' + fmtTime(elapsed) + (best != null ? ' · il tuo record: ' + fmtTime(best) : '');
  }

  const bucketOf = () => levelEl.value + '-' + ((puzzle && puzzle.step || 0) + 1);

  /* Si dice solo quando si sale: quando si scende, succede e basta. */
  const advanceLadder = () => lastMove === 'su' ? '<p>Il prossimo schema sarà un po\' più impegnativo.</p>' : '';

  function updateStatus() {
    if (!puzzle) return;
    const left = puzzle.n - puzzle.given.length - playerStars().length;
    statusEl.textContent = finished ? 'Schema concluso.'
      : left > 0 ? 'Mancano ' + left + (left === 1 ? ' stella.' : ' stelle.')
      : left === 0 ? 'Hai messo tutte le stelle: premi «Controlla lo schema» quando vuoi.'
      : 'Ci sono più stelle del necessario: prova a toglierne qualcuna.';
  }

  /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
  function saveState() {
    LogicaLab.misure.conto(tally);
    if (history.length) tally.moved = true;
    LogicaLab.progress.saveGame(APP_ID, {
      level: levelEl.value, puzzle: puzzle, marks: marks, history: history.slice(-200),
      finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, elapsed: elapsed
    });
  }

  /* ---------- Coordinate (shared/js/coords.js) ---------- */

  /* Imposta i nomi di righe, colonne e celle usati nei testi, secondo l'impostazione «Coordinate». */
  function applyNames() {
    if (puzzle) StarBattle.setNames(LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n));
  }

  /* ---------- Disegno dello schema ---------- */

  function render() {
    const n = puzzle.n;
    const given = new Set(puzzle.given);
    const names = LogicaLab.coords.names(LogicaLab.coords.styleOf(APP_ID), n);
    const auto = LogicaLab.settings.getLocal(APP_ID, 'autoCheck') && !finished
      ? new Set(StarBattle.findConflicts(puzzle, puzzle.given.concat(playerStars())).flatMap(c => c.cells))
      : new Set();
    boardEl.style.setProperty('--n', n);
    boardEl.classList.toggle('hide-letters', !LogicaLab.settings.getLocal(APP_ID, 'showLetters'));
    boardEl.innerHTML = '';
    const firstOfRegion = {};
    if (focusIdx >= n * n) focusIdx = 0;
    let starNo = 0;

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        const reg = puzzle.regions[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cell r' + reg;
        btn.dataset.i = i;
        btn.setAttribute('role', 'gridcell');
        btn.tabIndex = i === focusIdx ? 0 : -1;

        // bordi spessi dove cambia la regione
        if (r === 0 || puzzle.regions[i - n] !== reg) btn.classList.add('b-top');
        if (c === n - 1 || puzzle.regions[i + 1] !== reg) btn.classList.add('b-right');
        if (r === n - 1 || puzzle.regions[i + n] !== reg) btn.classList.add('b-bottom');
        if (c === 0 || puzzle.regions[i - 1] !== reg) btn.classList.add('b-left');

        // lettera nella prima cella (in ordine di lettura) di ogni regione
        if (!(reg in firstOfRegion)) {
          firstOfRegion[reg] = true;
          const letter = document.createElement('span');
          letter.className = 'tag-letter';
          letter.textContent = StarBattle.LETTERS[reg];
          letter.setAttribute('aria-hidden', 'true');
          btn.appendChild(letter);
        }

        let state;
        if (given.has(i)) {
          state = 'stella già messa';
          btn.classList.add('is-given');
          btn.appendChild(starSpan(starNo++));
        } else if (marks[i] === 2) {
          state = 'tua stella';
          btn.classList.add('is-mine');
          btn.appendChild(starSpan(starNo++));
        } else if (marks[i] === 1) {
          state = 'segno';
          const dot = document.createElement('span');
          dot.className = 'dot'; dot.textContent = '•'; dot.setAttribute('aria-hidden', 'true');
          btn.appendChild(dot);
        } else {
          state = 'vuota';
        }
        if (finished) btn.classList.add('is-final');

        const wrong = view.wrong.has(i) || auto.has(i);
        if (wrong) btn.classList.add('is-wrong');
        if (view.unit.has(i)) btn.classList.add('is-hint-unit');
        if (view.target === i || view.revealed.has(i)) btn.classList.add('is-hinted');

        btn.setAttribute('aria-label', names.cellLabel(r, c) + ', regione ' +
          StarBattle.regionName(reg) + ', ' + state + (wrong ? ', da rivedere' : '') +
          (view.target === i ? ', cella suggerita' : ''));
        boardEl.appendChild(btn);
      }
    }
    LogicaLab.coords.mount(boardEl, n, LogicaLab.coords.styleOf(APP_ID));
    updateStatus();
  }

  function starSpan(i) {
    const star = document.createElement('span');
    star.className = 'star';
    star.style.setProperty('--i', i);
    star.textContent = '★';
    star.setAttribute('aria-hidden', 'true');
    return star;
  }

  function focusCell() {
    const el = boardEl.querySelector('[data-i="' + focusIdx + '"]');
    if (el) el.focus();
  }

  /* ---------- Mosse ---------- */

  function resetView() { view = emptyView(); hintStep = 0; }

  function setCell(i, to, record) {
    if (finished || revealing) return;
    const from = marks[i];
    if (from === to) return;
    marks[i] = to;
    if (record !== false) history.push({ i: i, from: from, to: to });
    LogicaLab.misure.mossa();
    resetView();
    clearFeedback();
    render();
    focusCell();
    saveState();
    if (StarBattle.check(puzzle, playerStars()).status === 'solved') complete();
  }

  function onCell(i, forcedMode) {
    if (finished || revealing) return;
    if (puzzle.given.includes(i)) {
      setFeedback('info', 'Questa stella era già al suo posto e non si sposta.');
      return;
    }
    const m = forcedMode || mode;
    const cur = marks[i];
    setCell(i, m === 'star' ? (cur === 2 ? 0 : 2) : (cur === 1 ? 0 : 1));
  }

  /* Annulla l'ultima mossa (nessuna conseguenza). */
  function undo() {
    if (finished || revealing || history.length === 0) return;
    LogicaLab.misure.annulla();
    const h = history.pop();
    marks[h.i] = h.from;
    resetView();
    clearFeedback();
    render();
    saveState();
  }

  /* Ricomincia lo stesso schema da capo. */
  function restart() {
    if (revealing) return;
    LogicaLab.misure.ricomincia();
    marks = new Array(puzzle.n * puzzle.n).fill(0);
    history = []; elapsed = 0;
    finished = false;
    resetView();
    clearFeedback();
    render();
    updateTimer();
    saveState();
  }

  /* ---------- Conclusione di uno schema ---------- */

  /* Una risposta da rivedere. */
  function wrongAnswer() { tally.errors++; saveState(); }

  /* Una prova cambiata senza concluderla, dopo averci lavorato, resta segnata come «lasciata». */
  function leaveProof() {
    LogicaLab.misure.lascia(tally);
    if (recorded || !LogicaLab.progress.touched(tally)) return;
    LogicaLab.session.leave({ app: APP_ID, appTitle: APP_TITLE, level: tally.level, hints: tally.hints, errors: tally.errors });
    if (puzzle && puzzle.level) LogicaLab.ladder.registra(APP_ID, puzzle.level, levelOf(puzzle.level).sizes.length, tally, true);
  }

  /* Restituisce true se è il tuo nuovo tempo migliore. */
  function finish(solved) {
    finished = true;
    let newBest = false;
    if (!recorded) {
      recorded = true;
      LogicaLab.misure.fine(tally, solved);
      const r = LogicaLab.progress.record(APP_ID, solved, elapsed, bucketOf());
      newBest = r.newBest;
      sessionDone++;
      LogicaLab.session.record({ app: APP_ID, appTitle: APP_TITLE, level: levelOf(levelEl.value).name, solved: solved, helped: helped,
        hints: tally.hints, errors: tally.errors, solution: tally.solution });
      lastMove = LogicaLab.ladder.registra(APP_ID, levelEl.value, levelOf(levelEl.value).sizes.length, tally);
    }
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

  function complete() {
    const nb = finish(true);
    resetView();
    render();
    const k = puzzle.k;
    setFeedback('ok', '<strong>Ottimo lavoro!</strong> Hai trovato ' +
      (k === 1 ? 'la stella mancante' : 'le ' + k + ' stelle mancanti') + '.' + recordNote(nb) + advanceLadder() + pauseNote());
  }

  /* ---------- Effetto di apertura di un nuovo schema (come nella prima app) ---------- */

  const OPEN_BOARD_MS = 800, OPEN_STEP_MS = 160, OPEN_POP_MS = 400;   // devono coincidere con style.css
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
    document.querySelectorAll('#board-wrap, .btn-row, .link-row').forEach(el => { el.inert = on; });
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
    const stars = boardEl.querySelectorAll('.star');
    revealing = true;
    setInert(true);
    boardEl.classList.add('is-opening');
    setFeedback('info', 'Preparo il nuovo schema…');
    stars.forEach((s, i) => { if (withSound) tick(OPEN_BOARD_MS + i * OPEN_STEP_MS, i); });
    openTimer = setTimeout(() => { endOpening(); clearFeedback(); },
                           OPEN_BOARD_MS + stars.length * OPEN_STEP_MS + OPEN_POP_MS);
  }

  /* ---------- Azioni ---------- */

  function newPuzzle(byUser, seed) {
    endOpening();
    const level = levelOf(levelEl.value);
    leaveProof();                    // prima del nuovo passo: la prova di prima era a metà?
    // con ?schema= tutta la classe deve avere lo stesso schema: si usa sempre il primo passo
    const step = typeof seed === 'number' ? 0 : LogicaLab.ladder.passo(APP_ID, level.id, level.sizes.length);
    const n = level.sizes[step];
    puzzle = StarBattle.generate(n, level.k, typeof seed === 'number' ? seed : 1 + Math.floor(Math.random() * 99999));
    puzzle.level = level.id;
    puzzle.step = step;
    applyNames();
    marks = new Array(n * n).fill(0);
    history = [];
    finished = false;
    tally = LogicaLab.progress.newTally(level.name);
    recorded = false; helped = false;
    resetView();
    elapsed = 0;
    focusIdx = 0;
    clearFeedback();
    render();
    updateTimer();
    LogicaLab.misure.prova(APP_ID, puzzle, tally);
    saveState();
    playOpenEffect(byUser === true);      // il suono parte solo dopo un clic dell'utente
  }

  /* Riprende lo schema lasciato a metà (se c'è). Restituisce true se l'ha ripreso. */
  function restore() {
    const s = LogicaLab.progress.loadGame(APP_ID);
    if (!s || !s.puzzle || !LEVELS.some(l => l.id === s.level)) return false;
    const p = s.puzzle;
    if (p.k !== levelOf(s.level).k || !Array.isArray(s.marks) || s.marks.length !== p.n * p.n) return false;
    levelEl.value = s.level;
    puzzle = p;
    applyNames();
    marks = s.marks;
    history = s.history || [];
    finished = !!s.finished;
    recorded = !!s.recorded; helped = !!s.helped;
    tally = LogicaLab.progress.newTally(levelOf(s.level).name, s.tally);
    if (s.history && s.history.length) tally.moved = true;
    hintStep = s.hintStep || 0;
    elapsed = s.elapsed || 0;
    resetView();
    render();
    updateTimer();
    LogicaLab.misure.prova(APP_ID, puzzle, tally, { finished: finished, recorded: recorded });
    return true;
  }

  function checkPuzzle() {
    if (finished || revealing) return;
    const res = StarBattle.check(puzzle, playerStars());
    resetView();
    if (res.status === 'solved') { complete(); return; }
    if (res.status === 'conflict' || res.status === 'deadend') wrongAnswer();   // «ok» = fin qui va bene, solo incompleto
    if (res.status === 'conflict') view.wrong = new Set(res.cells);
    if (res.status === 'deadend') view.unit = new Set(res.cells);
    render();
    setFeedback(res.status === 'ok' ? 'info' : 'hint',
      res.status === 'ok' ? res.text : '<strong>Non ancora.</strong> ' + res.text);
  }

  /* Tre livelli di aiuto, ognuno più esplicito del precedente (gli stessi in tutte le app).
     Nessuna penalità: chiedere aiuto è una strategia normale. */
  function giveHint() {
    if (finished || revealing) return;
    helped = true;
    tally.hints++;
    hintStep = Math.min(hintStep + 1, 3);
    const h = StarBattle.hint(puzzle, playerStars(), hintStep);
    view = emptyView();
    if (hintStep < 3) view.unit = new Set(h.cells);      // aiuti 1 e 2: la riga/colonna/regione da guardare
    else {                                               // aiuto 3: la cella della mossa
      view.target = h.target;
      if (h.type === 'conflict') view.wrong = new Set(h.cells);
    }
    render();
    saveState();
    setFeedback('info', 'Aiuto ' + hintStep + ': ' + lowerFirst(h.text) +
      (hintStep < 3 ? ' Se ti serve di più, premi di nuovo «Fornisci aiuto».' : ''));
  }

  /* Chiede conferma prima di mostrare la soluzione, per evitare clic involontari. */
  function askReveal() {
    if (finished || revealing) return;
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
    marks = new Array(puzzle.n * puzzle.n).fill(0);
    puzzle.missing.forEach(i => { marks[i] = 2; });
    view = emptyView();
    view.revealed = new Set(puzzle.missing);
    render();
    setFeedback('info feedback--fine', '<strong>Ecco la soluzione</strong>: le stelle mancanti sono quelle cerchiate in arancione. ' +
      'Prova a capire con quale regola si trovano; se vuoi, passa a un nuovo schema.');
  }

  /* Regole generali del gioco (il pulsante nel pannello a sinistra) */
  function showGeneralRules() {
    const box = document.createElement('div');
    box.innerHTML =
      '<p>Lo Star Battle si gioca su una griglia divisa in regioni colorate. Bisogna mettere delle stelle così:</p>' +
      '<ul>' +
        '<li>in ogni <strong>riga</strong> c\'è esattamente una stella;</li>' +
        '<li>in ogni <strong>colonna</strong> c\'è esattamente una stella;</li>' +
        '<li>in ogni <strong>regione colorata</strong> c\'è esattamente una stella;</li>' +
        '<li>due stelle non possono <strong>toccarsi</strong>, nemmeno in diagonale.</li>' +
      '</ul>' +
      '<p>Ogni schema ha una sola soluzione. Per trovarla aiuta ragionare per <strong>esclusione</strong>: ' +
      'ogni stella esclude le celle intorno a sé e le altre celle della sua riga, colonna e regione. ' +
      'Se in una riga, in una colonna o in una regione resta libera una sola cella, la stella va lì. ' +
      'Con il pulsante «Segno» puoi ricordarti le celle escluse.</p>' +
      '<p>In questo allenamento lo schema è quasi finito: mancano solo le ultime stelle e tocca a te trovarle.</p>';
    LogicaLab.ui.dialog('Regole dello Star Battle', box);
  }

  function setMode(m) {
    mode = m;
    modeBtn.textContent = m === 'star' ? '★ Stella' : '• Segno';
    modeBtn.setAttribute('aria-pressed', m === 'mark' ? 'true' : 'false');
  }

  /* ---------- Avvio ---------- */

  LEVELS.forEach(l => {
    const opt = document.createElement('option');
    opt.value = l.id;
    opt.textContent = l.name;
    levelEl.appendChild(opt);
  });

  $('#btn-new').addEventListener('click', () => newPuzzle(true));
  levelEl.addEventListener('change', () => newPuzzle(true));
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-restart').addEventListener('click', restart);
  $('#btn-check').addEventListener('click', checkPuzzle);
  $('#btn-hint').addEventListener('click', giveHint);
  $('#btn-reveal').addEventListener('click', askReveal);
  $('#btn-rules').addEventListener('click', showGeneralRules);
  modeBtn.addEventListener('click', () => setMode(mode === 'star' ? 'mark' : 'star'));

  // Schema: tocco/clic e tastiera (frecce per muoversi, Invio/Spazio per mettere, S = stella, M = segno)
  boardEl.addEventListener('click', e => {
    const b = e.target.closest('.cell');
    if (!b) return;
    focusIdx = Number(b.dataset.i);
    onCell(focusIdx);
  });
  boardEl.addEventListener('keydown', e => {
    const b = e.target.closest('.cell');
    if (!b || !puzzle) return;
    const n = puzzle.n, i = Number(b.dataset.i), r = (i / n) | 0, c = i % n;
    const to = { ArrowLeft: c > 0 ? i - 1 : i, ArrowRight: c < n - 1 ? i + 1 : i,
                 ArrowUp: r > 0 ? i - n : i, ArrowDown: r < n - 1 ? i + n : i };
    if (e.key in to) {
      e.preventDefault();
      focusIdx = to[e.key];
      boardEl.querySelectorAll('.cell').forEach(x => { x.tabIndex = Number(x.dataset.i) === focusIdx ? 0 : -1; });
      focusCell();
    } else if (e.key === 's' || e.key === 'S') { e.preventDefault(); focusIdx = i; onCell(i, 'star'); }
    else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); focusIdx = i; onCell(i, 'mark'); }
  });

  // Fascia di destra: schede e pannello della sessione
  LogicaLab.session.mountPanel(paneSes);
  document.addEventListener('logicalab:session', updateProgress);

  // Quando cambiano le impostazioni, l'app si aggiorna subito.
  document.addEventListener('logicalab:settings', e => {
    if (e.detail.id === 'showTimer') updateTimer();
    if (e.detail.id === 'coords') applyNames();           // i testi cambiano nome alle celle
    if ((e.detail.id === 'showLetters' || e.detail.id === 'autoCheck' || e.detail.id === 'coords') && puzzle) render();
  });

  // Il tempo scorre solo quando la pagina è visibile e lo schema non è concluso.
  setInterval(() => {
    if (finished || revealing || document.hidden || !puzzle) return;
    elapsed++;
    updateTimer();
    if (elapsed % 10 === 0) saveState();
  }, 1000);

  setMode('star');
  updateProgress();

  // ?schema=1234 nell'indirizzo: tutta la classe gioca lo stesso schema (stesso livello e stessa dimensione, quella del primo passo)
  const urlSeed = Number(new URLSearchParams(location.search).get('schema')) || null;
  const restored = restore();
  if (urlSeed && !(restored && puzzle.seed === urlSeed)) newPuzzle(false, urlSeed);
  else if (!restored) newPuzzle(false);
})();
