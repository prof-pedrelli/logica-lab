/* Star Battle: trova gli errori – logica dell'interfaccia.
   La generazione degli schemi sta in puzzles.js, i progressi in shared/js/progress.js. */
(function () {
  'use strict';

  const APP_ID = 'star-battle-errori';
  const APP_TITLE = 'Star Battle: trova gli errori';

  // Livelli con nomi non giudicanti, tutti sbloccati fin dall'inizio.
  const LEVELS = [
    // errors = quante stelle sono fuori posto; sizes = lato dello schema, un valore per ogni passo (ladder.js)
    { id: 'esploratore',  name: 'Passeggiata', errors: 1, sizes: [5, 6] },
    { id: 'avventuriero', name: 'Sfida',       errors: 2, sizes: [5, 6, 7] },
    { id: 'esperto',      name: 'Impresa',     errors: 3, sizes: [6, 7, 8] },
    { id: 'maestro',      name: 'Leggenda',    errors: 4, sizes: [7, 8, 9] }   // si apre con un patto (levels.js)
  ];
  const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  const P_VALID = { rara: 0.12, media: 0.25, frequente: 0.4 };   // quanti schemi sono già corretti
  const PAUSE_EVERY = 5;                                          // messaggio gentile ogni 5 schemi

  // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
  LogicaLab.settings.registerLocal(APP_ID, [
    { id: 'showLetters', label: 'Mostra le lettere sulle regioni', type: 'checkbox', default: true },
    LogicaLab.coords.field,
    { id: 'correctFreq', label: 'Quanto spesso lo schema è già corretto', type: 'select', default: 'media',
      options: [['rara', 'Raramente'], ['media', 'A volte'], ['frequente', 'Spesso']] },
    { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
      options: [['si', 'Dissolvenza e stelle una alla volta'], ['no', 'Nessun effetto']] },
    { id: 'sounds', label: 'Suoni leggeri durante l\'effetto', type: 'checkbox', default: false }
  ]);

  const $ = sel => document.querySelector(sel);
  const boardEl = $('#board');
  const feedbackEl = $('#feedback');
  const levelEl = $('#level');
  const timerEl = $('#timer');
  const emptyEl = $('#side-empty');
  const statusEl = $('#status');
  const gameEl = $('.game-col');
  const paneSes = $('#pane-ses');

  let puzzle = null;
  let result = null;          // esito di StarBattle.evaluate
  let marked = new Set();     // chiavi "r,c" segnate dall'utente
  let history = [];           // ordine delle segnalazioni, per «Annulla»
  let finished = false;       // schema già concluso (risolto o rivelato)
  let recorded = false;       // progressi già registrati per questo schema
  let hintStep = 0;
  let helped = false;         // in questo schema è stato usato «Aiuto» o la soluzione (per il livello suggerito)
  let tally = LogicaLab.progress.newTally('');   // conto della prova in corso (vedi progress.js)
  let elapsed = 0;            // secondi passati su questo schema
  let sessionDone = 0;        // schemi conclusi in questa visita
  let lastMove = null;        // come si è mosso il passo dopo l'ultima prova (ladder.js)

  /* ---------- Coordinate (shared/js/coords.js) ---------- */

  /* Imposta i nomi di righe, colonne e celle usati nei testi, secondo l'impostazione «Coordinate». */
  function applyNames() {
    if (puzzle) StarBattle.setNames(LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n));
  }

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

  function updateStatus() {
    const e = levelOf(levelEl.value).errors;
    statusEl.textContent = 'Stelle fuori posto: al massimo ' + e + '. Segna tutte quelle che violano una regola.';
  }

  /* Si dice solo quando si sale: quando si scende, succede e basta. */
  const advanceLadder = () => lastMove === 'su' ? '<p>Il prossimo schema sarà un po\' più impegnativo.</p>' : '';

  /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
  function saveState() {
    LogicaLab.misure.conto(tally);
    if (history.length) tally.moved = true;
    LogicaLab.progress.saveGame(APP_ID, {
      level: levelEl.value, puzzle: puzzle, marked: [...marked], history: history,
      finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, elapsed: elapsed
    });
  }

  function render() {
    const n = puzzle.n;
    boardEl.style.setProperty('--n', n);
    boardEl.classList.toggle('hide-letters', !LogicaLab.settings.getLocal(APP_ID, 'showLetters'));
    boardEl.innerHTML = '';
    const starSet = new Set(puzzle.stars.map(s => s.join(',')));
    const names = LogicaLab.coords.names(LogicaLab.coords.styleOf(APP_ID), n);
    const firstOfRegion = {};

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const reg = puzzle.regions[r * n + c];
        const key = r + ',' + c;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cell r' + reg;
        btn.dataset.key = key;
        btn.setAttribute('role', 'gridcell');

        // bordi spessi dove cambia la regione
        if (r === 0 || puzzle.regions[(r - 1) * n + c] !== reg) btn.classList.add('b-top');
        if (c === n - 1 || puzzle.regions[r * n + c + 1] !== reg) btn.classList.add('b-right');
        if (r === n - 1 || puzzle.regions[(r + 1) * n + c] !== reg) btn.classList.add('b-bottom');
        if (c === 0 || puzzle.regions[r * n + c - 1] !== reg) btn.classList.add('b-left');

        // lettera nella prima cella (in ordine di lettura) di ogni regione
        if (!(reg in firstOfRegion)) {
          firstOfRegion[reg] = true;
          const letter = document.createElement('span');
          letter.className = 'tag-letter';
          letter.textContent = String.fromCharCode(65 + reg);
          letter.setAttribute('aria-hidden', 'true');
          btn.appendChild(letter);
        }

        const regionName = StarBattle.regionName(reg);
        if (starSet.has(key)) {
          btn.classList.add('has-star');
          btn.setAttribute('aria-pressed', marked.has(key) ? 'true' : 'false');
          if (marked.has(key)) btn.classList.add('marked');
          const star = document.createElement('span');
          star.className = 'star';
          star.textContent = '★';
          star.setAttribute('aria-hidden', 'true');
          btn.appendChild(star);
          btn.setAttribute('aria-label', names.cellLabel(r, c) + ', regione ' + regionName + ', stella');
          btn.addEventListener('click', () => toggleMark(key));
        } else {
          btn.tabIndex = -1;
          btn.setAttribute('aria-label', names.cellLabel(r, c) + ', regione ' + regionName + ', vuota');
        }
        boardEl.appendChild(btn);
      }
    }
    LogicaLab.coords.mount(boardEl, n, LogicaLab.coords.styleOf(APP_ID));
  }

  function setMark(key, on) {
    const btn = boardEl.querySelector('[data-key="' + key + '"]');
    if (on) marked.add(key); else marked.delete(key);
    if (btn) { btn.classList.toggle('marked', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  }

  function toggleMark(key) {
    if (finished) return;
    setMark(key, !marked.has(key));
    history.push(key);
    LogicaLab.misure.mossa();
    saveState();
  }

  /* Annulla l'ultima segnalazione (nessuna conseguenza). */
  function undo() {
    if (finished || history.length === 0) return;
    LogicaLab.misure.annulla();
    const key = history.pop();
    setMark(key, !marked.has(key));
    saveState();
  }

  /* Ricomincia lo stesso schema da capo. */
  function restart() {
    LogicaLab.misure.ricomincia();
    marked.clear(); history = []; hintStep = 0; elapsed = 0;
    finished = false;
    clearFeedback();
    render();
    updateTimer();
    saveState();
  }

  function highlightWrong() {
    boardEl.querySelectorAll('.cell').forEach(el => {
      el.classList.toggle('is-wrong', result.wrong.has(el.dataset.key));
    });
  }

  function reasonsHtml() {
    return '<ul>' + result.reasons.map(r => '<li>' + r.text + '</li>').join('') + '</ul>';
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
      const lvl = LEVELS.find(l => l.id === levelEl.value);
      LogicaLab.session.record({ app: APP_ID, appTitle: APP_TITLE, level: lvl ? lvl.name : levelEl.value, solved: solved, helped: helped,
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

  /* ---------- Effetto di apertura di un nuovo schema ---------- */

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
    stars.forEach((s, i) => {
      s.style.setProperty('--i', i);
      if (withSound) tick(OPEN_BOARD_MS + i * OPEN_STEP_MS, i);
    });
    openTimer = setTimeout(() => { endOpening(); clearFeedback(); },
                           OPEN_BOARD_MS + stars.length * OPEN_STEP_MS + OPEN_POP_MS);
  }

  /* ---------- Azioni ---------- */

  function newPuzzle(byUser) {
    endOpening();
    const level = levelOf(levelEl.value);
    const freq = LogicaLab.settings.getLocal(APP_ID, 'correctFreq');
    leaveProof();                    // prima del nuovo passo: la prova di prima era a metà?
    const step = LogicaLab.ladder.passo(APP_ID, level.id, level.sizes.length);
    puzzle = StarBattle.generate(level.sizes[step], P_VALID[freq], level.errors);
    puzzle.level = level.id;
    puzzle.step = step;
    applyNames();
    result = StarBattle.evaluate(puzzle);
    marked = new Set();
    history = [];
    finished = false;
    tally = LogicaLab.progress.newTally(level.name);
    recorded = false; helped = false;
    hintStep = 0;
    elapsed = 0;
    clearFeedback();
    render();
    updateStatus();
    updateTimer();
    LogicaLab.misure.prova(APP_ID, puzzle, tally);
    saveState();
    playOpenEffect(!!byUser);      // il suono parte solo dopo un clic dell'utente
  }

  /* Riprende lo schema lasciato a metà (se c'è). Restituisce true se l'ha ripreso. */
  function restore() {
    const s = LogicaLab.progress.loadGame(APP_ID);
    if (!s || !s.puzzle || !LEVELS.some(l => l.id === s.level)) return false;
    levelEl.value = s.level;
    puzzle = s.puzzle;
    applyNames();
    result = StarBattle.evaluate(puzzle);
    marked = new Set(s.marked || []);
    history = s.history || [];
    finished = !!s.finished;
    recorded = !!s.recorded; helped = !!s.helped;
    tally = LogicaLab.progress.newTally((LEVELS.find(l => l.id === s.level) || {}).name, s.tally);
    if (s.history && s.history.length) tally.moved = true;
    hintStep = s.hintStep || 0;
    elapsed = s.elapsed || 0;
    render();
    if (finished && !result.valid) highlightWrong();
    updateStatus();
    updateTimer();
    LogicaLab.misure.prova(APP_ID, puzzle, tally, { finished: finished, recorded: recorded });
    return true;
  }

  function checkMarks() {
    if (finished) return;
    if (result.valid) {
      if (marked.size === 0) { setFeedback('hint', 'Non hai segnato nulla. Se pensi che lo schema sia giusto, premi «Zero errori».'); return; }
      wrongAnswer();
      setFeedback('hint', 'Non ancora: in questo schema le stelle rispettano tutte le regole. Proviamo a ricontrollare riga per riga.');
      return;
    }
    if (marked.size === 0) {
      setFeedback('hint', 'Non hai ancora segnato nessuna stella. Tocca quelle che secondo te violano una regola.');
      return;
    }
    const sameSize = marked.size === result.wrong.size;
    const allIn = [...marked].every(k => result.wrong.has(k));
    if (sameSize && allIn) {
      highlightWrong();
      const nb = finish(true);
      setFeedback('ok', '<strong>Ottimo lavoro!</strong> Hai trovato tutte le stelle da rivedere.' + reasonsHtml() + recordNote(nb) + advanceLadder() + pauseNote());
    } else if (allIn) {
      wrongAnswer();
      setFeedback('hint', 'Le stelle che hai segnato vanno davvero riviste, ma ne manca ancora qualcuna. Prova a pensare: con quale altra stella forma il conflitto?');
    } else {
      wrongAnswer();
      setFeedback('hint', 'Qualche stella segnata rispetta in realtà le regole. Proviamo un altro modo: controlla righe, colonne, regioni e contatti. Se vuoi, usa «Fornisci aiuto».');
    }
  }

  function claimNoErrors() {
    if (finished) return;
    if (result.valid) {
      const nb = finish(true);
      setFeedback('ok', '<strong>Esatto!</strong> Questo schema è corretto: una stella per riga, colonna e regione, e nessun contatto.' + recordNote(nb) + advanceLadder() + pauseNote());
    } else {
      wrongAnswer();
      setFeedback('hint', 'Non ancora: in questo schema c\'è almeno un conflitto. Riprova a controllare con calma, oppure chiedi un aiuto.');
    }
  }

  /* Tre livelli di aiuto, ognuno più esplicito del precedente.
     Nessuna penalità: chiedere aiuto è una strategia normale. */
  const TECHNIQUE = {
    riga: 'conta le stelle di ogni riga, una per una.',
    colonna: 'conta le stelle di ogni colonna, una per una.',
    regione: 'conta le stelle dentro ogni regione colorata.',
    contatto: 'guarda le otto celle attorno a ogni stella: non ci devono essere altre stelle.'
  };

  function giveHint() {
    if (finished) return;
    helped = true;
    tally.hints++;
    hintStep = Math.min(hintStep + 1, 3);
    saveState();

    if (result.valid) {
      const texts = [
        'Aiuto 1: prova a controllare una regola alla volta.',
        'Aiuto 2: conta le stelle di ogni riga, poi di ogni colonna, poi di ogni regione. Infine guarda attorno a ogni stella.',
        'Aiuto 3: in questo schema nessuna regola viene violata. Puoi premere «Zero errori».'
      ];
      setFeedback('info', texts[hintStep - 1]);
      return;
    }

    const first = result.reasons[0];
    if (hintStep === 1) {
      setFeedback('info', 'Aiuto 1: prova a guardare con attenzione ' + first.where + '.');
    } else if (hintStep === 2) {
      setFeedback('info', 'Aiuto 2: qui funziona questa tecnica: ' + TECHNIQUE[first.type]);
    } else {
      const key = [...result.wrong][0];
      const [r, c] = key.split(',').map(Number);
      boardEl.querySelectorAll('.is-hinted').forEach(el => el.classList.remove('is-hinted'));
      const cell = boardEl.querySelector('[data-key="' + key + '"]');
      if (cell) cell.classList.add('is-hinted');
      setFeedback('info', 'Aiuto 3: la stella nella cella ' + LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n).cellText(r, c) + ' è coinvolta in un conflitto (cerchiata in arancione). ' + first.text);
    }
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
    if (result.valid) {
      setFeedback('info feedback--fine', 'Questo schema era corretto: nessuna regola viene violata.');
    } else {
      highlightWrong();
      setFeedback('info feedback--fine', '<strong>Ecco gli errori</strong> (stelle cerchiate in arancione):' + reasonsHtml() + '<p>Se vuoi, prova con un nuovo schema.</p>');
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
      '<p>Lo Star Battle si gioca su una griglia divisa in regioni colorate. Bisogna mettere delle stelle così:</p>' +
      '<ul>' +
        '<li>in ogni <strong>riga</strong> c\'è esattamente una stella;</li>' +
        '<li>in ogni <strong>colonna</strong> c\'è esattamente una stella;</li>' +
        '<li>in ogni <strong>regione colorata</strong> c\'è esattamente una stella;</li>' +
        '<li>due stelle non possono <strong>toccarsi</strong>, nemmeno in diagonale.</li>' +
      '</ul>' +
      '<p>In questo allenamento le stelle sono già al loro posto: tocca a te scoprire se qualcuna viola una regola.</p>';
    LogicaLab.ui.dialog('Regole dello Star Battle', box);
  }

  $('#btn-new').addEventListener('click', newPuzzle);
  levelEl.addEventListener('change', newPuzzle);
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-restart').addEventListener('click', restart);
  $('#btn-check').addEventListener('click', checkMarks);
  $('#btn-none').addEventListener('click', claimNoErrors);
  $('#btn-hint').addEventListener('click', giveHint);
  $('#btn-reveal').addEventListener('click', askReveal);
  $('#btn-rules').addEventListener('click', showGeneralRules);

  // Fascia di destra: schede e pannello della sessione
  LogicaLab.session.mountPanel(paneSes);
  document.addEventListener('logicalab:session', updateProgress);

  // Quando cambiano le impostazioni, l'app si aggiorna subito.
  document.addEventListener('logicalab:settings', e => {
    if (e.detail.id === 'showTimer') updateTimer();
    if ((e.detail.id === 'showLetters' || e.detail.id === 'coords') && puzzle) {
      if (e.detail.id === 'coords') { applyNames(); result = StarBattle.evaluate(puzzle); }   // i testi cambiano nome alle celle
      render();
      if (finished && !result.valid) highlightWrong();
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
})();
