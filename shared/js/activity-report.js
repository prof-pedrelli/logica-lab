/* Logica Lab – «Concludi attività» (solo modalità lezione, non fa parte del nucleo comune).
   L'attività è tutta la lezione; concludere una sessione (session-ui.js) è un'altra cosa.
   - open(id): finestra in tre passi: 1. il percorso, sessione per sessione in ordine di tempo (niente punti né posizioni);
     2. salvare il resoconto: immagine PNG con il QR, oppure «Copia codice» (activity-code.js); 3. conferma e cancellazione.
   - Nella Home, le attività chiuse e non ancora cancellate si possono salvare da qui.
   - Il pulsante «Concludi attività» lo mette header.js, quando un'attività è aperta.
   Va caricato dopo session-ui.js, certificate.js, vendor/qrcode.js e activity-code.js, prima di header.js. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.activityReport = (function () {
  const FATTO_KEY = 'logicalab.activity.done';      // sessionStorage: dopo il ricaricamento si conferma la cancellazione
  const GRADI = ['Passeggiata', 'Sfida', 'Impresa', 'Leggenda'];
  const A = () => LogicaLab.activity;
  const S = () => LogicaLab.session;
  const plural = (n, uno, molti) => n + ' ' + (n === 1 ? uno : molti);

  /* ---------- I dati (senza interfaccia) ---------- */
  function ordineGradi(a, b) {
    const i = GRADI.indexOf(a), j = GRADI.indexOf(b);
    return (i < 0 ? GRADI.length : i) - (j < 0 ? GRADI.length : j);
  }
  function conti(sum) {
    const gradi = [];
    sum.path.forEach(p => { if (p.level && gradi.indexOf(p.level) < 0) gradi.push(p.level); });
    return {
      provate: sum.path.length,
      risolte: sum.path.filter(p => p.solved).length,
      senzaAiuti: sum.path.filter(p => p.solved && !p.helped).length,
      gradi: gradi.sort(ordineGradi)
    };
  }
  /* Il percorso dell'attività: le sessioni dalla prima all'ultima, con i loro Traguardi. */
  function percorso(id) {
    const sessioni = A().sessionIds(id).map(sid => S().summary(sid)).filter(Boolean)
      .sort((a, b) => a.startedAt - b.startedAt)
      .map(sum => ({
        sum: sum, conti: conti(sum),
        traguardi: S().traguardi(sum.id).map(t => 'Traguardo ' + t.fasciaNome + ': ' + t.appTitle.replace(/:.*$/, ''))
      }));
    return {
      sessioni: sessioni,
      risolte: sessioni.reduce((n, x) => n + x.conti.risolte, 0),
      scadenza: sessioni.reduce((t, x) => Math.max(t, x.sum.expiresAt), 0)
    };
  }
  function titolo(sum) { return (LogicaLab.sessionText && LogicaLab.sessionText.titleLabel(sum)) || 'Sessione'; }
  function righe(x) {
    const c = x.conti;
    const app = x.sum.apps.map(a => a.title).join(' · ');
    const out = [c.provate
      ? plural(c.risolte, 'prova risolta', 'prove risolte') + ' su ' + c.provate + ' · ' + plural(c.senzaAiuti, 'senza aiuti', 'senza aiuti')
      : 'Nessuna prova conclusa'];
    if (app) out.push(app + (c.gradi.length ? ' · ' + c.gradi.join(', ') : ''));
    return out;
  }

  /* ---------- Il codice e il QR ---------- */
  function codice(id) {
    const a = A().list().filter(x => x.id === id)[0];
    return a ? LogicaLab.activityCode.build(a, A().sessionData(id)) : '';
  }
  /* Il QR del testo, o null se è troppo lungo perfino con la correzione più leggera. */
  function qr(testo) {
    for (const livello of ['M', 'L']) {
      try {
        const q = window.qrcode(0, livello);
        q.addData(testo, 'Alphanumeric');
        q.make();
        return q;
      } catch (e) { /* troppo lungo: si prova il livello successivo */ }
    }
    return null;
  }

  /* ---------- L'immagine del resoconto ---------- */
  function draw(canvas, dati) {
    const W = 1240, PASSO = 40;
    const blocchi = dati.percorso.sessioni.map((x, i) => ({
      testa: (i + 1) + '. ' + titolo(x.sum) + ' – ' + S().clockText(x.sum.startedAt),
      righe: righe(x).concat(x.traguardi.map(t => '★ ' + t))
    }));
    const q = dati.codice ? qr(dati.codice) : null;
    const n = q ? q.getModuleCount() : 0;
    const punto = q ? Math.max(4, Math.floor(640 / n)) : 0;       // pixel interi: il QR resta nitido
    const lato = n * punto;
    const elenco = 420 + blocchi.reduce((h, b) => h + 70 + b.righe.length * PASSO, 0);
    canvas.width = W;
    canvas.height = elenco + (q ? lato + 8 * punto + 80 : 60);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, canvas.height);
    ctx.strokeStyle = '#3b5bdb'; ctx.lineWidth = 8; ctx.strokeRect(30, 30, W - 60, canvas.height - 60);
    function scrivi(testo, x, y, size, weight, color) {
      let s = size;
      do { ctx.font = weight + ' ' + s + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; s -= 2; }
      while (ctx.measureText(testo).width > W - x - 70 && s > 14);
      ctx.fillStyle = color; ctx.fillText(testo, x, y);
    }
    scrivi('◆  LOGICA LAB', 80, 110, 34, '700', '#3b5bdb');
    scrivi('Resoconto della lezione', 80, 180, 56, '700', '#1f2430');
    scrivi(dati.nome || '………………………………', 80, 250, 44, '700', '#2c46b0');
    scrivi('Classe ' + dati.classe + ' · ' + new Date(dati.inizio).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) +
      ' · ' + plural(blocchi.length, 'sessione', 'sessioni') + ' · ' + plural(dati.percorso.risolte, 'prova risolta', 'prove risolte'), 80, 300, 30, '400', '#5a6275');
    let y = 390;
    blocchi.forEach(function (b) {
      scrivi(b.testa, 80, y, 32, '700', '#1f2430');
      b.righe.forEach(r => { y += PASSO; scrivi(r, 120, y, 28, '400', '#1f2430'); });
      y += 70;
    });
    if (q) {
      const x0 = Math.floor((W - lato) / 2), y0 = elenco + 4 * punto;      // 4 punti di margine bianco attorno
      ctx.fillStyle = '#000000';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(x0 + c * punto, y0 + r * punto, punto, punto);
      scrivi('QR per l\u2019insegnante: contiene solo i dati delle prove, senza nomi.', 80, y0 + lato + 4 * punto + 30, 26, '400', '#5a6275');
    } else {
      scrivi('Il codice è troppo lungo per un QR: usa «Copia codice».', 80, elenco, 26, '400', '#5a6275');
    }
  }

  /* ---------- La finestra in tre passi ---------- */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function btn(text, cls, fai) {
    const b = el('button', cls || 'btn', text);
    b.type = 'button';
    b.addEventListener('click', fai);
    return b;
  }

  function open(id) {
    const a = A().list().filter(x => x.id === id)[0];
    if (!a) return;
    const chi = A().who(id);
    const t = (uno, molti) => (chi.pair ? molti : uno);
    const stato = { passo: 1, nome: chi.name, salvato: false };
    const wrap = el('div', 'stack');
    const dati = () => ({ nome: stato.nome.trim(), classe: a.classe, inizio: a.startedAt, percorso: percorso(id), codice: codice(id) });
    let dlg;

    function vai(n) {
      stato.passo = n;
      wrap.textContent = '';
      const titoli = ['Il percorso della lezione', 'Salva il resoconto', 'Conferma'];
      const h = el('h3', '', 'Passo ' + n + ' di 3 · ' + titoli[n - 1]);
      h.tabIndex = -1;
      wrap.appendChild(h);
      [passo1, passo2, passo3][n - 1](dati());
      h.focus();
    }
    function fila() { const r = el('div', 'row'); r.append.apply(r, arguments); wrap.appendChild(r); }

    function passo1(d) {
      wrap.appendChild(el('p', '', 'L\u2019attività è tutta la lezione, con tutte le sue sessioni: concludere una sola sessione è un\u2019altra cosa. ' +
        'Qui ' + t('rivedi', 'rivedete') + ' il percorso, poi ' + t('salvi', 'salvate') + ' il resoconto e alla fine i dati si cancellano da questo computer. ' +
        'Fino all\u2019ultima conferma non si cancella nulla.'));
      if (!d.percorso.sessioni.length) wrap.appendChild(el('p', 'ses-note', 'In questa attività non ci sono ancora sessioni.'));
      const ol = el('ol', 'att-percorso');
      d.percorso.sessioni.forEach(function (x) {
        const li = el('li');
        li.appendChild(el('strong', '', titolo(x.sum) + ' – ' + S().clockText(x.sum.startedAt)));
        righe(x).forEach(r => li.appendChild(el('div', 'ses-note', r)));
        x.traguardi.forEach(r => li.appendChild(el('div', 'ses-note', '★ ' + r)));
        ol.appendChild(li);
      });
      wrap.appendChild(ol);
      fila(btn('Avanti', 'btn btn--primary', () => vai(2)), btn(t('Torno ad allenarmi', 'Torniamo ad allenarci'), 'btn', () => dlg.close()));
    }

    function passo2() {
      const f = el('div', 'field');
      const lab = el('label', '', t('Il tuo nome sul resoconto', 'I vostri nomi sul resoconto'));
      lab.htmlFor = 'att-nome';
      const inp = el('input', 'text-input');
      inp.id = 'att-nome'; inp.type = 'text'; inp.maxLength = 70; inp.autocomplete = 'off'; inp.value = stato.nome;
      f.append(lab, inp);
      const canvas = el('canvas', 'cert-preview att-anteprima');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'Anteprima del resoconto della lezione');
      inp.addEventListener('input', () => { stato.nome = inp.value; draw(canvas, dati()); });
      wrap.append(f, canvas);
      fila(btn('Scarica PNG', 'btn btn--primary', () => {
        canvas.toBlob(b => LogicaLab.certificate.download(b, 'resoconto-lezione-logica-lab.png'), 'image/png');
        stato.salvato = true;
      }), btn('Copia codice', 'btn', () => copia()));
      const lc = el('label', '', 'Codice (stesso contenuto del QR, senza nomi)');
      lc.htmlFor = 'att-codice';
      const area = el('textarea', 'text-input att-codice');
      area.id = 'att-codice'; area.readOnly = true; area.rows = 3; area.value = dati().codice;
      const esito = el('p', 'ses-note');
      esito.setAttribute('role', 'status');
      wrap.append(lc, area, esito);
      /* Se il browser non permette di copiare, il codice resta selezionato: basta Ctrl+C. */
      function copia() {
        const aMano = () => { area.focus(); area.select(); esito.textContent = 'Il codice è selezionato: ' + t('copialo', 'copiatelo') + ' con Ctrl+C (Cmd+C sul Mac).'; };
        if (!navigator.clipboard) { aMano(); return; }
        navigator.clipboard.writeText(area.value).then(() => { stato.salvato = true; esito.textContent = 'Codice copiato.'; }, aMano);
      }
      if (LogicaLab.consegna) {
        wrap.appendChild(el('p', '', 'Per migliorare le app: ' + t('copia', 'copiate') + ' anche i dati della lezione e ' + t('incollali', 'incollateli') + ' nel modulo su Classroom. Non contengono nomi.'));
        wrap.appendChild(LogicaLab.consegna.riquadro());
      }
      wrap.appendChild(el('p', 'ses-note', 'Facoltativo: se ' + t('vuoi', 'volete') + ', ' + t('invia', 'inviate') + ' l\u2019immagine all\u2019insegnante su Classroom.'));
      wrap.appendChild(el('p', 'ses-note', 'Attenzione: il file scaricato resta su questo computer, di solito nella cartella Download, anche dopo aver concluso l\u2019attività.'));
      fila(btn('Avanti', 'btn btn--outline', () => vai(3)), btn('Indietro', 'btn', () => vai(1)));
      draw(canvas, dati());
    }

    function passo3(d) {
      if (!stato.salvato && d.percorso.sessioni.length) {
        wrap.appendChild(el('p', '', t('Non hai', 'Non avete') + ' ancora scaricato il resoconto né copiato il codice: dopo la cancellazione non si potranno più avere.'));
      }
      wrap.appendChild(el('p', '', 'Concludendo l\u2019attività si cancellano da questo computer le sue sessioni, le partite a metà e i progressi. Non si può tornare indietro.'));
      wrap.appendChild(el('p', 'ses-note', 'I file già scaricati non si cancellano: restano sul computer.'));
      fila(btn('Concludi e cancella', 'btn btn--primary', () => {
        try { sessionStorage.setItem(FATTO_KEY, '1'); } catch (e) { /* ignora */ }
        A().remove(id);
        location.reload();               // subito: la pagina ha ancora in memoria la partita dell'attività
      }), btn('Indietro', 'btn', () => vai(2)));
    }

    dlg = LogicaLab.ui.dialog('Concludi l\u2019attività', wrap, { wide: true, noBackdropClose: true });
    vai(1);
  }

  /* ---------- Home: attività chiuse e non ancora cancellate ---------- */
  function mountHome(prima) {
    const chiuse = A().list().filter(x => x.closedAt && A().sessionIds(x.id).length).sort((a, b) => b.startedAt - a.startedAt);
    if (!chiuse.length) return;
    const box = el('section', 'card stack');
    box.setAttribute('aria-labelledby', 'att-chiuse-h');
    const h = el('h2', '', 'Attività chiuse');
    h.id = 'att-chiuse-h';
    box.append(h, el('p', 'ses-note', 'Sono lezioni precedenti su questo computer. Se è la tua, puoi ancora salvare il resoconto.'));
    const ul = el('ul', 'ses-list ses-others');
    chiuse.forEach(function (x) {
      const p = percorso(x.id), chi = A().who(x.id);
      const li = el('li');
      li.appendChild(el('div', 'home-sessions__name', (chi.name || 'Senza nome') + ' · classe ' + x.classe + ' · iniziata alle ' + S().clockText(x.startedAt)));
      li.appendChild(el('div', 'ses-note', plural(p.sessioni.length, 'sessione', 'sessioni') + ' · si cancella da sola verso le ' + S().clockText(p.scadenza)));
      const r = el('div', 'row ses-others__row');
      r.appendChild(btn('Salva il resoconto', 'btn', () => open(x.id)));
      li.appendChild(r);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    prima.parentNode.insertBefore(box, prima);
  }

  function confermaAttivazione() {
    let attivata = false;
    try { attivata = sessionStorage.getItem('logicalab.activity.started') === '1'; sessionStorage.removeItem('logicalab.activity.started'); } catch (e) { /* ignora */ }
    if (!attivata || !A().current()) return;
    const box = el('div', 'stack');
    box.appendChild(el('p', '', 'Da adesso le sessioni su questo computer fanno parte dell\u2019attività della lezione. Alla fine della lezione usa «Concludi attività», in alto.'));
    const d = LogicaLab.ui.dialog('Modalità lezione attiva', box);
    box.appendChild(btn('Ho capito', 'btn btn--primary', () => d.close()));
  }

  function confermaCancellazione() {
    let fatto = false;
    try { fatto = sessionStorage.getItem(FATTO_KEY) === '1'; sessionStorage.removeItem(FATTO_KEY); } catch (e) { /* ignora */ }
    if (!fatto) return;
    const box = el('div', 'stack');
    box.appendChild(el('p', '', 'I dati dell\u2019attività sono stati cancellati da questo computer. I file scaricati restano: di solito sono nella cartella Download.'));
    const d = LogicaLab.ui.dialog('Attività conclusa', box);
    box.appendChild(btn('Chiudi', 'btn btn--primary', () => d.close()));
  }

  if (typeof document !== 'undefined' && LogicaLab.ui) {
    const gruppi = document.getElementById('gruppi');
    if (gruppi) mountHome(gruppi);
    confermaCancellazione();
    confermaAttivazione();
  }

  return { open, percorso, conti, righe, codice, draw };
})();
