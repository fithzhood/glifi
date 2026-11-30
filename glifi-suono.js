'use strict';
// Suono: spento di serie. Effetti da Ninja Adventure (Pixel-Boy & AAA) e Kenney, entrambi CC0;
// le corde sono sintetizzate (Karplus-Strong, corda pizzicata).
(function (G) {
  const CHIAVE = 'glifi-audio';
  let ctx = null, master = null;
  const cache = new Map();

  // nome → volume di base
  const SUONI = {
    glifo: 0.5, fumo: 0.35, settore: 0.35, armata: 0.25,
    palla: 0.6, esplosione: 0.7, fuoco: 0.35, fuoco2: 0.3, fiammata: 0.55,
    dardo: 0.5, neve: 0.45, gelo: 0.5, frantumi: 0.8, frantumi2: 0.6, disgelo: 0.5, caleido: 0.45,
    saetta: 0.7, zap: 0.35, sfera: 0.35, tuono: 0.9, pioggia: 0.35,
    raffica: 0.6, foglie: 0.45, vento: 0.35, eco: 0.4,
    spirito: 0.5, congedo: 0.45, contromagia: 0.55, clessidra: 0.5,
    salto: 0.3, rimbalzo: 0.35, tonfo: 0.4, contento: 0.3,
  };
  const buffer = {};
  let caricamento = null;

  G.audioAcceso = () => localStorage.getItem(CHIAVE) === 'on';
  G.impostaAudio = function (on) {
    localStorage.setItem(CHIAVE, on ? 'on' : 'off');
    if (on) prepara(); else fermaContinui();
  };
  function prepara() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.6;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (!caricamento) caricamento = Promise.all(Object.keys(SUONI).map(async n => {
      try {
        const r = await fetch('suoni/' + n + '.ogg');
        buffer[n] = await ctx.decodeAudioData(await r.arrayBuffer());
      } catch (e) { /* un suono che manca resta muto, il gioco va avanti */ }
    }));
  }
  // se l'audio era già acceso, i suoni si caricano al primo gesto (i browser lo chiedono)
  window.addEventListener('pointerdown', () => { if (G.audioAcceso()) prepara(); }, { once: true });
  window.addEventListener('keydown', () => { if (G.audioAcceso()) prepara(); }, { once: true });
  G.prepareAudio = () => { if (G.audioAcceso()) prepara(); };

  const ultimo = {};
  G.suona = function (nome, opz = {}) {
    if (!G.audioAcceso() || !ctx || !buffer[nome]) return;
    // lo stesso suono non si accavalla più di una volta ogni 50 ms
    const ora = ctx.currentTime;
    if (ultimo[nome] && ora - ultimo[nome] < 0.05) return;
    ultimo[nome] = ora;
    const src = ctx.createBufferSource();
    src.buffer = buffer[nome];
    src.playbackRate.value = (opz.tono || 1) * (1 + (Math.random() - 0.5) * 0.08);
    const g = ctx.createGain(); g.gain.value = (SUONI[nome] ?? 0.5) * (opz.vol ?? 1);
    src.connect(g); g.connect(master);
    src.start();
  };

  // Suoni continui (pioggia, vento): partono e si spengono con una dissolvenza
  const continui = {};
  G.suonoContinuo = function (nome, attivo, vol = 1) {
    const c = continui[nome];
    if (attivo && G.audioAcceso() && ctx && buffer[nome]) {
      if (!c) {
        const src = ctx.createBufferSource(); src.buffer = buffer[nome]; src.loop = true;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(g); g.connect(master); src.start();
        continui[nome] = { src, g };
      }
      continui[nome].g.gain.setTargetAtTime((SUONI[nome] ?? 0.4) * vol, ctx.currentTime, 0.3);
    } else if (c) {
      c.g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      c.src.stop(ctx.currentTime + 1.2);
      delete continui[nome];
    }
  };
  function fermaContinui() { for (const n in continui) G.suonoContinuo(n, false); }

  function corda(freq, smorzata) {
    const k = freq.toFixed(2) + (smorzata ? 'm' : '');
    if (cache.has(k)) return cache.get(k);
    const sr = ctx.sampleRate, durata = smorzata ? 0.25 : 3;
    const buf = ctx.createBuffer(1, Math.floor(sr * durata), sr);
    const d = buf.getChannelData(0);
    const n = Math.max(2, Math.round(sr / freq));
    const linea = new Float32Array(n);
    for (let i = 0; i < n; i++) linea[i] = Math.random() * 2 - 1;
    const perdita = smorzata ? 0.9 : 0.996;
    let i = 0;
    for (let s = 0; s < d.length; s++) {
      const j = (i + 1) % n;
      const v = (linea[i] + linea[j]) * 0.5 * perdita;
      d[s] = linea[i];
      linea[i] = v;
      i = j;
    }
    cache.set(k, buf);
    return buf;
  }

  G.pizzica = function (freq, forza = 1, smorzata = false) {
    if (!G.audioAcceso()) return;
    prepara();
    const src = ctx.createBufferSource();
    src.buffer = corda(freq, smorzata);
    const g = ctx.createGain(); g.gain.value = Math.min(1, 0.25 + forza * 0.6) * 0.5;
    src.connect(g); g.connect(master);
    src.start();
  };
})(window.GLIFI);
