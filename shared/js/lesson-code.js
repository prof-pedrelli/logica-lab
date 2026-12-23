/* Logica Lab – il «codice lezione» (modalità lezione).
   Forma:  LL1-2B-261223-60-A-XX
     LL1     versione del formato
     2B      classe: anno 1–3 e sezione A–Z
     261223  giorno della lezione (AAMMGG)
     60      durata in minuti (da 15 a 240)
     A       lezione del giorno (A, B, C…): distingue due lezioni della stessa classe nello stesso giorno
     XX      due caratteri di controllo
   Senza server si può controllare solo la forma: i caratteri di controllo scoprono un errore di copia
   (un carattere sbagliato, due vicini scambiati), non un codice preparato apposta da chi legge questo file.
   Funziona nel browser e in Node (test: `node shared/js/lesson-code.test.js`). */
(function (root) {
  const PREFIX = 'LL1';
  const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';      // 32 segni, senza 0 O 1 I
  const MIN_MINUTI = 15, MAX_MINUTI = 240;
  const FORMA = /^LL1-([1-3][A-Z])-(\d{6})-([1-9]\d{1,2})-([A-Z])-([2-9A-HJ-NP-Z]{2})$/;

  const MESSAGGI = {
    forma: 'Questo non sembra un codice lezione. Copialo di nuovo per intero.',
    controllo: 'Nel codice c\u2019è qualche carattere sbagliato. Copialo di nuovo per intero.',
    'altro-giorno': 'Questo codice è di un altro giorno. Cerca quello della lezione di oggi.'
  };

  /* Somma pesata modulo 1021 (primo): cambia se cambia un carattere o se se ne scambiano due vicini. */
  function controllo(testo) {
    let s = 0;
    for (let i = 0; i < testo.length; i++) s = (s + testo.charCodeAt(i) * (i + 1)) % 1021;
    return ALFABETO[Math.floor(s / 32)] + ALFABETO[s % 32];
  }

  const due = n => (n < 10 ? '0' : '') + n;
  /* Il giorno di un istante, secondo l'orologio del computer: 'AAAA-MM-GG'. */
  function giorno(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate());
  }
  function dataValida(a, m, g) {
    const d = new Date(Date.UTC(a, m - 1, g));
    return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === g;
  }

  /* Gli spazi e i trattini lunghi che si infilano copiando da un altro programma non contano. */
  function pulisci(testo) {
    return String(testo || '').replace(/\s+/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').toUpperCase();
  }

  /* Legge un codice: { ok: true, code, classe, data: 'AAAA-MM-GG', minuti, lezione } oppure { ok: false, motivo, messaggio }. */
  function parse(testo) {
    const no = motivo => ({ ok: false, motivo: motivo, messaggio: MESSAGGI[motivo] });
    const code = pulisci(testo);
    const m = FORMA.exec(code);
    if (!m) return no('forma');
    if (controllo(code.slice(0, -3)) !== m[5]) return no('controllo');
    const a = 2000 + Number(m[2].slice(0, 2)), mese = Number(m[2].slice(2, 4)), g = Number(m[2].slice(4, 6));
    const minuti = Number(m[3]);
    if (!dataValida(a, mese, g) || minuti < MIN_MINUTI || minuti > MAX_MINUTI) return no('forma');
    return { ok: true, code: code, classe: m[1], data: a + '-' + due(mese) + '-' + due(g), minuti: minuti, lezione: m[4] };
  }

  /* Come parse, ma il codice vale solo nel giorno della lezione. */
  function check(testo, adesso) {
    const r = parse(testo);
    if (!r.ok || r.data === giorno(adesso === undefined ? Date.now() : adesso)) return r;
    return { ok: false, motivo: 'altro-giorno', messaggio: MESSAGGI['altro-giorno'] };
  }

  /* Prepara un codice: { classe: '2B', data: 'AAAA-MM-GG', minuti: 60, lezione: 'A' }. null se qualcosa non va. */
  function build(f) {
    const d = /^20(\d\d)-(\d\d)-(\d\d)$/.exec(String((f && f.data) || ''));
    if (!d) return null;
    const corpo = [PREFIX, pulisci(f.classe), d[1] + d[2] + d[3], String(f.minuti), pulisci(f.lezione)].join('-');
    const code = corpo + '-' + controllo(corpo);
    return parse(code).ok ? code : null;
  }

  const api = { parse, check, build, giorno, MIN_MINUTI, MAX_MINUTI };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.lessonCode = api; }
})(typeof window !== 'undefined' ? window : globalThis);
