/* Logica Lab – registro delle app.
   Per aggiungere un'app al set: aggiungi una voce qui sotto.
   L'hub (index.html) e l'header condiviso leggono da questo elenco.

   Gruppi: ogni app appartiene a UN solo gruppo (campo `gruppo` = id del gruppo) e ha un `livello`
   (1 = più semplice) che decide l'ordine dentro il gruppo. Spostare un'app in un altro gruppo
   significa cambiare una parola. `fasce` dice quale livello interno dell'app corrisponde a ciascun grado di
   difficoltà (Passeggiata, Sfida, Impresa, Leggenda: vedi levels.js; qui le chiavi sono base, intermedio, avanzato,
   maestro) e che cosa significa per quell'app: `significato` è la frase breve, `dettagli` le righe della scheda sotto il
   selettore (shared/js/grade-info.js). `passi` (facoltativo) dice come cambia la prova dentro il grado.
   `maestro` (la Leggenda) è il grado che si apre con un patto.
   `logo` (di app e gruppi) è il nome del file in shared/loghi/.
   `nuova: true` mostra l'etichetta «Nuova» (toglila dopo qualche settimana). */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.gruppi = [
  { id: 'star-battle', titolo: 'Star Battle', logo: 'famiglia-star-battle.svg', descrizione: 'Metti le stelle nello schema: senza che si tocchino e in ogni riga, colonna e regione.', ordine: 1 },
  { id: 'hashi', titolo: 'Hashi', logo: 'famiglia-hashi.svg', descrizione: 'Collega le isole con i ponti, rispettando il numero scritto su ogni isola.', ordine: 2 },
  { id: 'sudoku', titolo: 'Sudoku', logo: 'famiglia-sudoku.svg', descrizione: 'Riempi la griglia con i numeri, senza ripeterli.', ordine: 3 }
];

