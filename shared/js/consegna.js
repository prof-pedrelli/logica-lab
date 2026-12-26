/* Logica Lab – consegna dei dati di una lezione (solo di Logica Lab: non fa parte del nucleo comune).
   «Copia i dati» mette negli appunti un testo compatto da incollare nel modulo del docente; l'app non invia nulla.
   Il formato è descritto in docs/formato-dati.md: se cambia, cambia il numero di versione (LLD1 → LLD2).
   testo(db) lo scrive, leggi(testo) lo rilegge (docente/dati.html).
   Va caricato dopo misure.js e activity-code.js. Test: node shared/js/consegna.test.js */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.consegna = (function () {
  const VERSIONE = 'LLD1';
  const SEGNI = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const GRADI = ['Passeggiata', 'Sfida', 'Impresa', 'Leggenda'];
  const LIVELLI = ['esploratore', 'avventuriero', 'esperto', 'maestro'];
  const ESITI = { risolta: 'R', soluzione: 'S', 'non risolta': 'N', lasciata: 'L', aperta: 'A' };
  const COMANDI = { mouse: 'm', tocco: 't', tastiera: 'k' };
  const NUMERI = ['tempo', 'mosse', 'errori', 'annullamenti', 'ricominciamenti', 'aiuti', 'comeSiUsa', 'regole', 'clicSchema', 'clicSfondo'];

  const sigle = () => (LogicaLab.activityCode && LogicaLab.activityCode.APP) || {};
  const nomeApp = s => Object.keys(sigle()).filter(k => sigle()[k] === s)[0] || s;
  const sigla = id => sigle()[id] || id;
  const chiave = (o, v) => Object.keys(o).filter(k => o[k] === v)[0];
  const pulito = s => String(s).replace(/[,;*|=\s]/g, '');

  function controllo(testo) {
    let h = 0;
    for (let i = 0; i < testo.length; i++) h = (h * 31 + testo.charCodeAt(i)) % 1048576;
    return SEGNI[(h >> 15) & 31] + SEGNI[(h >> 10) & 31] + SEGNI[(h >> 5) & 31] + SEGNI[h & 31];
  }

  /* Il codice «grado-p-seme» si riduce al seme (con «+» se lo schema era senza errori): grado e passo ci sono già. */
  function accorcia(p) {
    const m = /^([a-z]+)-p(\d+)-s(\d+)(-ok)?$/.exec(p.schema);
    const g = GRADI.indexOf(p.grado);
    return m && g >= 0 && LIVELLI[g] === m[1] && Number(m[2]) + 1 === p.passo ? m[3] + (m[4] ? '+' : '') : p.schema;
  }
  function allunga(s, g, passo) {
    const m = /^(\d+)(\+?)$/.exec(s);
    return m ? LIVELLI[g - 1] + '-p' + (passo - 1) + '-s' + m[1] + (m[2] ? '-ok' : '') : s;
  }
  const testoGuasto = g => pulito(g.tipo) + ':' + pulito(g.file) + ':' + (g.riga || 0);
  function leggiGuasto(s) {
    const m = /^([^:]*):(.*):(\d+)$/.exec(s);
    return m ? { tipo: m[1], file: m[2], riga: Number(m[3]) } : { tipo: s, file: '', riga: 0 };
  }

  const delGiorno = ts => { const d = new Date(ts), n = x => (x < 10 ? '0' : '') + x; return String(d.getFullYear()).slice(2) + n(d.getMonth() + 1) + n(d.getDate()); };
  /* Le prove della lezione: non quelle fatte dopo la sua fine. */
  const dellaLezione = db => db.prove.filter(p => !p.dopo);
  const vuoto = db => !dellaLezione(db).length && !db.guasti.length;

  function testo(db) {
    const prove = dellaLezione(db), m = db.lezione || {};
    const ultima = prove[prove.length - 1] || {};
    const comandi = Object.keys(COMANDI).filter(c => prove.some(p => (p.comandi || []).indexOf(c) >= 0)).map(c => COMANDI[c]).join('');
    const versioni = [];
    prove.forEach(p => { const v = sigla(p.app) + '=' + p.versione; if (versioni.indexOf(v) < 0) versioni.push(v); });
    const primaVersione = {};
    versioni.forEach(v => { const x = v.split('='); if (!primaVersione[x[0]]) primaVersione[x[0]] = x[1]; });
    const giorno = (ultima.giorno || '').slice(2).replace(/-/g, '') || delGiorno(m.at || Date.now());
    const testa = [VERSIONE, m.codice || '-', m.num || '-', giorno, ultima.finestra || '-', comandi || '-', ultima.suite || '-',
      Object.keys(primaVersione).map(a => a + '=' + primaVersione[a]).join(',')].join('*');
    const righe = prove.map(function (p) {
      const flag = (p.primoIncontro ? 1 : 0) + (p.rifacimento ? 2 : 0) + (p.ripresa ? 4 : 0);
      const campi = [sigla(p.app), GRADI.indexOf(p.grado) + 1, p.passo || '', p.dimensione || '', accorcia(p), ESITI[p.esito] || 'A']
        .concat(NUMERI.map(n => p[n] || 0))
        .concat([p.primoClic === null || p.primoClic === undefined ? '' : Math.round(p.primoClic * 10), flag]);
      if (p.finestra !== ultima.finestra) campi.push('w=' + p.finestra);
      if (p.versione !== primaVersione[sigla(p.app)]) campi.push('v=' + p.versione);
      if (p.guasti && p.guasti.length) campi.push('g=' + p.guasti.map(testoGuasto).join('|'));
      return campi.join(',');
    }).concat(db.guasti.map(g => '!' + testoGuasto(g)));
    const corpo = testa + ';' + righe.map(r => r + ';').join('');
    return corpo + '*' + controllo(corpo);
  }

  /* Rilegge un testo: null se è incompleto o alterato. Spazi e a capo aggiunti incollando non contano. */
  function leggi(t) {
    t = String(t || '').replace(/\s+/g, '');
    const fine = t.lastIndexOf('*');
    const corpo = t.slice(0, fine);
    if (t.indexOf(VERSIONE + '*') !== 0 || controllo(corpo) !== t.slice(fine + 1)) return null;
    const pezzi = corpo.split(';');
    const h = pezzi.shift().split('*');
    pezzi.pop();
    const versioni = {};
    (h[7] || '').split(',').forEach(v => { const x = v.split('='); if (x[0]) versioni[x[0]] = x[1]; });
    const r = { codice: h[1] === '-' ? '' : h[1], numero: h[2], giorno: '20' + h[3].slice(0, 2) + '-' + h[3].slice(2, 4) + '-' + h[3].slice(4), prove: [], guasti: [] };
    const comandi = h[5] === '-' ? [] : h[5].split('').map(c => chiave(COMANDI, c));
    pezzi.forEach(function (riga) {
      if (riga.charAt(0) === '!') { r.guasti.push(Object.assign({ giorno: r.giorno }, leggiGuasto(riga.slice(1)))); return; }
      const c = riga.split(',');
      const g = Number(c[1]), passo = c[2] === '' ? '' : Number(c[2]);
      const flag = Number(c[17]);
      const p = {
        giorno: r.giorno, app: nomeApp(c[0]), versione: versioni[c[0]] || '', suite: h[6], schema: allunga(c[4], g, passo),
        grado: GRADI[g - 1] || '', passo: passo, dimensione: c[3] === '' ? '' : Number(c[3]), esito: chiave(ESITI, c[5]),
        primoClic: c[16] === '' ? null : Number(c[16]) / 10,
        primoIncontro: !!(flag & 1), rifacimento: !!(flag & 2), ripresa: !!(flag & 4),
        finestra: h[4], comandi: comandi, guasti: [], id: h[2] + '-' + (r.prove.length + 1)
      };
      NUMERI.forEach((n, i) => { p[n] = Number(c[6 + i]); });
      c.slice(18).forEach(function (x) {
        if (x.indexOf('w=') === 0) p.finestra = x.slice(2);
        else if (x.indexOf('v=') === 0) p.versione = x.slice(2);
        else if (x.indexOf('g=') === 0) p.guasti = x.slice(2).split('|').map(leggiGuasto);
      });
      r.prove.push(p);
    });
    return r;
  }

  /* Tutti i resoconti in un testo incollato (per esempio una colonna del foglio delle risposte), senza doppioni:
     dello stesso resoconto resta la copia con più prove. */
  function raccogli(incollato) {
    const trovati = String(incollato || '').match(new RegExp(VERSIONE + '\\*[\\s\\S]*?;\\s*\\*[' + SEGNI + ']{4}', 'g')) || [];
    const buoni = {};
    let rotti = String(incollato || '').split(VERSIONE + '*').length - 1 - trovati.length, doppi = 0;
    trovati.forEach(function (t) {
      const r = leggi(t);
      if (!r) { rotti++; return; }
      const k = [r.codice, r.numero, r.giorno].join('|');
      if (buoni[k]) doppi++;
      if (!buoni[k] || r.prove.length >= buoni[k].prove.length) buoni[k] = r;
    });
    return { resoconti: Object.keys(buoni).map(k => buoni[k]), rotti: rotti, doppi: doppi };
  }

  /* ---------- Il pulsante ---------- */

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  const attuali = () => { LogicaLab.misure.salva(); return LogicaLab.misure.leggi(); };
  function ciSonoDati() { return !vuoto(attuali()); }

  /* Pulsante, conferma e, se il browser non permette di copiare, il testo già selezionato. */
  function riquadro(classe) {
    const box = el('div', 'stack');
    const b = el('button', classe || 'btn', 'Copia i dati della lezione');
    b.type = 'button';
    const esito = el('p', 'ses-note');
    esito.setAttribute('role', 'status');
    const area = el('textarea', 'text-input');
    area.readOnly = true; area.rows = 3; area.hidden = true;
    area.setAttribute('aria-label', 'Dati della lezione');
    const fatto = () => { area.hidden = true; esito.textContent = 'Dati copiati. Adesso incollali nel modulo che trovi su Classroom.'; };
    function aMano() {
      area.hidden = false; area.focus(); area.select();
      let riuscito = false;
      try { riuscito = document.execCommand('copy'); } catch (e) { /* ignora */ }
      if (riuscito) fatto();
      else esito.textContent = 'Il testo è selezionato: copialo con Ctrl+C (Cmd+C sul Mac), poi incollalo nel modulo.';
    }
    b.addEventListener('click', function () {
      const db = attuali();
      if (vuoto(db)) { esito.textContent = 'Non ci sono ancora dati da copiare.'; return; }
      area.value = testo(db);
      if (!navigator.clipboard) { aMano(); return; }
      navigator.clipboard.writeText(area.value).then(fatto, aMano);
    });
    box.append(b, esito, area);
    return box;
  }

  /* Nella Home: per riprovare, o se la lezione è finita da sola. */
  function mountHome() {
    const main = document.querySelector('main');
    if (!main || !document.getElementById('gruppi') || !ciSonoDati()) return;
    const card = el('section', 'card stack');
    card.setAttribute('aria-labelledby', 'dati-lezione-h');
    const h = el('h2', '', 'Dati dell\u2019ultima lezione');
    h.id = 'dati-lezione-h';
    card.append(h, el('p', 'ses-note', 'Servono a migliorare le app e non contengono nomi. Se il docente li chiede, copiali e incollali nel suo modulo.'), riquadro());
    main.appendChild(card);
  }

  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', mountHome);

  return { VERSIONE, testo, leggi, raccogli, riquadro, ciSonoDati, mountHome };
})();
