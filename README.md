# Logica Lab

Set di web app didattiche per allenarsi a ragionare (puzzle logici). HTML + CSS + JavaScript classici, nessun build: si pubblica così com'è su GitHub Pages (e, in parallelo, su Netlify).

**Sito pubblicato:** https://prof-pedrelli.github.io/logica-lab/

## Struttura

```
logica-lab/
├── index.html                  hub: app raggruppate per tipo di puzzle (costruito da home.js)
├── netlify.toml                publish = "."  (nessun build)
├── .nojekyll                   file vuoto: GitHub Pages pubblica la cartella così com'è, senza Jekyll
├── shared/                     pezzi comuni a tutte le app
│   ├── css/base.css            variabili, bottoni, schede, feedback, header
│   ├── css/home.css            stili della Home (gruppi, schede, etichette)
│   ├── css/hashi.css           stili comuni delle app Hashi (schema in SVG, isole, ponti)
│   ├── css/sudoku.css          stili comuni delle app Sudoku (griglia, riquadri, segni, aiuto colori, tastierino)
│   ├── css/themes.css          temi (chiaro, scuro, alto contrasto, carta), colori per il daltonismo, caratteri, spaziatura
│   ├── css/contrasto.test.js   controlla i contrasti WCAG di tutti i temi: `node shared/css/contrasto.test.js`
│   ├── fonts/                  Atkinson Hyperlegible e OpenDyslexic (licenza OFL) incorporati, funzionano offline
│   └── js/
│       ├── apps.js             registro dei gruppi e delle app (una voce per app)
│       ├── home.js             costruisce la Home: gruppi, schede, progressi, «Da riprendere»
│       ├── version.js          versioni della suite e delle app + scheda «Informazioni sulla versione» (test: `node shared/js/version.test.js`)
│       ├── header.js           header e footer condivisi
│       ├── layout.js           regole richiudibili (aperte solo la prima volta), «Prossima sfida» a fine schema e scorrimento al messaggio su schermi stretti
│       ├── coords.js           coordinate intorno allo schema (stile scacchi o foglio di calcolo) e nomi delle celle nei testi (test: `node shared/js/coords.test.js`)
│       ├── hashi.js            motore comune delle app Hashi (generazione, regole, aiuti, tocco); `maxBridges` = 1 o 2 ponti tra le isole
│       ├── hashi-app.js        interfaccia comune delle app Hashi: `LogicaLab.hashiApp.start({ appId, title, engine })`
│       ├── sudoku.js           motore comune delle app Sudoku (geometria dei riquadri, soluzione casuale, ricerca di schemi «vicini», generatore e controllo «trova gli errori»); funziona anche in Node
│       ├── sudoku-ui.js        interfaccia comune delle app Sudoku: `LogicaLab.sudokuUI` (disegno della griglia, anche non interattiva, tastiera a frecce, tastierino, campi delle impostazioni «aiuto colori» e «correzione»)
│       ├── sudoku-regioni.js   motore del «Puzzle delle regioni» (disposizioni valide dei pezzi, scelta degli indizi, controllo, aiuti); funziona anche in Node
│       ├── levels.js           fasce di livello comuni (Base, Intermedio, Avanzato, Maestro), suggerimento «su/giù» e patto d'ingresso a Maestro; le app dichiarano la corrispondenza in `apps.js` (campo `fasce`) (test: `node shared/js/levels.test.js`)
│       ├── level-hints.js      livello suggerito nelle pagine di gioco (avviso gentile se si forza un livello, suggerimento a fine schema); come layout.js, nessun codice nelle app: serve `data-app`, `#level` e `#feedback`
│       ├── tiles-core.js       percorso a tessere, solo logica (`build()`, `frase()`): fa parte del nucleo comune
│       ├── tiles.js            percorso a tessere: la sessione come fila di tappe, scheda sempre presente, a sinistra dello schema (colonna in più di `.play-layout--3`, classe `play-layout--tiles`) e sopra lo schema sotto gli 860 px (✓ risolto, • aiutato o esaminato, bordo spesso = in corso, tratteggio = da fare, «+» = la fila continua); la logica sta in tiles-core.js (testata in tiles.test.js, va caricato prima); si ridisegna da sola con l'evento `logicalab:session`; `data-default-count` sull'elemento dà una fila fissa (es. 20) quando non c'è un obiettivo
│       ├── messages.js         i testi del «bot gentile» in due toni (guidata, libera), in un solo posto
│       ├── session.js          sessioni di allenamento: più sessioni sul dispositivo, una per scheda del browser; in pausa dopo 40 minuti, cancellate 4 ore dopo l'ultima attività (test: `node shared/js/session.test.js`)
│       ├── session-ui.js       interfaccia delle sessioni: riquadro in cima («Inizia una sessione», obiettivo raggiunto), la scheda a cinque linguette «Il mio allenamento di oggi» (avvio e modifica), pannello con le altre sessioni; scrive `data-sessione` su `<html>` finché c'è una sessione
│       ├── session-text.js     tutti i testi della scheda, in due voci (`uno` = tu, `coppia` = voi), bottoni rapidi e frasi «Cosa voglio allenare» (test: `node shared/js/session-text.test.js`)
│       ├── certificate.js      resoconto di allenamento e Traguardi, esportabili in PNG o PDF (legge la sessione; si apre da solo, senza passare dalla conclusione)
│       └── progress.js         progressi in localStorage (tentati / risolti)
└── apps/
    ├── star-battle-errori/     una cartella per app
    │   ├── index.html
    │   ├── style.css           solo gli stili specifici dell'app
    │   ├── puzzles.js          logica pura (generazione, controllo)
    │   └── app.js              interfaccia
    ├── star-battle-ultime-stelle/   stessa struttura; in più puzzles.test.js
    │                           (test della logica: `node puzzles.test.js`)
    ├── hashi-errori/           Hashi (un solo ponte), trova gli errori: stessa struttura e stessi test
    │                           (`node apps/hashi-errori/puzzles.test.js`); lo schema è disegnato in SVG
    ├── hashi-errori-2-ponti/   Hashi (fino a 2 ponti tra le isole), trova gli errori, 4 livelli
    │                           (`node apps/hashi-errori-2-ponti/puzzles.test.js`)
    ├── sudoku-errori/          Sudoku 6 × 6 già completo, trova gli errori (numeri cambiati o scambiati), 4 livelli
    │                           (`node apps/sudoku-errori/puzzles.test.js`)
    └── sudoku-regioni/         Sudoku 6 × 6 tagliato nei suoi 6 riquadri: si rimettono i pezzi al loro posto, 4 livelli
                                (`node apps/sudoku-regioni/puzzles.test.js`)
