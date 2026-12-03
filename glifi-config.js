'use strict';
// Costanti di taratura e griglia delle magie. Si tocca qui, non nel resto del codice.
window.GLIFI = window.GLIFI || {};
(function (G) {
  G.C = {
    // Pizzico pollice-indice (rapporto sulla misura della mano), con isteresi
    PIZZICO_GIU: 0.33,
    PIZZICO_SU: 0.52,
    PIZZICO_SU_TRATTO: 0.62,     // durante il tratto il pizzico si molla aprendo un po' di più
    PIZZICO_ATTESA_LIBERA: 0.06, // s di pizzico prima che parta il tratto
    PIZZICO_ATTESA_CARICA: 0.22, // con un glifo carico serve un pizzico più deciso
    TRATTO_PAUSA: 0.35,          // s di pizzico perso tollerati durante un tratto
    TRATTO_MIN_PX: 70,           // lato minimo del riquadro del glifo
    // punteggio minimo del riconoscitore, per glifo; lo zigzag vuole anche almeno 3 spigoli veri,
    // sennò ogni linea ondeggiante diventa un fulmine
    SOGLIE_GLIFO: { cerchio: 0.78, triangolo: 0.77, zigzag: 0.78, spirale: 0.76, infinito: 0.74, stella: 0.62, quadrato: 0.76, zeta: 0.72, clessidra: 0.7 },
    CARICA_DURATA: 5,            // s in cui il glifo aspetta il gesto
    CARICA_GRAZIA: 0.25,         // s dopo il glifo in cui i gesti non contano
    PUGNO_TENUTA: 0.12,
    SPINTA_RAPPORTO: 1.28, SPINTA_FINESTRA: 0.4,
    ALZA_FRAZIONE: 0.15, ALZA_FINESTRA: 0.45,
    RUOTA_GRADI: 65, RUOTA_FINESTRA: 0.6,
    LISCIATURA: 0.45,            // 0 = nessuna, 1 = immobile
    MANO_PERSA_GRAZIA: 0.25,
    MAX_PARTICELLE: 2600,
    FAMIGLIO_SONNO: 30,
    // Bacchetta
    BACCHETTA_FERMA: 0.12,       // velocità sotto cui la punta è ferma, in altezze di schermo al secondo
    BACCHETTA_ATTESA: 0.4,       // s di punta ferma per armare il tratto
    BACCHETTA_FINE: 0.3,         // s di punta ferma per chiudere il glifo
    BACCHETTA_PERSA: 0.4,        // s senza punta che chiudono il tratto
    COPRI_TENUTA: 0.3,           // s di punta nascosta per il gesto Copri
    SETTORE_RAGGIO: 0.09,        // raggio della zona neutra attorno alla punta, in frazione del lato corto
    SETTORE_TENUTA: 0.12,        // s dentro un settore prima che parta la magia
    CARICA_DURATA_BACCHETTA: 7,  // s in cui il glifo aspetta la scelta del settore
    CARICA_PROIETTILE: 0.7,      // s in cui un proiettile cresce sulla punta prima di partire
    // Colore della punta. Le labbra sono rosse ma meno sature di un cappuccio: la soglia di
    // saturazione è la leva principale per tenerle fuori.
    BACCHETTA_SAT_FATTORE: 0.8,  // saturazione minima = 80% di quella del cappuccio calibrato
    BACCHETTA_SAT_MIN: 0.55,     // ...ma mai sotto questa
    BACCHETTA_SAT_MIN_SERIE: 0.62, // prima della calibrazione
    BACCHETTA_TINTA: 10,         // gradi di tinta ammessi attorno al colore calibrato
    BACCHETTA_TINTA_SERIE: 12,
    BACCHETTA_CROMA_MIN: 70,     // differenza minima fra canale più forte e più debole (0-255)
    BACCHETTA_FORMA_MAX: 2.4,    // macchie più allungate di così (labbra) si scartano
    // Durata in secondi di ogni magia che resta a schermo. Il famiglio non scade.
    // Rifare la stessa magia la congeda prima.
    DURATE: {
      falo: 25, nuvolaDiNeve: 20, sferaDiPlasma: 25, cordeElettriche: 40, foglie: 25,
      glaciazione: 15,       // da quando lo schermo è tutto ghiacciato; poi si scioglie
      temporale: 22, nebbia: 30, eco: 9,
      ditaArdenti: 10, caleidoscopio: 12, vortice: 8, clessidra: 10,
      biancoENero: 8, negativo: 8, sottosopra: 8, mosaico: 8, spada: 10, bolle: 20,
      prisma: 20, gru: 25, specchio: 10, coriandoli: 8, colpoSulVetro: 12,
      bruciatura: 7, dardiDiGhiaccio: 12,
      buio: 3,               // schermo nero dopo vetro in frantumi e carta accartocciata, prima che torni
    },          // s senza magie prima che il famiglio dorma
  };

  G.ELEMENTI = {
    fuoco:   { nome: 'Fuoco',   colore: '#ff8a2b' },
    gelo:    { nome: 'Gelo',    colore: '#a8e6ff' },
    fulmine: { nome: 'Fulmine', colore: '#fff1a0' },
    vento:   { nome: 'Vento',   colore: '#b8e8c4' },
    arcano:  { nome: 'Arcano',  colore: '#e3c27e' },
    cristallo: { nome: 'Cristallo', colore: '#dfe8ff' },
    carta:   { nome: 'Carta',   colore: '#f2e3c2' },
    visione: { nome: 'Visione', colore: '#ffb3c7' },
    famigli: { nome: 'Famigli', colore: '#ffa38a' },
  };

  G.GLIFI = [
    { id: 'triangolo', nome: 'Triangolo', elemento: 'fuoco' },
    { id: 'cerchio',   nome: 'Cerchio',   elemento: 'gelo' },
    { id: 'zigzag',    nome: 'Zigzag',    elemento: 'fulmine' },
    { id: 'spirale',   nome: 'Spirale',   elemento: 'vento' },
    { id: 'infinito',  nome: 'Infinito',  elemento: 'arcano' },
    { id: 'stella',    nome: 'Stella',    elemento: 'cristallo' },
    { id: 'quadrato',  nome: 'Quadrato',  elemento: 'carta' },
    { id: 'zeta',      nome: 'Zeta',      elemento: 'visione' },
    { id: 'clessidra', nome: 'Clessidra', elemento: 'famigli' },
  ];

  // Con la bacchetta la colonna della griglia si sceglie portando la punta in un settore
  G.SETTORI = { destra: 'spingi', su: 'alza', giu: 'pugno', sinistra: 'ruota' };
  G.GESTI_BACCHETTA = {
    spingi: { nome: 'Destra', aiuto: 'settore a destra' },
    alza: { nome: 'Su', aiuto: 'settore in alto' },
    pugno: { nome: 'Giù', aiuto: 'settore in basso, o copri la punta' },
    ruota: { nome: 'Sinistra', aiuto: 'settore a sinistra' },
  };
  G.GESTI = [
    { id: 'spingi', nome: 'Spingi', forma: 'Scagliare' },
    { id: 'alza',   nome: 'Alza',   forma: 'Evocare' },
    { id: 'pugno',  nome: 'Pugno',  forma: 'Trasformare' },
    { id: 'ruota',  nome: 'Ruota',  forma: 'Strumento' },
  ];

  G.GRIGLIA = {
    triangolo: { spingi: 'pallaDiFuoco',   alza: 'falo',         pugno: 'cartaCheBrucia', ruota: 'ditaArdenti' },
    cerchio:   { spingi: 'dardiDiGhiaccio', alza: 'nuvolaDiNeve', pugno: 'glaciazione',    ruota: 'caleidoscopio' },
    zigzag:    { spingi: 'saetta',         alza: 'sferaDiPlasma', pugno: 'temporale',     ruota: 'cordeElettriche' },
    spirale:   { spingi: 'raffica',        alza: 'foglie',       pugno: 'nebbia',         ruota: 'vortice' },
    infinito:  { spingi: 'eco',            alza: 'bolle',     pugno: 'contromagia',    ruota: 'mosaico' },
    stella:    { spingi: 'colpoSulVetro',  alza: 'prisma',       pugno: 'vetroInFrantumi', ruota: 'specchio' },
    zeta:      { spingi: 'negativo',       alza: 'sottosopra',   pugno: 'biancoENero',    ruota: 'spada' },
    clessidra: { spingi: 'volpe',          alza: 'gufo',         pugno: 'pipistrello',    ruota: 'draghetto' },
    quadrato:  { spingi: 'aeroplanino',    alza: 'gru',          pugno: 'cartaAccartocciata', ruota: 'coriandoli' },
  };

  G.NOMI = {
    pallaDiFuoco: 'Palla di fuoco', falo: 'Falò', cartaCheBrucia: 'Carta che brucia', ditaArdenti: 'Dita ardenti',
    dardiDiGhiaccio: 'Dardi di ghiaccio', nuvolaDiNeve: 'Nuvola di neve', glaciazione: 'Glaciazione',
    caleidoscopio: 'Caleidoscopio di brina',
    saetta: 'Saetta', sferaDiPlasma: 'Sfera di plasma', temporale: 'Temporale', cordeElettriche: 'Corde elettriche',
    raffica: 'Raffica', foglie: 'Foglie', nebbia: 'Nebbia', vortice: 'Vortice',
    eco: 'Eco', famiglio: 'Famiglio', contromagia: 'Contromagia', clessidra: 'Clessidra',
    colpoSulVetro: 'Colpo sul vetro', prisma: 'Prisma', vetroInFrantumi: 'Vetro in frantumi', specchio: 'Specchio',
    aeroplanino: 'Aeroplanino', gru: 'Gru di carta', cartaAccartocciata: 'Carta accartocciata', coriandoli: 'Coriandoli',
    biancoENero: 'Bianco e nero', negativo: 'Negativo', sottosopra: 'Sottosopra', spada: 'Spada', mosaico: 'Mosaico',
    volpe: 'Volpe', gufo: 'Gufo', pipistrello: 'Pipistrello', draghetto: 'Draghetto', bolle: 'Bolle di sapone',
    // combinazioni
    frantumi: 'Frantumi', disgelo: 'Disgelo', tornadoDiFuoco: 'Tornado di fuoco',
  };

  // Elemento di ogni magia, per il colore del nome
  G.ELEMENTO_DI = {};
  for (const gl of G.GLIFI) for (const k in G.GRIGLIA[gl.id]) G.ELEMENTO_DI[G.GRIGLIA[gl.id][k]] = gl.elemento;
  G.ELEMENTO_DI.frantumi = 'gelo'; G.ELEMENTO_DI.disgelo = 'fuoco'; G.ELEMENTO_DI.tornadoDiFuoco = 'fuoco';

  // Accordi delle corde elettriche: tasti per corda (null = corda muta), dal Mi basso al Mi cantino
  G.ACCORDI = [
    { nome: 'Mi-',  tasti: [0, 2, 2, 0, 0, 0] },
    { nome: 'Do',   tasti: [null, 3, 2, 0, 1, 0] },
    { nome: 'Sol',  tasti: [3, 2, 0, 0, 0, 3] },
    { nome: 'Re',   tasti: [null, null, 0, 2, 3, 2] },
  ];
  G.CORDE_VUOTE = [82.41, 110.0, 146.83, 196.0, 246.94, 329.63];
})(window.GLIFI);
