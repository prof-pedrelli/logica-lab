/* Logica Lab – sessioni di allenamento (condivise da tutte le app).
   - Una sessione parte da sola quando si conclude il primo schema (o si scrive il nome), oppure con start().
   - Attraversa più app: ogni schema concluso viene aggiunto con LogicaLab.session.record().
   - Conta il "tempo di esercizio" solo quando la pagina è visibile e si sta usando.
   - Possono esistere più sessioni insieme (elenco in localStorage). Ogni scheda del browser lavora su UNA
     sessione, ricordata in sessionStorage; se la scheda non ne ha una usa l'ultima sessione attiva.
   - Stati: «attiva»; «in pausa» dopo 40 minuti senza attività (resta salvata); «conclusa» con conclude().
     Ogni sessione si cancella da sola 4 ore dopo l'ultima attività: pensato per computer condivisi.
   - «Attestato scaricato»: segno per sapere se chi conclude ha già scaricato l'attestato.
   Tutto resta sul dispositivo, in localStorage. Nessun account, nessun server. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.session = (function () {
  const KEY = 'logicalab.sessions.v2';        // { sessions: [...], last: id }
  const OLD_KEY = 'logicalab.session.v1';     // formato precedente: una sola sessione (si converte da sola)
  const TAB_KEY = 'logicalab.session.tab';    // sessionStorage: la sessione di questa scheda
  const PAUSE_MS = 40 * 60 * 1000;            // inattività dopo cui la sessione va «in pausa»
  const KEEP_MS = 4 * 60 * 60 * 1000;         // inattività dopo cui la sessione si cancella
  const ACTIVE_WINDOW_MS = 2 * 60 * 1000;     // dopo questo silenzio non si conta più come "esercizio"
  const TICK_MS = 5000;

  // Stato solo in memoria: serve prima che la sessione esista (nome scritto, tempo già trascorso).
  const mem = { firstAt: null, activeMs: 0, name: '', lastInteraction: 0 };

  /* ---------- Archivio ---------- */
  function newSession(fields) {
    const now = Date.now();
    return Object.assign({
      id: now + '-' + Math.random().toString(36).slice(2, 6),
      name: '', title: '', goal: { type: 'libera' },
      startedAt: now, lastActive: now, activeMs: 0, entries: [],
      concludedAt: null, certDownloaded: false
    }, fields);
  }

  function parse(raw) { try { return JSON.parse(raw); } catch (e) { return null; } }

  /* Legge l'archivio, converte il formato vecchio e toglie le sessioni scadute. */
  function readDb() {
    let db = null, changed = false;
    try { db = parse(localStorage.getItem(KEY)); } catch (e) { /* ignora */ }
    if (!db || !Array.isArray(db.sessions)) { db = { sessions: [], last: null }; }
    try {
      const old = parse(localStorage.getItem(OLD_KEY));
      if (old && old.entries) {
        db.sessions.push(newSession({
          id: String(old.id || Date.now()), name: old.name || '',
          startedAt: old.startedAt, lastActive: old.lastActive, activeMs: old.activeMs || 0, entries: old.entries
        }));
        db.last = db.sessions[db.sessions.length - 1].id;
        changed = true;
      }
      if (localStorage.getItem(OLD_KEY) !== null) { localStorage.removeItem(OLD_KEY); }
    } catch (e) { /* ignora */ }
    const now = Date.now();
    const kept = db.sessions.filter(x => now - x.lastActive <= KEEP_MS);
    if (kept.length !== db.sessions.length) { db.sessions = kept; changed = true; }
    if (db.last && !kept.some(x => x.id === db.last)) { db.last = null; changed = true; }
    if (changed) writeDb(db);
    return db;
  }
  function writeDb(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignora */ }
  }
  function notify() { document.dispatchEvent(new CustomEvent('logicalab:session')); }
  // Un'altra scheda ha cambiato le sessioni: aggiorna anche questa.
  window.addEventListener('storage', function (e) { if (e.key === KEY) notify(); });

  function tabId() { try { return sessionStorage.getItem(TAB_KEY); } catch (e) { return null; } }
  function setTab(id) {
    try { if (id) sessionStorage.setItem(TAB_KEY, id); else sessionStorage.removeItem(TAB_KEY); } catch (e) { /* ignora */ }
  }

  function status(s) {
    if (s.concludedAt) return 'conclusa';
    return Date.now() - s.lastActive > PAUSE_MS ? 'in pausa' : 'attiva';
  }
  function find(db, id) { return id ? db.sessions.find(x => x.id === id) || null : null; }

  /* Cambia una sessione (per id) rileggendo l'archivio: due schede non si sovrascrivono. */
  function update(id, fn) {
    const db = readDb();
    const s = find(db, id);
    if (!s) return null;
    fn(s, db);
    writeDb(db);
    return s;
  }

  /* La sessione attiva di questa scheda, oppure null (se non c'è, è in pausa o conclusa). */
  function current() {
    const db = readDb();
    const tid = tabId();
    const s = tid ? find(db, tid) : find(db, db.last);
    return s && status(s) === 'attiva' ? s : null;
  }

  /* Crea una nuova sessione attiva in questa scheda. */
  function create(fields) {
    const db = readDb();
    const s = newSession(fields);
    db.sessions.push(s);
    db.last = s.id;
    writeDb(db);
    setTab(s.id);
    return s;
  }

  function ensure() {
    let s = current();
    if (!s) {
      s = create({ name: mem.name || '', startedAt: mem.firstAt || Date.now(), activeMs: mem.activeMs });
      mem.activeMs = 0; mem.firstAt = null;
    }
    return s;
  }

  /* Registra uno schema concluso. e = { app, appTitle, level, solved } */
  function record(e) {
    const s = ensure();
    update(s.id, function (x, db) {
      x.entries.push({ app: e.app, appTitle: e.appTitle, level: e.level, solved: !!e.solved, at: Date.now() });
      x.lastActive = Date.now();
      db.last = x.id;
    });
    notify();
  }

  function getName() {
    const s = current();
    return (s && s.name) || mem.name || '';
  }
  function setName(name) {
    mem.name = name;
    const s = name.trim() ? ensure() : current();
    if (s) update(s.id, x => { x.name = name; x.lastActive = Date.now(); });
  }

  /* ---------- Gestione delle sessioni (per i riquadri e i menu) ---------- */

  /* Inizia una sessione nuova in questa scheda. f = { name, title, goal: { type: 'libera'|'schemi'|'minuti', n } } */
  function start(f) {
    f = f || {};
    const s = create({
      name: f.name || mem.name || '', title: f.title || '',
      goal: f.goal && f.goal.type ? { type: f.goal.type, n: f.goal.n } : { type: 'libera' },
      activeMs: 0
    });
    mem.name = s.name; mem.activeMs = 0; mem.firstAt = null;
    notify();
    return s.id;
  }

  /* Passa a un'altra sessione di questa scheda; se era in pausa riprende da ora. false se non esiste o è conclusa. */
  function switchTo(id) {
    const db = readDb();
    const s = find(db, id);
    if (!s || s.concludedAt) return false;
    s.lastActive = Date.now();
    db.last = s.id;
    writeDb(db);
    setTab(s.id);
    notify();
    return true;
  }

  /* Conclude una sessione (default: quella di questa scheda). Resta consultabile per 4 ore, attestato compreso. */
  function conclude(id) {
    id = id || (current() || {}).id;
    const s = id && update(id, function (x) { x.concludedAt = Date.now(); x.lastActive = Date.now(); });
    if (s && tabId() === id) setTab(null);
    notify();
    return !!s;
  }

  /* Cancella subito una sessione (default: quella di questa scheda). */
  function remove(id) {
    id = id || tabId();
    if (!id) return;
    const db = readDb();
    db.sessions = db.sessions.filter(x => x.id !== id);
    if (db.last === id) db.last = null;
    writeDb(db);
    if (tabId() === id) setTab(null);
    notify();
  }

  /* Vecchio nome di remove(): chiude la sessione cancellando tutto, nome compreso. */
  function end() {
    remove(tabId() || (current() || {}).id);
    mem.name = ''; mem.activeMs = 0; mem.firstAt = null;
  }

  function markCertDownloaded(id) {
    id = id || (current() || {}).id;
    if (id) update(id, x => { x.certDownloaded = true; });
    notify();
  }

  /* ---------- Riepiloghi ---------- */
  function summarize(s) {
    const byApp = {};
    s.entries.forEach(e => {
      const a = byApp[e.app] = byApp[e.app] || { app: e.app, title: e.appTitle, tried: 0, solved: 0, levels: {} };
      a.tried++;
      if (e.solved) a.solved++;
      a.levels[e.level] = (a.levels[e.level] || 0) + 1;
    });
    const apps = Object.keys(byApp).map(k => byApp[k]);
    return {
      id: s.id, name: s.name, title: s.title, goal: s.goal,
      status: status(s), startedAt: s.startedAt, lastActive: s.lastActive,
      concludedAt: s.concludedAt, expiresAt: s.lastActive + KEEP_MS, certDownloaded: !!s.certDownloaded,
      activeMs: s.activeMs,
      total: s.entries.length, solved: s.entries.filter(e => e.solved).length,
      apps: apps, single: apps.length === 1 ? apps[0] : null
    };
  }

  /* Riepilogo per pannello e attestato: la sessione di questa scheda (o quella indicata), null se non c'è. */
  function summary(id) {
    if (id) { const s = find(readDb(), id); return s ? summarize(s) : null; }
    const s = current();
    return s ? summarize(s) : null;
  }

  /* Tutte le sessioni sul dispositivo (anche in pausa o concluse), la più recente per prima. */
  function list() {
    const tid = tabId();
    return readDb().sessions.slice().sort((a, b) => b.lastActive - a.lastActive)
      .map(s => Object.assign(summarize(s), { inQuestaScheda: s.id === tid }));
  }

  /* ---------- Tempo di esercizio in linguaggio naturale, approssimato ---------- */
  function hoursText(n) { return n === 1 ? 'un\'ora' : n + ' ore'; }

  function approxText(ms) {
    const m = Math.round(ms / 60000);
    if (m < 5) return 'pochi minuti';
    if (m < 53) {
      const r = Math.round(m / 5) * 5;
      const d = m - r;
      return (d < 0 ? 'quasi ' : d > 0 ? 'poco più di ' : 'circa ') + r + ' minuti';
    }
    const h = Math.floor(m / 60), rem = m % 60;
    if (rem >= 53) return 'quasi ' + hoursText(h + 1);
    if (rem < 5) return 'circa ' + hoursText(h);
    if (rem < 15) return 'poco più di ' + hoursText(h);
    if (rem < 25) return 'circa ' + hoursText(h) + ' e un quarto';
    if (rem < 40) return 'circa ' + hoursText(h) + ' e mezza';
    return 'circa ' + hoursText(h) + ' e tre quarti';
  }

  function clockText(ts) {
    return new Date(ts).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- Misura del tempo di esercizio ---------- */
  function noteInteraction() {
    const now = Date.now();
    if (!mem.firstAt || now - mem.lastInteraction > PAUSE_MS) mem.firstAt = now;
    mem.lastInteraction = now;
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    document.addEventListener(ev, noteInteraction, { passive: true }));

  setInterval(function () {
    if (document.hidden) return;
    const now = Date.now();
    if (now - mem.lastInteraction > ACTIVE_WINDOW_MS) return;
    const s = current();
    if (s) {
      update(s.id, function (x) { x.activeMs += TICK_MS; x.lastActive = now; });
      mem.activeMs = 0; mem.firstAt = null;
    }
    else { mem.activeMs += TICK_MS; }
  }, TICK_MS);

  /* ---------- Pannello "La mia sessione" (si monta in un contenitore) ---------- */
  function mountPanel(el) {
    el.classList.add('stack');

    const field = document.createElement('div');
    field.className = 'field';
    const label = document.createElement('label');
    label.htmlFor = 'ses-name';
    label.textContent = 'Il tuo nome';
    const input = document.createElement('input');
    input.type = 'text'; input.id = 'ses-name'; input.className = 'text-input'; input.maxLength = 40;
    input.addEventListener('input', () => setName(input.value));
    field.append(label, input);

    const meta = document.createElement('p');
    meta.className = 'ses-meta';
    const empty = document.createElement('p');
    empty.className = 'ses-note';
    empty.textContent = 'Quando concludi uno schema, qui vedrai il riepilogo della tua sessione.';
    const list = document.createElement('ul');
    list.className = 'ses-list';

    const row = document.createElement('div');
    row.className = 'row';
    const bView = document.createElement('button');
    bView.type = 'button'; bView.className = 'btn'; bView.textContent = 'Vedi l\'attestato';
    bView.addEventListener('click', () => LogicaLab.certificate.open());
    const bEnd = document.createElement('button');
    bEnd.type = 'button'; bEnd.className = 'btn'; bEnd.textContent = 'Concludi sessione';
    bEnd.addEventListener('click', () => LogicaLab.certificate.open({ ending: true }));
    row.append(bView, bEnd);

    const note = document.createElement('p');
    note.className = 'ses-note';
    note.textContent = 'Se più persone usano questo computer, concludi la sessione prima di lasciare il posto.';

    el.append(field, meta, empty, list, row, note);

    function render() {
      const s = summary();
      if (document.activeElement !== input) input.value = getName();
      empty.hidden = !!(s && s.total > 0);
      meta.hidden = !s;
      list.innerHTML = '';
      if (!s) return;
      let t = 'Iniziata alle ' + clockText(s.startedAt);
      if (LogicaLab.settings && LogicaLab.settings.getGlobal('showTimer')) {
        t += ' · tempo di esercizio: ' + approxText(s.activeMs);
      }
      meta.textContent = t;
      s.apps.forEach(a => {
        const li = document.createElement('li');
        li.textContent = a.title + ': ' + a.tried + (a.tried === 1 ? ' schema esaminato' : ' schemi esaminati') +
                         ', ' + a.solved + (a.solved === 1 ? ' risolto' : ' risolti');
        const lv = document.createElement('div');
        lv.className = 'ses-note';
        lv.textContent = Object.keys(a.levels).map(k => k + ' ' + a.levels[k]).join(' · ');
        li.appendChild(lv);
        list.appendChild(li);
      });
    }

    document.addEventListener('logicalab:session', render);
    document.addEventListener('logicalab:settings', e => { if (e.detail.id === 'showTimer') render(); });
    setInterval(render, 30000);          // aggiorna il tempo ogni tanto
    render();
  }

  return { current, record, getName, setName, end, summary, approxText, clockText, mountPanel,
           start, switchTo, conclude, remove, markCertDownloaded, list };
})();