```

## Come aggiungere una nuova app

1. Copia `apps/star-battle-errori/` con un nuovo nome.
2. Nel nuovo `index.html` cambia `data-app` (deve coincidere con l'`id` nel registro) e il titolo.
3. Aggiungi una voce in `shared/js/apps.js`, con `gruppo` (id di un gruppo esistente) e `livello` (1 = più semplice; decide l'ordine nel gruppo). Per un nuovo tipo di puzzle aggiungi prima il gruppo in `LogicaLab.gruppi`. `nuova: true` mostra l'etichetta «Nuova» nella Home.
4. Usa `LogicaLab.progress.record(id, risolto)` per i progressi.
5. Se lo schema è una griglia, supporta le coordinate (vedi sotto): carica `coords.js`, aggiungi `LogicaLab.coords.field` alle impostazioni locali, chiama `LogicaLab.coords.mount(...)` a fine disegno e fai nominare le celle nei testi con `LogicaLab.coords.names(...)`.

## App Hashi: come sono fatte

Le due app Hashi condividono motore (`shared/js/hashi.js`), interfaccia (`shared/js/hashi-app.js`) e stili (`shared/css/hashi.css`).
Ogni app ha solo: `index.html`, `puzzles.js` (livelli e passi, più la chiamata `LogicaLab.hashi.create({ maxBridges, … })`) e un `app.js` di una riga che avvia l'interfaccia.
Per una nuova variante basta copiare una delle due cartelle e cambiare `maxBridges`, i livelli e i testi della pagina.

## App Sudoku: come sono fatte

Le app Sudoku condividono il motore (`shared/js/sudoku.js`), le parti comuni dell'interfaccia (`shared/js/sudoku-ui.js`) e gli stili (`shared/css/sudoku.css`).
Il motore lavora su una geometria `n`, `br × bc` (6×6 con riquadri 2×3; il 9×9 con 3×3 è già previsto) e non conosce il DOM.
- **Trova gli errori** (`apps/sudoku-errori/`): il `puzzles.js` dell'app descrive livelli e passi e chiama `LogicaLab.sudoku.create({ n, br, bc, levelOrder, levels })`.
  Un errore è una cifra cambiata oppure due cifre scambiate (nella stessa riga, colonna o riquadro); lo scambio sporca due celle ma conta come un solo errore.
  Il generatore scarta gli schemi ambigui: lo schema giusto deve essere l'**unico** schema valido a distanza minore o uguale al numero di celle sbagliate, e ogni errore deve provocare almeno una cifra ripetuta visibile.
- **Puzzle delle regioni** (`apps/sudoku-regioni/`): il `puzzles.js` dell'app descrive livelli e passi e chiama `LogicaLab.sudokuRegioni.create({ levelOrder, levels })`.
  Un livello fissa quanti riquadri sono già al loro posto (6 − `fixed` = pezzi da sistemare); un passo decide quanti **indizi** (`anchors`: celle già scritte nei posti vuoti), se mostrare le **guide** (righe e colonne del posto su cui ci si trova) e quanta ambiguità c'è prima degli indizi (`minValid`).
  Il generatore sceglie gli indizi con una ricerca di copertura: con i riquadri fissi e gli indizi, la disposizione dei pezzi che rispetta righe e colonne deve essere **una sola** (il test lo ricontrolla per ogni schema). Un passo senza indizi (`anchors: 0`) vale solo se la disposizione è già unica.
  I pezzi si muovono toccando (pezzo, poi posto), trascinando (Pointer Events, anche col dito) o da tastiera (Tab e Invio; le lettere A–F scelgono un pezzo). Il controllo è solo finale («Controlla lo schema»): nessun avviso prima. Su schermi stretti il vassoio dei pezzi passa sotto lo schema.
- Impostazioni locali delle app Sudoku (campi pronti in `sudoku-ui.js`): «Aiuto per riconoscere i numeri» (nessuno, pari/dispari, un colore per numero; usa le tinte `--r0…` dei temi, quindi niente colori nuovi) e, nelle app «trova gli errori», «Dopo aver trovato un errore, scegli anche il numero giusto» (spenta di base).

## Convenzioni del set (per far sembrare le app una famiglia)

- Ogni pagina app: nel `<head>` `base.css`, `themes.css`, `settings.js` (nel head, così il tema scelto è già applicato al primo disegno) e `style.css`; in fondo `apps.js`, `progress.js`, `version.js`, `header.js`, `layout.js`, poi gli script propri.
- Struttura della pagina: regole richiudibili in alto (`<details id="rules-details">`, aperte solo alla prima visita su schermi larghi) → colonna di gioco a sinistra, con lo **schema per primo**, poi stato, livello e modalità, «Annulla» e «Ricomincia», «Mostra la soluzione» → pannello a destra (`side-panel`) con, nell'ordine: **azioni principali** («Verifica errori» e «Nessun errore», o «Controlla lo schema»), «Aiuto», box dei messaggi (`#feedback`) e «Nuova sfida» (`#btn-new`). **La sessione sta nella scheda di sinistra** (suite 1.22.0): `tiles.js` la crea (`<nav class="tiles">`) e vi porta, da `.side-panel`, l'elemento `<details class="ses-details">` (la riga di riepilogo `#progress` e, aperta, il pannello di `session.js`), che le app lasciano scritto nel pannello a destra: nella scheda l'ordine è intestazione (nome, titolo, obiettivo) → riga «Sessione» (`.tiles__slot`) → tessere. **Tre larghezze:** da 1200 px tre fasce, le due laterali larghe uguali (`--col-lato`, 316–380 px) e lo schema al centro (`--col-gioco`); da 861 a 1199 px la sessione è una barra sopra lo schema (intestazione, tessere e riga «Sessione») e restano schema e azioni; fino a 860 px una colonna sola, con la scheda sopra lo schema e la riga «Sessione» di nuovo in fondo al pannello delle azioni (`tiles.js` la sposta con `matchMedia`). Nelle pagine delle app (`body[data-app]`) il contenitore arriva a 1560 px. Il layout (`play-layout--3`, `game-col`, `side-panel`, `btn-row`) sta solo in `base.css`: le app non lo ridefiniscono. `layout.js` va caricato dopo `header.js`.
- Fine schema: il messaggio di successo usa `setFeedback('ok', …)`; quello dopo «Mostra la soluzione» usa `setFeedback('info feedback--fine', …)`. In entrambi i casi `layout.js` aggiunge da solo il pulsante «Prossima sfida ➔», che preme `#btn-new`: le app devono avere `#feedback` e `#btn-new` e non aggiungono niente.
- Pulsanti di scelta: «Verifica errori» e «Nessun errore» hanno lo stesso aspetto (`btn--outline`); `btn--primary` è riservato all'azione che conclude, come «Prossimo schema».
- Pulsanti ricorrenti: «Nuovo …», «Controlla …», «Un aiuto», «Mostra la soluzione». Durante l'effetto di apertura dello schema le righe `.btn-row`, `.link-row` e `#board-wrap` sono rese `inert` (anche quelle nel pannello a destra).
- Feedback con tono calmo: classi `feedback--ok` / `--hint` / `--info`; niente rosso, niente timer, niente vite.
- Aiuto graduale prima della soluzione completa.
- Coordinate: impostazione locale «Coordinate» (nessuna / stile scacchi `a1` in basso a sinistra / stile foglio di calcolo `A1` in alto a sinistra), di default nessuna. Le etichette stanno fuori dallo schema, per non confondersi con le lettere delle regioni e dei gruppi. Con «nessuna» i testi restano «riga 3, colonna 8». Ogni modulo della logica riceve i nomi con `setNames(LogicaLab.coords.names(stile, n))` prima di generare, ripristinare o valutare, e riparte quando l'impostazione cambia.
- Accessibilità: aria-label sulle celle, colore mai da solo (lettere sulle regioni), bersagli touch ≥ 44 px.

