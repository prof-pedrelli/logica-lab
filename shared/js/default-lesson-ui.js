/* Logica Lab – la lezione sullo schermo: nella colonna sinistra, sotto la sessione, la zona «Lezione»:
   fascia (codice e orario), elenco delle sessioni, «Concludi attività», l'avatar (in posa base, fermo; regolabile da «Personalizza») e l'avviso «+1 ora».
   Nelle pagine senza la colonna della sessione «Concludi attività» sta nell'intestazione.
   Va caricato dopo header.js e prima delle app. */
(function () {
  const LL = window.LogicaLab;
  const L = LL.lesson, S = LL.session;
  const nav = document.querySelector('.ll-header__nav');
  let fine = null, ufficiale = null, avviso = null;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function btn(text, cls, fai) { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fai); return b; }
  /* In modalità lezione il pulsante lo crea header.js (nucleo), nell'intestazione: qui lo si porta nello spazio «Lezione». */
  if (nav && LL.activity && LL.activity.current && LL.activity.current()) {
    ufficiale = Array.prototype.find.call(nav.children, b => b.textContent === 'Concludi attività') || null;
  }

  function chiudiAvviso() { if (avviso) avviso.remove(); avviso = null; disegna(); }

  /* Lo spazio «Lezione» sta in .tiles-extra, che il nucleo mette sotto la scheda della sessione. */
  let spazio = null, visto = '';
  function disegna() {
    const casa = document.querySelector('.tiles-extra');
    if (!casa) return;                                   // nucleo senza lo spazio, o pagina senza colonna
    if (!spazio) {
      spazio = el('section', 'lesson-box');
      spazio.setAttribute('aria-label', 'Lezione');
      const fascia = el('div', 'lesson-box__band');
      fascia.append(el('span', 'lesson-box__title', 'Lezione'), el('strong', 'lesson-box__code'), el('small', 'lesson-box__start'));
      const elenco = el('div', 'lesson-box__sessions');
      elenco.append(el('p', 'lesson-box__label', 'Sessioni della lezione'), el('ol', 'lesson-box__list'));
      const fondo = el('div', 'lesson-box__foot');
      fondo.append(el('div', 'lesson-box__side'), el('div', 'lesson-box__avatars'));
      spazio.append(fascia, elenco, fondo);
      casa.appendChild(spazio);
      visto = '';
    }
    const c = L.type();
    const concludi = c === 'default' ? fine : c === 'ufficiale' ? ufficiale : null;
    const lato = spazio.querySelector('.lesson-box__side');
    if (concludi && concludi.parentNode !== lato) lato.appendChild(concludi);
    const dim = L.size();
    const scelti = dim === 'nascosto' ? [] : (L.avatar() || []).filter(Boolean);
    const info = L.info();
    const corrente = S.summary();
    const ora = corrente ? corrente.id : '';
    const chiave = JSON.stringify([scelti, info, ora, dim, !!avviso, c]);
    if (chiave === visto) return;
    visto = chiave;
    spazio.hidden = !c && !avviso;                       // senza avatar nessuna figura: restano titolo e pulsante
    spazio.classList.toggle('lesson-box--offerta', !!avviso);
    spazio.classList.toggle('lesson-box--piccolo', dim === 'piccolo');
    const codice = info && info.code && LL.lessonCode ? LL.lessonCode.parse(info.code) : null;
    const nome = spazio.querySelector('.lesson-box__code');
    nome.hidden = !(codice && codice.ok);
    nome.textContent = nome.hidden ? '' : codice.classe + ' \u00b7 ' + codice.lezione;
    nome.title = nome.hidden ? '' : info.code;
    spazio.querySelector('.lesson-box__start').textContent = info ? 'Iniziata alle ' + S.clockText(info.startedAt) : '';
    const lista = spazio.querySelector('.lesson-box__list');
    lista.textContent = '';
    (info ? info.sessions : []).forEach(function (s) {
      const li = el('li', s.id === ora ? 'lesson-box__now' : '', s.title);
      li.title = s.title;
      if (s.id === ora) li.setAttribute('aria-current', 'true');
      lista.appendChild(li);
    });
    spazio.querySelector('.lesson-box__sessions').hidden = !lista.children.length;
    const qui = lista.querySelector('.lesson-box__now');
    if (qui) lista.scrollTop = qui.offsetTop - lista.offsetTop - lista.clientHeight + qui.offsetHeight;
    const fila = spazio.querySelector('.lesson-box__avatars');
    fila.textContent = '';
    scelti.forEach(function (a) {
      const i = el('img', 'lesson-box__img');
      i.src = (document.body.dataset.root || './') + 'shared/avatar/' + (a.n < 10 ? '0' : '') + a.n + '-base.png';
      i.alt = scelti.length > 1 ? 'Avatar della coppia' : 'Il tuo avatar';
      fila.appendChild(i);
    });
    const fondo = spazio.querySelector('.lesson-box__foot');
    if (avviso && avviso.parentNode !== fondo) fondo.appendChild(avviso);
  }

  if (LL.personalizza) LL.personalizza.aggiungiScheda({ id: 'avatar', titolo: 'Avatar', crea: function () {
    const box = el('fieldset', 'lesson-size');
    box.appendChild(el('legend', '', 'Avatar nella colonna'));
    const c = !!L.type();
    [['normale', 'Normale'], ['piccolo', 'Piccolo'], ['nascosto', 'Nascosto']].forEach(function (v) {
      const lab = el('label');
      const r = el('input');
      r.type = 'radio'; r.name = 'lesson-size'; r.value = v[0]; r.checked = L.size() === v[0]; r.disabled = !c;
      r.addEventListener('change', function () { L.setSize(v[0]); disegna(); });
      lab.append(r, document.createTextNode(' ' + v[1]));
      box.appendChild(lab);
    });
    box.appendChild(el('p', 'field__help', c
      ? 'Vale per questa lezione. Sugli schermi stretti l\u2019avatar è sempre piccolo.'
      : 'Si può scegliere quando c\u2019è una lezione in corso.'));
    return box;
  } });

  function conferma() {
    const box = el('div', 'stack');
    box.appendChild(el('p', '', 'La lezione si chiude. Le sessioni restano su questo computer e il lavoro non si perde; si cancella l\u2019avatar.'));
    if (LL.consegna) {
      box.appendChild(el('p', '', 'Prima di concludere, copia i dati della lezione e incollali nel modulo su Classroom: servono a migliorare le app e non contengono nomi.'));
      box.appendChild(LL.consegna.riquadro());
    }
    let d;
    const row = el('div', 'row');
    row.append(btn('Concludi attività', 'btn btn--primary', () => { L.conclude(); if (LL.misure) LL.misure.chiudi(); d.close(); aggiorna(); }), btn('Annulla', 'btn', () => d.close()));
    box.appendChild(row);
    d = LL.ui.dialog('Concludi l\u2019attività', box);
  }

  /* Il pulsante c'è solo nella lezione di default: in quella ufficiale lo mette header.js. */
  function aggiorna() {
    const c = L.type() === 'default';
    if (c && !fine && nav) {
      fine = btn('Concludi attività', 'btn btn--outline ll-settings-btn', conferma);
      fine.setAttribute('aria-haspopup', 'dialog');
      nav.insertBefore(fine, nav.querySelector('#ll-open-settings'));
    }
    if (!c) { if (fine) fine.remove(); fine = null; }
    if (!L.type() && avviso) chiudiAvviso();
    disegna();
  }

  /* Un riquadro non bloccante, nella scheda della sessione: non copre lo schema e non ruba il fuoco. */
  function proponi() {
    if (avviso || !L.takeOffer()) return;
    avviso = el('div', 'lesson-offer');
    avviso.setAttribute('role', 'status');
    avviso.appendChild(el('p', '', 'Finisce tra poco. Un\u2019altra ora?'));
    const row = el('div', 'row');
    row.append(btn('+1 ora', 'btn btn--primary', () => { L.extend(); chiudiAvviso(); }), btn('No, va bene', 'btn', chiudiAvviso));
    avviso.appendChild(row);
    if (document.querySelector('.tiles-extra')) disegna();
    else {
      const casa = document.querySelector('.tiles') || document.querySelector('main') || document.body;
      casa.insertBefore(avviso, casa.firstChild);
    }
  }

  /* Tra una prova e l'altra: quando una si conclude o si lascia. */
  ['record', 'leave'].forEach(function (nome) {
    const prima = S[nome];
    S[nome] = function () { const r = prima.apply(S, arguments); aggiorna(); proponi(); return r; };
  });

  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => L.touch(), { capture: true, passive: true }));
  document.addEventListener('logicalab:session', function () { aggiorna(); setTimeout(disegna, 0); });
  window.addEventListener('storage', aggiorna);
  setInterval(aggiorna, 30000);
  /* La scelta nella scheda della sessione arriva dopo l'evento della sessione: si ridisegna subito. */
  const scegli = L.setAvatar;
  L.setAvatar = function () { const r = scegli.apply(L, arguments); disegna(); return r; };
  /* La colonna la crea tiles.js, caricato dopo questo file: si disegna un attimo dopo che è nata. */
  document.addEventListener('DOMContentLoaded', function () { setTimeout(aggiorna, 0); });
  L.touch();
  aggiorna();
})();
