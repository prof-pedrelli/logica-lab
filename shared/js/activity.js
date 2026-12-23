/* Logica Lab – l'«attività» della modalità lezione (solo di Logica Lab: non fa parte del nucleo comune).
   Un codice lezione apre un'attività: tutte le sessioni fatte sul dispositivo finché è aperta sono dello stesso
   studente o della stessa coppia (session.js le segna con il suo id e mostra solo quelle).
   - Senza attività non cambia nulla.
   - Partite a metà e progressi dell'attività stanno in chiavi a parte (vedi progress.js).
   - Alla riapertura: scaduta la durata (o cambiato il giorno) l'attività si chiude da sola; altrimenti si chiede
     se è la stessa persona. «Riapertura» = scheda nuova del browser, oppure più di 10 minuti senza attività.
   - Chiudere non cancella: l'attività resta fino a 4 ore dopo l'ultima attività. remove() cancella subito.
   Va caricato dopo ui.js e lesson-code.js, prima di progress.js e delle app: decide appena la pagina si apre. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.activity = (function () {
  const KEY = 'logicalab.activity.v1';              // { current: id | null, items: [...] }
  const TAB_KEY = 'logicalab.activity.tab';         // sessionStorage: l'attività già confermata in questa scheda
  const SESSIONS_KEY = 'logicalab.sessions.v2';     // lo scrive session.js: qui si legge soltanto
  const DATI = ['logicalab.progress.v1', 'logicalab.game.v1'];
  const KEEP_MS = 4 * 60 * 60 * 1000;
  const REOPEN_MS = 10 * 60 * 1000;
  const SEGNI = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  function parse(raw) { try { return JSON.parse(raw); } catch (e) { return null; } }
  function read() {
    let db = null;
    try { db = parse(localStorage.getItem(KEY)); } catch (e) { /* ignora */ }
    return db && Array.isArray(db.items) ? db : { current: null, items: [] };
  }
  function write(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignora */ } }
  function find(db, id) { return id ? db.items.find(x => x.id === id) || null : null; }

  function sessions(id) {
    let db = null;
    try { db = parse(localStorage.getItem(SESSIONS_KEY)); } catch (e) { /* ignora */ }
    return ((db && db.sessions) || []).filter(x => x.activity === id);
  }
  /* L'ultimo segno di vita: la pagina aperta (seenAt) o il lavoro in una sessione. */
  function lastActive(a) { return sessions(a.id).reduce((t, s) => Math.max(t, s.lastActive || 0), a.seenAt); }

  /* I nomi scritti nella sessione più recente che ne ha. */
  function who(id) {
    const s = sessions(id).filter(x => (x.name || '').trim()).sort((a, b) => b.lastActive - a.lastActive)[0];
    return s ? { name: s.name.trim(), pair: !!(s.pair && s.names && s.names[0].trim() && s.names[1].trim()) } : { name: '', pair: false };
  }

  function sessionIds(id) { return sessions(id).map(s => s.id); }
  /* Le sessioni come sono salvate (servono al codice del resoconto). */
  function sessionData(id) { return sessions(id); }

  function newId() {
    let s = '';
    for (let i = 0; i < 8; i++) s += SEGNI[Math.floor(Math.random() * SEGNI.length)];
    return s;
  }
  function setTab(id) { try { sessionStorage.setItem(TAB_KEY, id); } catch (e) { /* ignora */ } }
  function tab() { try { return sessionStorage.getItem(TAB_KEY); } catch (e) { return null; } }

  function current() { const db = read(); return find(db, db.current); }
  function currentId() { const a = current(); return a ? a.id : null; }
  function list() { return read().items.slice(); }

  function removeData(id) {
    DATI.forEach(k => { try { localStorage.removeItem(k + ':' + id); } catch (e) { /* ignora */ } });
  }

  /* Toglie le attività ferme da più di 4 ore, con i loro dati. */
  function purge(now) {
    const db = read();
    const via = db.items.filter(a => now - lastActive(a) > KEEP_MS);
    if (!via.length) return;
    via.forEach(a => removeData(a.id));
    db.items = db.items.filter(a => via.indexOf(a) < 0);
    if (db.current && !find(db, db.current)) db.current = null;
    write(db);
  }

  function create(db, code, classe, minuti, now) {
    const a = { id: newId(), code: code, classe: classe, minuti: minuti, startedAt: now, seenAt: now, closedAt: null };
    db.items.push(a);
    db.current = a.id;
    write(db);
    setTab(a.id);
    return a;
  }

  /* Chiude l'attività (senza cancellare): il dispositivo esce dalla modalità lezione. */
  function close(id, now) {
    const db = read();
    const a = find(db, id || db.current);
    if (!a) return false;
    a.closedAt = a.closedAt || now || Date.now();
    if (db.current === a.id) db.current = null;
    write(db);
    return true;
  }

  /* Apre l'attività del codice: { ok: true, activity } o { ok: false, motivo, messaggio }.
     Con lo stesso codice dell'attività aperta si continua quella. Chi chiama ricarica poi la pagina. */
  function start(testo, now) {
    now = now || Date.now();
    const c = LogicaLab.lessonCode.check(testo, now);
    if (!c.ok) return c;
    const a = current();
    if (a && a.code === c.code) return { ok: true, activity: a };
    if (a) close(a.id, now);
    return { ok: true, activity: create(read(), c.code, c.classe, c.minuti, now) };
  }

  /* «Ne inizio una nuova» con lo stesso codice: la precedente si chiude. */
  function restart(now) {
    now = now || Date.now();
    const a = current();
    if (!a) return null;
    close(a.id, now);
    return create(read(), a.code, a.classe, a.minuti, now);
  }

  function seen(now) {
    const db = read();
    const a = find(db, db.current);
    if (!a) return;
    a.seenAt = now || Date.now();
    write(db);
    setTab(a.id);
  }

  /* Cancella un'attività: sessioni, partite e progressi. Serve session.js (già caricato quando lo si chiama). */
  function remove(id) {
    const S = LogicaLab.session;
    sessions(id).forEach(s => S.remove(s.id));
    removeData(id);
    const db = read();
    db.items = db.items.filter(a => a.id !== id);
    if (db.current === id) db.current = null;
    write(db);
  }

  /* Che cosa fare quando si apre una pagina: 'nessuna' | 'continua' | 'chiedi' | 'chiusa'. */
  function onOpen(now) {
    now = now || Date.now();
    purge(now);
    const a = current();
    if (!a) return 'nessuna';
    const altroGiorno = LogicaLab.lessonCode.giorno(a.startedAt) !== LogicaLab.lessonCode.giorno(now);
    const riapertura = tab() !== a.id || now - lastActive(a) > REOPEN_MS;
    if (altroGiorno || (riapertura && now - a.startedAt > a.minuti * 60000)) { close(a.id, now); return 'chiusa'; }
    if (riapertura) return 'chiedi';
    seen(now);
    return 'continua';
  }

  /* ---------- La domanda alla riapertura ---------- */
  function testi(a) {
    const w = who(a.id);
    const ora = new Date(a.startedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    const di = w.name ? 'di ' + w.name : 'iniziata alle ' + ora;
    return w.pair
      ? { domanda: 'Continuate l\u2019attività ' + di + '?', si: 'Continuiamo', no: 'Ne iniziamo una nuova' }
      : { domanda: 'Continui l\u2019attività ' + di + '?', si: 'Continuo', no: 'Ne inizio una nuova' };
  }

  function ask() {
    const a = current();
    if (!a) return;
    const t = testi(a);
    const box = document.createElement('div');
    box.className = 'stack';
    const p = document.createElement('p');
    p.textContent = t.domanda;
    const row = document.createElement('div');
    row.className = 'row';
    let risposto = false, dlg;
    function bottone(testo, cls, fai) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = cls; b.textContent = testo;
      b.addEventListener('click', () => { risposto = true; dlg.close(); fai(); });
      return b;
    }
    row.append(bottone(t.si, 'btn btn--primary', () => seen()), bottone(t.no, 'btn', () => { restart(); location.reload(); }));
    box.append(p, row);
    // senza una risposta non si va avanti: se la finestra viene chiusa, ricompare
    dlg = LogicaLab.ui.dialog('Attività della lezione', box, { noBackdropClose: true, onClose: () => { if (!risposto) ask(); } });
  }

  if (typeof document !== 'undefined' && LogicaLab.ui) {
    const esito = onOpen();
    if (LogicaLab.settings) LogicaLab.settings.applyGlobal();     // se l'attività si è chiusa, il suo tema non vale più
    if (esito === 'chiedi') ask();
    // un'altra scheda ha aperto o chiuso un'attività: questa pagina deve ripartire dai dati giusti
    let mia = currentId();
    window.addEventListener('storage', e => { if (e.key === KEY && currentId() !== mia) location.reload(); });
  }

  return { start, restart, close, remove, current, currentId, list, who, sessionIds, sessionData, seen, onOpen };
})();
