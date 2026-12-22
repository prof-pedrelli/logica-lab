/* Logica Lab – fascia destra delle pagine di gioco: zona operativa (Annulla, Ricomincia, Fornisci aiuto) e zona di
   uscita (le risposte: «Zero errori», «N errori», «Cambia schema»; «Controlla lo schema» nelle app senza errori da
   segnare). Come layout.js e level-hints.js: nessun codice nelle singole app.
   Questo file si occupa solo del pulsante «N errori» (#btn-check con l'attributo data-segni):
     - nessun segno sullo schema: grigio e «? errori» (si può toccare: l'app risponde con un messaggio gentile);
     - altrimenti «1 errore», «2 errori»…, in base ai segni che l'utente ha messo.
   I segni si leggono dallo schema (#board): ogni elemento segnabile ha aria-pressed="true" quando è segnato; in Hashi
   conta anche «Isole non collegate» (#btn-split). Nota: il numero conta i segni, non gli errori veri (per esempio in
   Sudoku due numeri scambiati sono due segni per un solo errore). */
(function () {
  const btn = document.querySelector('#btn-check[data-segni]');
  const board = document.getElementById('board');
  if (!btn || !board) return;
  const split = document.getElementById('btn-split');

  function segni() {
    return board.querySelectorAll('[aria-pressed="true"]').length +
      (split && split.getAttribute('aria-pressed') === 'true' ? 1 : 0);
  }
  function aggiorna() {
    const n = segni();
    btn.textContent = n === 0 ? '? errori' : n === 1 ? '1 errore' : n + ' errori';
    btn.classList.toggle('btn--waiting', n === 0);
  }

  if ('MutationObserver' in window) {
    new MutationObserver(aggiorna).observe(board, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
    if (split) new MutationObserver(aggiorna).observe(split, { attributes: true, attributeFilter: ['aria-pressed'] });
  }
  document.addEventListener('DOMContentLoaded', aggiorna);
  window.addEventListener('pageshow', aggiorna);
  aggiorna();
})();
