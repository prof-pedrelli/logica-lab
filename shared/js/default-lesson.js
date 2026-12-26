/* Logica Lab – la «lezione» sempre presente e il suo avatar (solo di Logica Lab: non fa parte del nucleo comune).
   - Con il codice del docente la lezione è l'attività di activity.js, che resta com'è: qui se ne ricorda solo l'avatar.
   - Senza codice c'è la lezione di default: parte alla creazione della prima sessione, dura 1 ora, si proroga una volta
     fino a 2 ore. Finisce alla scadenza, con «Concludi attività» o se si cancellano tutte le sue sessioni.
   - NON è un'attività: activity.currentId() resta null, così il nucleo non nasconde sessioni e non cambia testi.
   - L'avatar sta qui, non nella sessione; con la fine della lezione si cancella. Nessun nome, nessun dato personale.
   Va caricato dopo activity.js e session.js. Test: node shared/js/default-lesson.test.js */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.lesson = (function () {
  const KEY = 'logicalab.lesson.v1';                // { known: [id], def: lezione di default | null, off: { id, avatar } | null }
  const SESSIONS_KEY = 'logicalab.sessions.v2';     // lo scrive session.js: qui si legge soltanto
  const MIN = 60 * 1000, ORA = 60 * MIN;
  const DURATA = ORA, MASSIMO = 2 * ORA, AVVISO = 10 * MIN, FERMO = 10 * MIN;

  function parse(raw) { try { return JSON.parse(raw); } catch (e) { return null; } }
  function get(k) { try { return parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function write(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignora */ } }
  function sessions() { const db = get(SESSIONS_KEY); return (db && db.sessions) || []; }
  function officialId() { const a = LogicaLab.activity; return (a && a.currentId && a.currentId()) || null; }

  /* Mette in pari la lezione con quello che è successo (sessioni nuove o cancellate, codice, scadenza). */
  function sync(now) {
    now = now || Date.now();
    const all = sessions(), ids = all.map(s => s.id);
    let st = get(KEY);
    if (!st || !Array.isArray(st.known)) st = { known: ids, def: null, off: null };   // le sessioni già presenti non aprono una lezione
    const aid = officialId();
    if (aid) {
      const prima = st.def && now < st.def.endsAt ? st.def : null;
      const viva = prima && prima.avatar;
      if (!st.off || st.off.id !== aid) st.off = { id: aid, avatar: viva, size: prima && prima.size };   // subentra: l'avatar scelto resta
      else if (!st.off.avatar && viva) st.off.avatar = viva;
      st.def = null;
    } else {
      st.off = null;
      if (st.def && (now >= st.def.endsAt || (st.def.sessions.length && !st.def.sessions.some(id => ids.indexOf(id) >= 0)))) st.def = null;
      all.filter(s => !s.activity && st.known.indexOf(s.id) < 0).forEach(function (s) {
        const nata = parseInt(s.id, 10) || now;                                       // l'id comincia con l'istante di creazione
        if (!st.def) {
          if (now >= nata + DURATA) return;
          st.def = { startedAt: nata, endsAt: nata + DURATA, asked: false, sessions: [], avatar: null, seenAt: now, check: false };
        }
        st.def.sessions.push(s.id);
      });
    }
    st.known = ids;
    write(st);
    return st;
  }

  /* 'ufficiale' | 'default' | null */
  function type(now) { const st = sync(now); return st.off ? 'ufficiale' : st.def ? 'default' : null; }
  function avatar(now) { const st = sync(now); return (st.off || st.def || {}).avatar || null; }
  /* a = [primo, secondo], ognuno { n: 1…15, pose: 'base'|'busto'|'testa' } oppure null. */
  function setAvatar(a, now) {
    const st = sync(now), l = st.off || st.def;
    if (!l) return false;
    l.avatar = a && a.some(Boolean) ? a : null;
    if (st.def) { st.def.check = false; st.def.seenAt = now || Date.now(); }
    write(st);
    return true;
  }
  /* Quanto si vede l'avatar nella colonna («Personalizza»): si azzera con la lezione (computer condivisi). */
  function size(now) { const st = sync(now); return (st.off || st.def || {}).size || 'normale'; }
  function setSize(v, now) {
    const st = sync(now), l = st.off || st.def;
    if (!l) return false;
    l.size = v;
    write(st);
    return true;
  }
  /* Che cosa mostra la zona «Lezione»: orario di inizio, codice (solo lezione ufficiale) e nomi delle sessioni.
     null se non c'è una lezione. */
  function info(now) {
    const st = sync(now), all = sessions();
    let inizio, codice = null, mie;
    if (st.off) {
      const a = LogicaLab.activity.current();
      inizio = a.startedAt; codice = a.code;
      mie = all.filter(s => s.activity === st.off.id);
    } else if (st.def) {
      inizio = st.def.startedAt;
      mie = all.filter(s => st.def.sessions.indexOf(s.id) >= 0);
    } else return null;
    mie = mie.slice().sort((x, y) => (x.startedAt || 0) - (y.startedAt || 0));
    return { startedAt: inizio, code: codice, sessions: mie.map(s => ({ id: s.id, title: String(s.title || '').trim() || 'Senza nome' })) };
  }
  /* La sessione fa parte della lezione in corso? */
  function contains(id, now) {
    const st = sync(now);
    if (st.off) return sessions().some(s => s.id === id && s.activity === st.off.id);
    return !!st.def && st.def.sessions.indexOf(id) >= 0;
  }

  /* Computer condivisi: dopo 10 minuti senza attività la scheda chiede se l'avatar è ancora di chi è lì.
     Va chiamata a ogni gesto: prima controlla quanto si è stati fermi, poi segna il gesto. */
  function touch(now) {
    now = now || Date.now();
    const st = sync(now), d = st.def;
    if (!d) return;
    const ultimo = sessions().reduce((t, s) => d.sessions.indexOf(s.id) >= 0 ? Math.max(t, s.lastActive || 0) : t, d.seenAt);
    if (now - ultimo > FERMO && d.avatar) d.check = true;
    d.seenAt = now;
    write(st);
  }
  function needsCheck(now) { const d = sync(now).def; return !!(d && d.check && d.avatar); }

  /* La proroga si propone una sola volta, negli ultimi 10 minuti. Chi chiama lo fa solo tra una prova e l'altra. */
  function takeOffer(now) {
    now = now || Date.now();
    const st = sync(now), d = st.def;
    if (!d || d.asked || d.endsAt - now > AVVISO) return false;
    d.asked = true;
    write(st);
    return true;
  }
  function extend(now) {
    const st = sync(now);
    if (!st.def) return false;
    st.def.endsAt = st.def.startedAt + MASSIMO;
    write(st);
    return true;
  }
  /* «Concludi attività» nella lezione di default: le sessioni restano, l'avatar si cancella. */
  function conclude(now) { const st = sync(now); st.def = null; write(st); }

  if (typeof document !== 'undefined') sync();

  return { sync, type, avatar, setAvatar, size, setSize, info, contains, touch, needsCheck, takeOffer, extend, conclude };
})();
