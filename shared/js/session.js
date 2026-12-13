/* Logica Lab – sessione di allenamento (condivisa da tutte le app).
   - Parte da sola quando si conclude il primo schema (o si scrive il nome).
   - Attraversa più app: ogni schema concluso viene aggiunto con LogicaLab.session.record().
   - Conta il "tempo di esercizio" solo quando la pagina è visibile e si sta usando.
   - Scade dopo 40 minuti senza attività, e si azzera con «Concludi sessione»:
     pensato per computer condivisi, il prossimo studente parte da zero.
   Tutto resta in localStorage, su questo dispositivo. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.session = (function () {
  const KEY = 'logicalab.session.v1';
  const IDLE_END_MS = 40 * 60 * 1000;      // inattività dopo cui la sessione scade
  const ACTIVE_WINDOW_MS = 2 * 60 * 1000;  // dopo questo silenzio non si conta più come "esercizio"
  const TICK_MS = 5000;

  // Stato solo in memoria: serve prima che la sessione esista (nome scritto, tempo già trascorso).
  const mem = { firstAt: null, activeMs: 0, name: '', lastInteraction: 0 };

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
  }
  function write(s) {
    try {
      if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY);
    } catch (e) { /* ignora */ }
  }
  function notify() { document.dispatchEvent(new CustomEvent('logicalab:session')); }

  /* La sessione in corso, oppure null (anche se è scaduta). */
  function current() {
    const s = read();
    if (!s) return null;
    if (Date.now() - s.lastActive > IDLE_END_MS) { write(null); return null; }
    return s;
  }

  function ensure() {
    let s = current();
    if (!s) {
      const now = Date.now();
      s = { id: now, name: mem.name || '', startedAt: mem.firstAt || now, lastActive: now,
            activeMs: mem.activeMs, entries: [] };
      mem.activeMs = 0; mem.firstAt = null;
      write(s);
    }
    return s;
  }

  /* Registra uno schema concluso. e = { app, appTitle, level, solved } */
  function record(e) {
    const s = ensure();
    s.entries.push({ app: e.app, appTitle: e.appTitle, level: e.level, solved: !!e.solved, at: Date.now() });
    s.lastActive = Date.now();
    write(s);
    notify();
  }

  function getName() {
    const s = current();
    return (s && s.name) || mem.name || '';
  }
  function setName(name) {
    mem.name = name;
    const s = name.trim() ? ensure() : current();
    if (s) { s.name = name; s.lastActive = Date.now(); write(s); }
  }

  /* Chiude la sessione: cancella tutto, nome compreso. */
  function end() {
    write(null);
    mem.name = ''; mem.activeMs = 0; mem.firstAt = null;
    notify();
  }

  /* Riepilogo per pannello e certificato (null se non c'è sessione). */
  function summary() {
    const s = current();
    if (!s) return null;
    const byApp = {};
    s.entries.forEach(e => {
      const a = byApp[e.app] = byApp[e.app] || { app: e.app, title: e.appTitle, tried: 0, solved: 0, levels: {} };
      a.tried++;
      if (e.solved) a.solved++;
      a.levels[e.level] = (a.levels[e.level] || 0) + 1;
    });
    const apps = Object.keys(byApp).map(k => byApp[k]);
    return {
      name: s.name, startedAt: s.startedAt, activeMs: s.activeMs,
      total: s.entries.length, solved: s.entries.filter(e => e.solved).length,
      apps: apps, single: apps.length === 1 ? apps[0] : null
    };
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
    if (!mem.firstAt || now - mem.lastInteraction > IDLE_END_MS) mem.firstAt = now;
    mem.lastInteraction = now;
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    document.addEventListener(ev, noteInteraction, { passive: true }));

  setInterval(function () {
    if (document.hidden) return;
    const now = Date.now();
    if (now - mem.lastInteraction > ACTIVE_WINDOW_MS) return;
    const s = current();
    if (s) { s.activeMs += TICK_MS; s.lastActive = now; write(s); mem.activeMs = 0; mem.firstAt = null; }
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

  return { current, record, getName, setName, end, summary, approxText, clockText, mountPanel };
})();