## Prova in locale

Gli script sono classici (non moduli), quindi basta aprire `index.html`. In alternativa:

```
python3 -m http.server 8000
```

## Pubblicazione

Il sito è statico (nessun build): si pubblica la cartella principale così com'è. Tutti i percorsi sono relativi, quindi funziona anche in una sottocartella come `/logica-lab/`. Non scrivere percorsi che iniziano con `/` nelle pagine o negli script.

**GitHub Pages** (indirizzo: https://prof-pedrelli.github.io/logica-lab/): Settings → Pages → Source «Deploy from a branch», ramo `main`, cartella `/ (root)`. Si aggiorna da solo a ogni merge su `main`. Il file `.nojekyll` alla radice evita che Jekyll scarti file.

**Netlify** (resta attivo in parallelo): collega il repository GitHub a Netlify, build command vuoto, publish directory `.` (già nel `netlify.toml`).

Sessioni e impostazioni stanno nel `localStorage` del browser, che è separato per ogni indirizzo: su Pages e su Netlify partono da zero e non si condividono.

## Aspetto e accessibilità

Nel pannello **Impostazioni → Per tutte le app** ognuno sceglie (valido per tutte le app, salvato solo su quel dispositivo):
**colori della pagina** (Automatico, Chiaro, Scuro, Alto contrasto nero e giallo, Carta color crema), **colori di «giusto» e «da controllare»** (standard o per il daltonismo), **carattere** (standard, Atkinson Hyperlegible, OpenDyslexic), **dimensione del testo** (fino a «Enorme»), **spazio tra righe e lettere**, **riduci le animazioni**, e **Ripristina le impostazioni di base**.

Come funziona: `settings.js` scrive su `<html>` gli attributi `data-tema`, `data-stati`, `data-font`, `data-spazi`; `themes.css` ridefinisce solo le variabili. **Regola per chi scrive CSS: nessun colore scritto a mano nei componenti**, solo variabili (`--surface`, `--text`, `--ok-soft`, `--ok-text`, …; elenco e significato in testa a `themes.css`).
Le **8 regioni degli schemi** sono i token `--r0 … --r7` (una tavolozza per ogni tema): le app usano `.rN { --region-color: var(--rN); }`. Le regioni restano riconoscibili anche senza colore, grazie ai bordi spessi e alla lettera.
Bordi di pulsanti e campi: `--control-line` (contrasto ≥ 3:1); filetti decorativi: `--line`; linea sottile tra le celle: `--cell-line`.
Se aggiungi o cambi un colore dei temi, lancia `node shared/css/contrasto.test.js`: verifica 4,5:1 per il testo e 3:1 per bordi, focus e stelle in ogni tema (regioni comprese).

Altre scelte di inclusione: anello di focus uniforme, «Vai al contenuto» per la tastiera, lettera delle regioni più leggibile. Lo stesso sistema è usato in EduFin (repo `edufin`): quando cambi un temi.css, tienili allineati.

## Versioni e scheda «Informazioni sulla versione»

In fondo a ogni pagina c'è il link «Versione …»: apre una finestra con la versione della suite e dell'app (data di aggiornamento, cosa c'è di nuovo, versioni precedenti). Nell'hub mostra la suite e tutte le app pubblicate.
**A ogni rilascio si aggiorna un solo file, `shared/js/version.js`** (le istruzioni sono in testa al file): nuovo numero e data, 2–4 frasi semplici in `novita`, la vecchia voce spostata in `storia`.
Numeri: la prima cifra cambia per un rinnovamento grande, la seconda per una nuova funzione, la terza per una correzione.
**Sessioni** (`session.js`): tutto resta sul dispositivo (`localStorage`: archivio `logicalab.sessions.v2`; `sessionStorage`: la sessione di ogni scheda). Stati: attiva, in pausa (40 minuti senza attività), conclusa. Ogni sessione si cancella 4 ore dopo l'ultima attività, quindi anche una conclusa resta 4 ore e l'attestato si può ancora avere. **Maestro** è il quarto livello di ogni app (`fasce.maestro` in `apps.js`): si apre solo se `maestroMancano(app)` è vuoto (una sessione con obiettivo raggiunto, 10 schemi Avanzato risolti in quell'app, un obiettivo nella sessione di questa scheda); `level-hints.js` blocca il cambio di livello e spiega che cosa manca. Cambiare obiettivo o passare a «libera» non cancella una sessione già portata a termine (`guidedDone`). I **Traguardi** (`traguardi(id)`) si calcolano dagli schemi: in una fascia di un'app, 4 schemi su 5 consecutivi risolti senza aiuti; una volta ottenuti non si perdono. `certificate.js` disegna il «Resoconto di allenamento» (`open`) e il foglio del Traguardo (`openTraguardo`); nei testi visibili «attestato» e «certificato» non si usano più. Ogni schema registrato ricorda anche la `fascia` (da `levels.js`), se c'è stato un aiuto (`helped`: le app lo passano a `record()`; contano «Aiuto» e «Mostra la soluzione») e se la fascia era più alta di quella suggerita (`forced`). `levelInfo(app)`, `levelCheck(app, livello)` e `tone()` servono ai messaggi del livello suggerito (`levels.js` va caricato prima di `session.js`). Ogni sessione ha chi si allena (uno studente o una coppia, vedi sotto), un titolo (sempre presente, vedi «Titolo e tempi»), un'intenzione e un obiettivo (`libera`, `schemi` N, `minuti` N; `goalStatus()` dice a che punto è). Le app usano solo `record()`, `summary()`, `mountPanel()`; `setDetails()`, `rename()`, `markGoalSeen()`, `start()`, `switchTo()`, `conclude()`, `remove()`, `list()` e `markCertDownloaded()` servono ai riquadri e ai menu. Nella Home l'elenco «Le tue sessioni» (`mountHomeList`, richiamato da `home.js`) permette di riprendere una sessione (apre l'ultima app usata, `lastApp`) e di avere l'attestato di qualsiasi sessione. L'interfaccia è in `session-ui.js` (va caricato dopo `certificate.js` e dopo `session-text.js`): riquadro non modale in cima a `.play-layout`, scheda «Il mio allenamento di oggi» (vedi sotto), i dettagli (`mountPanel`: schemi per app e Traguardi) nella riga che si apre sotto la tessera, `concludeDialog(id)` e `openOthers()`. Concludere non cancella: la sessione resta 4 ore (e il resoconto si può aprire anche dopo). Il resoconto e la conclusione sono due cose staccate (suite 1.24.0): vedi «La tessera della sessione». La sessione del formato precedente (`logicalab.session.v1`) si converte da sola.

**Chi si allena: uno studente o una coppia** (suite 1.21.0): i nomi appartengono alla sessione (campi `pair`, `names` = [primo, secondo] e `name` = testo da scrivere: «Giulia» oppure «Giulia e Marco»), non alle impostazioni: spariscono con la sessione, dopo 4 ore o quando si conclude. Il plurale vale solo con «coppia» e due nomi scritti (`getWho().plural`, `summarize().pair`); una sessione nel vecchio formato si legge come uno studente. `session.js`: `getWho()`, `setWho(w, id?)`, `start({who})`, `setDetails({who})`; `getName/setName/rename` restano per compatibilità e valgono per un solo studente. Scrivere un nome senza sessione ne inizia una (`ensure()`). L'interfaccia è un solo blocco riusabile, `LogicaLab.sessionUI.whoBlock({idp, value, onChange, ...})` (scelta «Uno studente / Una coppia» e due campi), usato nella scheda «Chi si allena» di `settings.js` (in cima a «Per tutte le app»), nella linguetta 2 della scheda «Il mio allenamento di oggi», nel pannello della sessione e nei dialoghi di `certificate.js`, che scrive i testi al plurale con `verbo(pair, singolare, plurale)`. Poiché `session.js` è nel nucleo comune, dopo questa modifica va copiato in `circuiti` con `node tools/sync-core.js` (`--check` per verificare); l'interfaccia di circuiti resta a un nome solo.

**La scheda «Il mio allenamento di oggi»** (suite 1.23.0): sostituisce la vecchia finestra «Inizia una sessione» e quella di modifica (`LogicaLab.sessionUI.startDialog({ edit: id, tab: 0..4 })`; senza `edit` inizia una sessione). È un dialogo a tutto schermo (`LogicaLab.ui.dialog(..., { full: true, noBackdropClose: true })`, classe `ll-dialog--full`) con cinque linguette: 1 «Come ci alleniamo» (le quattro idee, solo lettura; si apre da sola solo la prima volta su quel dispositivo, chiave `logicalab.ui.senso`, poi la scheda si apre sulla 2), 2 «Chi si allena» (blocco `whoBlock`), 3 «Cosa voglio allenare» (sei frasi in prima persona, «Decidere strada facendo» e la riga libera «Oggi voglio…»), 4 «Come mi voglio allenare» (quattro modi con lo stesso peso, **nessuno preselezionato**: libero, per numero di sfide con 10/20/30/40/50 + campo, a tempo con 10/20/30/40 minuti + campo, «a punti» solo annunciato e non scegliibile) e 5 «Il mio allenamento» (riepilogo con «Cambia», titolo e colore). «Comincio» senza aver scelto il modo riporta alla linguetta 4 con un invito gentile. Il tempo è solo una guida (nessun conto alla rovescia). Si dà del «tu»; appena si sceglie «Una coppia» tutta la scheda passa al «voi». I testi stanno solo in `session-text.js` (`LogicaLab.sessionText.t(pair)`); `intentLine()` scrive «Oggi voglio: …» nella fascia a sinistra (`tiles.js`) e nel pannello. Nei dati della sessione i tipi di obiettivo restano `libera`, `schemi` e `minuti` (compatibilità); la scheda li chiama «sfide» e «tempo». In modifica `goal` arriva a `setDetails` solo se è cambiato (cambiarlo azzera `goalSeen`); «Annulla» rimette il colore di prima (l'anteprima scrive `data-sessione`).

**Titolo e tempi della sessione** (suite 1.23.0, nel nucleo `session.js`): una sessione ha sempre un titolo; se non lo si sceglie è «Allenamento N di oggi GG/MM» (per altri giorni «del GG/MM»; `titleAuto: true`). Il numero N viene da un contatore del giorno in una chiave a parte (`logicalab.sessions.count.v1`, tolti dopo circa 3 giorni): non torna indietro se si elimina una sessione, e un titolo scelto a mano non consuma il numero. `peekTitle()` mostra il prossimo titolo senza usarlo; le sessioni salvate senza titolo lo ricevono alla lettura. `intent` è `{ id, free }` o `null`. **Tempi:** `startedAt` = quando si preme «Comincio»; `lastActive` = ultima attività; `activeMs` = tempo attivo; `concludedAt` = solo se la sessione è stata conclusa a mano (una sessione lasciata ferma non ha fine: `lastActive` ne è la stima). Gli orologi dei computer della scuola possono essere sbagliati, quindi i tempi vanno letti come indicativi.

**Le parole: «sfida» e «schema»** (suite 1.24.1): in Logica Lab una **sfida** è un esercizio da fare (quello che si conta nella sessione, nelle tessere, nel resoconto, nei Traguardi e nei messaggi dei livelli: «3 di 30 sfide», «Sfida 2», «sfide risolte/esaminate»); uno **schema** è il disegno che si ha davanti (la griglia, le sue dimensioni, «Controlla lo schema», «questo schema è corretto»). Nei dati i tipi di obiettivo restano `libera`, `schemi`, `minuti` e l'id `schemi-avanzato`: sono identificatori, non testi. Il nucleo comune (`session.js`, `tiles-core.js`, `messages.js`) non cambia le sue parole di fabbrica («schemi»): se esiste `LogicaLab.lessico` (definito in `session-text.js` per Logica Lab) le legge da lì — `conta(n)`, `fatte(n)`, `messaggi`, `elementi` — così in Circuiti nulla cambia. Per cambiare una parola basta toccare `session-text.js`.

**La tessera della sessione** (suite 1.24.0, `tiles.js` + `session-ui.js`): la tessera colorata a sinistra è «la sessione» e porta tutto ciò che la riguarda: il titolo (`LogicaLab.sessionText.titleLabel`: «Sessione Chiaro di Luna»; il titolo automatico «Allenamento 1 di oggi 21/12» resta senza «Sessione» davanti), i nomi, «Iniziata alle HH:MM» (da `startedAt`), obiettivo e intenzione, e i due pulsanti **«Modifica sessione»** (apre la scheda grande sulla linguetta 5) e **«Concludi sessione»** (`sessionUI.concludeDialog(id)`: una domanda breve, poi un messaggio con «Vedi il resoconto» facoltativo; il resoconto non è obbligatorio). Dentro la tessera, sotto l'orario, c'è il **riquadro «come» e «cosa»** (suite 1.25.0, `riquadro()` in `tiles.js`, stili `.tiles__box`): in alto «Come mi voglio allenare» / «Come ci vogliamo allenare» (etichette prese dalle linguette di `session-text.js`) con il modo scelto in grande e un segno a sinistra (∞ allenamento libero, il numero per le sfide, «N min» per il tempo) e il dettaglio (per le sfide «0 di 30 sfide»; per il tempo «20 minuti, come guida», senza «fino alle» perché non c'è conto alla rovescia); sotto «Cosa voglio allenare» con la frase scelta (la riga non c'è se non è stata scelta). La riga dei dettagli (`renderLine`) non ripete più l'obiettivo. Sotto le tessere, **staccati** dalla tessera e separati da una riga, ci sono il «mondo reale»: **«Resoconto»** (apre il resoconto della sessione in corso quando si vuole, anche a metà; non conclude nulla; è nascosto se non c'è una sessione) e **«Altre sessioni sul dispositivo (N)»** (`sessionUI.openOthers()`: elenco con «Passa a questa»/«Riprendi», «Resoconto», «Cancella ora» e «Nuova sessione»). Il resoconto è tenuto fuori dalla tessera apposta: rompe l'incanto dell'allenamento e porta la rendicontazione, quindi chi vuole lo apre, chi no lo ignora. Su schermo largo il gruppo resta in fondo alla fascia (`position: sticky`); tra 861 e 1199 px sta sotto la barra; fino a 860 px si sposta, insieme alla riga dei dettagli, in fondo al pannello delle azioni. La riga dei dettagli (`.ses-details` nell'HTML delle app, `mountPanel`) si vede solo con una sessione. `certificate.open({ id })` non conosce più `ending`. Tutti i testi sono in `session-text.js` (`tessera`, `concludi`, `altre`). Non serve toccare `session.js` (nucleo): Circuiti non cambia.

**La pausa** (suite 1.26.0, `session.js` + `tiles.js` + `session-ui.js`): il pulsante **«Metti in pausa»** (`sessionUI.pauseSession(id)` → `LogicaLab.session.pause(id)`) toglie la sessione dalla tessera senza domande; il tempo non conta più, `status()` dà subito «in pausa» (oltre alla pausa automatica dopo 40 minuti fermi) e `pausedAt` dice quando. Si riprende con `switchTo(id)` (avviso «Hai una sessione in pausa» o «Altre sessioni → Riprendi»), che aggiunge a `pauses` un oggetto `{ from, to, auto }` (`auto: true` se la sessione era ferma da sola, non messa in pausa) e azzera `pausedAt`. In una scheda c'è **una sola sessione alla volta**: `start()` e `switchTo()` mettono in pausa quella attiva della stessa scheda (non quelle di altre schede). Il limite di 4 ore parte dall'ultima attività e la pausa **non lo allunga** (computer condivisi): nell'elenco compare «in pausa dalle HH:MM · si cancella alle HH:MM». Nella linguetta 5 della scheda, se c'è già una sessione in corso, una riga avvisa che andrà in pausa (`riepilogo.pausaAvviso`, voce singolare/plurale). Ai nuovi campi `pausedAt` e `pauses` il nucleo risponde anche per le sessioni vecchie (mancano = nessuna pausa). Il file `session.js` è nucleo condiviso: Circuiti si aggiorna solo con `node tools/sync-core.js`, a parte e col permesso dell'utente.

**Parole: «difficoltà», non «livello»** (suite 1.27.2): nei testi che si leggono, Base, Intermedio, Avanzato e Maestro sono la **difficoltà** dello schema (selettore «Difficoltà:», regole, messaggi del bot, Resoconto, impostazione «Progressione dentro la difficoltà»). La parola **«livello» è riservata** a un futuro avanzamento di competenze, di cui si parlerà a parte: non usarla nei testi visibili. Nel codice restano `level`, `livello`, `livelli`, `fasciaDiLivello` ecc. come nomi interni, e il campo `livello` di `apps.js` (posizione dell'app nel suo gruppo) è un'altra cosa: non vanno rinominati. Il file `messages.js` è nucleo condiviso: Circuiti dice ancora «livello» finché non lo si allinea con `sync-core.js` e col permesso dell'utente.

**Margini delle tre schede** (suite 1.27.1, `base.css`): sessione, schema e azioni usano lo stesso `--scheda-pad` (`.75rem 1rem`), quindi il contenuto sta alla stessa distanza dalla cornice sottile. Lo schema non riceve più il margine della colonna (`.stack`) dopo la didascalia vuota della sessione (`.tiles__caption`, che resta nel DOM perché annuncia): se si cambia quella didascalia, ricontrollare che lo schema parta alla stessa altezza delle altre due schede. Se una nuova scheda entra nella riga, deve usare `var(--scheda-pad)`.

**I suoni della sessione** (suite 1.27.0, `session-sound.js`, testato in `session-sound.test.js`): quattro suoni brevi (inizio, pausa, ripresa, conclusione) sintetizzati con WebAudio, senza file audio, con la voce «carillon» (seno + armonica alta, note della scala pentatonica di Do). Regole: **spenti di default**; si accendono con l'impostazione globale `suoniSessione` («Suoni leggeri della sessione», sezione «Suoni»), e quando si accendono si sente un'anteprima; si suonano **solo subito dopo un clic** (`session-ui.js`: «Comincio», «Metti in pausa», «Riprendila»/«Riprendi»/«Passa a questa», conferma di «Concludi la sessione»), **mai per un errore**, mai da soli e mai come unico segnale. Non suonano nella Home (la pagina cambia subito). `LogicaLab.sessionSound.play(motivo)` non fa nulla se l'impostazione è spenta o se il browser non ha audio. Il modulo è solo di Logica Lab: non fa parte del nucleo da sincronizzare con Circuiti. Va caricato prima di `session-ui.js`.

**Colore della sessione** (suite 1.17.0): ogni sessione ha un `color` (id: `blu` predefinito, `turchese`, `verde`, `viola`, `arancio`, `ardesia`; `session.colori` ne dà l'elenco, un id sconosciuto torna a `blu`). `session.js` conosce solo l'id, quindi fa parte del nucleo comune; il disegno è in `themes.css` (`--sess`, `--sess-on`, `--sess-soft`, con i valori per chiaro, scuro e carta; l'alto contrasto resta nero e giallo) e in `base.css` (cornice di 3 px con `body::before`, fascia e tessere). La scheda della sessione (`tiles.js`, sempre presente: senza sessione invita a iniziarne una; con la sessione ha un riquadro colorato con nome, titolo e obiettivo, poi le tessere in griglia) è larga quanto il pannello a destra (`--col-lato`) e contiene anche la riga della sessione (vedi «Struttura della pagina»). Le tre schede (fascia, schema `.game-col`, pannello `.side-panel`) hanno la stessa cornice neutra, gli stessi angoli e stanno vicine: le colonne laterali del layout (`minmax(0, 1fr)`) si dividono lo spazio che avanza e la larghezza dello schema è `--col-gioco`. La cornice si spegne in Impostazioni («Cornice colorata durante la sessione», `data-cornice` su `<html>`). Ogni colore è controllato in ogni tema da `contrasto.test.js`: per aggiungerne uno, aggiungere l'id in `session.js`, le due righe in `themes.css` e l'id nell'elenco del test. Dopo una modifica a `session.js` ricordarsi di copiarlo in `circuiti` con `node tools/sync-core.js`.

Una nuova app: oltre alla voce in `apps.js`, aggiungi la sua scheda in `version.js`. `node shared/js/version.test.js` controlla che registro e schede coincidano e che numeri e date siano validi.

## Nucleo comune con le altre suite

`levels.js`, `messages.js`, `tiles-core.js` e `session.js` contengono solo logica (niente interfaccia; `session.js` salva in `localStorage` e si aspetta che la suite definisca `LogicaLab.apps` e `LogicaLab.sessionUI`) e sono il **nucleo comune**: l'origine è qui. Per portarli in `circuiti` (cartella accanto a questa) si usa `node tools/sync-core.js`, che li copia in `circuiti/shared/core/` con l'intestazione «non modificare qui»; `node tools/sync-core.js --check` verifica che le copie siano uguali. Nelle altre suite il nucleo non si modifica a mano.
