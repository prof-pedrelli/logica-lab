/* Logica Lab – progressione dentro il grado di difficoltà, uguale per tutte le app.
   Il GRADO (scelto da chi si allena) decide quanto si chiede; il PASSO, invisibile, decide su che schema.
   Il passo si regola da solo sull'esito delle prove:
     prova sicura (risolta senza aiuti né errori)   serie +1, fatica −1 (mai sotto 0)
     risolta con aiuti, senza errori                fatica +1, serie da capo
     almeno una risposta da rivedere                fatica +2, serie da capo
     soluzione vista o prova lasciata a metà        fatica +3, serie da capo
   Con SERIE_PER_SALIRE prove sicure di fila si sale di un passo; con FATICA_PER_SCENDERE punti si scende di uno.
   Dopo ogni cambio i conti ripartono da zero. Il grado non cambia mai da solo.
   I conti valgono per sessione, app e grado: con una sessione nuova si riparte dal primo passo.
   Funziona anche in Node (require), per i test:  node ladder.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.ladder = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SERIE_PER_SALIRE = 3;
  const FATICA_PER_SCENDERE = 4;
  const PESI = { sicura: -1, aiuti: 1, errori: 2, rinuncia: 3 };
  const KEY = 'logicalab.ladder.v1';
  const MAX_SESSIONI = 20;

  /* t = il conto della prova (progress.js: hints, errors, solution). */
  function esito(t, lasciata) {
    if (lasciata || t.solution) return 'rinuncia';
    if (t.errors > 0) return 'errori';
    if (t.hints > 0) return 'aiuti';
    return 'sicura';
  }

  /* Nessun effetto collaterale: dallo stato di prima a quello di dopo. */
  function prossimo(stato, tipo, passi) {
    const s = { step: stato.step || 0, serie: stato.serie || 0, fatica: stato.fatica || 0 };
    let mossa = null;
    s.serie = tipo === 'sicura' ? s.serie + 1 : 0;
    s.fatica = Math.max(0, s.fatica + PESI[tipo]);
    if (s.serie >= SERIE_PER_SALIRE) {
      if (s.step < passi - 1) { s.step++; mossa = 'su'; }
      s.serie = 0; s.fatica = 0;
    } else if (s.fatica >= FATICA_PER_SCENDERE) {
      if (s.step > 0) { s.step--; mossa = 'giu'; }
      s.serie = 0; s.fatica = 0;
    }
    return { stato: s, mossa: mossa };
  }

  function leggi() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      return v && Array.isArray(v.sessioni) ? v : { sessioni: [] };
    } catch (e) { return { sessioni: [] }; }
  }
  function scrivi(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* modalità privata */ } }
  function sessione() {
    const S = typeof LogicaLab !== 'undefined' && LogicaLab.session;
    const x = S && S.summary();
    return x ? x.id : null;
  }

  /* Il passo (da 0) con cui preparare il prossimo schema. */
  function passo(app, grado, passi) {
    const id = sessione();
    if (!id) return 0;
    const x = leggi().sessioni.filter(y => y.id === id)[0];
    const s = x && x.gradi[app + '|' + grado];
    return s ? Math.max(0, Math.min(s.step, passi - 1)) : 0;
  }

  /* Registra una prova (va chiamata dopo session.record). Restituisce 'su', 'giu' o null. */
  function registra(app, grado, passi, tally, lasciata) {
    const id = sessione();
    if (!id) return null;
    const v = leggi();
    let x = v.sessioni.filter(y => y.id === id)[0];
    if (!x) { x = { id: id, gradi: {} }; v.sessioni.push(x); v.sessioni = v.sessioni.slice(-MAX_SESSIONI); }
    const k = app + '|' + grado;
    const r = prossimo(x.gradi[k] || {}, esito(tally, lasciata), passi);
    x.gradi[k] = r.stato;
    scrivi(v);
    return r.mossa;
  }

  return { esito, prossimo, passo, registra, SERIE_PER_SALIRE, FATICA_PER_SCENDERE };
});
