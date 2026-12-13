/* Logica Lab – piccoli componenti di interfaccia condivisi.
   Per ora: finestra di dialogo (usata da impostazioni, regole e certificato). */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.ui = (function () {
  /* Apre una finestra modale con titolo e contenuto (un nodo DOM).
     Si chiude con ✕, con Esc o cliccando fuori. Restituisce l'elemento <dialog>. */
  function dialog(title, bodyNode, options) {
    const opts = options || {};
    const d = document.createElement('dialog');
    d.className = 'll-dialog' + (opts.wide ? ' ll-dialog--wide' : '');
    d.setAttribute('aria-label', title);

    const head = document.createElement('div');
    head.className = 'll-dialog__head';
    const h = document.createElement('h2');
    h.textContent = title;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'btn';
    close.textContent = '✕';
    close.setAttribute('aria-label', 'Chiudi');
    close.addEventListener('click', () => d.close());
    head.append(h, close);

    const body = document.createElement('div');
    body.className = 'll-dialog__body';
    body.appendChild(bodyNode);

    d.append(head, body);
    d.addEventListener('click', e => { if (e.target === d) d.close(); });   // clic sullo sfondo
    d.addEventListener('close', () => { d.remove(); if (opts.onClose) opts.onClose(); });

    document.body.appendChild(d);
    d.showModal();
    return d;
  }

  return { dialog };
})();
