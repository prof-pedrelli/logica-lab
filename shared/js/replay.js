/* Logica Lab – «Rifai questa prova».
   La sessione conserva lo schema di ogni prova conclusa; da una tessera lo si può rifare da capo. Rifare non è una prova
   nuova: esito, conteggi, obiettivi, progressi e Traguardi non cambiano. Se riesce, la tessera prende il segno ↻.
   Mentre si rifà, la partita in corso resta salvata com'era (progress.js non scrive) e al ritorno si ripristina.
   Un'app aderisce con LogicaLab.replay.register(appId, { save(), open(puzzle, nomeGrado), close() }), chiamata dopo l'avvio.
   Va caricato dopo session.js e prima dello script dell'app. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.replay = (function () {
  const KEY = 'logicalab.replay.tab';                  // sessionStorage: richiesta fatta da un'altra app
  const APPS = ['sudoku-errori', 'sudoku-regioni', 'star-battle-errori', 'star-battle-ultime-stelle', 'hashi-errori', 'hashi-errori-2-ponti'];
  let app = null;                                      // { id, adapter }
  let corso = null;                                    // { sid, i } mentre si rifà
  let barra = null, testo = null;

  const S = () => LogicaLab.session;
  const active = () => !!corso;
  const supports = id => APPS.indexOf(id) >= 0;

  function percorso(id) {
    const a = (LogicaLab.apps || []).filter(x => x.id === id)[0];
    return a ? (document.body.dataset.root || './') + a.path : '';
  }

  function mostraBarra(msg) {
    if (!barra) {
      barra = document.createElement('div');
      barra.className = 'replay-bar';
      barra.setAttribute('role', 'status');
      testo = document.createElement('p');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn--primary';
      b.textContent = 'Torna alla prova di adesso';
      b.addEventListener('click', exit);
      barra.append(testo, b);
    }
    testo.textContent = msg;
    const col = document.querySelector('.game-col');
    if (col && barra.parentNode !== col) col.insertBefore(barra, col.firstChild);
  }

  function start(sid, i) {
    const e = S().entry(sid, i);
    if (!app || !e || e.app !== app.id || !e.puzzle) return false;
    if (!corso) app.adapter.save();                    // la partita in corso, prima di lasciarla
    corso = { sid: sid, i: i };
    document.documentElement.dataset.rifaccio = 'true';
    mostraBarra('Stai rifacendo la prova ' + (i + 1) + '. Non conta una seconda volta.');
    app.adapter.open(e.puzzle, e.level);
    barra.scrollIntoView({ block: 'nearest' });
    return true;
  }

  /* Dalla tessera: se la prova è di un'altra app, si apre quella. */
  function ask(sid, i) {
    const e = S().entry(sid, i);
    if (!e || !e.puzzle || !supports(e.app)) return;
    if (app && e.app === app.id) { start(sid, i); return; }
    try { sessionStorage.setItem(KEY, JSON.stringify({ sid: sid, i: i })); } catch (err) { return; }
    window.location.href = percorso(e.app);
  }

  /* L'app lo chiama quando la prova rifatta si conclude. */
  function done(solved) {
    if (!corso) return;
    if (solved) S().replayResult(corso.sid, corso.i);
    mostraBarra(solved ? 'Riuscita! La tessera ' + (corso.i + 1) + ' ora ha il segno \u21bb.' : 'Prova ' + (corso.i + 1) + ' rivista.');
  }

  function exit() {
    if (!corso) return;
    corso = null;
    delete document.documentElement.dataset.rifaccio;
    if (barra && barra.parentNode) barra.parentNode.removeChild(barra);
    app.adapter.close();
    if (LogicaLab.actions && LogicaLab.actions.reload) LogicaLab.actions.reload();
    document.dispatchEvent(new CustomEvent('logicalab:session'));
  }

  function register(id, adapter) {
    app = { id: id, adapter: adapter };
    let richiesta = null;
    try { richiesta = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) { /* ignora */ }
    if (richiesta) start(richiesta.sid, richiesta.i);
  }

  /* Se intanto la sessione finisce o se ne prende un'altra, si torna alla partita. */
  document.addEventListener('logicalab:session', function () {
    if (!corso) return;
    const s = S().summary();
    if (!s || s.id !== corso.sid) exit();
  });

  return { active, supports, ask, done, exit, register };
})();
