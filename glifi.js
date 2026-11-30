'use strict';
// Glifi: avvio, webcam o mouse, ciclo principale, interfaccia.
(function (G) {
  const VER = ((document.currentScript && document.currentScript.src || '').match(/\?v=\d+/) || [''])[0];
  const VERSIONE = (VER.match(/\d+/) || ['dev'])[0];
  const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
  const MODELLO = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

  const $ = s => document.querySelector(s);
  const canvas = $('#scena'), ctx = canvas.getContext('2d'), video = $('#video');
  G.canvas = canvas; G.ora = 0; G.ultimaMagia = 0;
  let stanza = null, ultimaBacchetta = 0;
  let modo = 'titolo', dpr = 1, landmarker = null, ultimoVideo = -1, scheletro = false, mouseDentro = false;
  const tracce = [];   // tratti dei glifi che svaniscono
  const ELEM_PART = { fuoco: 'fuoco', gelo: 'brina', fulmine: 'lampo', vento: 'salvia', arcano: 'luce' };
  const ELEM_SPRITE = { fuoco: 'fuocoA', gelo: 'brina', fulmine: 'lampo', vento: 'salvia', arcano: 'luce' };

  // ---------- Misure ----------
  function ridimensiona() {
    G.W = window.innerWidth; G.H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(G.W * dpr); canvas.height = Math.round(G.H * dpr);
    if (!G.base) G.base = G.tela(G.W, G.H);
    G.base.width = G.W; G.base.height = G.H;
    stanza = null;
  }
  window.addEventListener('resize', ridimensiona);
  ridimensiona();

  // ---------- Titolo ----------
  $('#versione').textContent = 'v' + VERSIONE;
  function stato(testo, errore) { const e = $('#stato'); e.textContent = testo || ''; e.classList.toggle('errore', !!errore); }
  $('#btn-webcam').addEventListener('click', avviaWebcam);
  $('#btn-mouse').addEventListener('click', avviaMouse);
  $('#btn-bacchetta').addEventListener('click', () => avviaBacchetta());

  // flusso: per il collaudo si può passare un video finto (canvas.captureStream)
  async function avviaBacchetta(flusso) {
    if (flusso) { video.srcObject = flusso; await video.play(); }
    else if (!(await apriWebcam($('#btn-bacchetta')))) return;
    stato('');
    inizia('bacchetta');
  }
  G.avviaBacchetta = avviaBacchetta;

  async function avviaWebcam() {
    if (!(await apriWebcam($('#btn-webcam')))) return;
    stato('Caricamento del modello delle mani…');
    try { landmarker = await (modelloInArrivo || caricaModello()); }
    catch (e) {
      console.error(e);
      $('#btn-webcam').disabled = false;
      stato('Modello delle mani non scaricato: la prima volta serve la connessione. Ricarica la pagina, oppure prova col mouse.', true);
      return;
    }
    stato('');
    inizia('webcam');
  }
  async function apriWebcam(bottone) {
    bottone.disabled = true;
    stato('Accensione della webcam…');
    try {
      const flusso = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
      video.srcObject = flusso; await video.play();
      return true;
    } catch (e) {
      bottone.disabled = false;
      if (e && e.name === 'NotAllowedError') stato('Permesso per la webcam negato. Consentilo dall\'icona nella barra degli indirizzi e ricarica la pagina.', true);
      else stato('Webcam non disponibile. Chiudi le altre app che la usano, oppure prova col mouse.', true);
      return false;
    }
  }
  async function caricaModello() {
    const vision = await import(MP + '/vision_bundle.mjs');
    const files = await vision.FilesetResolver.forVisionTasks(MP + '/wasm');
    const opz = d => ({ baseOptions: { modelAssetPath: MODELLO, delegate: d }, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    let lm;
    try { lm = await vision.HandLandmarker.createFromOptions(files, opz('GPU')); }
    catch (e) { lm = await vision.HandLandmarker.createFromOptions(files, opz('CPU')); }
    // il primo rilevamento compila gli shader e dura un paio di secondi: meglio qui che in partita
    const vuoto = G.tela(320, 240); vuoto.getContext('2d').fillRect(0, 0, 320, 240);
    lm.detectForVideo(vuoto, performance.now());
    return lm;
  }
  // il modello si comincia a scaricare subito, mentre si legge il titolo
  let modelloInArrivo = caricaModello();
  modelloInArrivo.catch(() => { modelloInArrivo = null; });
  function avviaMouse() {
    G.sim.attiva = true; G.sim.x = G.W * 0.6; G.sim.y = G.H * 0.55;
    inizia('mouse');
  }
  function inizia(m) {
    modo = m;
    document.body.classList.add('in-gioco');
    document.body.classList.toggle('modo-mouse', m === 'mouse');
    document.body.classList.toggle('modo-bacchetta', m === 'bacchetta');
    G.prepareAudio();
    costruisciGrimorio();
    G.ultimaMagia = G.ora;
  }

  // ---------- Mouse e tastiera ----------
  canvas.addEventListener('pointermove', e => { G.sim.x = e.clientX; G.sim.y = e.clientY; mouseDentro = true; });
  canvas.addEventListener('pointerleave', () => { mouseDentro = false; G.sim.pizzico = 0; });
  canvas.addEventListener('pointerdown', e => { if (modo === 'mouse') { G.sim.x = e.clientX; G.sim.y = e.clientY; G.sim.pizzico = 1; mouseDentro = true; } });
  window.addEventListener('pointerup', () => { G.sim.pizzico = 0; });
  canvas.addEventListener('wheel', e => { if (modo === 'mouse') { G.sim.base += Math.sign(e.deltaY) * 0.12; e.preventDefault(); } }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'g') apriGrimorio(!document.body.classList.contains('grimorio-aperto'));
    else if (k === 'escape') apriGrimorio(false);
    else if (k === 'm') attivaAudio(!G.audioAcceso());
    else if (k === 'd') scheletro = !scheletro;
    else if (k === 'c' && modo === 'bacchetta') G.annunciaTesto(G.calibraBacchetta() ? 'Colore preso' : 'Nessun colore acceso nel cerchio', '#e3c27e');
    else if (modo === 'mouse') {
      const g = { f: 'pugno', s: 'spingi', a: 'alza', r: 'ruota' }[k];
      if (g) G.simGesto(g);
    }
  });

  // ---------- Grimorio ----------
  function iconaGlifo(id) {
    const p = G.formaGlifo(id);
    const d = p.map((q, i) => (i ? 'L' : 'M') + (q.x * 15 + 20).toFixed(1) + ' ' + (q.y * 15 + 20).toFixed(1)).join(' ');
    return `<svg viewBox="0 0 40 40" class="icona" aria-hidden="true"><path d="${d}"/></svg>`;
  }
  function costruisciGrimorio() {
    let h = '<table><thead><tr><th></th>';
    const bac = modo === 'bacchetta';
    for (const g of G.GESTI) {
      const n = bac ? G.GESTI_BACCHETTA[g.id] : g;
      h += `<th><span class="gesto">${n.nome}</span><span class="forma">${bac ? n.aiuto : g.forma}</span></th>`;
    }
    h += '</tr></thead><tbody>';
    for (const gl of G.GLIFI) {
      const col = G.ELEMENTI[gl.elemento].colore;
      h += `<tr style="--el:${col}"><th>${iconaGlifo(gl.id)}<span class="glifo">${gl.nome}</span><span class="forma">${G.ELEMENTI[gl.elemento].nome}</span></th>`;
      for (const g of G.GESTI) h += `<td>${G.NOMI[G.GRIGLIA[gl.id][g.id]]}</td>`;
      h += '</tr>';
    }
    h += '</tbody></table>';
    $('#tabella').innerHTML = h;
  }
  costruisciGrimorio();
  function apriGrimorio(si) { document.body.classList.toggle('grimorio-aperto', si); }
  $('#btn-grimorio').addEventListener('click', () => apriGrimorio(true));
  $('#btn-chiudi').addEventListener('click', () => apriGrimorio(false));

  // ---------- Audio ----------
  function attivaAudio(on) { G.impostaAudio(on); aggiornaBtnAudio(); }
  function aggiornaBtnAudio() { $('#btn-audio').textContent = G.audioAcceso() ? 'Spegni audio' : 'Accendi audio'; }
  $('#btn-audio').addEventListener('click', () => attivaAudio(!G.audioAcceso()));
  aggiornaBtnAudio();

  // ---------- Annunci ----------
  let timerAnnuncio = 0;
  G.annuncia = id => G.annunciaTesto(G.NOMI[id] || id, (G.ELEMENTI[G.ELEMENTO_DI[id]] || G.ELEMENTI.arcano).colore);
  G.annunciaTesto = function (testo, colore) {
    const e = $('#annuncio');
    e.textContent = testo;
    e.style.color = colore;
    e.classList.remove('vivo'); void e.offsetWidth; e.classList.add('vivo');
    clearTimeout(timerAnnuncio); timerAnnuncio = setTimeout(() => e.classList.remove('vivo'), 1600);
  };

  // ---------- Glifi: riuscito, fallito, spento ----------
  const TONO_ELEMENTO = { fuoco: 0.9, gelo: 1.25, fulmine: 1.1, vento: 1, arcano: 0.8 };
  G.glifoRiuscito = function (m, id, punti) {
    const el = G.GLIFI.find(g => g.id === id).elemento;
    G.suona('glifo', { tono: TONO_ELEMENTO[el] });
    tracce.push({ punti, colore: G.ELEMENTI[el].colore, t: 0, d: 0.6 });
    const tipo = ELEM_PART[el];
    for (let i = 0; i < punti.length; i += 2) G.emetti(tipo, punti[i].x, punti[i].y, G.rnd(-40, 40), G.rnd(-60, 10), G.rnd(0.3, 0.7), G.rnd(8, 14));
  };
  G.glifoFallito = function (m, punti) {
    G.suona('fumo');
    tracce.push({ punti, colore: '#8a817a', t: 0, d: 0.4 });
    for (let i = 0; i < punti.length; i += 3) G.emetti('fumo', punti[i].x, punti[i].y, G.rnd(-15, 15), G.rnd(-40, -10), G.rnd(0.8, 1.4), G.rnd(8, 14));
  };
  G.caricaSpenta = function (m) {
    G.suona('fumo', { vol: 0.5, tono: 0.8 });
    const x = m.centro.x, y = m.centro.y - m.dim * 1.9;
    for (let i = 0; i < 12; i++) G.emetti('fumo', x + G.rnd(-15, 15), y + G.rnd(-15, 15), G.rnd(-20, 20), G.rnd(-40, -10), 1, 10);
  };

  // ---------- Fondo per la modalità mouse ----------
  function disegnaStanza(c) {
    if (!stanza) {
      stanza = G.tela(G.W, G.H); const x = stanza.getContext('2d'), W = G.W, H = G.H;
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b2420'); g.addColorStop(1, '#120f0d');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = '#3a4a58'; x.fillRect(W * 0.08, H * 0.12, W * 0.22, H * 0.4);
      x.fillStyle = '#2b2420'; x.fillRect(W * 0.19 - 4, H * 0.12, 8, H * 0.4); x.fillRect(W * 0.08, H * 0.32 - 4, W * 0.22, 8);
      x.fillStyle = '#4a3326'; x.fillRect(W * 0.62, H * 0.2, W * 0.3, 10); x.fillRect(W * 0.62, H * 0.42, W * 0.3, 10);
      const libri = ['#7a3b2e', '#3e5a48', '#8c6a3a', '#4a4560', '#6b2f2f', '#3f5560'];
      for (const yb of [H * 0.2, H * 0.42]) { let xb = W * 0.63; while (xb < W * 0.9) { const w = G.rnd(12, 26), h = G.rnd(60, 95); x.fillStyle = libri[(Math.random() * libri.length) | 0]; x.fillRect(xb, yb - h, w, h); xb += w + 2; } }
      const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
      x.fillStyle = v; x.fillRect(0, 0, W, H);
    }
    c.drawImage(stanza, 0, 0);
  }
  function disegnaManoFinta(c, p, dim) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const catene = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20]];
    for (const [col, w] of [['#6b4a3a', dim * 0.26], ['#c99a7a', dim * 0.2]]) {
      c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w;
      c.beginPath(); [0, 5, 9, 13, 17].forEach((i, k) => k ? c.lineTo(p[i].x, p[i].y) : c.moveTo(p[i].x, p[i].y)); c.closePath(); c.fill(); c.stroke();
      for (const ch of catene) { c.beginPath(); ch.forEach((i, k) => k ? c.lineTo(p[i].x, p[i].y) : c.moveTo(p[i].x, p[i].y)); c.stroke(); }
    }
    c.restore();
  }

  // ---------- Base: video specchiato a pieno schermo ----------
  function disegnaVideo(c) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) { c.fillStyle = '#000'; c.fillRect(0, 0, G.W, G.H); return; }
    const s = Math.max(G.W / vw, G.H / vh), ox = (G.W - vw * s) / 2, oy = (G.H - vh * s) / 2;
    c.save(); c.translate(G.W, 0); c.scale(-1, 1); c.drawImage(video, ox, oy, vw * s, vh * s); c.restore();
  }
  function maniDaVideo() {
    if (!landmarker || video.readyState < 2 || video.currentTime === ultimoVideo) return null;
    ultimoVideo = video.currentTime;
    const r = landmarker.detectForVideo(video, performance.now());
    const vw = video.videoWidth, vh = video.videoHeight;
    const s = Math.max(G.W / vw, G.H / vh), ox = (G.W - vw * s) / 2, oy = (G.H - vh * s) / 2;
    const lati = r.handedness || r.handednesses || [];
    const usati = new Set(), out = [];
    (r.landmarks || []).forEach((lm, i) => {
      let slot = (lati[i] && lati[i][0] && lati[i][0].categoryName) || 'Mano';
      if (usati.has(slot)) slot = slot + '2';
      usati.add(slot);
      out.push({ slot, punti: lm.map(q => ({ x: G.W - (ox + q.x * vw * s), y: oy + q.y * vh * s })) });
    });
    return out;
  }

  // ---------- Interfaccia disegnata ----------
  function disegnaInterfaccia(c, dtR) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = tracce.length - 1; i >= 0; i--) {
      const tr = tracce[i]; tr.t += dtR;
      if (tr.t >= tr.d) { tracce.splice(i, 1); continue; }
      tratto(c, tr.punti, tr.colore, 1 - tr.t / tr.d);
    }
    for (const m of G.mani.values()) {
      if (!m.presente) { if (m.bacchetta && m.carica && m.carica.centro) disegnaSettori(c, m); continue; } // i settori restano anche con la punta coperta
      if (scheletro && modo === 'webcam') {
        c.strokeStyle = 'rgba(227,194,126,0.5)'; c.lineWidth = 2;
        for (const ch of [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]]) { c.beginPath(); ch.forEach((k, j) => j ? c.lineTo(m.p[k].x, m.p[k].y) : c.moveTo(m.p[k].x, m.p[k].y)); c.stroke(); }
      }
      if (scheletro) {
        c.save(); c.font = '13px system-ui, sans-serif'; c.fillStyle = '#e3c27e'; c.shadowColor = '#000'; c.shadowBlur = 4;
        const righe = [m.slot + ' · ' + m.stato, 'pizzico ' + m.rapportoPizzico.toFixed(2) + (m.pizzicata ? ' sì' : ' no') + ' · piegate ' + m.piegate,
          'punti ' + (m.tratto ? m.tratto.punti.length : 0) + ' · misura ' + Math.round(m.dim)];
        righe.forEach((r, i) => c.fillText(r, m.centro.x + m.dim * 1.2, m.centro.y - 20 + i * 16));
        c.restore();
      }
      if (m.stato === 'disegna' && m.tratto) tratto(c, m.tratto.punti, '#fff3d6', 1);
      if (m.bacchetta) {
        disegnaPunta(c, m);
      } else if (m.pizzicata || m.stato === 'disegna') {
        c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(m.penna.x, m.penna.y, 6, 0, 6.283); c.fill();
      } else if (!m.strumento || m.strumento.tipo !== 'dita') {
        c.strokeStyle = 'rgba(227,194,126,0.7)'; c.lineWidth = 2; c.beginPath(); c.arc(m.penna.x, m.penna.y, 9, 0, 6.283); c.stroke();
      }
      if (m.carica && m.bacchetta && m.carica.centro) disegnaSettori(c, m);
      else if (m.carica) {
        const el = G.GLIFI.find(g => g.id === m.carica.glifo).elemento, col = G.ELEMENTI[el].colore;
        const x = m.centro.x, y = m.centro.y - m.dim * 1.9, k = 1 - (G.ora - m.carica.t0) / G.C.CARICA_DURATA;
        const forma = G.formaGlifo(m.carica.glifo), r = 24 * (1 + 0.06 * Math.sin(G.ora * 8));
        c.save(); c.globalCompositeOperation = 'lighter';
        const sp = G.sprites()[ELEM_SPRITE[el]]; c.globalAlpha = 0.5; c.drawImage(sp, x - 60, y - 60, 120, 120); c.globalAlpha = 1;
        c.restore();
        tratto(c, forma.map(q => ({ x: x + q.x * r, y: y + q.y * r })), col, 1, 3);
        c.strokeStyle = col; c.lineWidth = 3; c.globalAlpha = 0.85;
        c.beginPath(); c.arc(x, y, 40, -Math.PI / 2, -Math.PI / 2 + Math.max(0, k) * 6.283); c.stroke();
        c.globalAlpha = 1;
      }
    }
    if (modo === 'bacchetta') disegnaBacchetta(c);
    if (scheletro && G.ultimoEsito) {
      const e = G.ultimoEsito;
      c.font = '13px system-ui, sans-serif'; c.fillStyle = '#e3c27e';
      c.fillText(e.breve ? 'Ultimo tratto: troppo corto (' + e.n + ' punti, ' + e.lato + ' px)'
        : 'Ultimo tratto: ' + e.id + ' ' + e.punteggio.toFixed(2) + ' (soglia ' + G.C.SOGLIE_GLIFO[e.id].toFixed(2) + '), spigoli ' + e.angoli + ', ' + e.n + (e.di && e.di !== e.n ? ' di ' + e.di : '') + ' punti, ' + e.lato + ' px', 14, G.H - 56);
    }
    c.restore();
  }
  // la punta: anello che si chiude tenendola ferma, pieno mentre si disegna
  function disegnaPunta(c, m) {
    const x = m.punta.x, y = m.punta.y;
    c.save();
    if (m.stato === 'disegna') { c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(x, y, 7, 0, 6.283); c.fill(); }
    else if (m.stato === 'libera' && !(m.strumento && m.strumento.tipo === 'dita')) {
      const k = G.caricaArmamento(m);
      c.strokeStyle = 'rgba(227,194,126,0.35)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 16, 0, 6.283); c.stroke();
      if (k > 0) { c.strokeStyle = '#e3c27e'; c.lineWidth = k >= 1 ? 4 : 3; c.beginPath(); c.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + k * 6.283); c.stroke(); }
    }
    c.restore();
  }
  function disegnaBacchetta(c) {
    const B = G.bacchetta;
    if (!B.calibrata) {
      const r = Math.min(G.W, G.H) * 0.14, k = Math.min(1, B.tenutaCentro / 0.8);
      c.save();
      c.strokeStyle = 'rgba(227,194,126,0.5)'; c.lineWidth = 3; c.beginPath(); c.arc(G.W / 2, G.H / 2, r, 0, 6.283); c.stroke();
      if (k > 0) { c.strokeStyle = '#e3c27e'; c.lineWidth = 5; c.beginPath(); c.arc(G.W / 2, G.H / 2, r, -Math.PI / 2, -Math.PI / 2 + k * 6.283); c.stroke(); }
      c.fillStyle = '#efe4cf'; c.font = '22px "Palatino Linotype", Palatino, serif'; c.textAlign = 'center';
      c.shadowColor = '#000'; c.shadowBlur = 8;
      c.fillText('Metti il cappuccio rosso dentro il cerchio', G.W / 2, G.H / 2 + r + 40);
      c.font = '15px system-ui, sans-serif';
      c.fillText('Se non lo trova, tienilo lì e premi C', G.W / 2, G.H / 2 + r + 66);
      c.restore();
    }
    if (scheletro && B.maschera) {
      // cosa vede il rilevatore: la maschera del colore, in alto a destra
      if (!maschera || maschera.width !== B.dw || maschera.height !== B.dh) { maschera = G.tela(B.dw, B.dh); }
      const mc = maschera.getContext('2d'), img = mc.createImageData(B.dw, B.dh);
      for (let i = 0; i < B.maschera.length; i++) { const v = B.maschera[i] ? 255 : 0; img.data[i * 4] = v; img.data[i * 4 + 1] = v * 0.3; img.data[i * 4 + 2] = v * 0.3; img.data[i * 4 + 3] = 200; }
      mc.putImageData(img, 0, 0);
      c.save(); c.translate(G.W - 10, 10); c.scale(-1, 1); c.drawImage(maschera, 0, 0, B.dw, B.dh); c.restore();
      c.save(); c.font = '13px system-ui, sans-serif'; c.fillStyle = '#e3c27e'; c.textAlign = 'right';
      c.fillText((B.calibrata ? 'tinta ' + Math.round(B.h0) + '° · saturazione ≥ ' + B.sMin.toFixed(2) : 'non calibrata') + ' · macchia ' + B.area + ' px', G.W - 10, B.dh + 28);
      c.restore();
    }
  }
  let maschera = null;
  // quattro settori attorno alla punta, ognuno col nome della magia che lancia
  function disegnaSettori(c, m) {
    const ca = m.carica, el = G.GLIFI.find(g => g.id === ca.glifo).elemento, col = G.ELEMENTI[el].colore;
    const R = G.raggioSettori(), R2 = R * 2.2, x = ca.centro.x, y = ca.centro.y;
    const resta = 1 - (G.ora - ca.t0) / G.C.CARICA_DURATA_BACCHETTA;
    const DIR = { destra: 0, giu: Math.PI / 2, sinistra: Math.PI, su: -Math.PI / 2 };
    c.save();
    for (const [nome, a] of Object.entries(DIR)) {
      const sopra = ca.settore === nome, chiuso = ca.bloccato === nome;
      c.beginPath(); c.arc(x, y, R2, a - Math.PI / 4 + 0.04, a + Math.PI / 4 - 0.04); c.arc(x, y, R, a + Math.PI / 4 - 0.04, a - Math.PI / 4 + 0.04, true); c.closePath();
      c.globalAlpha = chiuso ? 0.08 : sopra ? 0.42 : 0.16; c.fillStyle = col; c.fill();
      c.globalAlpha = chiuso ? 0.2 : sopra ? 1 : 0.55; c.strokeStyle = col; c.lineWidth = sopra ? 3 : 1.5; c.stroke();
      const id = G.GRIGLIA[ca.glifo][G.SETTORI[nome]];
      c.globalAlpha = chiuso ? 0.35 : 1; c.fillStyle = sopra ? '#fff8e6' : col;
      c.font = (sopra ? '600 ' : '') + '17px "Palatino Linotype", Palatino, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = '#000'; c.shadowBlur = 6;
      c.fillText(G.NOMI[id], x + Math.cos(a) * (R + R2) / 2, y + Math.sin(a) * (R + R2) / 2);
      c.shadowBlur = 0;
    }
    // glifo al centro e anello del tempo che resta
    c.globalAlpha = 1;
    const forma = G.formaGlifo(ca.glifo), r = R * 0.45;
    tratto(c, forma.map(q => ({ x: x + q.x * r, y: y + q.y * r })), col, 1, 2.5);
    c.strokeStyle = col; c.lineWidth = 2; c.globalAlpha = 0.7;
    c.beginPath(); c.arc(x, y, R * 0.85, -Math.PI / 2, -Math.PI / 2 + Math.max(0, resta) * 6.283); c.stroke();
    c.restore();
  }
  function tratto(c, punti, colore, alfa, larghezza = 4) {
    if (punti.length < 2) return;
    c.save(); c.globalAlpha = alfa;
    c.shadowColor = colore; c.shadowBlur = 14; c.strokeStyle = colore; c.lineWidth = larghezza;
    c.beginPath(); punti.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke();
    c.restore();
  }

  // ---------- Ciclo ----------
  let prima = performance.now();
  function ciclo(ora) {
    requestAnimationFrame(ciclo);
    const dtR = Math.min(0.05, Math.max(0, (ora - prima) / 1000)); prima = ora;
    passo(dtR);
  }
  function passo(dtR) {
    G.ora += dtR;
    if (modo === 'titolo') { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0b09'; ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
    if (modo === 'webcam') { const el = maniDaVideo(); if (el) G.aggiornaMani(el, G.ora); }
    else if (modo === 'bacchetta') {
      if (video.readyState >= 2 && video.currentTime !== ultimoVideo) {
        ultimoVideo = video.currentTime;
        const pt = G.rilevaBacchetta(video, video.videoWidth, video.videoHeight);
        G.aggiornaBacchetta(pt, G.ora, G.ora - (ultimaBacchetta || G.ora)); ultimaBacchetta = G.ora;
      }
    }
    else { G.simAggiorna(dtR); G.aggiornaMani(mouseDentro || G.sim.forzato ? [{ slot: 'Right', punti: G.simPunti() }] : [], G.ora, 0); }

    const dt = dtR * G.scena.scalaTempo;
    G.aggiornaScena(dt, dtR);
    G.famiglio.aggiorna(dt);

    const b = G.base.getContext('2d');
    if (modo === 'webcam' || modo === 'bacchetta') disegnaVideo(b);
    else { disegnaStanza(b); const m = G.mani.get('Right'); if (m && m.presente) disegnaManoFinta(b, m.p, m.dim); }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    G.disegnaBase(ctx);
    G.disegnaMondo(ctx, c => G.famiglio.disegna(c));
    G.disegnaVetro(ctx);
    disegnaInterfaccia(ctx, dtR);
  }
  G.passo = passo;           // gancio per il collaudo: avanza il tempo a mano
  G.avviaMouse = avviaMouse;
  requestAnimationFrame(ciclo);
})(window.GLIFI);
