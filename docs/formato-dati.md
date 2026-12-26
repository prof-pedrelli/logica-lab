# Formato dei dati della lezione – versione 1 (`LLD1`)

È il testo di «Copia i dati della lezione», che si incolla nel modulo del docente. Lo scrive e lo rilegge `shared/js/consegna.js` (`testo()`, `leggi()`, `raccogli()`). Non contiene nomi né testi scritti dagli studenti.

```
LLD1*CODICE*NUMERO*AAMMGG*FINESTRA*COMANDI*SUITE*APP=VERSIONE,…;TENTATIVO;TENTATIVO;…;*CONTROLLO
```

Spazi e a capo aggiunti incollando vanno ignorati.

## Intestazione

| Campo | Contenuto |
|---|---|
| codice | codice lezione (`LL1-…`), o `-` se manca |
| numero | casuale, uguale per tutte le copie della stessa lezione su quel computer: tra due testi con lo stesso numero si tiene quello con più tentativi |
| AAMMGG | giorno dell'ultimo tentativo |
| finestra | larghezza × altezza |
| comandi | `m` mouse, `t` tocco, `k` tastiera (quelli usati nella lezione) |
| suite, app | versioni; le sigle delle app sono quelle di `formato-resoconto.md` |

## Un tentativo (campi separati da `,`)

1. app
2. grado: 1 Passeggiata, 2 Sfida, 3 Impresa, 4 Leggenda (0 sconosciuto)
3. passo
4. dimensione dello schema
5. codice dello schema. Se è solo un numero (seme) sta per `livello-p(passo-1)-s(seme)`, con livello `esploratore`, `avventuriero`, `esperto`, `maestro`; `+` finale = `-ok`
6. esito: `R` risolta, `S` soluzione mostrata, `N` non risolta, `L` lasciata, `A` non conclusa
7. tempo (s)
8. mosse
9. errori
10. annullamenti
11. ricominciamenti
12. aiuti
13. aperture di «Come si usa»
14. aperture delle regole
15. clic a vuoto sullo schema
16. clic sullo sfondo
17. primo clic, in decimi di secondo (vuoto se non c'è stato)
18. segni, sommati: 1 primo incontro, 2 rifacimento, 4 ripresa

Solo quando servono: `w=LxA` (finestra diversa dall'intestazione), `v=…` (versione diversa), `g=tipo:file:riga|…` (errori tecnici).

Un blocco che comincia con `!` è un errore tecnico avvenuto fuori da un tentativo: `!tipo:file:riga`.

## Controllo

Sul testo che precede l'ultimo `*`, come in `formato-resoconto.md`. Scopre un testo tagliato o alterato; non è una firma.

## Cambiare il formato

Ogni cambiamento va descritto qui. Se un lettore della versione 1 non lo capirebbe, la versione diventa `LLD2`.
