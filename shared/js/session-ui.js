/* Logica Lab – interfaccia delle sessioni di allenamento (condivisa da tutte le app).
   - Riquadro in cima alla pagina: propone di iniziare una sessione, o di riprendere quella in pausa;
     annuncia l'obiettivo raggiunto e porta all'attestato. È discreto e si chiude con «Più tardi».
   - Pannello in fondo alla colonna di destra (mountPanel): la sessione di questa scheda, le altre sessioni
     del dispositivo (riprendi, attestato, cancella) e le azioni (attestato, concludi, modifica, nuova).
   - Finestra «Inizia una sessione» (nome, titolo, obiettivo), usata anche per modificarli.
   - Riga di riepilogo (renderLine) nella riga che apre il pannello.
   Tutto ciò che scrive l'utente (nome, titolo) entra nella pagina solo come testo. Il modello è in session.js. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.sessionUI = (function () {
  const BANNER_OFF = 'logicalab.session.banner.off';   // sessionStorage: «Più tardi» in questa scheda

  function S() { return LogicaLab.session; }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function btn(text, cls, onClick) {
    const b = el('button', cls || 'btn', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function nomeTraguardo(t) { return 'Traguardo ' + t.fasciaNome + ': ' + t.appTitle.replace(/:.*$/, ''); }
  function bottoniTraguardi(sid, lista, cls) {
    const row = el('div', 'row ses-trag');
    lista.forEach(function (t) {
      row.appendChild(btn('★ ' + nomeTraguardo(t), cls || 'btn', () => LogicaLab.certificate.openTraguardo({ id: sid, app: t.app, fascia: t.fascia })));
    });
    return row;
  }
  function plural(n, uno, molti) { return n + ' ' + (n === 1 ? uno : molti); }
  function etichetta(x) {
    const nome = (x.name || '').trim() || 'Senza nome';
    return x.title ? nome + ' · ' + x.title : nome;
  }

  /* ---------- Colore della sessione ----------
     Scrive data-sessione su <html> finché c'è una sessione: themes.css ne ricava --sess (e la cornice, in base.css). */
  function applyColor() {
    const root = document.documentElement;
    const s = S() && S().summary();
    if (s) root.dataset.sessione = s.color || 'blu';
    else delete root.dataset.sessione;
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('logicalab:session', applyColor);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyColor);
    else applyColor();
  }

  /* ---------- Riga di riepilogo ---------- */
  function renderLine(node) {
    if (!node) return;
    const s = S().summary();
    if (!s) { node.textContent = 'Nessuna sessione in corso: aprendo qui puoi iniziarne una.'; return; }
    let t = s.total === 0
      ? 'Sessione iniziata: ancora nessuno schema.'
      : 'In questa sessione: ' + s.solved + (s.solved === 1 ? ' risolto' : ' risolti') + ' su ' + s.total +
        (s.total === 1 ? ' esaminato.' : ' esaminati.');
    const g = S().goalStatus(s);
    if (g.text) t += ' Obiettivo: ' + g.text + (g.reached ? ', raggiunto!' : '.');
    node.textContent = t;
  }

  /* ---------- Finestra «Inizia una sessione» / «Modifica la sessione» ---------- */
  function startDialog(opts) {
    const edit = opts && opts.edit;                       // id della sessione da modificare
    const cur = edit ? S().summary(edit) : null;
    if (edit && !cur) return;

    const form = el('form', 'stack');
    form.noValidate = true;

    const fName = el('div', 'field');
    const lName = el('label', '', 'Il tuo nome');
    lName.htmlFor = 'sd-name';
    const iName = el('input', 'text-input');
    iName.type = 'text'; iName.id = 'sd-name'; iName.maxLength = 40;
    iName.value = cur ? cur.name : S().getName();
    iName.autocomplete = 'off';
    fName.append(lName, iName, el('p', 'field__help', 'Serve solo per scriverlo sul resoconto. Resta su questo dispositivo.'));

    const fTitle = el('div', 'field');
    const lTitle = el('label', '', 'Titolo della sessione (facoltativo)');
    lTitle.htmlFor = 'sd-title';
    const iTitle = el('input', 'text-input');
    iTitle.type = 'text'; iTitle.id = 'sd-title'; iTitle.maxLength = 50;
    iTitle.placeholder = 'Per esempio: Hashi di oggi';
    iTitle.value = cur ? cur.title : '';
    fTitle.append(lTitle, iTitle);

    const colSet = el('fieldset', 'sess-colors');
    colSet.append(el('legend', '', 'Colore della sessione'));
    const colRow = el('div', 'sess-colors__row');
    const colore = (cur && cur.color) || 'blu';
    S().colori.forEach(function (c) {
      const lab = el('label', 'sess-colors__opt');
      const r = el('input');
      r.type = 'radio'; r.name = 'sd-color'; r.value = c.id; r.checked = c.id === colore;
      const sw = el('span', 'sess-sw');
      sw.setAttribute('data-sessione', c.id);
      sw.setAttribute('aria-hidden', 'true');
      lab.append(r, sw, el('span', 'sess-colors__name', c.nome));
      colRow.appendChild(lab);
    });
    colSet.append(colRow, el('p', 'field__help', 'Colora la cornice, la fascia a sinistra e le tessere della sessione. Si può cambiare quando vuoi.'));

    const goal = (cur && cur.goal) || { type: 'libera' };
    const set = el('fieldset', 'goal-options');
    set.append(el('legend', '', 'Obiettivo'));
    function option(value, labelText, extra) {
      const row = el('div', 'goal-option');
      const lab = el('label');
      const r = el('input');
      r.type = 'radio'; r.name = 'sd-goal'; r.value = value; r.checked = goal.type === value;
      lab.append(r, document.createTextNode(' ' + labelText));
      row.appendChild(lab);
      if (extra) row.append.apply(row, extra(r));
      set.appendChild(row);
      return r;
    }
    function numero(id, def, max, label) {
      const n = el('input', 'text-input goal-number');
      n.type = 'number'; n.id = id; n.min = 1; n.max = max; n.value = def;
      n.setAttribute('aria-label', label);
      return n;
    }
    const nSchemi = numero('sd-n-schemi', goal.type === 'schemi' ? goal.n : 5, 99, 'Numero di schemi');
    const nMinuti = numero('sd-n-minuti', goal.type === 'minuti' ? goal.n : 20, 180, 'Numero di minuti');
    option('libera', 'Allenamento libero');
    const rSchemi = option('schemi', 'Un numero di schemi:', r => { nSchemi.addEventListener('input', () => { r.checked = true; }); return [nSchemi]; });
    const rMinuti = option('minuti', 'Circa questi minuti:', r => { nMinuti.addEventListener('input', () => { r.checked = true; }); return [nMinuti]; });
    set.appendChild(el('p', 'field__help', 'È solo una guida, non un timer: puoi cambiarla quando vuoi.'));

    const row = el('div', 'row');
    const ok = el('button', 'btn btn--primary', edit ? 'Salva' : 'Inizia');
    ok.type = 'submit';
    const no = btn('Annulla', 'btn', () => dlg.close());
    row.append(ok, no);
    form.append(fName, fTitle, set, colSet, row);

    function scelto() {
      const clamp = (inp, max) => Math.max(1, Math.min(max, Math.round(Number(inp.value)) || 1));
      if (rSchemi.checked) return { type: 'schemi', n: clamp(nSchemi, 99) };
      if (rMinuti.checked) return { type: 'minuti', n: clamp(nMinuti, 180) };
      return { type: 'libera' };
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const pick = form.querySelector('input[name="sd-color"]:checked');
      const f = { name: iName.value.trim(), title: iTitle.value.trim(), goal: scelto(), color: pick ? pick.value : 'blu' };
      if (edit) S().setDetails(edit, f); else S().start(f);
      dlg.close();
    });

    const dlg = LogicaLab.ui.dialog(edit ? 'Modifica la sessione' : 'Inizia una sessione', form);
    iName.focus();
  }

  /* ---------- Riquadro in cima alla pagina ---------- */
  function initBanner() {
    const layout = document.querySelector('.play-layout');
    if (!layout) return;
    const box = el('section', 'card session-banner');
    box.setAttribute('aria-label', 'Sessione di allenamento');
    box.hidden = true;
    const txt = el('p', 'session-banner__text');
    const row = el('div', 'row');
    box.append(txt, row);
    layout.insertBefore(box, layout.firstChild);

    function show(text, buttons) {
      txt.textContent = text;
      row.textContent = '';
      buttons.forEach(b => row.appendChild(b));
      box.hidden = false;
    }
    function laterOff() { try { sessionStorage.setItem(BANNER_OFF, '1'); } catch (e) { /* ignora */ } update(); }
    function isOff() { try { return sessionStorage.getItem(BANNER_OFF) === '1'; } catch (e) { return false; } }

    function update() {
      const s = S().summary();
      if (s) {
        const g = S().goalStatus(s);
        if (g.reached && !s.goalSeen) {
          show('Obiettivo raggiunto: ' + g.text + '. Bel lavoro! Puoi scaricare il resoconto oppure continuare ad allenarti.', [
            btn('Scarica il resoconto', 'btn btn--primary', () => { S().markGoalSeen(s.id); LogicaLab.certificate.open({ id: s.id }); }),
            btn('Concludi la sessione', 'btn', () => { S().markGoalSeen(s.id); LogicaLab.certificate.open({ id: s.id, ending: true }); }),
            btn('Continua', 'btn', () => S().markGoalSeen(s.id))
          ]);
          return;
        }
        box.hidden = true;
        return;
      }
      if (isOff()) { box.hidden = true; return; }
      const inPausa = S().list().filter(x => x.status === 'in pausa')[0];
      if (inPausa) {
        show('Hai una sessione in pausa: ' + etichetta(inPausa) + ' (' + plural(inPausa.total, 'schema', 'schemi') + '). Vuoi riprenderla?', [
          btn('Riprendila', 'btn btn--primary', () => S().switchTo(inPausa.id)),
          btn('Nuova sessione', 'btn', () => startDialog()),
          btn('Più tardi', 'btn', laterOff)
        ]);
      } else {
        show('Vuoi iniziare una sessione di allenamento? Puoi scegliere un obiettivo oppure allenarti liberamente.', [
          btn('Inizia una sessione', 'btn btn--primary', () => startDialog()),
          btn('Più tardi', 'btn', laterOff)
        ]);
      }
    }
    document.addEventListener('logicalab:session', update);
    setInterval(update, 30000);          // per l'obiettivo a minuti e per la pausa
    update();
  }

  /* ---------- Pannello nella colonna di destra ---------- */
  function mountPanel(root) {
    root.classList.add('stack');

    /* Sessione di questa scheda: costruita una volta sola, così scrivere il nome non perde il cursore. */
    const noSes = el('div', 'stack');
    noSes.append(
      el('p', 'ses-note', 'Nessuna sessione in corso. Se vuoi, iniziane una: puoi scegliere un obiettivo oppure allenarti liberamente.'),
      btn('Inizia una sessione', 'btn btn--primary', () => startDialog())
    );

    const ses = el('div', 'stack');
    const title = el('h3', 'ses-title');
    const meta = el('p', 'ses-meta');
    const goal = el('p', 'ses-meta');
    const field = el('div', 'field');
    const label = el('label', '', 'Il tuo nome');
    label.htmlFor = 'ses-name';
    const input = el('input', 'text-input');
    input.type = 'text'; input.id = 'ses-name'; input.maxLength = 40;
    input.addEventListener('input', () => S().setName(input.value));
    field.append(label, input);
    const tragBox = el('div', 'stack');
    const empty = el('p', 'ses-note', 'Quando concludi uno schema, qui vedrai il riepilogo della tua sessione.');
    const list = el('ul', 'ses-list');
    const actions = el('div', 'row');
    actions.append(
      btn('Resoconto', 'btn', () => { const s = S().summary(); if (s) LogicaLab.certificate.open({ id: s.id }); }),
      btn('Concludi sessione', 'btn', () => { const s = S().summary(); if (s) LogicaLab.certificate.open({ id: s.id, ending: true }); })
    );
    const actions2 = el('div', 'row');
    actions2.append(
      btn('Titolo e obiettivo', 'btn btn--ghost', () => { const s = S().summary(); if (s) startDialog({ edit: s.id }); }),
      btn('Nuova sessione', 'btn btn--ghost', () => startDialog())
    );
    ses.append(title, meta, goal, field, empty, list, tragBox, actions, actions2);

    /* Altre sessioni su questo dispositivo */
    const othersBox = el('div', 'stack');
    const othersTitle = el('h3', 'ses-title', 'Altre sessioni su questo dispositivo');
    const others = el('ul', 'ses-list ses-others');
    othersBox.append(othersTitle, others);

    const note = el('p', 'ses-note',
      'Le sessioni si cancellano da sole 4 ore dopo l\'ultima attività. Se più persone usano questo computer, scarica il resoconto e concludi la sessione prima di lasciare il posto.');
    root.append(noSes, ses, othersBox, note);

    let othersSig = null;

    function renderOthers() {
      const altre = S().list().filter(x => !x.inQuestaScheda);
      const sig = altre.map(x => [x.id, x.status, x.total, x.certDownloaded, x.status === 'attiva' ? '' : x.lastActive].join('|')).join(';');
      othersBox.hidden = altre.length === 0;
      if (sig === othersSig) return;
      othersSig = sig;
      others.textContent = '';
      altre.forEach(function (x) {
        const li = el('li');
        li.appendChild(el('div', '', etichetta(x)));
        let stato;
        if (x.status === 'conclusa') stato = 'conclusa · resoconto disponibile fino alle ' + S().clockText(x.expiresAt);
        else if (x.status === 'in pausa') stato = 'in pausa · si cancella alle ' + S().clockText(x.expiresAt);
        else stato = 'aperta in un\'altra scheda';
        li.appendChild(el('div', 'ses-note', plural(x.total, 'schema', 'schemi') + ' · ' + stato));
        const r = el('div', 'row ses-others__row');
        if (x.status !== 'conclusa') {
          r.appendChild(btn(x.status === 'attiva' ? 'Passa a questa' : 'Riprendi', 'btn', () => S().switchTo(x.id)));
        }
        r.appendChild(btn('Resoconto', 'btn', () => LogicaLab.certificate.open({ id: x.id })));
        r.appendChild(btn('Cancella ora', 'btn btn--ghost', () => {
          if (window.confirm('Cancellare questa sessione? Il resoconto non si potrà più avere.')) S().remove(x.id);
        }));
        li.appendChild(r);
        others.appendChild(li);
      });
    }

    function render() {
      const s = S().summary();
      noSes.hidden = !!s;
      ses.hidden = !s;
      if (s) {
        title.textContent = s.title || 'La mia sessione';
        if (document.activeElement !== input) input.value = S().getName();
        let t = 'Iniziata alle ' + S().clockText(s.startedAt);
        if (LogicaLab.settings && LogicaLab.settings.getGlobal('showTimer')) {
          t += ' · tempo di esercizio: ' + S().approxText(s.activeMs);
        }
        meta.textContent = t;
        const g = S().goalStatus(s);
        goal.textContent = g.text ? 'Obiettivo: ' + g.text + (g.reached ? ' (raggiunto)' : '') : 'Allenamento libero';
        empty.hidden = s.total > 0;
        const tr = S().traguardi(s.id);
        tragBox.textContent = '';
        tragBox.hidden = tr.length === 0;
        if (tr.length) {
          tragBox.appendChild(el('h3', 'ses-title', 'I tuoi Traguardi'));
          tragBox.appendChild(bottoniTraguardi(s.id, tr));
        }
        list.textContent = '';
        s.apps.forEach(function (a) {
          const li = el('li', '', a.title + ': ' + plural(a.tried, 'schema esaminato', 'schemi esaminati') + ', ' + plural(a.solved, 'risolto', 'risolti'));
          const lv = el('div', 'ses-note', Object.keys(a.levels).map(k => k + ' ' + a.levels[k]).join(' · '));
          li.appendChild(lv);
          list.appendChild(li);
        });
      }
      renderOthers();
    }

    document.addEventListener('logicalab:session', render);
    document.addEventListener('logicalab:settings', e => { if (e.detail.id === 'showTimer') render(); });
    setInterval(render, 30000);          // aggiorna tempo e scadenze ogni tanto
    render();
  }

  /* ---------- Elenco delle sessioni nella Home ----------
     Compare solo se sul dispositivo c'è almeno una sessione. «Riprendi» riattiva la sessione e apre
     l'ultima app usata; «Resoconto» vale per qualsiasi sessione, anche conclusa. */
  function mountHomeList(root) {
    const box = el('section', 'card home-sessions stack');
    box.setAttribute('aria-labelledby', 'home-ses-h');
    box.hidden = true;
    const head = el('div', 'home-sessions__head');
    const h = el('h2', '', 'Le tue sessioni');
    h.id = 'home-ses-h';
    head.append(h, btn('Inizia una sessione', 'btn', () => startDialog()));
    const list = el('ul', 'ses-list ses-others');
    const note = el('p', 'ses-note', 'Le sessioni si cancellano da sole 4 ore dopo l\'ultima attività. Se più persone usano questo computer, scarica il resoconto e concludi la sessione prima di lasciare il posto.');
    box.append(head, list, note);
    root.insertBefore(box, root.firstChild);

    function appPath(id) {
      const a = (LogicaLab.apps || []).filter(x => x.id === id && x.status !== 'soon')[0];
      return a ? a.path : '';
    }
    let sig = null;
    function render() {
      const tutte = S().list();
      box.hidden = tutte.length === 0;
      const nuova = tutte.map(x => [x.id, x.status, x.total, x.title, x.name, x.certDownloaded, x.inQuestaScheda, x.status === 'attiva' ? '' : x.lastActive].join('|')).join(';');
      if (nuova === sig) return;
      sig = nuova;
      list.textContent = '';
      tutte.forEach(function (x) {
        const li = el('li');
        li.appendChild(el('div', 'home-sessions__name', etichetta(x)));
        const g = S().goalStatus(x);
        let stato;
        if (x.status === 'conclusa') stato = 'conclusa · resoconto disponibile fino alle ' + S().clockText(x.expiresAt);
        else if (x.status === 'in pausa') stato = 'in pausa · si cancella alle ' + S().clockText(x.expiresAt);
        else stato = x.inQuestaScheda ? 'in corso' : 'aperta in un\'altra scheda';
        let t = plural(x.total, 'schema', 'schemi') + ' · ' + stato;
        if (g.text) t += ' · obiettivo: ' + g.text + (g.reached ? ' (raggiunto)' : '');
        li.appendChild(el('div', 'ses-note', t));
        const trH = S().traguardi(x.id);
        if (trH.length) li.appendChild(bottoniTraguardi(x.id, trH, 'btn btn--ghost'));
        const r = el('div', 'row ses-others__row');
        if (x.status !== 'conclusa') {
          const dove = appPath(x.lastApp);
          const testo = x.status === 'in pausa' ? 'Riprendi' : (x.inQuestaScheda ? 'Continua' : 'Passa a questa');
          r.appendChild(btn(testo, 'btn btn--primary', () => {
            S().switchTo(x.id);
            if (dove) window.location.href = dove;
          }));
        }
        r.appendChild(btn('Resoconto', 'btn', () => LogicaLab.certificate.open({ id: x.id })));
        r.appendChild(btn('Cancella ora', 'btn btn--ghost', () => {
          if (window.confirm('Cancellare questa sessione? Il resoconto non si potrà più avere.')) S().remove(x.id);
        }));
        li.appendChild(r);
        list.appendChild(li);
      });
    }
    document.addEventListener('logicalab:session', render);
    setInterval(render, 30000);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBanner);
  else initBanner();

  return { mountPanel, mountHomeList, renderLine, startDialog };
})();
