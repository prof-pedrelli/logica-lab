/* Logica Lab – misure per migliorare le app (solo di Logica Lab: non fa parte del nucleo comune).
   Si registra soltanto: l'app non cambia comportamento e chi si allena non vede niente.
   - Un riepilogo per prova, aggiornato mentre si lavora (così restano anche le prove lasciate a metà).
   - Niente nomi, testi scritti, avatar, identificativi di sessione o di lezione; nessun invio in rete.
     Ogni riga ha un numero casuale, solo per riconoscere i doppioni quando si uniscono più file.
   - I dati sono quelli di una lezione: si cancellano quando inizia la successiva (nuovo codice, nuova lezione senza
     codice, o 2 ore di silenzio), e comunque dopo 7 giorni.
   - Si consegnano con «Copia i dati» (consegna.js); il docente può anche leggerli da docente/dati.html.
   Va caricato nel <head>, dopo suite.js, così vede anche gli errori di avvio.
   Le app chiamano: prova, rifai, conto, fine, lascia, mossa, annulla, ricomincia, utile.
   Test: node shared/js/misure.test.js */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.misure = (function () {
  const KEY = 'logicalab.misure.v1';            // { prove: [...], guasti: [...], lezione: {...} }
  const VISTE_KEY = 'logicalab.misure.viste.v1'; // { k, apps, at }: serve solo a sapere se è il primo incontro; non si esporta
  const GIORNI = 7;
  const MAX_PROVE = 1500, MAX_GUASTI = 50, MAX_PER_PROVA = 5;
  const FERMO_MS = 2 * 60 * 1000;                // dopo questo silenzio il tempo non si conta
  const LEZIONE_MS = 2 * 60 * 60 * 1000;         // durata massima di una lezione

  let corrente = null;          // id della prova sullo schermo
  let pronto = null;            // da quando lo schema si può toccare (in questa apertura di pagina)
  let azione = 0;               // ultimo gesto
  let effetti = 0;              // quante volte un gesto ha fatto qualcosa
  let secondi = 0;              // secondi non ancora salvati

  const adesso = () => Date.now();
  const due = n => (n < 10 ? '0' : '') + n;
  function giorno(ts) { const d = new Date(ts); return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()); }

  function leggiChiave(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function scriviChiave(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } }

  /* Toglie ciò che ha 7 giorni o più. */
  function scadute(voci, ora) {
    const limite = giorno(ora - (GIORNI - 1) * 24 * 60 * 60 * 1000);
    return voci.filter(v => v.giorno >= limite);
  }
  function leggi() {
    const db = leggiChiave(KEY) || {};
    return { prove: Array.isArray(db.prove) ? db.prove : [], guasti: Array.isArray(db.guasti) ? db.guasti : [], lezione: db.lezione || null };
  }
  function pulisci(ora) {
    const db = leggi();
    const prove = scadute(db.prove, ora || adesso()), guasti = scadute(db.guasti, ora || adesso());
    if (prove.length !== db.prove.length || guasti.length !== db.guasti.length) scriviChiave(KEY, { prove: prove, guasti: guasti, lezione: db.lezione });
  }
  function cancella() {
    try { localStorage.removeItem(KEY); localStorage.removeItem(VISTE_KEY); } catch (e) { /* ignora */ }
    corrente = null;
  }

  /* Cambia la prova con quell'id; con soloAperta non tocca quelle già concluse o lasciate. */
  function cambia(id, soloAperta, fn) {
    if (!id) return;
    const db = leggi();
    const p = db.prove.find(x => x.id === id);
    if (!p || (soloAperta && p.esito !== 'aperta')) return;
    fn(p);
    scriviChiave(KEY, db);
  }
  const rifacendo = () => !!(LogicaLab.replay && LogicaLab.replay.active());
  /* Mentre si rifà una prova si scrive solo sul riepilogo del rifacimento, mai su quello della partita. */
  const scrivibile = p => !rifacendo() || !!p.rifacimento;
  /* La prova sullo schermo, se è ancora in corso. */
  function inCorso(fn) { cambia(corrente, true, p => { if (scrivibile(p)) fn(p); }); }

  /* ---------- Il codice dello schema ---------- */

  function codice(puzzle, valido) {
    if (puzzle.stars && puzzle.regions) {          // Star Battle «trova gli errori» non ha un seme: lo schema intero, compatto
      return 'SB' + puzzle.n + '-' + puzzle.regions.join('') + '-' + puzzle.stars.map(s => s[1]).join('');
    }
    if (puzzle.k !== undefined) return 'SB' + puzzle.n + 'k' + puzzle.k + '-s' + puzzle.seed;
    return puzzle.level + '-p' + puzzle.step + '-s' + puzzle.seed + (valido ? '-ok' : '');
  }

  /* ---------- La lezione a cui appartengono i dati ---------- */

  /* k riconosce la lezione (non si esporta); codice è quello del docente; fino è la scadenza. */
  function contesto() {
    const L = LogicaLab.lesson;
    if (!L) return { k: null };
    const st = L.sync();
    if (st.off) {
      const a = LogicaLab.activity && LogicaLab.activity.current();
      const cod = (a && a.code) || null;
      return { k: 'u' + (cod || st.off.id), codice: cod };
    }
    return st.def ? { k: 'd' + st.def.startedAt, codice: null, fino: st.def.endsAt } : { k: null };
  }
  const numeroCasuale = () => Math.random().toString(36).slice(2, 10);

  /* Da chiamare prima di scrivere: se è iniziata un'altra lezione, toglie i dati di quella di prima.
     Restano le prove fatte dopo la sua fine (dopo = true) e quella sullo schermo. */
  function blocco(db, ora) {
    const c = contesto();
    let m = db.lezione;
    if (m && ora - m.at > LEZIONE_MS) { db.prove = []; db.guasti = []; m = null; }
    else if (m && c.k && m.k && c.k !== m.k) {
      // il codice inserito a lezione senza codice ancora in corso subentra: è la stessa lezione
      const subentra = m.k.charAt(0) === 'd' && c.k.charAt(0) === 'u' && m.fino > ora && !db.prove.some(p => p.dopo);
      if (!subentra) {
        db.prove = db.prove.filter(p => p.dopo || p.id === corrente);
        db.prove.forEach(function (p) { if (!p.dopo) p.ripresa = true; delete p.dopo; });
        db.guasti = [];
        m = null;
      }
    }
    m = m || { k: null, codice: null, fino: 0, num: numeroCasuale(), at: ora };
    if (c.k) { m.k = c.k; m.codice = c.codice; m.fino = c.fino || 0; }
    m.at = ora;
    db.lezione = m;
    return c;
  }
  /* «Concludi attività» nella lezione senza codice. */
  function chiudi() {
    const db = leggi();
    if (!db.lezione) return;
    db.lezione.fino = 0;
    scriviChiave(KEY, db);
  }

  /* ---------- Primo incontro con l'app (nella lezione) ---------- */

  function chiaveLezione() {
    const L = LogicaLab.lesson;
    if (!L) return null;
    const st = L.sync();
    return st.off ? 'u' + st.off.id : st.def ? 'd' + st.def.startedAt : null;
  }
  /* La lezione di default nasce solo con la prima sessione: chi è arrivato prima ci entra. Finita la lezione
     (o dopo 2 ore di silenzio) si riparte. */
  function primoIncontro(appId, ora) {
    let v = leggiChiave(VISTE_KEY);
    const k = chiaveLezione();
    if (!v || ora - v.at > LEZIONE_MS || (v.k && v.k !== k)) v = { k: null, apps: [] };
    const primo = v.apps.indexOf(appId) < 0;
    if (primo) v.apps.push(appId);
    v.k = k || v.k;
    v.at = ora;
    scriviChiave(VISTE_KEY, v);
    return primo;
  }

  /* ---------- Le chiamate delle app ---------- */

  function versioneDi(appId) {
    const V = LogicaLab.version;
    const a = V && V.app(appId);
    return { app: a ? a.versione : '', suite: V ? V.suite().versione : '' };
  }
  function nuovoId() { return 'r' + Math.random().toString(36).slice(2, 12); }

  /* Ripresa: la prova continua in un altro giorno o in un'altra lezione. La lezione resta segnata nella partita salvata
     (tally.mlez), non nei riepiloghi: se cambia, o se è cambiato il giorno, il riepilogo prende il segno. */
  function controllaRipresa(p, tally) {
    const k = chiaveLezione();
    if (p.giorno !== giorno(adesso()) || (tally.mlez && k && tally.mlez !== k)) p.ripresa = true;
    if (k && !tally.mlez) tally.mlez = k;
  }

  function nuovaRiga(appId, puzzle, tally, stato, rifacimento) {
    const db = leggi(), ora = adesso(), v = versioneDi(appId);
    corrente = null;
    const c = blocco(db, ora);
    tally.mid = nuovoId();
    const riga = {
      id: tally.mid, giorno: giorno(ora), app: appId, versione: v.app, suite: v.suite,
      schema: codice(puzzle, stato.valid), grado: tally.level || '',
      passo: typeof puzzle.step === 'number' ? puzzle.step + 1 : '', dimensione: puzzle.n || '', esito: 'aperta',
      tempo: 0, mosse: 0, errori: 0, annullamenti: 0, ricominciamenti: 0, aiuti: 0,
      comeSiUsa: 0, regole: 0, clicSchema: 0, clicSfondo: 0, primoClic: null,
      primoIncontro: primoIncontro(appId, ora), rifacimento: rifacimento, ripresa: false,
      finestra: (window.innerWidth || 0) + 'x' + (window.innerHeight || 0), comandi: [], guasti: []
    };
    controllaRipresa(riga, tally);
    if (db.lezione.k && !c.k) riga.dopo = true;          // la lezione di prima è finita: è della prossima
    db.prove.push(riga);
    if (db.prove.length > MAX_PROVE) db.prove.splice(0, db.prove.length - MAX_PROVE);
    scriviChiave(KEY, db);
    corrente = tally.mid;
  }

  /* La prova che sta sullo schermo (nuova o ripresa). L'id resta nel conto della partita (tally.mid), per ritrovarla.
     stato = { valid, finished, recorded } */
  function azzera() { corrente = null; pronto = null; secondi = 0; azione = adesso(); }
  function prova(appId, puzzle, tally, stato) {
    stato = stato || {};
    azzera();
    if (tally.mid && leggi().prove.some(p => p.id === tally.mid)) {
      corrente = tally.mid;
      cambia(corrente, true, p => controllaRipresa(p, tally));
      return;
    }
    if (stato.finished || stato.recorded) return;              // conclusa prima che si registrasse: niente
    nuovaRiga(appId, puzzle, tally, stato, false);
  }
  /* «Rifai questa prova»: è un tentativo a sé. Se se ne stava rifacendo un'altra, quella resta lasciata. */
  function rifai(appId, puzzle, tally, stato) {
    cambia(corrente, true, p => { if (p.rifacimento) p.esito = 'lasciata'; });
    azzera();
    nuovaRiga(appId, puzzle, tally, stato || {}, true);
  }

  const mio = tally => !!tally && !!corrente && tally.mid === corrente;
  function copiaConto(p, tally) { p.errori = tally.errors || 0; p.aiuti = tally.hints || 0; p.tempo += secondi; secondi = 0; }

  function conto(tally) {
    if (!mio(tally)) return;
    const db = leggi();
    blocco(db, adesso());
    scriviChiave(KEY, db);
    inCorso(p => { copiaConto(p, tally); controllaRipresa(p, tally); });
  }
  function fine(tally, risolta) {
    if (mio(tally)) inCorso(p => { copiaConto(p, tally); p.esito = tally.solution ? 'soluzione' : risolta ? 'risolta' : 'non risolta'; });
  }
  function lascia(tally) { if (mio(tally)) inCorso(p => { copiaConto(p, tally); p.esito = 'lasciata'; }); }

  function primoClic(p) { if (p.primoClic === null && pronto !== null) p.primoClic = Math.round((adesso() - pronto) / 100) / 10; }
  /* Un gesto che ha fatto qualcosa (scelta di un pezzo, di un'isola…) senza essere una mossa. */
  function utile() { effetti++; azione = adesso(); inCorso(primoClic); }
  function segna(campo) { effetti++; azione = adesso(); inCorso(p => { p[campo]++; primoClic(p); }); }
  const mossa = () => segna('mosse');
  function annulla() { effetti++; azione = adesso(); inCorso(p => { p.annullamenti++; }); }
  function ricomincia() { effetti++; azione = adesso(); inCorso(p => { p.ricominciamenti++; }); }

  /* ---------- Errori tecnici: solo tipo, file e riga (mai il messaggio) ---------- */

  function guasto(tipo, file, riga) {
    const g = { tipo: String(tipo || 'Error').slice(0, 30), file: String(file || '').split('?')[0].split('/').slice(-2).join('/').slice(0, 60), riga: riga || 0 };
    const uguale = x => x.tipo === g.tipo && x.file === g.file && x.riga === g.riga;
    const db = leggi();
    const p = corrente && db.prove.find(x => x.id === corrente);
    if (p) {
      if (p.guasti.length >= MAX_PER_PROVA || p.guasti.some(uguale)) return;
      p.guasti.push(g);
    } else {
      if (db.guasti.length >= MAX_GUASTI) return;
      db.guasti.push(Object.assign({ giorno: giorno(adesso()) }, g));
    }
    scriviChiave(KEY, db);
  }

  /* ---------- Lettura per il docente ---------- */

  const COLONNE = [
    ['giorno', 'giorno'], ['app', 'app'], ['versione', 'versione app'], ['suite', 'versione suite'], ['schema', 'codice schema'],
    ['grado', 'grado'], ['passo', 'passo'], ['dimensione', 'dimensione schema'], ['esito', 'esito'], ['tempo', 'tempo (s)'], ['mosse', 'mosse'], ['errori', 'errori'],
    ['annullamenti', 'annullamenti'], ['ricominciamenti', 'ricominciamenti'], ['aiuti', 'aiuti'], ['comeSiUsa', 'aperture Come si usa'],
    ['regole', 'aperture regole'], ['clicSchema', 'clic a vuoto sullo schema'], ['clicSfondo', 'clic sullo sfondo'],
    ['primoClic', 'primo clic (s)'], ['primoIncontro', 'primo incontro'], ['rifacimento', 'rifacimento'], ['ripresa', 'ripresa'], ['finestra', 'finestra'], ['comandi', 'comandi'],
    ['guasti', 'errori tecnici'], ['id', 'numero riga']
  ];
  const testoGuasto = g => g.tipo + ' ' + g.file + ':' + g.riga;
  function cella(p, c) {
    let v = p[c];
    if (c === 'esito' && v === 'aperta') v = 'non conclusa';
    else if (c === 'primoIncontro' || c === 'rifacimento' || c === 'ripresa') v = v === undefined ? '' : v ? 'sì' : 'no';
    else if (c === 'primoClic') v = v === null || v === undefined ? '' : String(v).replace('.', ',');
    else if (c === 'comandi') v = (v || []).join(' + ');
    else if (c === 'guasti') v = (v || []).map(testoGuasto).join(' | ');
    v = v === undefined || v === null ? '' : String(v);
    return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  /* Un file per i fogli di calcolo italiani: separatore «;», virgola decimale. prima = colonne in testa. */
  function tabella(prove, guasti, prima) {
    const colonne = (prima || []).concat(COLONNE);
    const righe = [colonne.map(c => c[1]).join(';')];
    prove.forEach(p => righe.push(colonne.map(c => cella(p, c[0])).join(';')));
    guasti.forEach(g => {
      const p = Object.assign({}, g, { esito: 'errore fuori da una prova', guasti: [g] });
      delete p.tipo; delete p.file; delete p.riga;
      righe.push(colonne.map(c => cella(p, c[0])).join(';'));
    });
    return righe.join('\r\n') + '\r\n';
  }
  function csv() { const db = leggi(); return tabella(db.prove, db.guasti); }

  /* ---------- Gesti sulla pagina ---------- */

  const COMANDI = 'button, a, input, select, textarea, label, summary, option, [role="button"]';
  const dentro = (el, sel) => !!(el && el.closest && el.closest(sel));
  function usato(nome) { inCorso(p => { if (p.comandi.indexOf(nome) < 0) p.comandi.push(nome); }); }

  /* Lo schema è pronto quando è finita l'apparizione e non c'è una finestra aperta. */
  function controllaPronto() {
    if (pronto !== null || !corrente || document.hidden) return;
    const w = document.getElementById('board-wrap');
    if (!w || w.inert || document.querySelector('dialog[open]')) return;
    pronto = azione = adesso();
  }

  function salva() { if (secondi) inCorso(p => { p.tempo += secondi; secondi = 0; }); }

  function ascolta() {
    let giu = null;
    document.addEventListener('pointerdown', function (e) {
      giu = null;
      controllaPronto();
      azione = adesso();
      usato(e.pointerType === 'mouse' ? 'mouse' : 'tocco');
      const t = e.target;
      if (pronto === null || e.button > 0 || dentro(t, 'dialog')) return;
      const schema = dentro(t, '#board-wrap');
      if (schema || dentro(t, '#dock-box .piece')) inCorso(primoClic);
      if (!schema && dentro(t, COMANDI)) return;
      giu = { schema: schema, prima: effetti, x: e.clientX, y: e.clientY, id: e.pointerId };
    }, true);
    /* Se il gesto non ha fatto nulla, è un clic su un'area non modificabile. */
    document.addEventListener('pointerup', function (e) {
      const g = giu;
      giu = null;
      if (!g || e.pointerId !== g.id || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 10) return;
      setTimeout(function () {
        if (effetti !== g.prima) return;
        inCorso(p => { p[g.schema ? 'clicSchema' : 'clicSfondo']++; });
      }, 60);
    }, true);
    document.addEventListener('pointercancel', function () { giu = null; }, true);
    document.addEventListener('keydown', function () { controllaPronto(); azione = adesso(); usato('tastiera'); }, true);
    /* Aperture volute: la prima, automatica, non passa da un clic. */
    document.addEventListener('click', function (e) {
      const campo = dentro(e.target, '.ll-rules-btn') ? 'comeSiUsa' : dentro(e.target, '#btn-rules') ? 'regole' : null;
      if (campo) cambia(corrente, false, p => { if (scrivibile(p)) p[campo]++; });
    }, true);

    setInterval(function () {
      controllaPronto();
    }, 200);
    setInterval(function () {
      if (pronto === null || document.hidden || document.querySelector('dialog[open]') || adesso() - azione > FERMO_MS) return;
      secondi++;
      if (secondi >= 5) salva();
    }, 1000);
    document.addEventListener('visibilitychange', salva);
    window.addEventListener('pagehide', salva);
  }

  /* Una misura che si rompe non deve mai fermare l'app. */
  const sicura = fn => function () { try { return fn.apply(null, arguments); } catch (e) { /* ignora */ } };

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('error', sicura(function (e) {
      const t = e.target;
      if (t && t !== window && (t.src || t.href)) guasto('risorsa', t.src || t.href, 0);
      else guasto(e.error && e.error.name, e.filename, e.lineno);
    }), true);
    window.addEventListener('unhandledrejection', sicura(function (e) { guasto((e.reason && e.reason.name) || 'promessa', '', 0); }));
  }
  sicura(pulisci)();
  if (typeof document !== 'undefined' && document.addEventListener) sicura(ascolta)();

  return {
    prova: sicura(prova), rifai: sicura(rifai), conto: sicura(conto), fine: sicura(fine), lascia: sicura(lascia),
    mossa: sicura(mossa), annulla: sicura(annulla), ricomincia: sicura(ricomincia), utile: sicura(utile),
    codice, guasto, leggi, pulisci, cancella, csv, tabella, salva: sicura(salva), chiudi: sicura(chiudi)
  };
})();
