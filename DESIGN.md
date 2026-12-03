# DESIGN.md — Glifi

## Soggetto e persone
Magie fatte con le mani davanti alla webcam del PC. Chi gioca sta in piedi o seduto davanti
allo schermo, senza tastiera in mano. Deve sentire che lo schermo è un vetro fra lui e un
mondo che reagisce: si brucia, si ghiaccia, si appanna, si rompe.

## Regola del gioco
Glifo (disegnato col pizzico pollice-indice) + gesto = magia. Il glifo sceglie l'elemento,
il gesto la forma. Griglia 5×4 in `glifi-config.js`, modificabile senza toccare il resto.
"Spingere" va sempre verso il vetro: l'impatto cade dove sta la mano.
Ogni magia si esaurisce da sola (durate in `G.C.DURATE`), tranne il famiglio. Rifacendo la stessa magia la si congeda prima.

## Colori (uno per elemento, sono il significato)
- Brace #ff8a2b: fuoco
- Brina #a8e6ff: gelo
- Lampo #fff1a0: fulmine
- Salvia #b8e8c4: vento
- Ottone #e3c27e: arcano, il famiglio, l'interfaccia
- Cristallo #dfe8ff: vetro e prisma
- Carta #f2e3c2: carta
- Visione #ffb3c7: filtri e spada
- Famigli #ffa38a: il glifo dei famigli
Vetro in frantumi e carta accartocciata lasciano lo schermo nero per `DURATE.buio` secondi, poi l'immagine torna: le schegge rientrano al loro posto, la carta risale e si riapre.
- Carbone #14110e: fondo dei pannelli (pieno, nessun vetro smerigliato). Il quasi nero qui è voluto:
  gli effetti sono luce, e su un fondo scuro si leggono; anche lo sfondo della modalità mouse è una stanza buia.
- L'ombra sotto il nome della magia serve a leggerlo sopra il video, non è un bagliore decorativo.

## Tipografia
Nomi delle magie e titolo in Palatino di sistema: è un grimorio, il carattere da libro
antico ci sta. Etichette piccole e tasti in system-ui.

## Un dettaglio caratterizzante
Il vetro: ogni effetto "di superficie" (bruciatura, crepe, brina, nebbia, schegge) sta
sopra al video e sotto all'interfaccia, come se la webcam guardasse attraverso una lastra.

## Glossario
glifo, gesto, magia, grimorio, famiglio. Gesti: Spingi, Alza, Pugno, Ruota.
Glifi: Triangolo, Cerchio, Zigzag, Spirale, Infinito, Stella (Cristallo), Quadrato (Carta), Zeta (Visione: filtri dell'immagine e spada), Cuore (Famigli: volpe, gufo, pipistrello, draghetto).
I famigli possono stare a schermo insieme; quando ne arriva uno nuovo si saluta o si azzuffa per gioco col più vicino.
Si gioca solo con la bacchetta: le modalità mano e mouse sono state tolte.
I proiettili (palla di fuoco, dardi, saetta, sasso, aeroplanino) prendono forma sulla punta per 0,7 s prima di partire.
Bacchetta: penna o pennarello col cappuccio colorato (rosso di serie, C prende un altro colore).
Il tratto si arma tenendo ferma la punta e si chiude fermandola. Con il glifo carico compaiono
quattro settori attorno alla punta, coi nomi delle magie: destra (= Spingi), su (= Alza),
giù o coprire la punta con l'altra mano (= Pugno), sinistra (= Ruota).

## Tono per momento
Errore: causa e rimedio ("Webcam non disponibile. Chiudi le altre app che la usano, oppure
prova col mouse."). Glifo non riconosciuto: si dissolve in fumo, nessun testo.
Magia lanciata: il nome compare in alto nel colore dell'elemento, poi sparisce.

## Stati
Titolo (insegna il primo glifo), caricamento modello, permesso negato, webcam assente,
modello non scaricato, partita, grimorio aperto.

## Default
Audio spento (`localStorage glifi-audio === 'on'`). Effetti in `suoni/`: Ninja Adventure (retrò,
8 bit) per fuoco, acqua, vento, magie e famiglio; Kenney per vetro e scariche. Corde sintetizzate.
Mai voci né versi di animali: il famiglio si esprime con salti, cuoricini e suoni di magia.

## Presentazione
Nessun HUD fisso: la mano è l'interfaccia. Il glifo carico galleggia sopra la mano con un
anello che si consuma. Versione in piccolo nel titolo, ricavata da `?v=N`.
