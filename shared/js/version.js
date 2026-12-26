/* LogicaLab – versioni della suite e delle singole app, e scheda «Informazioni sulla versione».

   COME SI AGGIORNA (a ogni rilascio, un solo file):
   1. Cambia `versione` e `data` della suite e/o dell'app che hai modificato.
   2. Metti in `novita` 2–4 frasi semplici (le leggono ragazzi e insegnanti, niente gergo).
   3. Sposta la vecchia voce in `storia` (la più recente per prima).
   Numeri: la prima cifra cambia per un rinnovamento grande, la seconda per una nuova funzione,
   la terza per una correzione. La data è nel formato AAAA-MM-GG.
   Una nuova app: aggiungi una voce in `apps` con lo stesso id del registro (apps.js).
   Le app «in arrivo» (status: 'soon') non hanno ancora la scheda. */
window.LogicaLab = window.LogicaLab || {};

LogicaLab.version = (function () {
  const DATI = {
    suite: {
      nome: 'Logica Lab',
      versione: '1.58.0',
      data: '2026-12-26',
      novita: [
        'In «Concludi attività» e nella Home c\'è «Copia i dati della lezione», per il modulo del docente.'
      ],
      storia: [
        { versione: '1.57.0', data: '2026-12-26', novita: [
        'La colonna a sinistra è un riquadro solo: in alto la sessione, sotto la lezione.',
        'Nella zona «Lezione» ci sono l\'orario di inizio e l\'elenco delle sessioni fatte.'
      ] },
        { versione: '1.56.0', data: '2026-12-26', novita: [
        'Miglioramenti interni: nell\'uso non cambia niente.'
      ] },
        { versione: '1.55.0', data: '2026-12-26', novita: [ 'Miglioramenti interni: nell\'uso non cambia niente.' ] },
        { versione: '1.54.0', data: '2026-12-26', novita: [
        '«Concludi attività» ora sta a sinistra, nel riquadro «Lezione», sotto la sessione.',
        'La scheda della sessione è più compatta: quando le tessere sono tante scorrono solo loro.'
      ] },
        { versione: '1.53.0', data: '2026-12-26', novita: [
        'A sinistra c\'è il titoletto «Sessione», con un bordo del colore che hai scelto.',
        'Sotto compare «Lezione» con il tuo avatar. Da «Personalizza» puoi ridurlo o nasconderlo.'
      ] },
        { versione: '1.52.0', data: '2026-12-26', novita: [
        'Quando inizi una sessione puoi scegliere un avatar, se vuoi: vale per tutta la lezione.',
        'Anche senza codice c\'è una lezione: dura un\'ora, si può allungare di un\'altra e si chiude con «Concludi attività».'
      ] },
        { versione: '1.51.0', data: '2026-12-26', novita: [
        'Lo schema è centrato e più grande: lo spazio per le coordinate non resta più vuoto.',
        'Quando un messaggio indica una cella, lo schema si stringe un poco per mostrare le coordinate, poi torna come prima.'
      ] },
        { versione: '1.50.0', data: '2026-12-25', novita: [ 'Quando un messaggio indica una cella, le coordinate compaiono intorno allo schema, anche se sono impostate su «Nessuna».', 'Sul telefono il messaggio sta subito sotto lo schema, che resta in vista.' ] },
          { versione: '1.49.0', data: '2026-12-25', novita: [ 'Nell\'apertura Hashi, a prova conclusa, le isole raggiunte dai ponti certi si colorano.', 'Un anello segna le isole da cui si poteva partire.' ] },
        { versione: '1.48.0', data: '2026-12-25', novita: [
        'Nuova app Hashi (2 ponti): l\'apertura. Si parte dalle sole isole e si tracciano i ponti già certi.'
      ] },
        { versione: '1.47.0', data: '2026-12-24', novita: [
        'Accanto al nome dell\'app c\'è il pulsante «Come si usa»: apre le istruzioni quando ti servono.',
        'Il riquadro delle istruzioni non occupa più spazio sopra lo schema.'
      ] },
        { versione: '1.46.0', data: '2026-12-24', novita: [
        'Se ti alleni a tempo, nella scheda della sessione c\'è una barra sottile che si riempie mentre ti eserciti.',
        'La barra segue il tempo di esercizio: se ti fermi, si ferma anche lei.'
      ] },
        { versione: '1.45.0', data: '2026-12-24', novita: [
        'La difficoltà si regola da sola dentro il grado scelto: sale dopo tre prove sicure di fila e scende se servono molti aiuti o ci sono errori.',
        'Non si vedono più i «passi»: si sceglie solo il grado di difficoltà.'
      ] },
        { versione: '1.44.0', data: '2026-12-23', novita: [
        'Ogni tipo di puzzle e ogni app hanno il loro logo (provvisorio): nella pagina iniziale, in alto e nella scheda del browser.'
      ] },
        { versione: '1.43.0', data: '2026-12-23', novita: [
        'Logica Lab ha un logo (provvisorio): lo vedi in alto accanto al nome e nella scheda del browser.'
        ] },
        { versione: '1.42.0', data: '2026-12-23', novita: [
        'Nei due Sudoku puoi rifare una prova già affrontata: tocca la sua tessera e scegli «Rifai questa prova».',
        'Rifarla non conta una seconda volta; se riesce, la tessera prende il segno ↻.'
        ] },
        { versione: '1.41.0', data: '2026-12-23', novita: [
        'Il pulsante «Tutte le sessioni» è in alto, in tutte le pagine; nella pagina iniziale non c\'è più l\'elenco.',
        'Nella finestra ogni sessione ha il suo riquadro, con i nomi di chi si allena in primo piano.'
        ] },
        { versione: '1.40.0', data: '2026-12-23', novita: [
        'C\'è il pulsante «Personalizza»: scegli tra i temi Chiaro, Scuro e Caldo e vedi subito un esempio.',
        'Il vecchio menu dei colori non è più in Impostazioni: lì resta «Alto contrasto».'
        ] },
        { versione: '1.39.0', data: '2026-12-23', novita: [
        'C\'è la modalità lezione: incolla in Impostazioni il codice che trovi su Classroom. Senza codice non cambia nulla.',
        'Alla fine, «Concludi attività» prepara il resoconto con un QR (senza nomi) e cancella i dati della lezione dal computer.'
        ] },
        { versione: '1.38.0', data: '2026-12-23', novita: [
        'Terzo pezzo della modalità lezione: con «Concludi attività» si rivede il percorso della lezione, si scarica il resoconto e si cancellano i dati dal computer.',
        'Il campo per il codice della lezione non c\'è ancora, quindi per ora non cambia nulla.'
        ] },
        { versione: '1.37.0', data: '2026-12-23', novita: [
        'Secondo pezzo della modalità lezione: l\'app sa raggruppare le sessioni di una lezione e tenerle separate dal resto. Il campo per il codice non c\'è ancora, quindi per te non cambia nulla.'
        ] },
        { versione: '1.36.0', data: '2026-12-23', novita: [
        'Prima parte della modalità lezione: è pronta la pagina con cui l\'insegnante prepara il codice. Nelle app per ora non cambia nulla.'
        ] },
        { versione: '1.35.1', data: '2026-12-23', novita: [
        'Preparazione per una prossima funzione: la sessione ora ricorda, per ogni prova, quanti aiuti hai chiesto, quante risposte erano da rivedere e se hai visto la soluzione. Ricorda anche le prove cambiate a metà.',
        'Restano sul dispositivo e si cancellano con la sessione. Sullo schermo non cambia nulla.'
        ] },
        { versione: '1.35.0', data: '2026-12-23', novita: [
        '«Mostra la soluzione» non è più un link in fondo alla fascia: è un pulsante nella zona di uscita, sopra «Cambia schema». È grigio finché non hai visto l\'ultimo aiuto; premendolo prima, un messaggio spiega perché.',
        'Vedere la soluzione è una rinuncia: prima di mostrarla l\'app chiede conferma e dice che lo schema finisce lì, senza contare come risolto. I tuoi tentativi non vengono mostrati e nella sessione lo schema resta «esaminato».',
        'La soluzione ha una veste tutta sua: lo schema è racchiuso in una cornice tratteggiata con la scritta «Soluzione», così non si confonde con uno schema lavorato da te.'
        ] },
        { versione: '1.34.0', data: '2026-12-23', novita: [
        'Regola unica per i pulsanti: quando un pulsante non si può usare diventa grigio con il bordo tratteggiato, e se lo premi non resta muto ma dice perché e quali pulsanti puoi usare in quel momento.',
        'Dopo il terzo aiuto «Fornisci aiuto» si ferma e invita a provare la mossa; torna disponibile appena lo schema cambia (una mossa, un segno, un annulla) oppure con «Ricomincia».',
        'A schema concluso Annulla, aiuto, risposte e «Mostra la soluzione» non sono più disponibili; restano «Ricomincia» e «Cambia schema». «Annulla» è grigio anche quando non c\'è niente da annullare.'
        ] },
        { versione: '1.33.0', data: '2026-12-23', novita: [
        'Gli avvisi sulla sessione (sessione in pausa da riprendere, obiettivo raggiunto) non sono più una fascia larga come tutta la pagina: stanno nella scheda della sessione, a sinistra.',
        'Senza sessione non c\'è nessun avviso in più: nella scheda c\'è già «Nessuna sessione in corso» con il pulsante «Inizia una sessione» e la frase «Puoi scegliere un obiettivo oppure allenarti liberamente».',
        'Tolto il pulsante «Più tardi»: nella scheda l\'avviso non disturba.'
        ] },
        { versione: '1.32.1', data: '2026-12-22', novita: [
        'Nella sessione libera la fila delle tessere non finisce più con un «+»: dopo la prova in corso ci sono due tessere vuote che sfumano, per dire che la fila continua finché vuoi.'
        ] },
        { versione: '1.32.0', data: '2026-12-22', novita: [
        'Nella fila delle tessere il numero sta sotto ogni tessera e non sparisce più quando la prova è finita.',
        'Dentro la tessera ci sono segni: ✓ per le prove risolte (più tenue se hai usato un aiuto), ○ per quelle solo esaminate, ▶ per quella che stai facendo.',
        'Quando concludi uno schema la tessera dopo resta vuota e si evidenzia solo quando premi «Cambia schema».'
        ] },
        { versione: '1.31.0', data: '2026-12-22', novita: [
        'Le tre schede (sessione, schema e pulsanti) restano ferme in alto mentre scorri la pagina, tutte allo stesso modo.',
        'La scheda del grado di difficoltà parte aperta solo sugli schermi larghi e alti; sugli altri parte chiusa, così lo schema entra per intero. Se la apri o la chiudi tu, resta come l\'hai lasciata.',
        'Se lo schermo è basso, la fascia dei pulsanti scorre al suo interno senza uscire dalla finestra.'
        ] },
        { versione: '1.30.0', data: '2026-12-22', novita: [
        'La fascia di destra ha un ordine nuovo: in alto i comandi (Annulla, Ricomincia, Fornisci aiuto), sotto le tue risposte (Zero errori, N errori, Cambia schema).',
        'Il pulsante «? errori» diventa «1 errore», «2 errori»… secondo quello che segni sullo schema.',
        'Quando lo schema è concluso, «Cambia schema» diventa il pulsante principale (prima c\'erano «Nuova prova» e «Prossima prova»).'
        ] },
        { versione: '1.29.0', data: '2026-12-22', novita: [
        'Nel selettore del grado di difficoltà ci sono solo i quattro nomi: Passeggiata, Sfida, Impresa e Leggenda.',
        'Sotto il selettore c\'è una scheda che racconta il grado scelto, con le cose che contano proprio per quel gioco (quanti errori, quanto è grande lo schema, quali aiuti ci sono). Si può chiudere con un tocco, e resta come l\'hai lasciata.',
        'Se provi a scegliere la Leggenda prima di aprirla, la scheda te la descrive e ti dice che cosa manca al patto.'
        ] },
        { versione: '1.28.0', data: '2026-12-22', novita: [
        'Ciò che si conta ora si chiama «prova» (prima «sfida»): «Nuova prova», «Prossima prova», «3 di 30 prove».',
        'Il selettore si chiama «Grado di difficoltà» e ha una scala sola, uguale in tutte le app: Passeggiata, Sfida, Impresa e Leggenda. La Leggenda è il grado che si apre con un patto (prima Maestro).'
        ] },
        { versione: '1.27.2', data: '2026-12-22', novita: [
        'Dove si diceva «livello» ora si dice «difficoltà»: Base, Intermedio e Avanzato (e Maestro) sono la difficoltà dello schema. La parola «livello» resta libera per quando penseremo a un vero avanzamento di competenze.'
        ] },
        { versione: '1.27.1', data: '2026-12-21', novita: [
        'Le tre schede (la sessione a sinistra, lo schema al centro, i pulsanti a destra) ora hanno la stessa distanza dalla loro cornice sottile.',
        'Senza sessione la tessera dice «Nessuna sessione in corso».'
        ] },
        { versione: '1.27.0', data: '2026-12-21', novita: [
        'Nelle Impostazioni c\'è «Suoni leggeri della sessione»: è spento, lo accendi tu. Un breve suono dolce ti accompagna quando inizi, metti in pausa, riprendi o concludi una sessione.',
        'I suoni non ci sono mai per gli errori e non sono l\'unico segnale: tutto ciò che senti compare anche scritto sullo schermo.'
        ] },
        { versione: '1.26.1', data: '2026-12-21', novita: [
        'I pulsanti per passare a un altro esercizio ora si chiamano «Nuova sfida» e «Prossima sfida», come le sfide che conti nella sessione.',
        'Quando raggiungi l\'obiettivo, l\'avviso ti propone solo «Concludi la sessione» o «Continua». Il resoconto lo apri quando vuoi dal pulsante «Resoconto».'
        ] },
        { versione: '1.26.0', data: '2026-12-21', novita: [
        'Puoi mettere in pausa la sessione con il pulsante «Metti in pausa» nella tessera colorata: nessuna domanda, e la riprendi quando vuoi dall\'avviso in alto o da «Altre sessioni sul dispositivo».',
        'Se cominci una nuova sessione mentre ne hai una in corso, quella precedente va in pausa da sola e la puoi riprendere più tardi. Il computer ricorda a che ora hai fatto pausa e a che ora sei ripartito.',
        'Una sessione in pausa si cancella da sola 4 ore dopo l\'ultima volta che l\'hai usata, come tutte le altre.'
        ] },
        { versione: '1.25.0', data: '2026-12-21', novita: [
        'Nella tessera colorata c\'è un riquadro con le due scelte che hai fatto: «Come mi voglio allenare» (libero, per numero di sfide o a tempo, con un segno grande a sinistra) e «Cosa voglio allenare».',
        'Se siete in coppia le etichette parlano al plurale. Il tempo è solo una guida: non c\'è nessun conto alla rovescia.'
        ] },
        { versione: '1.24.1', data: '2026-12-21', novita: [
        'Ciò che fai e conti nella sessione ora si chiama «sfida»: «3 di 30 sfide», «Sfida 2» nelle tessere, «sfide risolte» nel resoconto e nei messaggi dei livelli.',
        '«Schema» resta per il disegno che hai davanti (per esempio «Nuovo schema» e «Controlla lo schema»).'
        ] },
        { versione: '1.24.0', data: '2026-12-21', novita: [
        'La tessera colorata a sinistra è la tua sessione: ha il suo titolo («Sessione Chiaro di Luna»), i nomi, l\'ora a cui è iniziata e due pulsanti, «Modifica sessione» e «Concludi sessione».',
        'Concludere è una domanda breve: non devi scaricare nulla. Se ti serve, il resoconto si apre quando vuoi con il pulsante «Resoconto», anche mentre ti alleni.',
        'Le sessioni sullo stesso computer sono in un elenco a parte, con il pulsante «Altre sessioni sul dispositivo» in fondo alla fascia a sinistra.'
        ] },
        { versione: '1.23.0', data: '2026-12-21', novita: [
        '«Inizia una sessione» è ora una scheda ampia, «Il mio allenamento di oggi», divisa in cinque linguette: come ci alleniamo, chi si allena, che cosa voglio allenare, come mi voglio allenare e il riepilogo, dove scegli anche titolo e colore.',
        'Sei tu a decidere come ti alleni: allenamento libero, per numero di sfide, a tempo (solo una guida, senza conto alla rovescia) oppure, più avanti, a punti. Nessuna scelta è già fatta e nessuna vale più delle altre.',
        'Dici anche che cosa vuoi allenare oggi, con una frase tua o scelta tra quelle proposte: resta scritta nella fascia a sinistra. Se vi allenate in coppia la scheda vi dà del «voi».',
        'Ogni sessione ha sempre un titolo: se non ne scegli uno compare «Allenamento 1 di oggi 21/12». La sessione ricorda anche quando è cominciata.'
        ] },
        { versione: '1.22.0', data: '2026-12-21', novita: [
        'La sessione ha più spazio: sta tutta nella fascia a sinistra, sotto il nome. Il nome, il titolo e l\'obiettivo, la riga «In questa sessione», il resoconto e i passi sono lì.',
        'Le fasce a sinistra e a destra dello schema sono larghe uguali, e sugli schermi grandi la pagina usa più spazio.',
        'A destra restano solo le azioni di gioco. Sugli schermi medi la sessione diventa una barra sopra lo schema; sul telefono resta come prima.'
        ] },
        { versione: '1.21.0', data: '2026-12-20', novita: [
        'In Impostazioni c\'è la scheda «Chi si allena»: scrivi il nome di uno studente oppure scegli «Una coppia» e scrivi i due nomi.',
        'Lo stesso blocco compare quando inizi una sessione, nel pannello della sessione e nel resoconto: i nomi stanno nella sessione e spariscono con lei.',
        'Per una coppia il resoconto e i Traguardi parlano al plurale («hanno lavorato», «hanno raggiunto»).'
        ] },
        { versione: '1.20.0', data: '2026-12-20', novita: [
        'Seconda app Sudoku: «Sudoku: puzzle delle regioni». Il Sudoku 6 × 6 è tagliato in sei regioni: rimetti i pezzi al loro posto, toccandoli o trascinandoli, e controlla quando hai finito.',
        'L\'aiuto per riconoscere i numeri (pari e dispari, o un colore per ogni numero) vale anche per i pezzi.'
        ] },
        { versione: '1.19.0', data: '2026-12-20', novita: [
        'Arriva il Sudoku: «Sudoku: trova gli errori». Una griglia 6 × 6 già completa, con qualche numero cambiato o scambiato di posto: tocca a te scoprirlo.',
        'Nelle impostazioni dell\'app puoi scegliere un aiuto per riconoscere i numeri (pari e dispari, oppure un colore per ogni numero) e, se vuoi, rimettere anche il numero giusto in ogni cella sbagliata.'
        ] },
        { versione: '1.18.0', data: '2026-12-20', novita: [
        'A sinistra dello schema c\'è sempre la scheda della sessione: in alto un riquadro colorato con il tuo nome, il titolo e l\'obiettivo, sotto le tessere in una griglia. Senza sessione ti invita a iniziarne una.',
        'La scheda della sessione, lo schema e il pannello a destra hanno la stessa cornice sottile e gli stessi angoli, stanno vicine e le regole in alto sono larghe quanto loro.',
        'Il colore della sessione non arriva più fino al bordo: sta nel riquadro in alto e nelle tessere.'
        ] },
        { versione: '1.17.1', data: '2026-12-20', novita: [
        'La fascia della sessione, lo schema e il pannello a destra sono ora tre schede uguali (stessa cornice sottile, stessi angoli) e stanno più vicine, al centro della pagina.'
        ] },
        { versione: '1.17.0', data: '2026-12-20', novita: [
        'Ogni sessione ha un suo colore, a scelta tra sei (blu, turchese, verde, viola, arancio, ardesia): lo scegli quando inizi la sessione e lo puoi cambiare in ogni momento.',
        'Mentre sei in una sessione compare una cornice sottile di quel colore attorno alla pagina; se ti disturba la spegni in Impostazioni («Cornice colorata durante la sessione»).',
        'La fascia a sinistra ha un riquadro con il titolo e l\'obiettivo della sessione, nello stesso colore.'
        ] },
        { versione: '1.16.0', data: '2026-12-20', novita: [
        'Il percorso a tessere passa a sinistra dello schema, in verticale, come nelle app dei circuiti. Su schermi stretti resta una fila sopra lo schema.',
        'Se le tessere sono tante, la fascia scorre da sola e tiene in vista quella in cui sei.'
        ] },
        { versione: '1.15.1', data: '2026-12-19', novita: [
        'Nessuna novità da vedere: abbiamo sistemato il codice perché le regole dei livelli e il percorso a tessere siano uguali anche nelle altre suite.'
        ] },
        { versione: '1.15.0', data: '2026-12-19', novita: [
        'Sopra lo schema compare il percorso della sessione: una fila di tessere, una per ogni schema. Si riempiono man mano e ti fanno vedere quanto hai fatto e quanto resta.',
        'Una tessera piena con ✓ è uno schema risolto; con un puntino è uno schema esaminato o risolto con un aiuto. Toccandola scopri in che livello l\'hai fatto.',
        'Se non hai scelto un obiettivo, la fila continua finché vuoi.'
        ] },
        { versione: '1.14.0', data: '2026-12-19', novita: [
        'Nuovo livello Maestro in tutte le app: schemi più grandi e più impegnativi, con un Traguardo tutto suo.',
        'Maestro si apre con un patto: aver portato a termine una sessione con un obiettivo, aver risolto qualche schema di livello Avanzato e scegliere un obiettivo per la sessione in corso. Se manca qualcosa, un messaggio ti dice che cosa.'
        ] },
        { versione: '1.13.0', data: '2026-12-19', novita: [
        'L\'attestato ora si chiama «Resoconto di allenamento»: racconta che cosa hai fatto in una sessione.',
        'Nuovi Traguardi: quando in un livello di un\'app risolvi con sicurezza e senza aiuti la maggior parte degli ultimi schemi, ottieni il Traguardo di quella fascia (Base, Intermedio o Avanzato) e lo puoi scaricare.',
        'I Traguardi si vedono nel pannello della sessione e nell\'elenco «Le tue sessioni» della pagina iniziale.'
        ] },
        { versione: '1.12.0', data: '2026-12-19', novita: [
        'Dopo qualche schema l\'app ti suggerisce, con gentilezza, se provare un livello più alto oppure uno più facile. Decidi sempre tu.',
        'Se scegli un livello più avanti di dove sei, compare una nota: puoi provarlo lo stesso, e quello consigliato resta lì.'
        ] },
        { versione: '1.11.2', data: '2026-12-19', novita: [
        'Stiamo preparando il livello suggerito: ora ogni schema ricorda in che fascia è stato fatto e se hai usato l\'aiuto. Per ora non cambia nulla di visibile.'
        ] },
        { versione: '1.11.1', data: '2026-12-19', novita: [
        'Stiamo preparando le fasce di livello comuni a tutte le app (Base, Intermedio, Avanzato e Maestro): per ora non cambia nulla di visibile.'
        ] },
        { versione: '1.11.0', data: '2026-12-19', novita: [
        'Nella pagina iniziale compare «Le tue sessioni»: vedi tutte le sessioni di questo dispositivo, con lo stato e l\'obiettivo.',
        '«Riprendi» riapre la sessione dove l\'avevi lasciata, e «Attestato» lo trovi per ogni sessione, anche per quelle già concluse.'
        ] },
        { versione: '1.10.0', data: '2026-12-19', novita: [
        'Puoi iniziare una sessione di allenamento scegliendo un nome, un titolo e un obiettivo: un numero di schemi, circa un certo numero di minuti, oppure allenamento libero.',
        'Quando raggiungi l\'obiettivo compare un messaggio con il pulsante per scaricare l\'attestato. Il titolo e l\'obiettivo si scrivono anche sull\'attestato.',
        'Se concludi la sessione l\'attestato non si perde: resta disponibile per 4 ore. Nel pannello vedi anche le altre sessioni aperte sul dispositivo e puoi riprenderle.'
        ] },
        { versione: '1.9.1', data: '2026-12-19', novita: [
        'Stiamo preparando le sessioni di allenamento multiple: per ora non cambia nulla di visibile, e quella che avevi aperta continua a funzionare.'
        ] },
        { versione: '1.9.0', data: '2026-12-18', novita: [
        'I pulsanti principali («Verifica errori», «Nessun errore» e «Aiuto») ora sono nel pannello a destra, vicino ai messaggi: lo sguardo resta accanto allo schema.',
        'La sessione è in fondo al pannello: una riga con quanti schemi hai risolto, e un tocco per vedere i dettagli e l\'attestato.'
        ] },
        { versione: '1.8.0', data: '2026-12-18', novita: [
        'Lo schema è il primo elemento della pagina; il livello e le indicazioni stanno sotto.',
        'Il riquadro «Come funziona l\'allenamento» è più basso e occupa meno spazio.'
        ] },
        { versione: '1.7.0', data: '2026-12-18', novita: [
        'Quando finisci uno schema compare il pulsante «Prossimo schema» proprio sotto il messaggio: non serve più cercare «Nuovo schema».',
        '«Verifica errori» e «Nessun errore» ora hanno lo stesso aspetto, perché a volte lo schema è giusto e va bene anche dirlo.'
        ] },
        { versione: '1.6.0', data: '2026-12-18', novita: [
        'Lo schema è più grande su computer e tablet, e i messaggi e gli aiuti stanno accanto allo schema.',
        'Il riquadro «Come funziona l\'allenamento» si apre la prima volta e poi resta chiuso: lo riapri con un tocco quando ti serve.',
        'Su telefono lo schema è subito in alto e, dopo «Verifica errori», il messaggio si vede senza dover scorrere.'
        ] },
        { versione: '1.5.0', data: '2026-12-18', novita: [
        'La pagina iniziale ora è divisa per tipo di puzzle: Star Battle, Hashi e Sudoku, con le app in ordine dalla più semplice.',
        'Su ogni app vedi quanti schemi hai già risolto e, se ti eri fermato a metà, un\'etichetta «Da riprendere».'
        ] },
        { versione: '1.4.0', data: '2026-12-17', novita: [
          'Nuova app: Hashi (2 ponti), trova gli errori. Tra due isole ci può essere anche un ponte doppio, e i livelli sono quattro.'
        ] },
        { versione: '1.3.0', data: '2026-12-17', novita: [
          'Coordinate intorno allo schema, a scelta nelle impostazioni di ogni app: stile scacchi (a1 in basso a sinistra) oppure stile foglio di calcolo (A1 in alto a sinistra).',
          'Con le coordinate attive anche gli aiuti e le spiegazioni nominano le celle così, per esempio «C3» invece di «riga 3, colonna 3».'
        ] },
        { versione: '1.2.0', data: '2026-12-17', novita: [
          'Nuova app: Hashi, trova gli errori.'
        ] },
        { versione: '1.1.0', data: '2026-12-15', novita: [
          'Temi di colore a scelta: chiaro, scuro, alto contrasto e carta.',
          'Colori pensati per chi ha difficoltà a distinguere verde e rosso.',
          'Caratteri molto leggibili, anche per la dislessia; testo più grande e più spazio tra righe e lettere.',
          'Nuova scheda con le informazioni sulla versione.'
        ] },
        { versione: '1.0.0', data: '2026-12-13', novita: [
          'Due app di Star Battle: trova gli errori e le ultime stelle.',
          'Aiuti graduali e impostazioni per tutte le app e per la singola app.'
        ] }
      ]
    },
    apps: {
      'sudoku-regioni': {
        versione: '1.3.2',
        data: '2026-12-26',
        novita: [
          'Miglioramenti interni: nell\'uso non cambia niente.'
        ],
        storia: [
          { versione: '1.3.1', data: '2026-12-26', novita: [ 'Miglioramenti interni: nell\'uso non cambia niente.' ] },
          { versione: '1.3.0', data: '2026-12-26', novita: [
          'Lo schema è centrato e più grande; si stringe un poco solo quando servono le coordinate.'
        ] },
          { versione: '1.2.0', data: '2026-12-25', novita: [ 'Le spiegazioni sono più brevi e mostrano le coordinate finché le leggi.' ] },
          { versione: '1.1.0', data: '2026-12-24', novita: [ 'La difficoltà dentro il grado si regola da sola, in su e in giù, secondo come vanno le prove.', 'Sotto lo schema non compare più il numero del «passo».' ] },
          { versione: '1.0.0', data: '2026-12-20', novita: [
          'Un Sudoku 6 × 6 tagliato in sei regioni (i riquadri): alcune sono già al loro posto, le altre sono pezzi da rimettere senza ruotarli.',
          'I pezzi si scelgono e si toccano nel posto vuoto, oppure si trascinano; si può spostarli quante volte si vuole e poi si preme «Controlla lo schema».',
          'Quattro livelli, da Esploratore a Maestro: più sali, più pezzi ci sono da sistemare e meno indizi hai.'
        ] }
        ]
      },
      'sudoku-errori': {
        versione: '1.3.2',
        data: '2026-12-26',
        novita: [
          'Miglioramenti interni: nell\'uso non cambia niente.'
        ],
        storia: [
          { versione: '1.3.1', data: '2026-12-26', novita: [ 'Miglioramenti interni: nell\'uso non cambia niente.' ] },
          { versione: '1.3.0', data: '2026-12-26', novita: [
          'Lo schema è centrato e più grande; si stringe un poco solo quando servono le coordinate.'
        ] },
          { versione: '1.2.0', data: '2026-12-25', novita: [ 'Le spiegazioni sono più brevi e mostrano le coordinate finché le leggi.' ] },
          { versione: '1.1.0', data: '2026-12-24', novita: [ 'La difficoltà dentro il grado si regola da sola, in su e in giù, secondo come vanno le prove.', 'Sotto lo schema non compare più il numero del «passo».' ] },
          { versione: '1.0.0', data: '2026-12-20', novita: [
          'Osserva un Sudoku 6 × 6 già completo e individua i numeri che non vanno.',
          'Quattro livelli, da Esploratore a Maestro: più sali, più errori ci possono essere. Prima i numeri cambiati, poi anche quelli scambiati di posto.',
          'Dopo aver trovato le celle sbagliate puoi scegliere anche il numero giusto (si attiva nelle impostazioni dell\'app).'
        ] }
        ]
      },
      'star-battle-errori': {
        versione: '1.13.1',
        data: '2026-12-26',
        novita: [
          'Miglioramenti interni: nell\'uso non cambia niente.'
        ],
        storia: [
          { versione: '1.13.0', data: '2026-12-26', novita: [
          'Lo schema è centrato e più grande; si stringe un poco solo quando servono le coordinate.'
        ] },
          { versione: '1.12.0', data: '2026-12-25', novita: [ 'Le spiegazioni sono più brevi e mostrano le coordinate finché le leggi.' ] },
          { versione: '1.11.0', data: '2026-12-24', novita: [ 'Ogni grado ha più stelle fuori posto: fino a 1, 2, 3 o 4.', 'La grandezza dello schema si regola da sola, secondo come vanno le prove.' ] },
            { versione: '1.10.0', data: '2026-12-19', novita: ['Maestro: un nuovo livello con schemi più grandi, che si apre con un patto (una sessione con un obiettivo, qualche schema Avanzato risolto e un obiettivo per la sessione in corso).'],
        storia: [
          { versione: '1.9.0', data: '2026-12-19', novita: ['Traguardi per livello e «Resoconto di allenamento»: quando risolvi con sicurezza e senza aiuti gli ultimi schemi di un livello ottieni il Traguardo, che puoi scaricare.'] },
          { versione: '1.8.0', data: '2026-12-19', novita: ['Livello suggerito: dopo qualche schema ti viene proposto, con gentilezza, un livello più alto o più facile; se forzi un livello compare una nota.'] },
          { versione: '1.7.0', data: '2026-12-19', novita: ['Sessioni di allenamento: puoi scegliere un titolo e un obiettivo (schemi o minuti) e concludere la sessione senza perdere l\'attestato.'] },
          { versione: '1.6.0', data: '2026-12-18', novita: ['I pulsanti principali e l\'aiuto sono nel pannello a destra; la sessione è in fondo al pannello, in una riga che si apre per i dettagli.'] },
          { versione: '1.5.0', data: '2026-12-18', novita: ['Lo schema è subito in alto; livello e indicazioni stanno sotto. Il riquadro delle regole è più basso.'] },
          { versione: '1.4.0', data: '2026-12-18', novita: ['Compare il pulsante «Prossimo schema» sotto il messaggio di fine schema; «Verifica errori» e «Nessun errore» hanno lo stesso aspetto.'] },
          { versione: '1.3.0', data: '2026-12-18', novita: ['Schema più grande su computer e tablet; le regole si possono chiudere e su telefono il messaggio dopo la verifica si vede subito.'] },
          { versione: '1.2.0', data: '2026-12-17', novita: ['Coordinate intorno allo schema, a scelta nelle impostazioni dell\'app (stile scacchi o foglio di calcolo), anche nei testi degli aiuti.'] },
          { versione: '1.1.0', data: '2026-12-15', novita: [
            'Colori delle regioni diversi per ogni tema, sempre riconoscibili anche dalle lettere e dai bordi.',
            'Colori, carattere e spaziatura del testo a scelta dalle impostazioni.'
          ] }
          ] },
          { versione: '1.0.0', data: '2026-12-13', novita: ['Osserva uno schema già completo e individua le stelle che violano le regole.'] }
        ]
      },
      'hashi-errori': {
        versione: '1.12.1',
        data: '2026-12-26',
        novita: [
          'Miglioramenti interni: nell\'uso non cambia niente.'
        ],
        storia: [
          { versione: '1.12.0', data: '2026-12-26', novita: [
          'Lo schema è centrato e più grande; si stringe un poco solo quando servono le coordinate.'
        ] },
          { versione: '1.11.0', data: '2026-12-25', novita: [ 'Le spiegazioni sono più brevi e mostrano le coordinate finché le leggi.' ] },
          { versione: '1.10.0', data: '2026-12-24', novita: [ 'La difficoltà dentro il grado si regola da sola, in su e in giù, secondo come vanno le prove.', 'Sotto lo schema non compare più il numero del «passo».' ] },
            { versione: '1.9.0', data: '2026-12-19', novita: ['Maestro: un nuovo livello con schemi più grandi, che si apre con un patto (una sessione con un obiettivo, qualche schema Avanzato risolto e un obiettivo per la sessione in corso).'],
        storia: [
          { versione: '1.8.0', data: '2026-12-19', novita: ['Traguardi per livello e «Resoconto di allenamento»: quando risolvi con sicurezza e senza aiuti gli ultimi schemi di un livello ottieni il Traguardo, che puoi scaricare.'] },
          { versione: '1.7.0', data: '2026-12-19', novita: ['Livello suggerito: dopo qualche schema ti viene proposto, con gentilezza, un livello più alto o più facile; se forzi un livello compare una nota.'] },
          { versione: '1.6.0', data: '2026-12-19', novita: ['Sessioni di allenamento: puoi scegliere un titolo e un obiettivo (schemi o minuti) e concludere la sessione senza perdere l\'attestato.'] },
          { versione: '1.5.0', data: '2026-12-18', novita: ['I pulsanti principali e l\'aiuto sono nel pannello a destra; la sessione è in fondo al pannello, in una riga che si apre per i dettagli.'] },
          { versione: '1.4.0', data: '2026-12-18', novita: ['Lo schema è subito in alto; livello e indicazioni stanno sotto. Il riquadro delle regole è più basso.'] },
          { versione: '1.3.0', data: '2026-12-18', novita: ['Compare il pulsante «Prossimo schema» sotto il messaggio di fine schema; «Verifica errori» e «Nessun errore» hanno lo stesso aspetto.'] },
          { versione: '1.2.0', data: '2026-12-18', novita: ['Schema più grande su computer e tablet; le regole si possono chiudere e su telefono il messaggio dopo la verifica si vede subito.'] },
          { versione: '1.1.0', data: '2026-12-17', novita: ['Coordinate intorno allo schema, a scelta nelle impostazioni dell\'app (stile scacchi o foglio di calcolo), anche nei testi degli aiuti.'] },
          { versione: '1.0.1', data: '2026-12-17', novita: [
            'I ponti corti ora si selezionano senza fatica: basta toccare vicino al ponte.'
          ] }
          ] },
          { versione: '1.0.0', data: '2026-12-17', novita: [
            'Osserva uno schema Hashi già disegnato, con un solo ponte tra le isole, e individua cosa non rispetta le regole.',
            'Più sali di livello, più errori ci possono essere; dentro ogni livello gli schemi diventano più impegnativi passo dopo passo.'
          ] }
        ]
      },
      'hashi-apertura': {
        versione: '1.3.1',
        data: '2026-12-26',
        novita: [
          'Miglioramenti interni: nell\'uso non cambia niente.'
        ],
        storia: [
          { versione: '1.3.0', data: '2026-12-26', novita: [
          'Lo schema è centrato e più grande; si stringe un poco solo quando servono le coordinate.'
        ] },
          { versione: '1.2.0', data: '2026-12-25', novita: [ 'Le spiegazioni sono più brevi e mostrano le coordinate finché le leggi.' ] },
          { versione: '1.1.0', data: '2026-12-25', novita: [ 'A prova conclusa le isole si colorano: l\'anello segna quelle da cui si poteva partire.' ] },
          { versione: '1.0.0', data: '2026-12-25', novita: ['Parti dallo schema con le sole isole, traccia i ponti già certi e controlla.'] }
        ]
      },
      'hashi-errori-2-ponti': {
        versione: '1.11.1',
        data: '2026-12-26',
        novita: [
          'Miglioramenti interni: nell\'uso non cambia niente.'
        ],
        storia: [
          { versione: '1.11.0', data: '2026-12-26', novita: [
          'Lo schema è centrato e più grande; si stringe un poco solo quando servono le coordinate.'
        ] },
          { versione: '1.10.0', data: '2026-12-25', novita: [ 'Le spiegazioni sono più brevi e mostrano le coordinate finché le leggi.' ] },
          { versione: '1.9.0', data: '2026-12-24', novita: [ 'La difficoltà dentro il grado si regola da sola, in su e in giù, secondo come vanno le prove.', 'Sotto lo schema non compare più il numero del «passo».' ] },
            { versione: '1.8.0', data: '2026-12-19', novita: ['Maestro ora si apre con un patto (una sessione con un obiettivo, qualche schema Avanzato risolto e un obiettivo per la sessione in corso).'],
        storia: [
          { versione: '1.7.0', data: '2026-12-19', novita: ['Traguardi per livello e «Resoconto di allenamento»: quando risolvi con sicurezza e senza aiuti gli ultimi schemi di un livello ottieni il Traguardo, che puoi scaricare.'] },
          { versione: '1.6.0', data: '2026-12-19', novita: ['Livello suggerito: dopo qualche schema ti viene proposto, con gentilezza, un livello più alto o più facile; se forzi un livello compare una nota.'] },
          { versione: '1.5.0', data: '2026-12-19', novita: ['Sessioni di allenamento: puoi scegliere un titolo e un obiettivo (schemi o minuti) e concludere la sessione senza perdere l\'attestato.'] },
          { versione: '1.4.0', data: '2026-12-18', novita: ['I pulsanti principali e l\'aiuto sono nel pannello a destra; la sessione è in fondo al pannello, in una riga che si apre per i dettagli.'] },
          { versione: '1.3.0', data: '2026-12-18', novita: ['Lo schema è subito in alto; livello e indicazioni stanno sotto. Il riquadro delle regole è più basso.'] },
          { versione: '1.2.0', data: '2026-12-18', novita: ['Compare il pulsante «Prossimo schema» sotto il messaggio di fine schema; «Verifica errori» e «Nessun errore» hanno lo stesso aspetto.'] },
          { versione: '1.1.0', data: '2026-12-18', novita: ['Schema più grande su computer e tablet; le regole si possono chiudere e su telefono il messaggio dopo la verifica si vede subito.'] },
          { versione: '1.0.0', data: '2026-12-17', novita: [
          'Osserva uno schema Hashi già disegnato, dove tra due isole c\'è un ponte singolo o doppio, e individua cosa non rispetta le regole.',
          'Quattro livelli, da Esploratore a Maestro: più sali, più errori ci possono essere, e dentro ogni livello gli schemi diventano più impegnativi passo dopo passo.'
          ] }
          ] }
        ]
      },
      'star-battle-ultime-stelle': {
        versione: '1.13.1',
        data: '2026-12-26',
        novita: [
          'Miglioramenti interni: nell\'uso non cambia niente.'
        ],
        storia: [
          { versione: '1.13.0', data: '2026-12-26', novita: [
          'Lo schema è centrato e più grande; si stringe un poco solo quando servono le coordinate.'
        ] },
          { versione: '1.12.0', data: '2026-12-25', novita: [ 'Le spiegazioni sono più brevi e mostrano le coordinate finché le leggi.' ] },
          { versione: '1.11.0', data: '2026-12-24', novita: [ 'La grandezza dello schema non si sceglie più: si regola da sola dentro il grado, secondo come vanno le prove.' ] },
            { versione: '1.10.0', data: '2026-12-19', novita: ['Maestro: un nuovo livello con schemi più grandi, che si apre con un patto (una sessione con un obiettivo, qualche schema Avanzato risolto e un obiettivo per la sessione in corso).'],
        storia: [
          { versione: '1.9.0', data: '2026-12-19', novita: ['Traguardi per livello e «Resoconto di allenamento»: quando risolvi con sicurezza e senza aiuti gli ultimi schemi di un livello ottieni il Traguardo, che puoi scaricare.'] },
          { versione: '1.8.0', data: '2026-12-19', novita: ['Livello suggerito: dopo qualche schema ti viene proposto, con gentilezza, un livello più alto o più facile; se forzi un livello compare una nota.'] },
          { versione: '1.7.0', data: '2026-12-19', novita: ['Sessioni di allenamento: puoi scegliere un titolo e un obiettivo (schemi o minuti) e concludere la sessione senza perdere l\'attestato.'] },
          { versione: '1.6.0', data: '2026-12-18', novita: ['I pulsanti principali e l\'aiuto sono nel pannello a destra; la sessione è in fondo al pannello, in una riga che si apre per i dettagli.'] },
          { versione: '1.5.0', data: '2026-12-18', novita: ['Lo schema è subito in alto; livello e indicazioni stanno sotto. Il riquadro delle regole è più basso.'] },
          { versione: '1.4.0', data: '2026-12-18', novita: ['Compare il pulsante «Prossimo schema» sotto il messaggio di fine schema.'] },
          { versione: '1.3.0', data: '2026-12-18', novita: ['Schema più grande su computer e tablet; le regole si possono chiudere e su telefono il messaggio dopo la verifica si vede subito.'] },
          { versione: '1.2.0', data: '2026-12-17', novita: ['Coordinate intorno allo schema, a scelta nelle impostazioni dell\'app (stile scacchi o foglio di calcolo), anche nei testi degli aiuti.'] },
          { versione: '1.1.0', data: '2026-12-15', novita: [
            'Colori delle regioni diversi per ogni tema, sempre riconoscibili anche dalle lettere e dai bordi.',
            'Colori, carattere e spaziatura del testo a scelta dalle impostazioni.'
          ] }
          ] },
          { versione: '1.0.0', data: '2026-12-13', novita: ['Lo schema è quasi finito: trova dove vanno le ultime 1, 2 o 3 stelle.'] }
        ]
      }
    }
  };

  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  /* «2026-12-15» → «15 dicembre 2026» (senza fusi orari, così non sbaglia mai giorno) */
  function dataLeggibile(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? (+m[3]) + ' ' + MESI[+m[2] - 1] + ' ' + m[1] : '';
  }

  function suite() { return DATI.suite; }
  function app(id) { return DATI.apps[id] || null; }

  /* Testo breve per il footer: «Versione app 1.1.0 · suite 1.1.0» (o solo la suite nella home). */
  function testoBreve(appId) {
    const a = appId && app(appId);
    return a ? 'Versione app ' + a.versione + ' · suite ' + DATI.suite.versione : 'Versione ' + DATI.suite.versione;
  }

  /* ---------- scheda ---------- */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function lista(frasi) {
    const ul = el('ul', 'ver-list');
    (frasi || []).forEach(f => ul.appendChild(el('li', '', f)));
    return ul;
  }
  function storia(voci) {
    if (!voci || !voci.length) return null;
    const d = el('details', 'ver-storia');
    d.appendChild(el('summary', '', 'Versioni precedenti'));
    voci.forEach(v => {
      d.appendChild(el('h4', 'ver-sub', 'Versione ' + v.versione + ' · ' + dataLeggibile(v.data)));
      d.appendChild(lista(v.novita));
    });
    return d;
  }
  /* Un blocco: titolo, «Versione X · data», novità, storia. */
  function blocco(titolo, info, soloTitolo) {
    const s = el('section', 'ver-block');
    s.appendChild(el('h3', '', titolo));
    s.appendChild(el('p', 'ver-meta', 'Versione ' + info.versione + ' · aggiornata il ' + dataLeggibile(info.data)));
    if (info.novita && info.novita.length) {
      s.appendChild(el('p', 'ver-label', 'Cosa c’è di nuovo'));
      s.appendChild(lista(info.novita));
    }
    const st = soloTitolo ? null : storia(info.storia);
    if (st) s.appendChild(st);
    return s;
  }

  /* Apre la scheda. Dentro un'app: prima l'app, poi la suite. Nella home: la suite e l'elenco delle app. */
  function open(appId) {
    const wrap = el('div', 'stack');
    const registro = (LogicaLab.apps || []);
    const corrente = appId && app(appId);
    const titoloApp = id => { const r = registro.find(x => x.id === id); return r ? r.title : id; };

    if (corrente) {
      wrap.appendChild(blocco(titoloApp(appId), corrente));
      wrap.appendChild(blocco('La suite ' + DATI.suite.nome, DATI.suite));
    } else {
      wrap.appendChild(blocco('La suite ' + DATI.suite.nome, DATI.suite));
      const h = el('h3', 'ver-heading', 'Le app');
      wrap.appendChild(h);
      registro.filter(r => r.status !== 'soon' && app(r.id)).forEach(r => {
        wrap.appendChild(blocco((r.icon ? r.icon + ' ' : '') + r.title, app(r.id)));
      });
    }
    LogicaLab.ui.dialog('Informazioni sulla versione', wrap);
  }

  return { suite, app, testoBreve, dataLeggibile, open, DATI };
})();
