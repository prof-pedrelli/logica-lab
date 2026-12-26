/* Logica Lab – scelta dell'avatar nella scheda «Il mio allenamento di oggi» (solo di Logica Lab).
   La scheda è del nucleo (session-ui.js) e non si modifica: qui la si osserva e si aggiunge il blocco nella linguetta
   «Chi si allena», più le immagini nel riepilogo. Se il nucleo cambia gli id usati qui (#sc-pane-1, #sc-pane-4, #sc-ok,
   sc-mode, sc-nome1/2) l'avatar va ricontrollato; la creazione delle sessioni continua comunque a funzionare.
   L'avatar è della lezione (default-lesson.js). Va caricato dopo session-ui.js e default-lesson.js. */
(function () {
  const LL = window.LogicaLab;
  const L = LL.lesson, S = LL.session, UI = LL.sessionUI;
  const POSE = [['base', 'Base'], ['busto', 'Girato'], ['testa', 'Gratta la testa']];
  const root = document.body.dataset.root || './';
  const src = a => root + 'shared/avatar/' + (a.n < 10 ? '0' : '') + a.n + '-' + a.pose + '.png';
  let card = null;          // stato della scheda aperta
  let modifica = null;      // id della sessione, se la scheda è stata aperta con «Modifica sessione»

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function img(a, alt) {
    const i = el('img', 'av-img');
    i.src = src(a); i.alt = alt || ''; i.width = 56; i.height = 56;
    return i;
  }
  function scelta(nome, valore, attiva, contenuto, onPick) {
    const lab = el('label', 'av-opt');
    const r = el('input');
    r.type = 'radio'; r.name = nome; r.value = valore; r.checked = attiva;
    r.addEventListener('change', onPick);
    lab.append(r, contenuto);
    return lab;
  }

  const coppia = () => !!card.el.querySelector('input[name="sc-mode"][value="coppia"]:checked');
  function nomeDi(i) {
    const c = card.el.querySelector('#sc-nome' + (i + 1));
    return (c && c.value.trim()) || (i ? 'Secondo studente' : 'Primo studente');
  }
  const scelti = () => coppia() ? card.avatar.slice() : [card.avatar[0], null];

  /* Le immagini scelte, affiancate (anteprima della coppia e riepilogo). */
  function figure() {
    const box = el('div', 'av-pair');
    scelti().slice(0, coppia() ? 2 : 1).forEach(function (a, i) {
      const f = el('figure');
      f.appendChild(a ? img(a, 'Avatar scelto') : el('span', 'av-none', '–'));
      if (coppia()) f.appendChild(el('figcaption', '', nomeDi(i)));
      box.appendChild(f);
    });
    return box;
  }

  /* Passo 1 (personaggio) e passo 2 (posa) per uno studente. I gruppi non si ridisegnano: il fuoco da tastiera resta. */
  function persona(i, aggiorna) {
    const box = el('fieldset', 'av-person');
    const titolo = el('legend', '', '');
    const griglia = el('div', 'av-grid');
    const pose = el('fieldset', 'av-poses');
    function disegnaPose() {
      const a = card.avatar[i];
      pose.hidden = !a;
      pose.textContent = '';
      if (!a) return;
      pose.appendChild(el('legend', '', 'Posa'));
      POSE.forEach(function (p) {
        const c = el('span', 'av-pose');
        c.append(img({ n: a.n, pose: p[0] }), el('span', '', p[1]));
        pose.appendChild(scelta('av-p' + i, p[0], a.pose === p[0], c, function () { card.avatar[i] = { n: a.n, pose: p[0] }; aggiorna(); }));
      });
    }
    const a0 = card.avatar[i];
    griglia.appendChild(scelta('av-c' + i, '0', !a0, el('span', 'av-without', 'Senza avatar'),
      function () { card.avatar[i] = null; disegnaPose(); aggiorna(); }));
    for (let n = 1; n <= 15; n++) {
      griglia.appendChild(scelta('av-c' + i, String(n), !!a0 && a0.n === n, img({ n: n, pose: 'base' }, 'Personaggio ' + n + ' di 15'),
        function () { card.avatar[i] = { n: n, pose: 'base' }; disegnaPose(); aggiorna(); }));
    }
    disegnaPose();
    box.append(titolo, griglia, pose);
    return { box: box, titolo: titolo };
  }

  function blocco() {
    const box = el('div', 'av-block');
    const testa = el('h3', '', '');
    const anteprima = el('div', 'av-preview');
    const colonne = el('div', 'av-people');
    let persone = [];
    function aggiorna() {
      const due = coppia();
      testa.textContent = due ? 'I vostri avatar (facoltativi)' : 'Il tuo avatar (facoltativo)';
      persone.forEach(function (p, i) { p.titolo.textContent = due ? nomeDi(i) : 'Scegli il personaggio'; p.box.hidden = i > 0 && !due; });
      anteprima.textContent = '';
      if (due) anteprima.appendChild(figure());
    }
    function monta() {
      colonne.textContent = '';
      persone = [persona(0, aggiorna), persona(1, aggiorna)];
      persone.forEach(p => colonne.appendChild(p.box));
      aggiorna();
    }
    box.appendChild(testa);
    if (card.chiedi) {                                  // computer condivisi: dopo una lunga pausa
      const q = el('div', 'av-ask');
      const si = el('button', 'btn', 'Sì, è il mio');
      const no = el('button', 'btn', 'Scelgo di nuovo');
      si.type = no.type = 'button';
      si.addEventListener('click', function () { card.chiedi = false; q.remove(); box.querySelector('input:checked').focus(); });
      no.addEventListener('click', function () { card.chiedi = false; card.avatar = [null, null]; q.remove(); monta(); box.querySelector('input:checked').focus(); });
      q.append(el('p', '', coppia() ? 'Sono ancora i vostri avatar?' : 'È ancora il tuo avatar?'), si, no);
      box.appendChild(q);
    }
    box.append(anteprima, colonne);
    box.addEventListener('av:nomi', aggiorna);
    monta();
    return box;
  }

  /* La scheda è stata (ri)disegnata: si rimettono i pezzi che mancano. */
  function monta() {
    const c = document.querySelector('.sc-card');
    if (!c) { card = null; return; }
    const ok = c.querySelector('#sc-ok');
    if (!ok) return;
    if (!card || card.el !== c) {
      const t = LL.sessionText;
      const nuova = [t.t(false).piede.comincia, t.t(true).piede.comincia].indexOf(ok.textContent) >= 0;
      const id = nuova ? null : modifica;
      const vale = nuova || (!!id && L.contains(id));   // le sessioni di una lezione finita non chiedono l'avatar
      const a = vale ? L.avatar() : null;
      card = { el: c, vale: vale, avatar: a ? a.slice() : [null, null], chiedi: vale && L.needsCheck() };
      c.addEventListener('input', function (e) {
        if (!/^sc-nome/.test(e.target.id)) return;
        const b = c.querySelector('.av-block');
        if (b) b.dispatchEvent(new CustomEvent('av:nomi'));
      });
    }
    if (!card.vale) return;
    const chi = c.querySelector('#sc-pane-1 .sc-pane__body');
    if (chi && !chi.querySelector('.av-block')) chi.appendChild(blocco());
    const promessa = c.querySelector('#sc-pane-4 .sc-promise');
    const dentro = promessa && promessa.querySelector('.av-recap');
    const chiave = JSON.stringify(scelti()) + coppia();
    if (promessa && (!dentro || dentro.dataset.k !== chiave)) {
      if (dentro) dentro.remove();
      const r = el('div', 'av-recap');
      r.dataset.k = chiave;
      if (scelti().some(Boolean)) r.appendChild(figure());
      promessa.insertBefore(r, promessa.querySelector('dl'));
    }
  }

  function salva() {
    if (card && card.el.isConnected && card.vale) L.setAvatar(scelti());
  }
  const inizia = S.start;
  S.start = function () { const id = inizia.apply(S, arguments); salva(); return id; };
  const dettagli = S.setDetails;
  S.setDetails = function () { const r = dettagli.apply(S, arguments); salva(); return r; };
  const apri = UI.startDialog;
  UI.startDialog = function (opts) { modifica = (opts && opts.edit) || null; return apri.apply(UI, arguments); };

  new MutationObserver(monta).observe(document.body, { childList: true, subtree: true });
})();
