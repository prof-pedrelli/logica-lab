/* Logica Lab – comportamenti del layout di gioco, uguali per tutte le app.
   1. «Come funziona l'allenamento» (<details id="rules-details">): si apre alla prima visita di
      ogni app, solo su schermi larghi; dopo resta chiuso e si riapre con un tocco.
   2. Sugli schermi stretti, quando compare un messaggio nel riquadro #feedback (dopo «Verifica errori»,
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
