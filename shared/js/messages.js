/* Logica Lab – la voce del «bot gentile»: tutti i testi dei suggerimenti in un solo posto.
   Due toni: 'guidata' (sessione con un obiettivo) e 'libera' (nessun vincolo). Parlano dello schema,
   mai dello studente; niente rosso, niente giudizi. Per cambiare voce basta cambiare questo file.
   `{x}` viene sostituito con i valori passati a say().
   Una suite può cambiare alcune parole senza toccare questo file: LogicaLab.lessico.messaggi = { chiave: { guidata, libera } }
   e LogicaLab.lessico.elementi = { 'schemi-avanzato': '…' } (Logica Lab lo fa in session-text.js: «sfide»). */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.messages = (function () {
  const TESTI = {
    'suggerisci-su': {
      guidata: 'Gli ultimi schemi di {fascia} ti sono andati bene. Ti va di provare {prossima}?',
      libera:  'Gli ultimi schemi di {fascia} sono andati bene. Se vuoi, c\'è anche {prossima}.'
    },
    'suggerisci-giu': {
      guidata: 'Questa difficoltà sembra ancora impegnativa. Vuoi provarne una più facile, {precedente}?',
      libera:  'Se questa difficoltà ti sembra dura, puoi sempre passare a {precedente}.'
    },
    'livello-forzato': {
      guidata: '{fascia} è più avanti di dove sei ora. Puoi provarlo, ma {consigliata} potrebbe essere più adatto.',
      libera:  '{fascia} è una difficoltà impegnativa. Provala pure: {consigliata} resta sempre lì.'
    },
    'traguardo-raggiunto': {
      guidata: 'Hai raggiunto il Traguardo {traguardo}! Puoi scaricarlo quando vuoi.',
      libera:  'Ecco un Traguardo: {traguardo}. Lo scarichi quando vuoi.'
    },
    'maestro-benvenuto': {
      guidata: 'Benvenuto in Maestro! Qui ti aspettano schemi più grandi e più impegnativi: prenditi tutto il tempo che ti serve.',
      libera:  'Benvenuto in Maestro: schemi più grandi e impegnativi. Nessuna fretta.'
    },
    'maestro-manca': {
      guidata: 'Per entrare in Maestro manca ancora: {mancano}.',
      libera:  'Maestro ha un patto d\'ingresso. Ti manca: {mancano}.'
    }
  };
  const ELEMENTI = {
    'sessione-guidata': 'portare a termine una sessione con un obiettivo',
    'schemi-avanzato': 'risolvere qualche schema in più di difficoltà Avanzato',
    'obiettivo': 'scegliere un obiettivo per questa sessione'
  };

  function tono(t) { return t === 'libera' ? 'libera' : 'guidata'; }
  function riempi(testo, valori) {
    return testo.replace(/\{(\w+)\}/g, (m, k) => (valori && valori[k] !== undefined ? String(valori[k]) : m));
  }
  function chiavi() { return Object.keys(TESTI); }

  /* say('suggerisci-su', 'guidata', { fascia: 'Base', prossima: 'Intermedio' }) */
  function say(chiave, tonoSessione, valori) {
    const lex = LogicaLab.lessico || {};
    const t = TESTI[chiave] && Object.assign({}, TESTI[chiave], lex.messaggi && lex.messaggi[chiave]);   // la suite può cambiare le parole
    if (!t) return '';
    const v = Object.assign({}, valori);
    const elementi = Object.assign({}, ELEMENTI, lex.elementi);
    if (Array.isArray(v.mancano)) v.mancano = v.mancano.map(k => elementi[k] || k).join(', ');
    return riempi(t[tono(tonoSessione)], v);
  }
  return { say, chiavi, TONI: ['guidata', 'libera'] };
})();
