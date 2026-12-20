/* Logica Lab – registro delle app.
   Per aggiungere un'app al set: aggiungi una voce qui sotto.
   L'hub (index.html) e l'header condiviso leggono da questo elenco.

   Gruppi: ogni app appartiene a UN solo gruppo (campo `gruppo` = id del gruppo) e ha un `livello`
   (1 = più semplice) che decide l'ordine dentro il gruppo. Spostare un'app in un altro gruppo
   significa cambiare una parola. `fasce` dice quale livello dell'app corrisponde a Base, Intermedio e
   Avanzato (vedi levels.js) e che cosa significa per quell'app; `maestro` è il livello che si apre con un patto.
   `nuova: true` mostra l'etichetta «Nuova» (toglila dopo qualche settimana). */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.gruppi = [
  { id: 'star-battle', titolo: 'Star Battle', descrizione: 'Metti le stelle nello schema: senza che si tocchino e in ogni riga, colonna e regione.', ordine: 1 },
  { id: 'hashi', titolo: 'Hashi', descrizione: 'Collega le isole con i ponti, rispettando il numero scritto su ogni isola.', ordine: 2 },
  { id: 'sudoku', titolo: 'Sudoku', descrizione: 'Riempi la griglia con i numeri, senza ripeterli.', ordine: 3 }
];

LogicaLab.apps = [
  {
    id: 'star-battle-errori',
    gruppo: 'star-battle',
    livello: 1,
    title: 'Star Battle: trova gli errori',
    description: 'Osserva uno schema Star Battle già completo e individua le stelle che violano le regole.',
    icon: '⭐',
    fasce: {
      base: { livello: 'esploratore', significato: 'Schema piccolo, 5 × 5' },
      intermedio: { livello: 'avventuriero', significato: 'Schema 6 × 6' },
      avanzato: { livello: 'esperto', significato: 'Schema grande, 8 × 8' },
      maestro: { livello: 'maestro', significato: 'Schema grande, 9 × 9' }
    },
    path: 'apps/star-battle-errori/',
    status: 'ready'
  },
  {
    id: 'star-battle-ultime-stelle',
    gruppo: 'star-battle',
    livello: 2,
    title: 'Star Battle: le ultime stelle',
    description: 'Lo schema è quasi finito: trova dove vanno le ultime 1, 2 o 3 stelle.',
    icon: '🌟',
    fasce: {
      base: { livello: 'esploratore', significato: 'Manca una sola stella' },
      intermedio: { livello: 'avventuriero', significato: 'Mancano due stelle' },
      avanzato: { livello: 'esperto', significato: 'Mancano tre stelle' },
      maestro: { livello: 'maestro', significato: 'Mancano quattro stelle' }
    },
    path: 'apps/star-battle-ultime-stelle/',
    status: 'ready'
  },
  {
    id: 'hashi-errori',
    gruppo: 'hashi',
    livello: 1,
    title: 'Hashi: trova gli errori',
    description: 'Osserva uno schema Hashi già disegnato, con un solo ponte tra le isole, e individua cosa non rispetta le regole.',
    icon: '🌉',
    fasce: {
      base: { livello: 'esploratore', significato: 'Al massimo 1 errore da trovare' },
      intermedio: { livello: 'avventuriero', significato: 'Fino a 2 errori' },
      avanzato: { livello: 'esperto', significato: 'Fino a 3 errori' },
      maestro: { livello: 'maestro', significato: 'Fino a 4 errori, schemi più grandi' }
    },
    path: 'apps/hashi-errori/',
    status: 'ready'
  },
  {
    id: 'hashi-errori-2-ponti',
    gruppo: 'hashi',
    livello: 2,
    title: 'Hashi (2 ponti): trova gli errori',
    description: 'Come l\'altro Hashi, ma tra due isole ci può essere anche un ponte doppio: individua cosa non rispetta le regole.',
    icon: '🏝️',
    fasce: {
      base: { livello: 'esploratore', significato: 'Al massimo 1 errore da trovare' },
      intermedio: { livello: 'avventuriero', significato: 'Fino a 2 errori' },
      avanzato: { livello: 'esperto', significato: 'Fino a 3 errori' },
      maestro: { livello: 'maestro', significato: 'Fino a 4 errori, schemi più grandi' }
    },
    path: 'apps/hashi-errori-2-ponti/',
    nuova: true,
    status: 'ready'
  },
  {
    id: 'sudoku-errori',
    gruppo: 'sudoku',
    livello: 1,
    title: 'Sudoku: trova gli errori',
    description: 'Osserva un Sudoku 6 × 6 già completo e individua i numeri che non vanno: cambiati o scambiati di posto.',
    icon: '🔢',
    fasce: {
      base: { livello: 'esploratore', significato: 'Al massimo 1 errore da trovare' },
      intermedio: { livello: 'avventuriero', significato: 'Fino a 2 errori' },
      avanzato: { livello: 'esperto', significato: 'Fino a 3 errori' },
      maestro: { livello: 'maestro', significato: 'Fino a 4 errori, anche numeri scambiati' }
    },
    path: 'apps/sudoku-errori/',
    nuova: true,
    status: 'ready'
  },
  {
    id: 'sudoku-regioni',
    gruppo: 'sudoku',
    livello: 2,
    title: 'Sudoku: puzzle delle regioni',
    description: 'Un Sudoku 6 × 6 tagliato in sei regioni: rimetti ogni pezzo al suo posto, senza ripetere numeri in righe e colonne.',
    icon: '🧩',
    fasce: {
      base: { livello: 'esploratore', significato: '3 pezzi da sistemare, con indizi' },
      intermedio: { livello: 'avventuriero', significato: '4 pezzi da sistemare' },
      avanzato: { livello: 'esperto', significato: '5 pezzi da sistemare' },
      maestro: { livello: 'maestro', significato: '6 pezzi, nessun riquadro già al suo posto' }
    },
    path: 'apps/sudoku-regioni/',
    nuova: true,
    status: 'ready'
  }
];
