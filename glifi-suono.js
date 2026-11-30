'use strict';
// Suono: spento di serie. Per ora suonano solo le corde (sintesi Karplus-Strong, corda pizzicata).
(function (G) {
  const CHIAVE = 'glifi-audio';
  let ctx = null, master = null;
  const cache = new Map();

  G.audioAcceso = () => localStorage.getItem(CHIAVE) === 'on';
  G.impostaAudio = function (on) {
    localStorage.setItem(CHIAVE, on ? 'on' : 'off');
    if (on) prepara();
  };
  function prepara() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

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
