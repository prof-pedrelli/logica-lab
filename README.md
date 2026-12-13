# Logica Lab

Set di web app didattiche per allenarsi a ragionare (puzzle logici). HTML + CSS + JavaScript classici, nessun build: si pubblica così com'è su Netlify.

## Struttura

```
logica-lab/
├── index.html                  hub: elenco delle app (letto da apps.js)
├── netlify.toml                publish = "."  (nessun build)
├── shared/                     pezzi comuni a tutte le app
│   ├── css/base.css            variabili, bottoni, schede, feedback, header
│   └── js/
│       ├── apps.js             registro delle app (una voce per app)
│       ├── header.js           header e footer condivisi
│       └── progress.js         progressi in localStorage (tentati / risolti)
└── apps/
    ├── star-battle-errori/     una cartella per app
    │   ├── index.html
    │   ├── style.css           solo gli stili specifici dell'app
    │   ├── puzzles.js          logica pura (generazione, controllo)
    │   └── app.js              interfaccia
    └── star-battle-ultime-stelle/   stessa struttura; in più puzzles.test.js
                                (test della logica: `node puzzles.test.js`)
```

## Come aggiungere una nuova app

1. Copia `apps/star-battle-errori/` con un nuovo nome.
2. Nel nuovo `index.html` cambia `data-app` (deve coincidere con l'`id` nel registro) e il titolo.
3. Aggiungi una voce in `shared/js/apps.js`.
4. Usa `LogicaLab.progress.record(id, risolto)` per i progressi.

## Convenzioni del set (per far sembrare le app una famiglia)

- Ogni pagina app: `base.css` + `style.css`, poi `apps.js`, `progress.js`, `header.js`, poi gli script propri.
- Struttura della pagina: scheda con titolo e regole → controlli → area di gioco → pulsanti → riquadro di feedback → nota sui progressi.
- Pulsanti ricorrenti: «Nuovo …», «Controlla …», «Un aiuto», «Mostra la soluzione».
- Feedback con tono calmo: classi `feedback--ok` / `--hint` / `--info`; niente rosso, niente timer, niente vite.
- Aiuto graduale prima della soluzione completa.
- Accessibilità: aria-label sulle celle, colore mai da solo (lettere sulle regioni), bersagli touch ≥ 44 px.

## Prova in locale

Gli script sono classici (non moduli), quindi basta aprire `index.html`. In alternativa:

```
python3 -m http.server 8000
```

## Pubblicazione su Netlify

Collega il repository GitHub a Netlify: build command vuoto, publish directory `.` (già nel `netlify.toml`).
