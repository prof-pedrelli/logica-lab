/* Pagina dell'insegnante: compone il codice lezione (shared/js/lesson-code.js). Non salva nulla. */
(function () {
  const C = LogicaLab.lessonCode;
  const $ = id => document.getElementById(id);
  const out = $('codice'), copia = $('copia'), esito = $('esito');

  function opzioni(select, lettere) {
    lettere.split('').forEach(l => {
      const o = document.createElement('option');
      o.textContent = l;
      select.appendChild(o);
    });
  }
  opzioni($('sezione'), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  opzioni($('lezione'), 'ABCDEF');
  $('data').value = C.giorno(Date.now());

  let code = null;
  function aggiorna() {
    code = C.build({ classe: $('anno').value + $('sezione').value, data: $('data').value,
                     minuti: Number($('minuti').value), lezione: $('lezione').value });
    out.textContent = code || 'Controlla il giorno e la durata (da 15 a 240 minuti).';
    out.classList.toggle('docente-codice--vuoto', !code);
    copia.disabled = !code;
    esito.textContent = '';
  }

  /* Se il browser non permette di copiare, il codice resta selezionato: basta Ctrl+C (o Cmd+C). */
  function seleziona() {
    const r = document.createRange();
    r.selectNodeContents(out);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
    esito.textContent = 'Il codice è selezionato: copialo con Ctrl+C (Cmd+C sul Mac).';
  }
  copia.addEventListener('click', () => {
    if (!code) return;
    if (!navigator.clipboard) { seleziona(); return; }
    navigator.clipboard.writeText(code).then(() => { esito.textContent = 'Copiato.'; }, seleziona);
  });
  $('form').addEventListener('input', aggiorna);
  $('form').addEventListener('submit', e => e.preventDefault());
  aggiorna();
})();
