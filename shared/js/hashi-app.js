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

    // Livelli con gli stessi nomi (non giudicanti) delle altre app, tutti sbloccati fin dall'inizio.
    const LEVELS = Hashi.LEVEL_ORDER.map(id => ({
      id: id, name: Hashi.LEVELS[id].name, errors: Hashi.LEVELS[id].errors, steps: Hashi.LEVELS[id].steps.length
    }));
    const P_VALID = { rara: 0.12, media: 0.25, frequente: 0.4 };   // quanti schemi sono già corretti (come Star Battle)
    const PAUSE_EVERY = 5;                                          // messaggio gentile ogni 5 schemi

    // Impostazioni locali (scheda "Solo per questa app" del pannello Impostazioni)
    LogicaLab.settings.registerLocal(APP_ID, [
      LogicaLab.coords.field,
      { id: 'correctFreq', label: 'Quanto spesso lo schema è già corretto', type: 'select', default: 'media',
        options: [['rara', 'Raramente'], ['media', 'A volte'], ['frequente', 'Spesso']] },
      { id: 'openEffect', label: 'Effetto quando appare un nuovo schema', type: 'select', default: 'si',
        options: [['si', 'Dissolvenza e ponti uno alla volta'], ['no', 'Nessun effetto']] },
      { id: 'sounds', label: 'Suoni leggeri durante l\'effetto', type: 'checkbox', default: false }
    ]);

    const $ = sel => document.querySelector(sel);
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
  let lastMove = null;        // come si è mosso il passo dopo l'ultima prova (ladder.js)

    const levelOf = id => LEVELS.find(l => l.id === id) || LEVELS[0];

    /* ---------- Coordinate (shared/js/coords.js) ---------- */

    const styleNow = () => LogicaLab.coords.styleOf(APP_ID);
    /* Imposta i nomi delle celle usati nei testi, secondo l'impostazione «Coordinate». */
    function applyNames() {
      if (puzzle) Hashi.setNames(LogicaLab.coords.names(LogicaLab.coords.textStyle(APP_ID), puzzle.n));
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
      statusEl.textContent = 'Da trovare: al massimo ' +
        lvl.errors + (lvl.errors === 1 ? ' errore' : ' errori');
      // «Isole non collegate» compare solo dove questo tipo di errore può esserci
      const kinds = Hashi.LEVELS[puzzle.level].steps[puzzle.step].kinds;
      splitBtn.hidden = !kinds.includes('gruppi');
      splitBtn.setAttribute('aria-pressed', marks.has('split') ? 'true' : 'false');
    }

    /* Salvataggio continuo: si può chiudere la pagina e riprendere dopo. */
    function saveState() {
      LogicaLab.misure.conto(tally);
      if (history.length) tally.moved = true;
      LogicaLab.progress.saveGame(APP_ID, {
        level: levelEl.value, puzzle: puzzle, marks: [...marks], history: history,
        finished: finished, recorded: recorded, helped: helped, tally: tally, hintStep: hintStep, hintFor: hintFor,
        elapsed: elapsed
      });
    }

    /* ---------- Disegno dello schema (shared/js/hashi-board.js) ---------- */

    const board = LogicaLab.hashiBoard.create({ appId: APP_ID, boardEl: boardEl });

    function render() {
      board.render(puzzle, styleNow());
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
      if (finished || board.isRevealing()) return;
      setMark(key, !marks.has(key));
      history.push(key);
      LogicaLab.misure.mossa();
      saveState();
    }

    /* Annulla l'ultima segnalazione (nessuna conseguenza). */
    function undo() {
      if (finished || history.length === 0) return;
      LogicaLab.misure.annulla();
      const key = history.pop();
      setMark(key, !marks.has(key));
      saveState();
    }

    /* Ricomincia lo stesso schema da capo. */
    function restart() {
      LogicaLab.misure.ricomincia();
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

    /* Il passo con cui nasce il prossimo schema (shared/js/ladder.js). */
  const stepForNext = () => LogicaLab.ladder.passo(APP_ID, levelEl.value, levelOf(levelEl.value).steps);

  /* Si dice solo quando si sale: quando si scende, succede e basta. */
  const advanceLadder = () => lastMove === 'su' ? '<p>Il prossimo schema sarà un po\' più impegnativo.</p>' : '';

  /* ---------- Conclusione di uno schema ---------- */

    /* Una risposta da rivedere. */
    function wrongAnswer() { tally.errors++; saveState(); }

    /* Una prova cambiata senza concluderla, dopo averci lavorato, resta segnata come «lasciata». */
    function leaveProof() {
      LogicaLab.misure.lascia(tally);
      if (recorded || !LogicaLab.progress.touched(tally)) return;
      LogicaLab.session.leave({ app: APP_ID, appTitle: APP_TITLE, level: tally.level, hints: tally.hints, errors: tally.errors });
    LogicaLab.ladder.registra(APP_ID, puzzle.level, levelOf(puzzle.level).steps, tally, true);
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
        LogicaLab.session.record({ app: APP_ID, appTitle: APP_TITLE, level: levelOf(puzzle.level).name, solved: solved, helped: helped,
        hints: tally.hints, errors: tally.errors, solution: tally.solution });
      lastMove = LogicaLab.ladder.registra(APP_ID, puzzle.level, levelOf(puzzle.level).steps, tally);
      }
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

    /* ---------- Effetto di apertura di un nuovo schema (shared/js/hashi-board.js) ---------- */

    const endOpening = () => board.endOpening();
    function playOpenEffect(withSound) {
      board.playOpening(puzzle.bridges.length, withSound,
        () => setFeedback('info', 'Preparo il nuovo schema…'), clearFeedback);
    }

    /* ---------- Azioni ---------- */

    function newPuzzle(byUser) {
      endOpening();
      const lvl = levelOf(levelEl.value);
      leaveProof();                    // prima del nuovo passo: la prova di prima era a metà?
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
      tally = LogicaLab.progress.newTally(lvl.name);
      recorded = false; helped = false;
      hintStep = 0; hintFor = null;
      elapsed = 0;
      clearFeedback();
      render();
      updateStatus();
      updateTimer();
      LogicaLab.misure.prova(APP_ID, puzzle, tally, { valid: result.valid });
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
      render();
      updateStatus();
      if (finished && !result.valid) highlightWrong();
      updateTimer();
      LogicaLab.misure.prova(APP_ID, puzzle, tally, { valid: result.valid, finished: finished, recorded: recorded });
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

    board.bind({
      activate: toggleMark,
      pick: (x, y) => puzzle ? Hashi.pick(puzzle, x, y) : null,
      size: () => puzzle ? puzzle.n : 0,
      active: () => !finished && !board.isRevealing()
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
      if (finished || board.isRevealing() || document.hidden || !puzzle) return;
      elapsed++;
      updateTimer();
      if (elapsed % 10 === 0) saveState();
    }, 1000);

    updateProgress();
    if (!restore()) newPuzzle();
  }

  return { start: start };
})();
