/* Logica Lab – interfaccia comune delle app Hashi «trova gli errori» (un solo ponte, due ponti).
   Lo schema (isole e ponti) è già completo: bisogna scoprire cosa viola le regole.
   La generazione, il controllo e gli aiuti stanno nel motore (shared/js/hashi.js, configurato dal puzzles.js
   di ogni app); i progressi in shared/js/progress.js, la sessione e il certificato in session.js e certificate.js.
   Gli stili stanno in shared/css/hashi.css.

   Uso, nel app.js di ogni app Hashi:
       LogicaLab.hashiApp.start({ appId: 'hashi-errori', title: 'Hashi: trova gli errori', engine: Hashi });

   Il LIVELLO decide quanti errori al massimo ci sono; il PASSO è la progressione dentro il livello
   (schema più grande, errori più sottili, più tipi): avanza da solo ogni volta che si conclude uno schema,
   senza mai tornare indietro. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.hashiApp = (function () {
  'use strict';

  function start(cfg) {

    const APP_ID = cfg.appId;
    const APP_TITLE = cfg.title;
    const Hashi = cfg.engine;                 // il motore (puzzles.js dell'app, creato da shared/js/hashi.js)
    const MAXM = Hashi.maxBridges;            // massimo di ponti tra due isole: 1 o 2
    const MWORD = { 2: 'doppio', 3: 'triplo' };

    // Livelli con gli stessi nomi (non giudicanti) delle altre app, tutti sbloccati fin dall'inizio.
    const LEVELS = Hashi.LEVEL_ORDER.map(id => ({
      id: id, name: Hashi.LEVELS[id].name, errors: Hashi.LEVELS[id].errors, steps: Hashi.LEVELS[id].steps.length
    }));
    const P_VALID = { rara: 0.12, media: 0.25, frequente: 0.4 };   // quanti schemi sono già corretti (come Star Battle)
    const PAUSE_EVERY = 5;                                          // messaggio gentile ogni 5 schemi

    // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
    LogicaLab.settings.registerLocal(APP_ID, [
      LogicaLab.coords.field,
      { id: 'passo', label: 'Progressione dentro il grado di difficoltà', type: 'select', default: 'auto',
        options: [['auto', 'Cresce da sola, passo dopo passo'], ['1', 'Sempre il passo 1 (il più facile)'],
                  ['2', 'Sempre il passo 2'], ['3', 'Sempre il passo 3'], ['4', 'Sempre il passo 4 (il più difficile)']],
        help: 'Vale dal prossimo schema. «Cresce da sola»: dopo ogni schema concluso, il successivo è un po\' più impegnativo.' },
      { id: 'correctFreq', label: 'Quanto spesso lo schema è già corretto', type: 'select', default: 'media',
        options: [['rara', 'Raramente'], ['media', 'A volte'], ['frequente', 'Spesso']] },
      { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
        options: [['si', 'Dissolvenza e ponti uno alla volta'], ['no', 'Nessun effetto']] },
      { id: 'sounds', label: 'Suoni leggeri durante l\'effetto', type: 'checkbox', default: false }
    ]);

    const $ = sel => document.querySelector(sel);
    const NS = 'http://www.w3.org/2000/svg';
    const boardEl = $('#board');
    const feedbackEl = $('#feedback');
    const levelEl = $('#level');
    const timerEl = $('#timer');
    const statusEl = $('#status');
    const splitBtn = $('#btn-split');
    const emptyEl = $('#side-empty');
    const gameEl = $('.game-col');
    const paneSes = $('#pane-ses');

    let puzzle = null;
    let result = null;          // esito di Hashi.evaluate
    let marks = new Set();      // chiavi segnate dall'utente: 'i3' (isola), 'b5' (ponte), 'split'
    let history = [];           // ordine delle segnalazioni, per «Annulla»
    let finished = false;       // schema già concluso (risolto o rivelato)
    let recorded = false;       // progressi già registrati per questo schema
    let hintStep = 0, hintFor = null;
    let helped = false;         // in questo schema è stato usato «Aiuto» o la soluzione (per il livello suggerito)
    let tally = LogicaLab.progress.newTally('');   // conto della prova in corso (vedi progress.js)
    let elapsed = 0;            // secondi passati su questo schema
    let sessionDone = 0;        // schemi conclusi in questa visita
    let ladder = {};            // passo raggiunto in ogni livello (0 = primo)
    let items = [];             // elementi toccabili, in ordine per la tastiera

    const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];

    /* ---------- Coordinate (shared/js/coords.js) ---------- */

    const styleNow = () => LogicaLab.coords.styleOf(APP_ID);
    /* Imposta i nomi delle celle usati nei testi, secondo l'impostazione «Coordinate». */
    function applyNames() {
      if (puzzle) Hashi.setNames(LogicaLab.coords.names(styleNow(), puzzle.n));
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
      // «Isole non collegate» compare solo dove questo tipo di errore può esserci
      const kinds = Hashi.LEVELS[puzzle.level].steps[puzzle.step].kinds;
      splitBtn.hidden = !kinds.includes('gruppi');
      splitBtn.setAttribute('aria-pressed', marks.has('split') ? 'true' : 'false');
    }

    /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
    function saveState() {
      if (history.length) tally.moved = true;
      LogicaLab.progress.saveGame(APP_ID, {
        level: levelEl.value, puzzle: puzzle, marks: [...marks], history: history,
        finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, hintFor: hintFor,
        elapsed: elapsed, ladder: ladder
      });
    }

    /* ---------- Disegno dello schema ---------- */

    function el(tag, attrs, cls, parent) {
      const e = document.createElementNS(NS, tag);
      if (cls) e.setAttribute('class', cls);
      Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k]));
      if (parent) parent.appendChild(e);
      return e;
    }

    const num = v => Math.round(v * 1000) / 1000;
    const pos = isl => LogicaLab.coords.names(styleNow(), puzzle.n).cellText(isl.r, isl.c);

    function dirWord(A, Z) {
      if (Z.r === A.r) return Z.c > A.c ? 'a destra' : 'a sinistra';
      if (Z.c === A.c) return Z.r > A.r ? 'in basso' : 'in alto';
      return 'in diagonale verso ' + pos(Z);
    }

    /* Descrizione a parole di un'isola (per lettori di schermo): numero e direzione dei ponti. */
    function islandLabel(i) {
      const isl = puzzle.islands[i];
      const links = [];
      puzzle.bridges.forEach(b => {
        if (b.a === i) links.push(dirWord(isl, puzzle.islands[b.b]) + (b.m > 1 ? ' (' + MWORD[b.m] + ')' : ''));
        else if (b.b === i) links.push(dirWord(isl, puzzle.islands[b.a]) + (b.m > 1 ? ' (' + MWORD[b.m] + ')' : ''));
      });
      return 'Isola in ' + pos(isl) + ', numero ' + isl.num + ', ' +
        (links.length ? 'ponti: ' + links.join(', ') : 'nessun ponte');
    }
    function bridgeLabel(b) {
      const A = puzzle.islands[b.a], Z = puzzle.islands[b.b];
      return 'Ponte tra l\'isola in ' + pos(A) + ' e l\'isola in ' + pos(Z) +
        (b.m > 1 ? ', ' + MWORD[b.m] : '') + (A.r !== Z.r && A.c !== Z.c ? ', in diagonale' : '');
    }

    function render() {
      const n = puzzle.n;
      boardEl.innerHTML = '';
      const svg = el('svg', { viewBox: '0 0 ' + n + ' ' + n, role: 'group',
                              'aria-label': 'Schema Hashi con ' + puzzle.islands.length + ' isole' }, 'hashi-svg', boardEl);

      // puntini nelle celle vuote: aiutano a leggere righe e colonne
      const occ = new Set(puzzle.islands.map(i => i.r * n + i.c));
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (!occ.has(r * n + c)) el('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.035 }, 'dot', svg);
      }

      const gB = el('g', {}, '', svg);
      const gI = el('g', {}, '', svg);
      items = [];

      puzzle.bridges.forEach((b, bi) => {
        const A = puzzle.islands[b.a], Z = puzzle.islands[b.b];
        const x1 = A.c + 0.5, y1 = A.r + 0.5, x2 = Z.c + 0.5, y2 = Z.r + 0.5;
        const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        const g = el('g', { 'data-key': 'b' + bi, role: 'button', tabindex: -1, 'aria-pressed': 'false',
                            'aria-label': bridgeLabel(b) }, 'bridge', gB);
        g.style.setProperty('--i', bi);
        el('path', { d: 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 }, 'glow', g);
        const offs = b.m > 2 ? [-0.21, 0, 0.21] : b.m > 1 ? [-0.1, 0.1] : [0];
        offs.forEach(o => {
          const ox = -uy * o, oy = ux * o;
          el('path', { d: 'M' + num(x1 + ox) + ' ' + num(y1 + oy) + ' L' + num(x2 + ox) + ' ' + num(y2 + oy), pathLength: 1 }, 'line', g);
        });
        const w = el('text', { x: num((x1 + x2) / 2 - uy * 0.3), y: num((y1 + y2) / 2 + ux * 0.3 + 0.1), 'aria-hidden': 'true' }, 'warn', g);
        w.textContent = '!';
        items.push(g);
      });

      const islandEls = [];
      puzzle.islands.forEach((isl, i) => {
        const cx = isl.c + 0.5, cy = isl.r + 0.5;
        const g = el('g', { 'data-key': 'i' + i, role: 'button', tabindex: -1, 'aria-pressed': 'false',
                            'aria-label': islandLabel(i) }, 'island', gI);
        el('circle', { cx: cx, cy: cy, r: 0.34 }, 'disc', g);
        el('circle', { cx: cx, cy: cy, r: 0.47 }, 'ring', g);
        const t = el('text', { x: cx, y: cy + 0.16, 'aria-hidden': 'true' }, 'num', g);
        t.textContent = isl.num;
        const l = el('text', { x: cx - 0.37, y: cy - 0.3, 'aria-hidden': 'true' }, 'letter', g);
        l.textContent = '';
        const w = el('text', { x: cx + 0.36, y: cy - 0.26, 'aria-hidden': 'true' }, 'warn', g);
        w.textContent = '!';
        islandEls.push(g);
      });
      items = islandEls.concat(items);
      LogicaLab.coords.mount(boardEl, n, styleNow());

      // un solo punto di sosta per la tastiera (poi le frecce), così non ci sono decine di tappe con Tab
      items.forEach(it => it.setAttribute('tabindex', '-1'));
      if (items[0]) items[0].setAttribute('tabindex', '0');

      marks.forEach(k => paint(k, true));
    }

    /* Segna o toglie il segno dall'aspetto di un elemento. */
    function paint(key, on) {
      if (key === 'split') { splitBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); return; }
      const g = boardEl.querySelector('[data-key="' + key + '"]');
      if (!g) return;
      g.classList.toggle('marked', on);
      g.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    function setMark(key, on) {
      if (on) marks.add(key); else marks.delete(key);
      paint(key, on);
    }

    function toggleMark(key) {
      if (finished || revealing) return;
      setMark(key, !marks.has(key));
      history.push(key);
      saveState();
    }

    /* Annulla l'ultima segnalazione (nessuna conseguenza). */
    function undo() {
      if (finished || history.length === 0) return;
      const key = history.pop();
      setMark(key, !marks.has(key));
      saveState();
    }

    /* Ricomincia lo stesso schema da capo. */
    function restart() {
      marks.clear(); history = []; hintStep = 0; hintFor = null; elapsed = 0;
      finished = false;
      clearFeedback();
      render();
      updateStatus();
      updateTimer();
      saveState();
    }

    /* ---------- Evidenziazioni (errori spiegati, aiuti, gruppi) ---------- */

    function clearHinted() {
      boardEl.querySelectorAll('.is-hinted').forEach(e => e.classList.remove('is-hinted'));
      splitBtn.classList.remove('is-hinted');
    }

    function clearGroups() {
      boardEl.querySelectorAll('.island').forEach(g => {
        g.setAttribute('class', g.getAttribute('class').replace(/\bgrp\d\b/g, '').replace(/\s+/g, ' ').trim());
        g.querySelector('.letter').textContent = '';
      });
    }

    /* Due (o tre) gruppi separati: colore e lettera, così il colore non è l'unico indizio. */
    function showGroups() {
      if (!result.groups) return;
      clearGroups();
      result.groups.forEach((gr, i) => {
        const g = boardEl.querySelector('[data-key="i' + i + '"]');
        if (!g) return;
        g.classList.add('grp' + Math.min(gr, 2));
        g.querySelector('.letter').textContent = String.fromCharCode(65 + gr);
      });
    }

    function highlightWrong() {
      result.problems.forEach(pr => pr.elements.forEach(k => {
        const g = boardEl.querySelector('[data-key="' + k + '"]');
        if (g) g.classList.add('is-wrong');
      }));
      showGroups();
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
      updateProgress();
      updateTimer();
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

    const OPEN_BOARD_MS = 800, OPEN_STEP_MS = 90, OPEN_DRAW_MS = 400;   // devono coincidere con style.css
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
      const count = puzzle.bridges.length;
      revealing = true;
      setInert(true);
      boardEl.classList.add('is-opening');
      setFeedback('info', 'Preparo il nuovo schema…');
      if (withSound) for (let i = 0; i < count; i++) tick(OPEN_BOARD_MS + i * OPEN_STEP_MS, i);
      openTimer = setTimeout(() => { endOpening(); clearFeedback(); },
                             OPEN_BOARD_MS + count * OPEN_STEP_MS + OPEN_DRAW_MS);
    }

    /* ---------- Azioni ---------- */

    function newPuzzle(byUser) {
      endOpening();
      const lvl = levelOf(levelEl.value);
      const step = stepForNext();
      const freq = LogicaLab.settings.getLocal(APP_ID, 'correctFreq');
      const wantValid = Math.random() < (P_VALID[freq] || P_VALID.media);
      puzzle = null;
      for (let k = 0; k < 5 && !puzzle; k++) {
        try { puzzle = Hashi.generate(lvl.id, step, Math.floor(Math.random() * 2147483647), wantValid); }
        catch (e) { /* un altro seme */ }
      }
      if (!puzzle) { setFeedback('info', 'Non sono riuscito a preparare lo schema. Riprova con «Cambia schema».'); return; }
      applyNames();
      result = Hashi.evaluate(puzzle);
      marks = new Set();
      history = [];
      finished = false;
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
      if (!s || !s.puzzle || s.puzzle.v !== 1 || !s.puzzle.islands || !LEVELS.some(l => l.id === s.level) || s.puzzle.level !== s.level) return false;
      levelEl.value = s.level;
      puzzle = s.puzzle;
      applyNames();
      result = Hashi.evaluate(puzzle);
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
      render();
      updateStatus();
      if (finished && !result.valid) highlightWrong();
      updateTimer();
      return true;
    }

    function checkMarks() {
      if (finished) return;
      const ck = Hashi.check(puzzle, [...marks]);
      if (ck.valid) {
        if (marks.size === 0) { setFeedback('hint', 'Non hai segnato nulla. Se pensi che lo schema sia giusto, premi «Zero errori».'); return; }
        wrongAnswer();
        setFeedback('hint', 'Non ancora: in questo schema tutto rispetta le regole. Proviamo a ricontrollare con calma, isola per isola.');
        return;
      }
      if (marks.size === 0) {
        setFeedback('hint', 'Non hai ancora segnato nulla. Tocca le isole o i ponti che secondo te violano una regola.');
        return;
      }
      if (ck.solved) {
        highlightWrong();
        const nb = finish(true);
        const next = advanceLadder();
        saveState();
        setFeedback('ok', '<strong>Ottimo lavoro!</strong> Hai trovato tutti gli errori.' + reasonsHtml() + recordNote(nb) + next + pauseNote());
      } else if (ck.extra.length === 0) {
        wrongAnswer();
        setFeedback('hint', 'Quello che hai segnato va davvero rivisto, ma manca ancora qualcosa. Prova a controllare un\'altra regola: numeri, ponti dritti, incroci, ' + (MAXM === 1 ? 'ponti doppi' : 'ponti tripli') + ', collegamenti.');
      } else {
        wrongAnswer();
        setFeedback('hint', 'Qualcosa di ciò che hai segnato rispetta in realtà le regole. Proviamo un altro modo: controlla isola per isola, contando i ponti. Se vuoi, usa «Fornisci aiuto».');
      }
    }

    function claimNoErrors() {
      if (finished) return;
      if (result.valid) {
        const nb = finish(true);
        const next = advanceLadder();
        saveState();
        setFeedback('ok', '<strong>Esatto!</strong> Questo schema è corretto: ogni isola ha i suoi ponti, i ponti sono dritti, non si incrociano, ' +
                          'tra due isole ce n\'è al massimo uno e tutte le isole sono collegate.' + recordNote(nb) + next + pauseNote());
      } else {
        wrongAnswer();
        setFeedback('hint', 'Non ancora: in questo schema c\'è almeno un errore. Riprova a controllare con calma, oppure chiedi un aiuto.');
      }
    }

    /* Tre livelli di aiuto, ognuno più esplicito del precedente (la logica è in puzzles.js).
       Nessuna penalità: chiedere aiuto è una strategia normale. Quando il tema dell'aiuto cambia, si riparte dal primo. */
    function giveHint() {
      if (finished) return;
      helped = true;
      tally.hints++;
      const probe = Hashi.hint(puzzle, [...marks], 1);
      if (probe.id !== hintFor) { hintFor = probe.id; hintStep = 0; }
      hintStep = Math.min(hintStep + 1, 3);
      const h = Hashi.hint(puzzle, [...marks], hintStep);
      clearHinted();
      if (h.target === 'split') { splitBtn.classList.add('is-hinted'); showGroups(); }
      else if (h.target) {
        const g = boardEl.querySelector('[data-key="' + h.target + '"]');
        if (g) g.classList.add('is-hinted');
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
      saveState();
      if (result.valid) {
        setFeedback('info feedback--fine', 'Questo schema era corretto: nessuna regola viene violata.');
      } else {
        highlightWrong();
        setFeedback('info feedback--fine', '<strong>Ecco gli errori</strong> (cerchiati in arancione):' + reasonsHtml() + '<p>Se vuoi, prova con un nuovo schema.</p>');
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
        '<p>L\'Hashi (detto anche «Ponti») si gioca su una griglia con delle isole numerate. Le isole si collegano con dei ponti così:</p>' +
        '<ul>' +
          '<li>il <strong>numero</strong> di un\'isola dice quanti ponti partono da lei' + (MAXM === 1 ? '' : ' (un ponte doppio conta due)') + ';</li>' +
          '<li>i ponti sono linee <strong>dritte</strong>, in orizzontale o in verticale, e vanno da un\'isola alla prima isola che incontrano;</li>' +
          (MAXM === 1
            ? '<li>in questa versione tra due isole c\'è <strong>un solo ponte</strong>, mai due;</li>'
            : '<li>tra due isole ci può essere <strong>un ponte o un ponte doppio</strong>, mai tre;</li>') +
          '<li>i ponti <strong>non si incrociano</strong>;</li>' +
          '<li>tutte le isole devono formare <strong>un unico gruppo</strong>: da ogni isola si arriva a tutte le altre seguendo i ponti.</li>' +
        '</ul>' +
        '<p>In questo allenamento i ponti sono già disegnati: tocca a te scoprire se qualcosa viola una regola. ' +
        'Nei gradi di difficoltà più semplici le isole sono sempre tutte collegate; più avanti può capitare che formino gruppi separati.</p>';
      LogicaLab.ui.dialog('Regole dell\'Hashi', box);
    }

    /* Tastiera: un solo punto di sosta nello schema, poi si naviga con le frecce; Invio o Spazio segnano. */
    boardEl.addEventListener('focusin', e => {
      const it = e.target.closest && e.target.closest('[data-key]');
      if (!it) return;
      items.forEach(x => x.setAttribute('tabindex', x === it ? '0' : '-1'));
    });
    boardEl.addEventListener('keydown', e => {
      const it = e.target.closest && e.target.closest('[data-key]');
      if (!it) return;
      const i = items.indexOf(it);
      let to = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = Math.min(i + 1, items.length - 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = Math.max(i - 1, 0);
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = items.length - 1;
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMark(it.dataset.key); return; }
      if (to >= 0) { e.preventDefault(); items[to].focus(); }
    });
    /* Il tocco si interpreta in base alla distanza (Hashi.pick): i ponti corti sono facili da prendere. */
    function keyAt(e) {
      const svg = boardEl.querySelector('svg');
      if (!svg || !puzzle) return null;
      const r = svg.getBoundingClientRect();
      return Hashi.pick(puzzle, (e.clientX - r.left) / r.width * puzzle.n, (e.clientY - r.top) / r.height * puzzle.n);
    }
    boardEl.addEventListener('click', e => {
      const key = keyAt(e);
      if (key) toggleMark(key);
    });
    boardEl.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      boardEl.style.cursor = !finished && !revealing && keyAt(e) ? 'pointer' : '';
    });

    $('#btn-new').addEventListener('click', () => newPuzzle(true));
    levelEl.addEventListener('change', () => newPuzzle(true));
    splitBtn.addEventListener('click', () => toggleMark('split'));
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
      if (e.detail.id === 'coords' && puzzle) {                  // i testi cambiano nome alle celle
        applyNames();
        result = Hashi.evaluate(puzzle);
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

    /* «Rifai questa prova» (shared/js/replay.js): lo stesso schema, da capo. recorded = true: non conta di nuovo. */
    LogicaLab.replay.register(APP_ID, {
      save: saveState,
      open: function (p) {
        endOpening();
        levelEl.value = p.level;
        puzzle = p;
        applyNames();
        result = Hashi.evaluate(puzzle);
        marks = new Set(); history = []; finished = false;
        tally = LogicaLab.progress.newTally(levelOf(p.level).name);
        recorded = true; helped = false; hintStep = 0; hintFor = null; elapsed = 0;
        clearFeedback();
        render(); updateStatus(); updateTimer(); saveState();
      },
      close: function () {
        endOpening();
        clearFeedback();
        if (!restore()) newPuzzle();
      }
    });
  }

  return { start: start };
})();
