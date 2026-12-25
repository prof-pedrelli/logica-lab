/* Logica Lab – il codice del resoconto di un'attività (quello nel QR e in «Copia codice»).
   Formato documentato in docs/formato-resoconto.md: se cambia, cambia il numero di versione (LLR1 → LLR2).
   Contiene solo dati della lezione: mai nomi, titoli o testo scritto dagli studenti.
   Usa solo i caratteri della modalità «alfanumerica» dei QR, che ne fa stare di più. */
(function (root) {
  const VERSIONE = 'LLR1';
  const APP = {
    'star-battle-errori': 'BE', 'star-battle-ultime-stelle': 'BU', 'hashi-errori': 'H1',
    'hashi-errori-2-ponti': 'H2', 'sudoku-errori': 'SE', 'sudoku-regioni': 'SR', 'hashi-apertura': 'H3'
  };
  const GRADO = { base: '1', intermedio: '2', avanzato: '3', maestro: '4' };
  const SEGNI = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  function controllo(testo) {
    let h = 0;
    for (let i = 0; i < testo.length; i++) h = (h * 31 + testo.charCodeAt(i)) % 1048576;
    return SEGNI[(h >> 15) & 31] + SEGNI[(h >> 10) & 31] + SEGNI[(h >> 5) & 31] + SEGNI[h & 31];
  }
  const numero = n => (n === undefined || n === null ? '-' : String(n));

  function prova(e, lasciata) {
    return (APP[e.app] || 'XX') + (GRADO[e.fascia] || '0') + (lasciata ? 'L' : e.solved ? 'R' : 'N') +
      numero(e.errors) + '.' + numero(e.hints) + (e.solution ? 'S' : '');
  }

  /* activity = { id, code }, sessions = le sessioni come sono salvate (entries e left). */
  function build(activity, sessions) {
    const blocchi = sessions.slice().sort((a, b) => a.startedAt - b.startedAt).map(function (s) {
      const tutte = (s.entries || []).map(e => [e.at || 0, prova(e, false)])
        .concat((s.left || []).map(e => [e.at || 0, prova(e, true)]))
        .sort((a, b) => a[0] - b[0]);
      return String(s.id).toUpperCase() + ':' + tutte.map(x => x[1]).join('+');
    });
    const corpo = [VERSIONE, activity.id, activity.code].concat(blocchi).join('*');
    return corpo + '*' + controllo(corpo);
  }

  /* La lettura di riferimento, per i test e per l'app che riceve i dati: null se il codice non è integro. */
  function parse(testo) {
    const pezzi = String(testo || '').trim().split('*');
    if (pezzi.length < 4 || pezzi[0] !== VERSIONE) return null;
    const chiave = pezzi.pop();
    if (controllo(pezzi.join('*')) !== chiave) return null;
    const app = Object.keys(APP);
    const sessioni = [];
    for (const blocco of pezzi.slice(3)) {
      const due = blocco.split(':');
      if (due.length !== 2) return null;
      const prove = [];
      for (const p of due[1] ? due[1].split('+') : []) {
        const m = /^([A-Z0-9]{2})([0-4])([RNL])(-|\d+)\.(-|\d+)(S?)$/.exec(p);
        if (!m) return null;
        prove.push({
          app: app.filter(k => APP[k] === m[1])[0] || null, grado: Number(m[2]),
          esito: { R: 'risolta', N: 'non risolta', L: 'lasciata' }[m[3]],
          errori: m[4] === '-' ? null : Number(m[4]), aiuti: m[5] === '-' ? null : Number(m[5]), soluzione: m[6] === 'S'
        });
      }
      sessioni.push({ id: due[0].toLowerCase(), prove: prove });
    }
    return { versione: 1, attivita: pezzi[1], codiceLezione: pezzi[2], sessioni: sessioni };
  }

  const api = { VERSIONE, APP, build, parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.LogicaLab = root.LogicaLab || {}; root.LogicaLab.activityCode = api; }
})(typeof window !== 'undefined' ? window : this);
