/* Logica Lab – la lezione di default sullo schermo: «Concludi attività» in alto e l'avviso «+1 ora».
   Va caricato dopo header.js e prima delle app. */
(function () {
  const LL = window.LogicaLab;
  const L = LL.lesson, S = LL.session;
  const nav = document.querySelector('.ll-header__nav');
  let fine = null, avviso = null;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function btn(text, cls, fai) { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fai); return b; }
  function coppia() { return !!(S.getWho && S.getWho().pair); }

  function chiudiAvviso() { if (avviso) avviso.remove(); avviso = null; }

  function conferma() {
    const box = el('div', 'stack');
    box.appendChild(el('p', '', 'La lezione si chiude. Le sessioni restano su questo computer e il lavoro non si perde; si cancella l\u2019avatar.'));
    let d;
    const row = el('div', 'row');
    row.append(btn('Concludi attività', 'btn btn--primary', () => { L.conclude(); d.close(); aggiorna(); }), btn('Annulla', 'btn', () => d.close()));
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
    if (!c) { if (fine) fine.remove(); fine = null; chiudiAvviso(); }
  }

  /* Un riquadro non bloccante, nella scheda della sessione: non copre lo schema e non ruba il fuoco. */
  function proponi() {
    if (avviso || !L.takeOffer()) return;
    const due = coppia();
    avviso = el('section', 'card session-banner lesson-offer');
    avviso.setAttribute('role', 'status');
    avviso.appendChild(el('p', 'session-banner__text', 'La lezione sta per finire. ' + (due ? 'Volete' : 'Vuoi') + ' un\u2019altra ora?'));
    const row = el('div', 'row');
    row.append(btn('+1 ora', 'btn btn--primary', () => { L.extend(); chiudiAvviso(); }), btn('No, va bene', 'btn', chiudiAvviso));
    avviso.appendChild(row);
    const casa = document.querySelector('.tiles') || document.querySelector('main') || document.body;
    casa.insertBefore(avviso, casa.firstChild);
  }

  /* Tra una prova e l'altra: quando una si conclude o si lascia. */
  ['record', 'leave'].forEach(function (nome) {
    const prima = S[nome];
    S[nome] = function () { const r = prima.apply(S, arguments); aggiorna(); proponi(); return r; };
  });

  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => L.touch(), { capture: true, passive: true }));
  document.addEventListener('logicalab:session', aggiorna);
  window.addEventListener('storage', aggiorna);
  setInterval(aggiorna, 30000);
  L.touch();
  aggiorna();
})();