LogicaLab.apps = [
  {
    id: 'star-battle-errori',
    logo: 'star-battle-trova-errori.svg',
    gruppo: 'star-battle',
    livello: 1,
    title: 'Star Battle: trova gli errori',
    description: 'Osserva uno schema Star Battle già completo e individua le stelle che violano le regole.',
    icon: '⭐',
    fasce: {
      base: {
        livello: 'esploratore', significato: 'Schema piccolo, 5 × 5',
        dettagli: [
          'Lo schema ha 5 righe, 5 colonne e 5 stelle, già messe.',
          'Al massimo una stella è fuori posto: può ripetersi in una riga, in una colonna o in una regione, oppure toccarne un\'altra.',
          'A volte lo schema è già giusto: allora premi «Zero errori».'
        ]
      },
      intermedio: {
        livello: 'avventuriero', significato: 'Schema 6 × 6',
        dettagli: [
          'Lo schema ha 6 righe, 6 colonne e 6 stelle, già messe.',
          'Ci sono più righe, colonne e regioni da controllare, ma al massimo una stella è fuori posto.',
          'A volte lo schema è già giusto: allora premi «Zero errori».'
        ]
      },
      avanzato: {
        livello: 'esperto', significato: 'Schema grande, 8 × 8',
        dettagli: [
          'Lo schema ha 8 righe, 8 colonne e 8 stelle, già messe.',
          'Al massimo una stella è fuori posto, ma tra tante stelle è più difficile accorgersene.',
          'Controllare con ordine, una riga o una regione alla volta, aiuta.'
        ]
      },
      maestro: {
        livello: 'maestro', significato: 'Schema grande, 9 × 9',
        dettagli: [
          'Lo schema ha 9 righe, 9 colonne e 9 stelle: è il più grande.',
          'Al massimo una stella è fuori posto, nascosta tra tante regioni di forme diverse.',
          'Ci vogliono pazienza e metodo; puoi sempre chiedere un aiuto.'
        ]
      }
    },
    path: 'apps/star-battle-errori/',
    status: 'ready'
  },
  {
    id: 'star-battle-ultime-stelle',
    logo: 'star-battle-ultime-stelle.svg',
    gruppo: 'star-battle',
    livello: 2,
    title: 'Star Battle: le ultime stelle',
    description: 'Lo schema è quasi finito: trova dove vanno le ultime stelle (da 1 a 4).',
    icon: '🌟',
    fasce: {
      base: {
        livello: 'esploratore', significato: 'Manca una sola stella',
        dettagli: [
          'Lo schema è quasi completo: manca una sola stella.',
          'Le stelle scure erano già al loro posto e non si spostano: usale per capire dove deve andare l\'ultima.',
          'La grandezza dello schema si sceglie nelle impostazioni.'
        ]
      },
      intermedio: {
        livello: 'avventuriero', significato: 'Mancano due stelle',
        dettagli: [
          'Mancano due stelle: ognuna deve rispettare le regole anche rispetto all\'altra.',
          'Le stelle scure erano già al loro posto e non si spostano.',
          'La grandezza dello schema si sceglie nelle impostazioni.'
        ]
      },
      avanzato: {
        livello: 'esperto', significato: 'Mancano tre stelle',
        dettagli: [
          'Mancano tre stelle: conviene ragionare per esclusione, togliendo le celle in cui una stella non può stare.',
          'Le stelle scure erano già al loro posto e non si spostano.',
          'La grandezza dello schema si sceglie nelle impostazioni.'
        ]
      },
      maestro: {
        livello: 'maestro', significato: 'Mancano quattro stelle',
        dettagli: [
          'Mancano quattro stelle: sono tante, e ogni scelta influenza le altre.',
          'Le stelle scure erano già al loro posto e non si spostano.',
          'La grandezza dello schema si sceglie nelle impostazioni.'
        ]
      }
    },
    path: 'apps/star-battle-ultime-stelle/',
    status: 'ready'
  },
  {
    id: 'hashi-errori',
    logo: 'hashi-un-ponte.svg',
    gruppo: 'hashi',
    livello: 1,
    title: 'Hashi: trova gli errori',
    description: 'Osserva uno schema Hashi già disegnato, con un solo ponte tra le isole, e individua cosa non rispetta le regole.',
    icon: '🌉',
    fasce: {
      base: {
        livello: 'esploratore', significato: 'Al massimo 1 errore da trovare',
        dettagli: [
          'Schemi piccoli, da 6 × 6 a 7 × 7. Tra due isole c\'è al massimo un ponte.',
          'Si cerca al massimo un errore, e all\'inizio si nota facilmente: un ponte storto, due ponti dove ne basta uno, un\'isola con troppi ponti o troppo pochi.',
          'A volte lo schema è già giusto: allora premi «Zero errori».'
        ]
      },
      intermedio: {
        livello: 'avventuriero', significato: 'Fino a 2 errori',
        dettagli: [
          'Schemi da 6 × 6 a 8 × 8. Tra due isole c\'è al massimo un ponte.',
          'Fino a 2 errori, anche di tipi diversi: ponti storti o doppi, ponti che si incrociano, isole con il numero di ponti sbagliato.'
        ]
      },
      avanzato: {
        livello: 'esperto', significato: 'Fino a 3 errori',
        dettagli: [
          'Schemi da 7 × 7 a 9 × 9. Tra due isole c\'è al massimo un ponte.',
          'Fino a 3 errori. Può capitare che le isole formino due gruppi separati: devono essere tutte collegate.'
        ]
      },
      maestro: {
        livello: 'maestro', significato: 'Fino a 4 errori, schemi più grandi',
        dettagli: [
          'Schemi da 8 × 8 a 9 × 9, con molte isole.',
          'Fino a 4 errori: tutti i tipi di errore possono comparire insieme.',
          'Serve metodo: isola per isola, controlla il numero, i ponti che si incrociano e i collegamenti.'
        ]
      }
    },
    passi: 'Prova dopo prova gli errori diventano più sottili e gli schemi più grandi (puoi regolarlo nelle impostazioni).',
    path: 'apps/hashi-errori/',
    status: 'ready'
  },
  {
    id: 'hashi-errori-2-ponti',
    logo: 'hashi-due-ponti.svg',
    gruppo: 'hashi',
    livello: 2,
    title: 'Hashi (2 ponti): trova gli errori',
    description: 'Come l\'altro Hashi, ma tra due isole ci può essere anche un ponte doppio: individua cosa non rispetta le regole.',
    icon: '🏝️',
    fasce: {
      base: {
        livello: 'esploratore', significato: 'Al massimo 1 errore da trovare',
        dettagli: [
          'Schemi piccoli, da 6 × 6 a 7 × 7. Tra due isole possono esserci uno o due ponti.',
          'Si cerca al massimo un errore, e all\'inizio si nota facilmente: un ponte storto, tre ponti tra due isole, un\'isola con troppi ponti o troppo pochi.',
          'A volte lo schema è già giusto: allora premi «Zero errori».'
        ]
      },
      intermedio: {
        livello: 'avventuriero', significato: 'Fino a 2 errori',
        dettagli: [
          'Schemi da 6 × 6 a 8 × 8. Tra due isole possono esserci uno o due ponti.',
          'Fino a 2 errori, anche di tipi diversi: ponti storti, ponti che si incrociano, tre ponti tra due isole, isole con il numero di ponti sbagliato.'
        ]
      },
      avanzato: {
        livello: 'esperto', significato: 'Fino a 3 errori',
        dettagli: [
          'Schemi da 7 × 7 a 9 × 9. Tra due isole possono esserci uno o due ponti.',
          'Fino a 3 errori. Può capitare che le isole formino due gruppi separati: devono essere tutte collegate.'
        ]
      },
      maestro: {
        livello: 'maestro', significato: 'Fino a 4 errori, schemi più grandi',
        dettagli: [
          'Schemi da 8 × 8 a 9 × 9, con molte isole.',
          'Fino a 4 errori: tutti i tipi di errore possono comparire insieme.',
          'Serve metodo: isola per isola, controlla il numero, i ponti che si incrociano e i collegamenti.'
        ]
      }
    },
    passi: 'Prova dopo prova gli errori diventano più sottili e gli schemi più grandi (puoi regolarlo nelle impostazioni).',
    path: 'apps/hashi-errori-2-ponti/',
    nuova: true,
    status: 'ready'
  },
  {
    id: 'sudoku-errori',
    logo: 'sudoku-trova-errori.svg',
    gruppo: 'sudoku',
    livello: 1,
    title: 'Sudoku: trova gli errori',
    description: 'Osserva un Sudoku 6 × 6 già completo e individua i numeri che non vanno: cambiati o scambiati di posto.',
    icon: '🔢',
    fasce: {
      base: {
        livello: 'esploratore', significato: 'Al massimo 1 errore da trovare',
        dettagli: [
          'Un Sudoku 6 × 6 già completo, con al massimo 1 errore.',
          'Un errore può essere un numero cambiato oppure due numeri scambiati di posto: uno scambio conta come un solo errore.',
          'A volte lo schema è già giusto: allora premi «Zero errori».'
        ]
      },
      intermedio: {
        livello: 'avventuriero', significato: 'Fino a 2 errori',
        dettagli: [
          'Un Sudoku 6 × 6 già completo, con fino a 2 errori.',
          'Possono esserci insieme numeri cambiati e numeri scambiati di posto.'
        ]
      },
      avanzato: {
        livello: 'esperto', significato: 'Fino a 3 errori',
        dettagli: [
          'Un Sudoku 6 × 6 già completo, con fino a 3 errori.',
          'Gli scambi sono più frequenti e non sempre si notano subito: una riga può sembrare a posto e sbagliare nelle colonne.'
        ]
      },
      maestro: {
        livello: 'maestro', significato: 'Fino a 4 errori, anche numeri scambiati',
        dettagli: [
          'Un Sudoku 6 × 6 già completo, con fino a 4 errori.',
          'Tutti i tipi di errore possono comparire insieme: serve controllare righe, colonne e riquadri.'
        ]
      }
    },
    passi: 'Prova dopo prova compaiono tipi di errore nuovi, dai numeri cambiati agli scambi dentro una riga, una colonna o un riquadro (puoi regolarlo nelle impostazioni).',
    path: 'apps/sudoku-errori/',
    nuova: true,
    status: 'ready'
  },
  {
    id: 'sudoku-regioni',
    logo: 'sudoku-regioni.svg',
    gruppo: 'sudoku',
    livello: 2,
    title: 'Sudoku: puzzle delle regioni',
    description: 'Un Sudoku 6 × 6 tagliato in sei regioni: rimetti ogni pezzo al suo posto, senza ripetere numeri in righe e colonne.',
    icon: '🧩',
    fasce: {
      base: {
        livello: 'esploratore', significato: '3 pezzi da sistemare, con indizi',
        dettagli: [
          'Il Sudoku 6 × 6 è tagliato in 6 riquadri: 3 sono già al loro posto, 3 sono pezzi da sistemare.',
          'Nei posti vuoti ci sono numeri-indizio che dicono dove va un pezzo.',
          'All\'inizio, quando guardi un posto vuoto, si evidenziano le sue righe e le sue colonne.'
        ]
      },
      intermedio: {
        livello: 'avventuriero', significato: '4 pezzi da sistemare',
        dettagli: [
          'Il Sudoku 6 × 6 è tagliato in 6 riquadri: 2 sono già al loro posto, 4 sono pezzi da sistemare.',
          'Gli aiuti visivi su righe e colonne ci sono solo nei primi passi; poi bisogna ragionare da soli.'
        ]
      },
      avanzato: {
        livello: 'esperto', significato: '5 pezzi da sistemare',
        dettagli: [
          'Il Sudoku 6 × 6 è tagliato in 6 riquadri: 1 è già al suo posto, 5 sono pezzi da sistemare.',
          'Nei passi più alti più disposizioni sembrano giuste a prima vista: serve controllare bene righe e colonne.'
        ]
      },
      maestro: {
        livello: 'maestro', significato: '6 pezzi, nessun riquadro già al suo posto',
        dettagli: [
          'Il Sudoku 6 × 6 è tagliato in 6 riquadri: nessuno è già al suo posto, sono tutti pezzi da sistemare.',
          'Gli indizi sono pochi e tante disposizioni sembrano giuste a prima vista: serve ragionare a fondo.'
        ]
      }
    },
    passi: 'Prova dopo prova gli indizi diminuiscono (puoi regolarlo nelle impostazioni).',
    path: 'apps/sudoku-regioni/',
    nuova: true,
    status: 'ready'
  }
];
