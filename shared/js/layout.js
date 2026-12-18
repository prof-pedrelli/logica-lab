/* Logica Lab – comportamenti del layout di gioco, uguali per tutte le app.
   1. «Come funziona l'allenamento» (<details id="rules-details">): si apre alla prima visita di
      ogni app, solo su schermi larghi; dopo resta chiuso e si riapre con un tocco.
   2. «Prossimo schema ➔»: quando uno schema è concluso (il riquadro #feedback ha la classe feedback--ok
      oppure feedback--fine, quest'ultima per «Mostra la soluzione») sotto il messaggio compare il pulsante
      principale, che fa lo stesso di «Nuovo schema» (#btn-new). Decide sempre l'utente: nessun passaggio automatico.
   3. Sugli schermi stretti, quando compare un messaggio nel riquadro #feedback (dopo «Verifica errori»,
      un aiuto, ecc.) la pagina scorre quanto basta per mostrarlo, così non va cercato in fondo.
      Parte solo dopo la prima azione dell'utente, per non scorrere quando si riapre una partita salvata. */
(function () {
  const STRETTO = '(max-width: 860px)';
  const appId = document.body.dataset.app || 'app';

  const det = document.getElementById('rules-details');
  if (det) {
    const KEY = 'logicalab.rules.v1';
    let visti = {};
    try { visti = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* ignora */ }
    det.open = !visti[appId] && !window.matchMedia(STRETTO).matches;
    visti[appId] = 1;
    try { localStorage.setItem(KEY, JSON.stringify(visti)); } catch (e) { /* modalità privata */ }
  }

  const fb = document.getElementById('feedback');
  const nuovo = document.getElementById('btn-new');

  /* Aggiunge «Prossimo schema» a un messaggio di schema concluso (una volta sola per messaggio). */
  function aggiungiProssimo() {
    if (!fb || !nuovo || fb.hidden || fb.querySelector('.btn-next')) return;
    if (!fb.classList.contains('feedback--ok') && !fb.classList.contains('feedback--fine')) return;
    const riga = document.createElement('p');
    riga.className = 'btn-next-row';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--primary btn-next';
    b.textContent = 'Prossimo schema \u2794';
    b.addEventListener('click', function () { nuovo.click(); });
    riga.appendChild(b);
    fb.appendChild(riga);
  }
  if (fb && 'MutationObserver' in window) {
    new MutationObserver(aggiungiProssimo)
      .observe(fb, { attributes: true, attributeFilter: ['class', 'hidden'], childList: true });
  }

  if (fb && 'MutationObserver' in window) {
    let attivo = false;
    ['pointerdown', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, function () { attivo = true; }, { once: true, capture: true });
    });
    new MutationObserver(function () {
      if (!attivo || fb.hidden || !window.matchMedia(STRETTO).matches) return;
      const ridotto = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
                      document.documentElement.dataset.reduceMotion === 'true';
      fb.scrollIntoView({ block: 'nearest', behavior: ridotto ? 'auto' : 'smooth' });
    }).observe(fb, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true, characterData: true });
  }
})();
