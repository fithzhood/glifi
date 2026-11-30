'use strict';
// Le venti magie: lancio, aggiornamento e disegno, a strati (base, mondo, vetro).
(function (G) {
  const { rnd, clamp, lerp } = G;
  const dist = G.dist;

  const S = G.scena = {
    t: 0, scalaTempo: 1,
    evoc: { falo: null, nuvola: null, sfera: null, corde: null, foglie: null },
    strumenti: [],
    gelo: null, carta: null, temporale: null, nebbia: null, eco: null,
    segni: [], dardi: [], schegge: [], fulmini: [], proiettili: [], onde: [],
    lampo: { a: 0, col: '255,255,255' },
  };
  G.strumentoAttivo = s => S.strumenti.includes(s);
  G.scuoti = v => { S.scossa = Math.max(S.scossa || 0, v); };
  const mano = slot => { const m = G.mani.get(slot); return m && m.presente ? m : null; };
  const maniPresenti = () => [...G.mani.values()].filter(m => m.presente);
  const F = () => G.famiglio;
  const D = () => G.C.DURATE;
  function lampo(a, col) { if (a >= S.lampo.a) S.lampo = { a, col }; }

  // ---------- Lancio ----------
  G.lancia = function (id, m, info) {
    const f = MAGIE[id];
    if (!f) return;
    const nome = f(m) || id;
    const sn = SUONO_MAGIA[nome];
    if (sn) G.suona(sn[0], { tono: sn[1] || 1 });
    G.ultimaMagia = G.ora;
    if (G.annuncia) G.annuncia(nome);
    if (G.famiglio) G.famiglio.evento('magia', { id: nome });
  };

  // Un impatto contro il vetro: se è ghiacciato, si rompe (o si scioglie col fuoco)
  G.impatto = function (x, y, tipo) {
    const g = S.gelo;
    if (!g || g.stato === 'scioglie') return false;
    if (tipo === 'fuoco') { disgelo(); G.annuncia && G.annuncia('disgelo'); return true; }
    if (g.stato === 'ghiacciato' || g.p > 0.6) { frantuma(x, y); G.annuncia && G.annuncia('frantumi'); return true; }
    return false;
  };

  // suono al lancio: [nome, tono]
  const SUONO_MAGIA = {
    pallaDiFuoco: ['palla'], falo: ['fuoco'], cartaCheBrucia: ['fiammata'], ditaArdenti: ['fuoco2'],
    nuvolaDiNeve: ['neve'], glaciazione: ['gelo'], caleidoscopio: ['caleido'],
    saetta: ['saetta'], sferaDiPlasma: ['sfera'], temporale: ['tuono', 1.1], cordeElettriche: ['zap', 0.8],
    raffica: ['raffica'], foglie: ['foglie'], nebbia: ['caleido', 0.7], vortice: ['raffica', 0.75],
    eco: ['eco'], contromagia: ['contromagia'], clessidra: ['clessidra'],
    frantumi: ['frantumi'], tornadoDiFuoco: ['fiammata', 0.8],
  };

  const MAGIE = {
    // ===== FUOCO =====
    pallaDiFuoco(m) {
      const v = S.strumenti.find(s => s.tipo === 'vortice');
      if (v) { v.fuoco = true; G.esplosione('fuoco', v.x, v.y, 60, 100, 300, 0.8, 24); return 'tornadoDiFuoco'; }
      S.proiettili.push({ tipo: 'palla', x0: m.centro.x, y0: m.centro.y, x1: clamp(m.centro.x + m.vel.x * 0.15, 40, G.W - 40),
        y1: clamp(m.centro.y + m.vel.y * 0.15, 40, G.H - 40), t: 0, d: 0.42, r0: m.dim * 0.35, x: m.centro.x, y: m.centro.y, r: m.dim * 0.35 });
    },
    falo(m) {
      if (S.evoc.falo) { const f = S.evoc.falo; G.esplosione('fumo', f.x, f.y - 30, 26, 20, 90, 2.2, 30); S.evoc.falo = null; return; }
      S.evoc.falo = { x: clamp(m.centro.x, 90, G.W - 90), y: G.H - 44, acc: 0, ravviva: 0, t: 0 };
    },
    cartaCheBrucia() {
      if (S.carta) return;
      const BW = 200, BH = Math.max(40, Math.round(200 * G.H / G.W));
      const v = new Float32Array(BW * BH); let mn = Infinity, mx = -Infinity;
      const sx = rnd(0, 100), sy = rnd(0, 100);
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
        const e = Math.min(x / BW, 1 - x / BW, y / BH, 1 - y / BH) * 2;
        const n = G.rumoreFrattale(x * 0.05 + sx, y * 0.05 + sy);
        const val = e * 0.68 + n * 0.32; v[y * BW + x] = val; mn = Math.min(mn, val); mx = Math.max(mx, val);
      }
      for (let i = 0; i < v.length; i++) v[i] = (v[i] - mn) / (mx - mn);
      const tela = G.tela(BW, BH);
      const grana = new Uint8Array(BW * BH); for (let i = 0; i < grana.length; i++) grana[i] = Math.random() * 14;
      S.carta = { BW, BH, v, tela, grana, img: tela.getContext('2d').createImageData(BW, BH), t: 0, fase: 'brucia', p: -0.05 };
    },
    ditaArdenti(m) {
      const s = { tipo: 'dita', slot: m.slot, fine: G.ora + D().ditaArdenti, ultima: null, scia: [] };
      S.strumenti.push(s); m.strumento = s;
    },

    // ===== GELO =====
    dardiDiGhiaccio(m) {
      const fam = F();
      const preso = fam && fam.attivo && dist(fam.x, fam.y, m.centro.x, m.centro.y) < 320 && Math.random() < 1 / 3;
      for (let i = 0; i < 3; i++) {
        const a = rnd(0, 6.28), r = rnd(20, 90);
        S.proiettili.push({ tipo: 'dardo', x0: m.centro.x, y0: m.centro.y, x1: m.centro.x + Math.cos(a) * r, y1: m.centro.y + Math.sin(a) * r,
          t: -i * 0.09, d: 0.22, ang: rnd(-0.6, 0.6), alFamiglio: preso && i === 0, x: m.centro.x, y: m.centro.y });
      }
    },
    nuvolaDiNeve(m) {
      if (S.evoc.nuvola) { S.evoc.nuvola.via = true; return; }
      S.evoc.nuvola = { x: clamp(m.centro.x, 190, G.W - 190), y: G.H * 0.13, w: 320, acc: 0, alfa: 0, via: false, t: 0 };
    },
    glaciazione(m) {
      if (S.gelo && (S.gelo.stato === 'ghiacciato' || S.gelo.p > 0.6) && S.gelo.stato !== 'scioglie') { frantuma(m.centro.x, m.centro.y); return 'frantumi'; }
      S.gelo = { p: 0, stato: 'cresce', fusione: 0, buchi: [], bucoFalo: 0 };
    },
    caleidoscopio(m) {
      const s = { tipo: 'caleido', slot: m.slot, fine: G.ora + D().caleidoscopio, a0: m.angoloTot, rot: 0, alfa: 0 };
      S.strumenti = S.strumenti.filter(q => q.tipo !== 'caleido');
      S.strumenti.push(s); m.strumento = s;
    },

    // ===== FULMINE =====
    saetta(m) {
      const x = m.centro.x, y = m.centro.y, temp = !!S.temporale;
      const n = temp ? 9 : 6, R = temp ? 680 : 430;
      const fam = F();
      for (let i = 0; i < n; i++) {
        let a = rnd(0, 6.28), L = rnd(0.45, 1) * R, tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L;
        if (i === 0 && fam && fam.attivo && dist(fam.x, fam.y, x, y) < R) { tx = fam.x; ty = fam.y; fam.evento('saetta'); }
        S.fulmini.push({ x1: x, y1: y, x2: tx, y2: ty, vita: 0.4, max: 0.4, prossimo: 0, f: null, scala: temp ? 1.8 : 1, rami: temp ? 4 : 2 });
      }
      lampo(temp ? 0.75 : 0.28, '225,235,255'); G.scuoti(temp ? 0.5 : 0.3);
      for (let i = 0; i < 30; i++) G.emetti('scintilla', x, y, rnd(-500, 500), rnd(-500, 300), rnd(0.3, 0.7), 1.6, { col: '#fff1a0' });
      G.impatto(x, y, 'fulmine');
      if (temp) return 'saetta';
    },
    sferaDiPlasma(m) {
      if (S.evoc.sfera) { const s = S.evoc.sfera; G.esplosione('lampo', s.x, s.y, 30, 50, 300, 0.5, 10); S.evoc.sfera = null; return; }
      S.evoc.sfera = { x: clamp(m.centro.x, 110, G.W - 110), y: clamp(m.centro.y, 110, G.H - 110), r: 80, fil: [], prossimo: 0,
        angoli: Array.from({ length: 8 }, () => ({ a: rnd(0, 6.28), v: rnd(-0.8, 0.8) })), t: 0 };
    },
    temporale() {
      if (S.temporale) { S.temporale.t = 0; return; }
      S.temporale = { t: 0, durata: D().temporale, alfa: 0, prossimo: 1.3,
        gocce: Array.from({ length: 280 }, () => ({ x: rnd(-100, G.W), y: rnd(-G.H, G.H), v: rnd(900, 1400), l: rnd(14, 28) })) };
    },
    cordeElettriche() {
      if (S.evoc.corde) { S.evoc.corde.via = true; return; }
      const ys = []; for (let i = 0; i < 6; i++) ys.push(G.H * (0.3 + i * 0.08));
      S.evoc.corde = { x0: G.W * 0.15, x1: G.W * 0.9, ys, st: ys.map(() => ({ A: 0, t: 9, pos: 0.5 })), accordo: 0, alfa: 0, via: false, attesa: {} };
    },

    // ===== VENTO =====
    raffica(m) {
      const x = m.centro.x, y = m.centro.y, R = 540;
      for (const p of G.particelle) {
        const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
        if (d > R || d < 1) continue;
        const f = (1 - d / R) * 1000;
        p.vx += dx / d * f; p.vy += dy / d * f; p.posata = false;
        if (p.attaccata) p.attaccata = null;
      }
      const fo = S.evoc.foglie;
      if (fo) for (const b of fo.b) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1; if (d < R) { b.vx += dx / d * (1 - d / R) * 1300; b.vy += dy / d * (1 - d / R) * 1300; b.vr += rnd(-12, 12); } if (d < R) fo.disperse = Math.max(fo.disperse, 0.8); }
      const fa = S.evoc.falo;
      if (fa && dist(fa.x, fa.y, x, y) < R + 200) { fa.ravviva = 3; for (let i = 0; i < 50; i++) G.emetti('scintilla', fa.x + rnd(-30, 30), fa.y - 30, rnd(-300, 300), rnd(-700, -200), rnd(0.5, 1.2), 1.8); }
      if (S.nebbia) pulisciNebbia(x, y, 330);
      for (let i = 0; i < 70; i++) { const a = rnd(0, 6.28), v = rnd(300, 900); G.emetti('polvere', x + Math.cos(a) * 30, y + Math.sin(a) * 30, Math.cos(a) * v, Math.sin(a) * v, rnd(0.4, 0.9), rnd(1.5, 3)); }
      S.onde.push({ tipo: 'vento', x, y, t: 0, d: 0.7, R, ang: Array.from({ length: 30 }, () => rnd(0, 6.28)) });
      const fam = F(); if (fam) fam.evento('raffica', { x, y, R });
    },
    foglie(m) {
      if (S.evoc.foglie) { const fo = S.evoc.foglie; fo.via = true; fo.disperse = 99; for (const b of fo.b) { b.vx += rnd(-400, 400); b.vy += rnd(-500, 100); } return; }
      const COL = ['#c8742c', '#d9a441', '#8a9a3b', '#b5532a', '#a8661f'];
      const b = Array.from({ length: 38 }, () => ({ x: m.centro.x + rnd(-60, 60), y: m.centro.y + rnd(-60, 60), vx: rnd(-300, 300), vy: rnd(-400, 0),
        rot: rnd(0, 6.28), vr: rnd(-4, 4), col: COL[(Math.random() * COL.length) | 0], s: rnd(0.8, 1.3), fase: rnd(0, 6.28) }));
      S.evoc.foglie = { b, disperse: 0, eraAperta: {}, via: false, t: 0 };
    },
    nebbia() {
      if (S.nebbia) { S.nebbia.t = 0; return; }
      const mw = Math.ceil(G.W / 6), mh = Math.ceil(G.H / 6);
      S.nebbia = { t: 0, durata: D().nebbia, alfa: 0, mask: G.tela(mw, mh), tmp: G.tela(mw, mh), nuvole: texNuvole(mw, mh), prec: {}, off: 0 };
    },
    vortice(m) {
      S.strumenti = S.strumenti.filter(q => q.tipo !== 'vortice');
      const s = { tipo: 'vortice', slot: m.slot, fine: G.ora + D().vortice, R: 430, fuoco: false, pugnoVisto: false, ang: 0, x: m.centro.x, y: m.centro.y };
      S.strumenti.push(s); m.strumento = s;
    },

    // ===== ARCANO =====
    eco() {
      if (S.eco) { S.eco.t = 0; return; }
      const w = Math.ceil(G.W / 4), h = Math.ceil(G.H / 4);
      S.eco = { t: 0, durata: D().eco, alfa: 0, ring: Array.from({ length: 37 }, () => G.tela(w, h)), pieni: 0, idx: 0, acc: 0 };
    },
    famiglio(m) {
      const f = F();
      if (f.attivo) f.congeda(); else f.evoca(m.centro.x, m.centro.y);
    },
    contromagia(m) {
      G.particelle.length = 0;
      for (const k in S.evoc) S.evoc[k] = null;
      for (const mm of G.mani.values()) mm.strumento = null;
      S.strumenti = [];
      S.gelo = S.carta = S.temporale = S.nebbia = S.eco = null;
      S.segni = []; S.dardi = []; S.schegge = []; S.fulmini = []; S.proiettili = []; S.onde = [];
      S.onde.push({ tipo: 'anello', x: m.centro.x, y: m.centro.y, t: 0, d: 0.9 });
      const f = F(); if (f) f.evento('contromagia');
    },
    clessidra(m) {
      S.strumenti = S.strumenti.filter(q => q.tipo !== 'clessidra');
      const s = { tipo: 'clessidra', slot: m.slot, fine: G.ora + D().clessidra, a0: m.angoloTot };
      S.strumenti.push(s); m.strumento = s;
    },
  };
  G.MAGIE = MAGIE;

  // ---------- Supporto: gelo ----------
  let texGelo = null;
  function texturaGelo() {
    const w = Math.ceil(G.W / 2), h = Math.ceil(G.H / 2);
    if (texGelo && texGelo.width === w && texGelo.height === h) return texGelo;
    const c = G.tela(w, h), x = c.getContext('2d');
    const vg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.hypot(w, h) / 2);
    vg.addColorStop(0, 'rgba(200,235,255,0.22)'); vg.addColorStop(1, 'rgba(225,245,255,0.62)');
    x.fillStyle = vg; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,255,255,${rnd(0.05, 0.25)})`; x.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
    x.lineCap = 'round';
    function ramo(px, py, a, L, w0, prof) {
      if (prof <= 0 || L < 4) return;
      const qx = px + Math.cos(a) * L, qy = py + Math.sin(a) * L;
      x.strokeStyle = `rgba(255,255,255,${0.18 + w0 * 0.12})`; x.lineWidth = w0;
      x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke();
      const n = 2 + (Math.random() * 2 | 0);
      for (let k = 0; k < n; k++) {
        const t = rnd(0.3, 1), bx = px + (qx - px) * t, by = py + (qy - py) * t;
        ramo(bx, by, a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 1.1), L * rnd(0.3, 0.55), w0 * 0.65, prof - 1);
      }
      ramo(qx, qy, a + rnd(-0.25, 0.25), L * 0.7, w0 * 0.8, prof - 1);
    }
    const bordo = () => { const s = Math.random() * 4 | 0; return s === 0 ? [rnd(0, w), 0, Math.PI / 2] : s === 1 ? [rnd(0, w), h, -Math.PI / 2] : s === 2 ? [0, rnd(0, h), 0] : [w, rnd(0, h), Math.PI]; };
    for (let i = 0; i < 46; i++) { const [px, py, a] = bordo(); ramo(px, py, a + rnd(-0.6, 0.6), rnd(30, 90), 2.2, 5); }
    for (let i = 0; i < 26; i++) { const px = rnd(0, w), py = rnd(0, h), L = rnd(6, 18); for (let k = 0; k < 6; k++) ramo(px, py, k * Math.PI / 3, L, 1.2, 2); }
    texGelo = c; return c;
  }
  let maskGelo = null, tmpGelo = null;
  function disegnaGelo(ctx) {
    const g = S.gelo, tex = texturaGelo(), w = tex.width, h = tex.height;
    if (!maskGelo || maskGelo.width !== w || maskGelo.height !== h) { maskGelo = G.tela(w, h); tmpGelo = G.tela(w, h); }
    const t = tmpGelo.getContext('2d');
    t.globalCompositeOperation = 'source-over'; t.globalAlpha = 1;
    t.clearRect(0, 0, w, h); t.drawImage(tex, 0, 0);
    if (g.stato === 'cresce') {
      const mk = maskGelo.getContext('2d'); mk.clearRect(0, 0, w, h);
      const R = g.p * Math.hypot(w, h) * 0.64;
      for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
        const gr = mk.createRadialGradient(cx, cy, R * 0.7, cx, cy, Math.max(R, 1));
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        mk.fillStyle = gr; mk.fillRect(0, 0, w, h);
      }
      t.globalCompositeOperation = 'destination-in'; t.drawImage(maskGelo, 0, 0);
    }
    t.globalCompositeOperation = 'destination-out';
    const buchi = g.buchi.slice();
    if (S.evoc.falo && g.bucoFalo > 0) buchi.push({ x: S.evoc.falo.x, y: S.evoc.falo.y - 70, r: g.bucoFalo });
    for (const b of buchi) {
      const x = b.x / 2, y = b.y / 2, r = b.r / 2;
      const gr = t.createRadialGradient(x, y, r * 0.45, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      t.fillStyle = gr; t.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.save(); ctx.globalAlpha = 1 - g.fusione; ctx.drawImage(tmpGelo, 0, 0, G.W, G.H); ctx.restore();
  }
  function disgelo() { if (S.gelo) { S.gelo.stato = 'scioglie'; G.suona('disgelo'); const f = F(); if (f) f.evento('disgelo'); } }

  // Frantumazione: diagramma di Voronoi attorno all'impatto, schegge che cadono
  let istantanea = null;
  function frantuma(x, y, sorgente) {
    const W = G.W, H = G.H;
    const snap = G.tela(W, H); snap.getContext('2d').drawImage(sorgente || istantanea || G.canvas, 0, 0, W, H);
    G.scuoti(0.8);
    const primaSchegge = S.schegge.length;
    const semi = [];
    for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 190; semi.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }); }
    for (let i = 0; i < 18; i++) semi.push({ x: rnd(0, W), y: rnd(0, H) });
    for (let i = 0; i < semi.length; i++) {
      let poly = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }];
      const si = semi[i];
      for (let j = 0; j < semi.length && poly.length; j++) {
        if (j === i) continue;
        const sj = semi[j], mx = (si.x + sj.x) / 2, my = (si.y + sj.y) / 2, nx = sj.x - si.x, ny = sj.y - si.y;
        poly = taglia(poly, q => (q.x - mx) * nx + (q.y - my) * ny);
      }
      if (poly.length < 3) continue;
      let cx = 0, cy = 0; for (const q of poly) { cx += q.x; cy += q.y; } cx /= poly.length; cy /= poly.length;
      const d = Math.hypot(cx - x, cy - y) || 1;
      S.schegge.push({ pts: poly.map(q => ({ x: q.x - cx, y: q.y - cy })), cx, cy, x: cx, y: cy, snap,
        vx: (cx - x) / d * rnd(80, 420) * (1 + 200 / (d + 100)), vy: rnd(-280, 40), rot: 0, vr: rnd(-2.5, 2.5), ritardo: d / 2400 });
    }
    S.gelo = null;
    if (G.dopoFrantumi) G.dopoFrantumi(S.schegge.slice(primaSchegge));
    G.suona('frantumi'); G.suona('frantumi2', { tono: 0.85 });
    lampo(0.5, '220,245,255');
    G.esplosione('brina', x, y, 60, 100, 700, 0.8, 10);
    const f = F(); if (f) f.evento('frantumi');
  }
  function taglia(poly, lato) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], fa = lato(a), fb = lato(b);
      if (fa <= 0) out.push(a);
      if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
    }
    return out;
  }
  G.frantuma = frantuma;

  // ---------- Supporto: nebbia ----------
  function texNuvole(w, h) {
    const c = G.tela(w, h), x = c.getContext('2d');
    for (let i = 0; i < 60; i++) {
      const px = rnd(0, w), py = rnd(0, h), r = rnd(8, 30);
      const gr = x.createRadialGradient(px, py, 0, px, py, r);
      const chiaro = Math.random() < 0.5;
      gr.addColorStop(0, chiaro ? 'rgba(245,248,250,0.5)' : 'rgba(150,160,170,0.35)'); gr.addColorStop(1, 'rgba(200,200,200,0)');
      x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    return c;
  }
  function pulisciNebbia(x, y, r) {
    const n = S.nebbia; if (!n) return;
    const k = n.mask.getContext('2d'), s = n.mask.width / G.W;
    k.save(); k.globalCompositeOperation = 'destination-out';
    const gr = k.createRadialGradient(x * s, y * s, r * s * 0.4, x * s, y * s, r * s);
    gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = gr; k.fillRect(x * s - r * s, y * s - r * s, r * s * 2, r * s * 2);
    k.restore();
  }
  G.densitaNebbia = function (x, y) {
    const n = S.nebbia; if (!n) return 0;
    const s = n.mask.width / G.W;
    const px = clamp(Math.floor(x * s), 0, n.mask.width - 1), py = clamp(Math.floor(y * s), 0, n.mask.height - 1);
    return n.mask.getContext('2d').getImageData(px, py, 1, 1).data[3] / 255 * n.alfa;
  };

  // ---------- Crepe dei dardi ----------
  function crepe() {
    const out = [], n = 6 + (Math.random() * 4 | 0);
    for (let i = 0; i < n; i++) {
      let a = i / n * 6.28 + rnd(-0.3, 0.3), x = 0, y = 0; const L = rnd(40, 150), pts = [{ x, y }];
      let fatto = 0;
      while (fatto < L) { const s = rnd(8, 18); a += rnd(-0.35, 0.35); x += Math.cos(a) * s; y += Math.sin(a) * s; fatto += s; pts.push({ x, y }); }
      out.push(pts);
      if (Math.random() < 0.4) { const k = pts[(pts.length / 2) | 0]; out.push([{ x: k.x, y: k.y }, { x: k.x + Math.cos(a + 0.8) * 30, y: k.y + Math.sin(a + 0.8) * 30 }]); }
    }
    return out;
  }

  // ---------- Aggiornamento ----------
  G.aggiornaScena = function (dt, dtReale) {
    S.t += dt;
    const W = G.W, H = G.H;

    // strumenti (scadono in tempo reale)
    for (const s of S.strumenti.slice()) {
      const m = mano(s.slot);
      if (s.tipo === 'vortice') {
        if (m) { s.x = lerp(s.x, m.centro.x, Math.min(1, dtReale * 12)); s.y = lerp(s.y, m.centro.y, Math.min(1, dtReale * 12)); if (m.pugno) s.pugnoVisto = true; if (s.pugnoVisto && m.aperta) { rilasciaVortice(s); continue; } }
        if (G.ora > s.fine) { rilasciaVortice(s); continue; }
        s.ang += dt * 4;
        const R = s.R;
        for (let k = 0; k < 4; k++) { const a = rnd(0, 6.28), r = rnd(0.5, 1) * R; G.emetti('polvere', s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, -Math.sin(a) * 300, Math.cos(a) * 300, rnd(0.6, 1.2), rnd(1.5, 2.5)); }
        if (s.fuoco) for (let k = 0; k < 10; k++) { const r = rnd(0.1, 0.85) * R, a = s.ang + (k % 3) * 2.094 + r * 0.012; G.emetti('fuoco', s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, -Math.sin(a) * 260, Math.cos(a) * 260, rnd(0.4, 0.8), rnd(16, 28)); }
        continue;
      }
      if (G.ora > s.fine) { fineStrumento(s); continue; }
      if (s.tipo === 'dita') {
        if (m) {
          const a = s.ultima || { x: m.punta.x, y: m.punta.y }, b = m.punta, L = dist(a.x, a.y, b.x, b.y), n = Math.max(1, Math.ceil(L / 5));
          if (L < 400) for (let i = 0; i < n; i++) {
            const x = lerp(a.x, b.x, i / n), y = lerp(a.y, b.y, i / n);
            G.emetti('fiamma', x, y, rnd(-10, 10), rnd(-30, -5), rnd(1.6, 2.4), rnd(10, 16));
            if (S.gelo && S.gelo.buchi.length < 500 && i % 3 === 0) S.gelo.buchi.push({ x, y, r: 34 });
          }
          s.ultima = { x: b.x, y: b.y };
          s.scia.push({ x: b.x, y: b.y, t: G.ora }); while (s.scia.length > 120) s.scia.shift();
        } else s.ultima = null;
      } else if (s.tipo === 'caleido') {
        if (m) s.rot = lerp(s.rot, (m.angoloTot - s.a0) * 1.4, Math.min(1, dtReale * 8));
        s.alfa = Math.min(1, s.alfa + dtReale * 2, (s.fine - G.ora) / 0.6);
      } else if (s.tipo === 'clessidra') {
        if (m) {
          let v = clamp(1 + (m.angoloTot - s.a0) / (Math.PI / 2), 0, 2);
          if (v < 0.08) v = 0;
          s.valore = v;
        }
        if (s.valore !== undefined) S.scalaTempo += (s.valore - S.scalaTempo) * Math.min(1, dtReale * 6);
      }
    }
    if (!S.strumenti.some(s => s.tipo === 'clessidra')) S.scalaTempo += (1 - S.scalaTempo) * Math.min(1, dtReale * 1.5);

    // campi di forza sulle particelle
    const campi = [];
    for (const s of S.strumenti) if (s.tipo === 'vortice') campi.push(campoVortice(s));

    // neve attaccata alle mani
    for (const p of G.particelle) {
      if (p.tipo !== 'neve') continue;
      if (p.attaccata) {
        const m = mano(p.attaccata.slot);
        if (!m || m.velocita > 1100) { const v = m ? m.vel : { x: 0, y: 0 }; p.attaccata = null; p.vx = v.x * 0.5 + rnd(-80, 80); p.vy = v.y * 0.5 + rnd(-120, 0); p.vita = Math.min(p.vita, 6); continue; }
        p.x = m.p[p.attaccata.i].x + p.attaccata.dx; p.y = m.p[p.attaccata.i].y + p.attaccata.dy;
      } else if (!p.posata) {
        for (const m of maniPresenti()) {
          if (m.velocita > 700 || (m.neve || 0) > 160) continue;
          const sp = m.dim * 0.14;
          for (let i = 0; i < 21; i++) {
            const q = m.p[i];
            if (Math.abs(q.x - p.x) < sp && Math.abs(q.y - p.y) < sp) { p.attaccata = { slot: m.slot, i, dx: p.x - q.x, dy: p.y - q.y }; m.neve = (m.neve || 0) + 1; break; }
          }
          if (p.attaccata) break;
        }
      }
    }
    for (const m of G.mani.values()) m.neve = 0;
    for (const p of G.particelle) if (p.attaccata) { const m = G.mani.get(p.attaccata.slot); if (m) m.neve++; }

    G.aggiornaParticelle(dt, campi);

    // foglie: anche loro sentono il vortice
    aggiornaFoglie(dt, campi);

    // falò
    const fa = S.evoc.falo;
    if (fa) {
      fa.t += dt; fa.ravviva = Math.max(0, fa.ravviva - dt);
      const resta = D().falo - fa.t;
      if (resta <= 0) { G.esplosione('fumo', fa.x, fa.y - 30, 26, 20, 90, 2.2, 30); S.evoc.falo = null; }
      // negli ultimi secondi la fiamma cala
      fa.acc += dt * 55 * (fa.ravviva > 0 ? 3 : 1) * clamp(resta / 3, 0.15, 1);
      while (fa.acc >= 1) { fa.acc--; G.emetti('fuoco', fa.x + rnd(-28, 28), fa.y - rnd(0, 12), rnd(-20, 20), rnd(-130, -40), rnd(0.6, 1.1), rnd(18, 30)); }
      if (Math.random() < dt * (fa.ravviva > 0 ? 12 : 2)) G.emetti('scintilla', fa.x + rnd(-20, 20), fa.y - 40, rnd(-80, 80), rnd(-400, -150), rnd(0.6, 1.2), 1.5);
      if (Math.random() < dt * 4) G.emetti('fumo', fa.x + rnd(-15, 15), fa.y - 150, rnd(-10, 10), -30, 3, 22);
      if (Math.random() < dt * (fa.ravviva > 0 ? 3 : 1.1)) G.suona('fuoco2', { vol: 0.45, tono: 0.85 + Math.random() * 0.3 }); // scoppiettio
      for (let i = G.particelle.length - 1; i >= 0; i--) {
        const p = G.particelle[i];
        if (p.tipo === 'neve' && !p.attaccata && dist(p.x, p.y, fa.x, fa.y - 50) < 220) { G.particelle.splice(i, 1); if (Math.random() < 0.3) G.emetti('vapore', p.x, p.y, 0, -30, 1.2, 10); }
      }
    }

    // nuvola
    const nu = S.evoc.nuvola;
    if (nu) {
      nu.t += dt;
      if (nu.t > D().nuvolaDiNeve) nu.via = true;
      nu.alfa = nu.via ? nu.alfa - dt * 1.2 : Math.min(1, nu.alfa + dt * 1.5);
      if (nu.alfa <= 0 && nu.via) S.evoc.nuvola = null;
      else if (!nu.via) { nu.acc += dt * 30; while (nu.acc >= 1) { nu.acc--; G.emetti('neve', nu.x + rnd(-nu.w * 0.4, nu.w * 0.4), nu.y + 30, 0, 40, 40, rnd(1.8, 3.6)); } }
    }

    // sfera di plasma
    const sf = S.evoc.sfera;
    if (sf) {
      sf.t += dt; sf.prossimo -= dt;
      sf.alfa = clamp(Math.min(sf.t / 0.4, (D().sferaDiPlasma - sf.t) / 0.8), 0, 1);
      if (sf.t > D().sferaDiPlasma) S.evoc.sfera = null;
      for (const a of sf.angoli) a.a += a.v * dt;
      if (sf.prossimo <= 0) {
        sf.prossimo = 0.06; sf.fil = []; sf.tocchi = [];
        const attr = [];
        for (const m of maniPresenti()) for (const i of [8, 12, 4]) { const q = m.p[i]; if (dist(q.x, q.y, sf.x, sf.y) < sf.r + 220) attr.push(q); }
        const fam = F(); if (fam && fam.attivo) { const n = fam.naso(); if (dist(n.x, n.y, sf.x, sf.y) < sf.r + 200) attr.push(n); }
        for (const a of sf.angoli) for (const l of G.fulmine(sf.x, sf.y, sf.x + Math.cos(a.a) * sf.r * 0.95, sf.y + Math.sin(a.a) * sf.r * 0.95, { rami: 0, spostamento: 0.2 })) sf.fil.push(l);
        for (const q of attr) {
          const a = Math.atan2(q.y - sf.y, q.x - sf.x), ex = sf.x + Math.cos(a) * sf.r * 0.97, ey = sf.y + Math.sin(a) * sf.r * 0.97;
          for (let k = 0; k < 2; k++) for (const l of G.fulmine(sf.x, sf.y, ex, ey, { rami: 0, spostamento: 0.2 })) sf.fil.push(l);
          if (dist(q.x, q.y, sf.x, sf.y) < sf.r + 150) { for (const l of G.fulmine(ex, ey, q.x, q.y, { rami: 1, spostamento: 0.25 })) sf.fil.push(l); sf.tocchi.push(q); }
        }
      }
    }

    // corde
    const co = S.evoc.corde;
    if (co) {
      co.t = (co.t || 0) + dt;
      if (co.t > D().cordeElettriche) co.via = true;
      co.alfa = co.via ? co.alfa - dt * 2 : Math.min(1, co.alfa + dt * 2);
      if (co.via && co.alfa <= 0) S.evoc.corde = null;
      else {
        for (const s of co.st) s.t += dt;
        for (const m of maniPresenti()) {
          if (m.centro.x < co.x0) {
            const y0 = co.ys[0] - 40, y1 = co.ys[5] + 40;
            co.accordo = clamp(Math.floor((m.centro.y - y0) / (y1 - y0) * 4), 0, 3);
            continue;
          }
          const a = m.puntaPrec, b = m.punta;
          if (!a) continue;
          for (let i = 0; i < 6; i++) {
            const y = co.ys[i];
            if ((a.y - y) * (b.y - y) < 0) {
              const k = (y - a.y) / (b.y - a.y), x = a.x + (b.x - a.x) * k;
              const chiave = m.slot + i;
              if (x > co.x0 && x < co.x1 && !(co.attesa[chiave] > G.ora)) {
                co.attesa[chiave] = G.ora + 0.06;
                pizzicaCorda(i, Math.abs(b.y - a.y) / Math.max(dtReale, 0.008), (x - co.x0) / (co.x1 - co.x0));
              }
            }
          }
        }
      }
    }

    // temporale
    const te = S.temporale;
    if (te) {
      te.t += dt;
      te.alfa = Math.min(1, te.t / 1.2, (te.durata - te.t) / 1.5);
      if (te.t >= te.durata) S.temporale = null;
      else {
        for (const g of te.gocce) { g.y += g.v * dt; g.x += g.v * 0.22 * dt; if (g.y > H) { g.y = rnd(-200, -20); g.x = rnd(-200, W); } }
        te.prossimo -= dt;
        if (te.prossimo <= 0 && te.alfa > 0.5) {
          te.prossimo = rnd(2.2, 5);
          lampo(0.85, '225,235,255');
          G.suona('tuono', { tono: 0.8 + Math.random() * 0.4 }); G.scuoti(0.25);
          S.fulmini.push({ x1: rnd(0.1, 0.9) * W, y1: -10, x2: rnd(0.1, 0.9) * W, y2: rnd(0.4, 0.75) * H, vita: 0.3, max: 0.3, prossimo: 0, f: null, scala: 1.7, rami: 4 });
          const f = F(); if (f) f.evento('tuono');
        }
      }
    }

    // nebbia
    const ne = S.nebbia;
    if (ne) {
      ne.t += dt; ne.off += dt * 4;
      ne.alfa = Math.min(1, ne.t / 1.2, (ne.durata - ne.t) / 2);
      if (ne.t >= ne.durata) S.nebbia = null;
      else {
        const k = ne.mask.getContext('2d');
        k.globalCompositeOperation = 'source-over';
        k.fillStyle = `rgba(255,255,255,${(ne.t < 1.5 ? 1.4 : 0.16) * dt})`;
        k.fillRect(0, 0, ne.mask.width, ne.mask.height);
        for (const m of maniPresenti()) {
          const pr = ne.prec[m.slot] || { x: m.centro.x, y: m.centro.y };
          const L = dist(pr.x, pr.y, m.centro.x, m.centro.y), n = Math.max(1, Math.ceil(L / 25));
          if (L < 500) for (let i = 1; i <= n; i++) pulisciNebbia(lerp(pr.x, m.centro.x, i / n), lerp(pr.y, m.centro.y, i / n), m.dim * 0.85);
          ne.prec[m.slot] = { x: m.centro.x, y: m.centro.y };
        }
      }
    }

    // carta che brucia
    const ca = S.carta;
    if (ca) {
      ca.t += dt;
      if (ca.fase === 'brucia') { ca.p = -0.05 + 1.15 * ca.t / 3.2; if (ca.t >= 3.2) { ca.fase = 'cenere'; ca.t = 0; } }
      else if (ca.fase === 'cenere') { ca.p = 1.1; if (ca.t >= 0.8) { ca.fase = 'ricompone'; ca.t = 0; } }
      else { ca.p = 1.1 - 1.15 * ca.t / 1.8; if (ca.t >= 1.8) S.carta = null; }
      if (S.carta && ca.fase !== 'cenere') {
        for (let k = 0; k < 70; k++) {
          const x = (Math.random() * ca.BW) | 0, y = (Math.random() * ca.BH) | 0, d = ca.p - ca.v[y * ca.BW + x];
          if (d > 0 && d < 0.07) {
            const sx = (x + 0.5) * W / ca.BW, sy = (y + 0.5) * H / ca.BH;
            if (ca.fase === 'brucia') { G.emetti('scintilla', sx, sy, rnd(-60, 60), rnd(-220, -60), rnd(0.4, 0.9), 1.4); if (Math.random() < 0.3) G.emetti('cenere', sx, sy, rnd(-20, 20), rnd(-60, -10), rnd(1.5, 3), rnd(2, 4)); }
            else G.emetti('luce', sx, sy, rnd(-20, 20), rnd(-60, -10), rnd(0.4, 0.8), rnd(6, 12));
          }
        }
      }
    }

    // gelo
    const ge = S.gelo;
    if (ge) {
      if (ge.stato === 'ghiacciato') { ge.tGhiaccio = (ge.tGhiaccio || 0) + dt; if (ge.tGhiaccio > D().glaciazione) disgelo(); }
      if (ge.stato === 'cresce') { ge.p += dt / 2.2; if (ge.p >= 1) { ge.p = 1; ge.stato = 'ghiacciato'; const f = F(); if (f) f.evento('congelato'); } }
      else if (ge.stato === 'scioglie') {
        ge.fusione += dt / 2;
        for (let k = 0; k < 2; k++) G.emetti('goccia', rnd(0, W), rnd(0, H * 0.7), 0, rnd(20, 60), rnd(1, 2), rnd(1.5, 2.5));
        if (ge.fusione >= 1) S.gelo = null;
      }
      if (S.gelo && S.evoc.falo) ge.bucoFalo = Math.min(300, ge.bucoFalo + dt * 90);
    }

    // eco: registra la base
    const ec = S.eco;
    if (ec) {
      ec.t += dt;
      ec.alfa = Math.min(1, ec.t / 0.6, (ec.durata - ec.t) / 1);
      if (ec.t >= ec.durata) S.eco = null;
      else {
        ec.acc += dt;
        while (ec.acc >= 1 / 24) {
          ec.acc -= 1 / 24;
          ec.idx = (ec.idx + 1) % ec.ring.length;
          const c = ec.ring[ec.idx]; c.getContext('2d').drawImage(G.base, 0, 0, c.width, c.height);
          ec.pieni = Math.min(ec.ring.length, ec.pieni + 1);
        }
      }
    }

    // proiettili
    for (let i = S.proiettili.length - 1; i >= 0; i--) {
      const p = S.proiettili[i];
      p.t += dt;
      if (p.t < 0) continue;
      const k = Math.min(1, p.t / p.d);
      if (p.tipo === 'palla') {
        p.x = lerp(p.x0, p.x1, k); p.y = lerp(p.y0, p.y1, k); p.r = p.r0 * (1 + 2.2 * k);
        for (let j = 0; j < 6; j++) G.emetti('fuoco', p.x + rnd(-p.r, p.r) * 0.5, p.y + rnd(-p.r, p.r) * 0.5, rnd(-60, 60), rnd(-60, 60), rnd(0.25, 0.45), p.r * 0.7);
        if (k >= 1) { S.proiettili.splice(i, 1); esplodiFuoco(p.x, p.y, p.r); }
      } else if (p.tipo === 'dardo') {
        const fam = F();
        if (p.alFamiglio && fam && fam.attivo) { const n = fam.naso(); p.x1 = n.x; p.y1 = n.y; }
        p.x = lerp(p.x0, p.x1, k); p.y = lerp(p.y0, p.y1, k);
        if (k >= 1) {
          S.proiettili.splice(i, 1);
          if (p.alFamiglio && fam && fam.attivo) { fam.evento('dardo'); G.suona('dardo', { tono: 1.4, vol: 0.6 }); continue; }
          G.suona('dardo');
          if (G.impatto(p.x, p.y, 'ghiaccio')) continue;
          S.dardi.push({ x: p.x, y: p.y, ang: p.ang, crepe: crepe(), vita: D().dardiDiGhiaccio, max: D().dardiDiGhiaccio });
          G.esplosione('brina', p.x, p.y, 14, 60, 260, 0.5, 8);
        }
      }
    }

    // fulmini: si ridisegnano per tremolare
    for (let i = S.fulmini.length - 1; i >= 0; i--) {
      const f = S.fulmini[i];
      f.vita -= dt; f.prossimo -= dt;
      if (f.vita <= 0) { S.fulmini.splice(i, 1); continue; }
      if (!f.f || f.prossimo <= 0) { f.f = G.fulmine(f.x1, f.y1, f.x2, f.y2, { rami: f.rami }); f.prossimo = 0.07; }
    }

    for (let i = S.onde.length - 1; i >= 0; i--) { const o = S.onde[i]; o.t += dt; if (o.t >= o.d) S.onde.splice(i, 1); }
    for (let i = S.segni.length - 1; i >= 0; i--) { const s = S.segni[i]; s.vita -= dt; if (s.vita <= 0) S.segni.splice(i, 1); }
    for (let i = S.dardi.length - 1; i >= 0; i--) { const s = S.dardi[i]; s.vita -= dt; if (s.vita <= 0) S.dardi.splice(i, 1); }
    for (let i = S.schegge.length - 1; i >= 0; i--) {
      const s = S.schegge[i];
      if (s.ritardo > 0) { s.ritardo -= dt; continue; }
      s.vy += 1900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt;
      if (s.y > H + 400) S.schegge.splice(i, 1);
    }
    S.lampo.a = Math.max(0, S.lampo.a - dtReale * 3.5);
    S.scossa = Math.max(0, (S.scossa || 0) - dtReale * 2.5);

    // suoni continui
    G.suonoContinuo('pioggia', !!S.temporale, S.temporale ? S.temporale.alfa : 0);
    const vo = S.strumenti.find(s => s.tipo === 'vortice');
    G.suonoContinuo('vento', !!(S.nebbia || vo), vo ? 1.3 : S.nebbia ? S.nebbia.alfa * 0.8 : 0);
    if (S.evoc.sfera && S.evoc.sfera.tocchi && S.evoc.sfera.tocchi.length && Math.random() < dtReale * 5) G.suona('zap', { vol: 0.45, tono: 1.2 });
  };

  function fineStrumento(s) {
    S.strumenti = S.strumenti.filter(q => q !== s);
    const m = G.mani.get(s.slot); if (m && m.strumento === s) m.strumento = null;
  }
  function rilasciaVortice(s) {
    fineStrumento(s);
    for (const p of G.particelle) {
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1;
      if (d < s.R) { const f = (1 - d / s.R) * 1100 + 200; p.vx += dx / d * f; p.vy += dy / d * f; p.vita = Math.max(p.vita, 0.5); }
    }
    const fo = S.evoc.foglie;
    if (fo) { for (const b of fo.b) { const dx = b.x - s.x, dy = b.y - s.y, d = Math.hypot(dx, dy) || 1; if (d < s.R) { b.vx += dx / d * 1200; b.vy += dy / d * 1200; } } fo.disperse = 1.2; }
    G.esplosione(s.fuoco ? 'fuoco' : 'salvia', s.x, s.y, 50, 200, 700, 0.6, 14);
    const f = F(); if (f) f.evento('rilascio', { x: s.x, y: s.y, R: s.R });
  }
  function campoVortice(s) {
    return function (p, dt) {
      const dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy);
      if (d > s.R || d < 6) return;
      const f = 1 - d / s.R;
      p.vx += (dx / d * 1300 - dy / d * 1700) * f * dt;
      p.vy += (dy / d * 1300 + dx / d * 1700) * f * dt;
      p.vx *= 1 - Math.min(0.5, 1.4 * dt * f); p.vy *= 1 - Math.min(0.5, 1.4 * dt * f);
      p.posata = false; if (p.attaccata) p.attaccata = null;
      if (p.tipo === 'neve' || p.tipo === 'cenere') p.vita = Math.max(p.vita, 1);
    };
  }
  function esplodiFuoco(x, y, r) {
    G.impatto(x, y, 'fuoco');
    G.suona('esplosione'); G.scuoti(0.55);
    G.esplosione('fuoco', x, y, 110, 100, 520, 0.9, 26);
    for (let i = 0; i < 40; i++) G.emetti('scintilla', x, y, rnd(-700, 700), rnd(-700, 400), rnd(0.4, 1), 1.8);
    G.esplosione('fumo', x, y, 18, 30, 140, 2, 26);
    lampo(0.35, '255,160,60');
    S.segni.push({ x, y, r: r * 1.6 + 50, vita: D().bruciatura, max: D().bruciatura, rot: rnd(0, 6.28), forma: Array.from({ length: 14 }, () => rnd(0.7, 1.15)) });
    const f = F(); if (f) f.evento('fuoco', { x, y });
  }
  function pizzicaCorda(i, vel, pos) {
    const co = S.evoc.corde; if (!co) return;
    const s = co.st[i], A = clamp(vel * 0.012, 3, 16);
    s.A = A; s.t = 0; s.pos = pos;
    const fret = G.ACCORDI[co.accordo].tasti[i];
    const muta = fret === null;
    if (muta) s.A = 2;
    G.pizzica(G.CORDE_VUOTE[i] * Math.pow(2, (fret || 0) / 12), A / 16, muta);
    const x = lerp(co.x0, co.x1, pos);
    for (let k = 0; k < (muta ? 3 : 10); k++) G.emetti('scintilla', x, co.ys[i], rnd(-200, 200), rnd(-200, 200), rnd(0.2, 0.45), 1.3, { col: '#fff1a0' });
  }
  G.rilasciaVortice = rilasciaVortice;
  G.pizzicaCorda = (i, vel, pos = 0.5) => pizzicaCorda(i, vel, pos);

  function aggiornaFoglie(dt, campi) {
    const fo = S.evoc.foglie; if (!fo) return;
    fo.t += dt; fo.disperse = Math.max(0, fo.disperse - dt);
    if (!fo.via && fo.t > D().foglie) { fo.via = true; fo.disperse = 99; for (const b of fo.b) { b.vx += rnd(-300, 300); b.vy += rnd(-400, 100); } }
    if (fo.via && fo.t > 0) { fo.viaT = (fo.viaT || 0) + dt; if (fo.viaT > 1.6) { S.evoc.foglie = null; return; } }
    // il bersaglio è la punta dell'indice più vicina al centro dello stormo
    let cx = 0, cy = 0; for (const b of fo.b) { cx += b.x; cy += b.y; } cx /= fo.b.length; cy /= fo.b.length;
    let bers = null, best = Infinity;
    for (const m of maniPresenti()) {
      const d = dist(m.punta.x, m.punta.y, cx, cy); if (d < best) { best = d; bers = m; }
      if (m.aperta && !fo.eraAperta[m.slot] && fo.t > 0.5) { fo.disperse = 1.3; for (const b of fo.b) { const dx = b.x - m.centro.x, dy = b.y - m.centro.y, d2 = Math.hypot(dx, dy) || 1; b.vx += dx / d2 * 600; b.vy += dy / d2 * 600; } }
      fo.eraAperta[m.slot] = m.aperta;
    }
    const tx = bers ? bers.punta.x : G.W / 2 + Math.cos(S.t * 0.6) * G.W * 0.25, ty = bers ? bers.punta.y : G.H / 2 + Math.sin(S.t * 0.9) * G.H * 0.2;
    for (const b of fo.b) {
      if (!fo.disperse) {
        const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1;
        const vel = 380 * Math.min(1, d / 140);
        const dvx = dx / d * vel - dy / d * 140, dvy = dy / d * vel + dx / d * 140;
        b.vx += (dvx - b.vx) * Math.min(1, dt * 2.5); b.vy += (dvy - b.vy) * Math.min(1, dt * 2.5);
      } else { b.vy += 120 * dt; b.vx *= Math.pow(0.98, dt * 60); }
      b.vx += Math.sin(S.t * 3 + b.fase) * 60 * dt; b.vy += Math.cos(S.t * 2.3 + b.fase) * 60 * dt;
      for (const f of campi) f(b, dt);
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.vr += (Math.hypot(b.vx, b.vy) * 0.01 * Math.sign(b.vr || 1) - b.vr) * dt; b.rot += b.vr * dt;
    }
    for (let i = 0; i < fo.b.length; i++) for (let j = i + 1; j < fo.b.length; j++) {
      const a = fo.b[i], c = fo.b[j], dx = a.x - c.x, dy = a.y - c.y, d = Math.hypot(dx, dy);
      if (d < 16 && d > 0.1) { const f = (16 - d) * 8; a.vx += dx / d * f; a.vy += dy / d * f; c.vx -= dx / d * f; c.vy -= dy / d * f; }
    }
  }

  // ---------- Disegno: base (video + trasformazioni dell'immagine) ----------
  G.disegnaBase = function (ctx) {
    const W = G.W, H = G.H, base = G.base;
    const ca = S.strumenti.find(s => s.tipo === 'caleido');
    ctx.drawImage(base, 0, 0, W, H);
    if (ca && ca.alfa > 0) {
      const cx = W / 2, cy = H / 2, N = 8, w = 2 * Math.PI / N, R = Math.hypot(W, H);
      ctx.save(); ctx.globalAlpha = ca.alfa;
      ctx.fillStyle = '#0b1419'; ctx.fillRect(0, 0, W, H);
      ctx.translate(cx, cy);
      for (let i = 0; i < N; i++) {
        ctx.save(); ctx.rotate(i * w + S.t * 0.05);
        if (i % 2) ctx.scale(1, -1);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -w / 2 - 0.004, w / 2 + 0.004); ctx.closePath(); ctx.clip();
        ctx.rotate(-ca.rot);
        ctx.drawImage(base, -cx, -cy, W, H);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(200,240,255,0.25)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < N; i++) { const a = i * w + S.t * 0.05 + w / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
      ctx.fillStyle = 'rgba(168,230,255,0.08)'; ctx.fillRect(-cx, -cy, W, H);
      ctx.restore();
    }
    const ec = S.eco;
    if (ec && ec.pieni > 12) {
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      const L = ec.ring.length;
      [[12, 0.42], [24, 0.3], [36, 0.2]].forEach(([k, a]) => {
        if (ec.pieni <= k) return;
        ctx.globalAlpha = a * ec.alfa;
        ctx.drawImage(ec.ring[(ec.idx - k + L * 2) % L], 0, 0, W, H);
      });
      ctx.restore();
    }
    const ca2 = S.carta;
    if (ca2) {
      const d = ca2.img.data, v = ca2.v, p = ca2.p, rin = ca2.fase === 'ricompone';
      for (let i = 0; i < v.length; i++) {
        const k = p - v[i], o = i * 4;
        if (k > 0.07) { const g = 20 + ca2.grana[i]; d[o] = g + 6; d[o + 1] = g; d[o + 2] = g - 4; d[o + 3] = 255; }
        else if (k > 0) {
          const t = k / 0.07;
          if (rin) { d[o] = 255; d[o + 1] = lerp(246, 194, t); d[o + 2] = lerp(210, 126, t); }
          else { d[o] = lerp(255, 190, t); d[o + 1] = lerp(225, 55, t); d[o + 2] = lerp(130, 10, t); }
          d[o + 3] = 255;
        } else if (k > -0.05) { d[o] = 60; d[o + 1] = 35; d[o + 2] = 15; d[o + 3] = (1 + k / 0.05) * 170; }
        else d[o + 3] = 0;
      }
      ca2.tela.getContext('2d').putImageData(ca2.img, 0, 0);
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(ca2.tela, 0, 0, W, H); ctx.restore();
    }
    const te = S.temporale;
    if (te) { ctx.fillStyle = `rgba(8,12,28,${0.55 * te.alfa})`; ctx.fillRect(0, 0, W, H); }
  };

  // ---------- Disegno: mondo (ciò che sta davanti all'immagine) ----------
  let nuvolaSprite = null;
  function spriteNuvola() {
    if (nuvolaSprite) return nuvolaSprite;
    const c = G.tela(380, 170), x = c.getContext('2d');
    for (let i = 0; i < 14; i++) {
      const px = rnd(70, 310), py = rnd(60, 110), r = rnd(38, 64);
      const g = x.createRadialGradient(px, py - r * 0.3, 0, px, py, r);
      g.addColorStop(0, 'rgba(250,252,255,0.95)'); g.addColorStop(0.7, 'rgba(205,215,228,0.8)'); g.addColorStop(1, 'rgba(180,190,205,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 6.283); x.fill();
    }
    nuvolaSprite = c; return c;
  }

  G.disegnaMondo = function (ctx, disegnaFamiglio) {
    const SP = G.sprites();
    // falò: bagliore e legna
    const fa = S.evoc.falo;
    if (fa) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const r = 240 * (1 + 0.06 * Math.sin(S.t * 13) + 0.04 * Math.sin(S.t * 7.3)) * (fa.ravviva > 0 ? 1.3 : 1);
      ctx.globalAlpha = 0.33; ctx.drawImage(SP.fuocoA, fa.x - r, fa.y - 40 - r, r * 2, r * 2);
      ctx.restore();
      ctx.save(); ctx.translate(fa.x, fa.y);
      for (const [a, dx] of [[0.32, -6], [-0.32, 6], [0.05, 0]]) {
        ctx.save(); ctx.translate(dx, 8); ctx.rotate(a);
        ctx.fillStyle = '#3b2416'; ctx.strokeStyle = '#1d120a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-52, -8, 104, 16, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,120,40,0.55)'; ctx.fillRect(-30, -8, 60, 3);
        ctx.restore();
      }
      ctx.restore();
    }
    // nuvola
    const nu = S.evoc.nuvola;
    if (nu) { ctx.save(); ctx.globalAlpha = nu.alfa; const sp = spriteNuvola(); ctx.drawImage(sp, nu.x - sp.width / 2, nu.y - sp.height / 2 + Math.sin(nu.t * 0.8) * 4); ctx.restore(); }
    // sfera di plasma
    const sf = S.evoc.sfera;
    if (sf) {
      ctx.save(); ctx.globalAlpha = sf.alfa ?? 1;
      const g = ctx.createRadialGradient(sf.x, sf.y, sf.r * 0.1, sf.x, sf.y, sf.r);
      g.addColorStop(0, 'rgba(60,30,90,0.55)'); g.addColorStop(0.8, 'rgba(70,60,140,0.35)'); g.addColorStop(1, 'rgba(150,190,255,0.45)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sf.x, sf.y, sf.r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(200,225,255,0.55)'; ctx.lineWidth = 2; ctx.stroke();
      G.disegnaFulmine(ctx, sf.fil, 0.9, 0.5, '#b99cff');
      ctx.globalCompositeOperation = 'lighter';
      const cr = 30 + 4 * Math.sin(S.t * 20); ctx.drawImage(SP.lampo, sf.x - cr, sf.y - cr, cr * 2, cr * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sf.x, sf.y, sf.r * 0.82, -2.6, -1.9); ctx.stroke();
      ctx.restore();
    }
    // corde
    const co = S.evoc.corde;
    if (co) {
      ctx.save(); ctx.globalAlpha = co.alfa;
      // manico con gli accordi
      const y0 = co.ys[0] - 40, y1 = co.ys[5] + 40, hA = (y1 - y0) / 4;
      ctx.fillStyle = 'rgba(20,17,14,0.55)'; ctx.fillRect(co.x0 - 120, y0, 110, y1 - y0);
      ctx.font = '600 24px "Palatino Linotype", Palatino, "Book Antiqua", serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      G.ACCORDI.forEach((a, i) => {
        const sel = i === co.accordo;
        ctx.fillStyle = sel ? '#fff1a0' : 'rgba(255,241,160,0.4)';
        ctx.fillText(a.nome, co.x0 - 65, y0 + hA * (i + 0.5));
        if (sel) { ctx.strokeStyle = '#fff1a0'; ctx.lineWidth = 2; ctx.strokeRect(co.x0 - 116, y0 + hA * i + 4, 102, hA - 8); }
      });
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      co.ys.forEach((y, i) => {
        const s = co.st[i], A = s.A * Math.exp(-2.4 * s.t), en = Math.min(1, A / 10);
        const pts = [];
        for (let k = 0; k <= 48; k++) {
          const u = k / 48, inv = u < s.pos ? u / s.pos : (1 - u) / (1 - s.pos);
          pts.push([lerp(co.x0, co.x1, u), y + A * Math.min(1, inv) * Math.sin(2 * Math.PI * 15 * s.t + k * 0.05)]);
        }
        for (const [lw, al, col] of [[7, 0.12 + 0.3 * en, '#8fd3ff'], [1.4 + (5 - i) * 0.35, 0.9, '#fff1a0']]) {
          ctx.strokeStyle = col; ctx.globalAlpha = al * co.alfa; ctx.lineWidth = lw;
          ctx.beginPath(); pts.forEach(([x, yy], k) => k ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy)); ctx.stroke();
        }
        if (A > 5 && Math.random() < 0.3) G.emetti('scintilla', lerp(co.x0, co.x1, rnd(0.2, 0.8)), y, rnd(-120, 120), rnd(-160, 160), 0.25, 1.2, { col: '#8fd3ff' });
      });
      ctx.globalAlpha = co.alfa; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#e3c27e';
      co.ys.forEach(y => { ctx.beginPath(); ctx.arc(co.x0, y, 4, 0, 6.283); ctx.arc(co.x1, y, 4, 0, 6.283); ctx.fill(); });
      ctx.restore();
    }

    G.disegnaParticelle(ctx);

    // foglie
    const fo = S.evoc.foglie;
    if (fo) {
      ctx.save();
      ctx.globalAlpha = fo.via ? Math.max(0, 1 - (fo.viaT || 0) / 1.6) : 0.95;
      for (const b of fo.b) {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.scale(b.s, b.s * (0.55 + 0.45 * Math.abs(Math.sin(b.rot * 1.7 + b.fase))));
        ctx.fillStyle = b.col; ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.2, 0, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(60,30,10,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // proiettili
    for (const p of S.proiettili) {
      if (p.t < 0) continue;
      if (p.tipo === 'palla') {
        G.disegnaPallaDiFuoco(ctx, p.x, p.y, p.r, 1);
      } else if (p.tipo === 'dardo') {
        const k = Math.min(1, p.t / p.d), s = 0.5 + k * 0.9;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.scale(s, s); disegnaScheggia(ctx); ctx.restore();
      }
    }
    for (const f of S.fulmini) if (f.f) G.disegnaFulmine(ctx, f.f, f.vita / f.max, f.scala);

    // onde
    for (const o of S.onde) {
      const k = o.t / o.d;
      ctx.save();
      if (o.tipo === 'vento') {
        ctx.strokeStyle = '#b8e8c4'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.globalAlpha = (1 - k) * 0.7;
        for (const a of o.ang) {
          const r1 = o.R * (0.15 + k * 0.85), r0 = Math.max(0, r1 - 90);
          ctx.beginPath(); ctx.moveTo(o.x + Math.cos(a) * r0, o.y + Math.sin(a) * r0);
          ctx.quadraticCurveTo(o.x + Math.cos(a + 0.12) * (r0 + r1) / 2, o.y + Math.sin(a + 0.12) * (r0 + r1) / 2, o.x + Math.cos(a + 0.05) * r1, o.y + Math.sin(a + 0.05) * r1);
          ctx.stroke();
        }
      } else if (o.tipo === 'anello') {
        const R = k * Math.hypot(G.W, G.H);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#e3c27e'; ctx.globalAlpha = (1 - k) * 0.9; ctx.lineWidth = 14 * (1 - k) + 2;
        ctx.beginPath(); ctx.arc(o.x, o.y, R, 0, 6.283); ctx.stroke();
        ctx.lineWidth = 2; ctx.globalAlpha = (1 - k) * 0.5; ctx.beginPath(); ctx.arc(o.x, o.y, R * 0.8, 0, 6.283); ctx.stroke();
      }
      ctx.restore();
    }

    // vortice
    for (const s of S.strumenti) {
      if (s.tipo === 'vortice') {
        ctx.save(); ctx.lineCap = 'round';
        ctx.globalCompositeOperation = 'lighter';
        for (let b = 0; b < 3; b++) {
          ctx.strokeStyle = s.fuoco ? '#ff8a2b' : '#b8e8c4'; ctx.globalAlpha = 0.45; ctx.lineWidth = 3;
          ctx.beginPath();
          for (let k = 0; k <= 40; k++) { const r = s.R * (0.06 + 0.8 * k / 40), a = s.ang + b * 2.094 + r * 0.012; const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke();
        }
        ctx.restore();
      } else if (s.tipo === 'clessidra') {
        const m = mano(s.slot); if (!m) continue;
        const r = m.dim * 1.4, v = S.scalaTempo;
        ctx.save();
        ctx.strokeStyle = 'rgba(227,194,126,0.25)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(m.centro.x, m.centro.y, r, 0, 6.283); ctx.stroke();
        ctx.strokeStyle = '#e3c27e'; ctx.beginPath(); ctx.arc(m.centro.x, m.centro.y, r, -Math.PI / 2, -Math.PI / 2 + v / 2 * 6.283); ctx.stroke();
        ctx.fillStyle = '#e3c27e'; ctx.font = '600 22px "Palatino Linotype", Palatino, serif'; ctx.textAlign = 'center';
        ctx.fillText('×' + v.toFixed(1).replace('.', ','), m.centro.x, m.centro.y - r - 14);
        ctx.restore();
      } else if (s.tipo === 'dita') {
        const m = mano(s.slot); if (!m) continue;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8;
        ctx.drawImage(SP.fuocoG, m.punta.x - 22, m.punta.y - 22, 44, 44); ctx.restore();
      }
    }

    if (disegnaFamiglio) disegnaFamiglio(ctx);

    // pioggia
    const te = S.temporale;
    if (te) {
      ctx.save(); ctx.strokeStyle = 'rgba(175,195,235,0.38)'; ctx.globalAlpha = te.alfa; ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const g of te.gocce) { ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - g.l * 0.22, g.y - g.l); }
      ctx.stroke(); ctx.restore();
    }
  };

  function disegnaScheggia(ctx) {
    const g = ctx.createLinearGradient(-6, -16, 6, 10);
    g.addColorStop(0, '#f2fbff'); g.addColorStop(1, '#7cc7ee');
    ctx.fillStyle = g; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, 0); ctx.lineTo(0, 11); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 11); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
  }

  // ---------- Disegno: vetro (sopra a tutto il mondo) ----------
  G.disegnaVetro = function (ctx) {
    const W = G.W, H = G.H;
    if (S.segni.length) {
      for (const s of S.segni) {
        const a = Math.min(1, s.vita / 2) * 0.75;
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.globalAlpha = a;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.r);
        g.addColorStop(0, 'rgba(20,10,5,0.95)'); g.addColorStop(0.5, 'rgba(45,25,12,0.7)'); g.addColorStop(0.85, 'rgba(90,50,20,0.25)'); g.addColorStop(1, 'rgba(90,50,20,0)');
        ctx.fillStyle = g; ctx.beginPath();
        s.forma.forEach((k, i) => { const a2 = i / s.forma.length * 6.283, r = s.r * k; i ? ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r) : ctx.moveTo(Math.cos(a2) * r, Math.sin(a2) * r); });
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    for (const d of S.dardi) {
      const a = Math.min(1, d.vita / 1.5);
      ctx.save(); ctx.translate(d.x, d.y); ctx.globalAlpha = a; ctx.lineCap = 'round';
      for (const [col, lw, off] of [['rgba(0,25,45,0.35)', 1.4, 1], ['rgba(255,255,255,0.65)', 1.1, 0]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        for (const c of d.crepe) { ctx.beginPath(); c.forEach((q, i) => i ? ctx.lineTo(q.x + off, q.y + off) : ctx.moveTo(q.x + off, q.y + off)); ctx.stroke(); }
      }
      ctx.rotate(d.ang); ctx.scale(1.4, 1.4); disegnaScheggia(ctx);
      ctx.restore();
    }
    if (S.gelo) disegnaGelo(ctx);
    const ne = S.nebbia;
    if (ne) {
      const t = ne.tmp.getContext('2d'), w = ne.tmp.width, h = ne.tmp.height;
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, w, h);
      t.fillStyle = 'rgba(205,212,218,0.86)'; t.fillRect(0, 0, w, h);
      const o = ne.off % w;
      t.drawImage(ne.nuvole, -o, 0); t.drawImage(ne.nuvole, w - o, 0);
      t.globalCompositeOperation = 'destination-in'; t.drawImage(ne.mask, 0, 0);
      ctx.save(); ctx.globalAlpha = ne.alfa; ctx.imageSmoothingEnabled = true; ctx.drawImage(ne.tmp, 0, 0, W, H); ctx.restore();
    }
    // istantanea per la frantumazione: il vetro com'è adesso
    if (S.gelo) {
      if (!istantanea || istantanea.width !== G.canvas.width || istantanea.height !== G.canvas.height) istantanea = G.tela(G.canvas.width, G.canvas.height);
      const k = istantanea.getContext('2d'); k.clearRect(0, 0, istantanea.width, istantanea.height); k.drawImage(G.canvas, 0, 0);
    }
    if (S.lampo.a > 0.01) { ctx.save(); ctx.fillStyle = `rgba(${S.lampo.col},${S.lampo.a})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    for (const s of S.schegge) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
      ctx.beginPath(); s.pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
      ctx.save(); ctx.clip(); ctx.drawImage(s.snap, -s.cx, -s.cy, W, H); ctx.restore();
      ctx.strokeStyle = 'rgba(225,245,255,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    }
  };
})(window.GLIFI);
