'use strict';
// Seconda ondata di magie: carica alla punta per i proiettili, Cristallo (stella) e Carta (quadrato),
// e ritocchi d'atmosfera (luce del falò, gocce sul vetro col temporale).
// Si aggancia al motore di glifi-magie.js avvolgendone aggiornamento e disegno.
(function (G) {
  const { rnd, clamp, lerp } = G;
  const S = G.scena, M = G.MAGIE, D = () => G.C.DURATE;
  const F = () => G.famiglio;
  const mano = slot => { const m = G.mani.get(slot); return m && m.presente ? m : null; };
  const X = S.extra = { cariche: [], crepe: [], prisma: null, gru: null, specchio: null, carta: null, rompi: null, aerei: [], goccioline: [] };

  // ================= Carica alla punta =================
  // Il proiettile prende forma sulla punta e la segue; dopo CARICA_PROIETTILE secondi parte.
  function carica(tipo, m, rilascia) {
    X.cariche.push({ tipo, slot: m.slot, t: 0, x: m.punta.x, y: m.punta.y, rilascia, fase: rnd(0, 6.28) });
  }
  function finta(c) { // una "mano" ferma dove sta la carica, per riusare i lanci di glifi-magie.js
    const m = mano(c.slot);
    return { slot: c.slot, centro: { x: c.x, y: c.y }, punta: { x: c.x, y: c.y }, vel: m ? m.vel : { x: 0, y: 0 }, dim: 100, angoloTot: 0 };
  }
  const lanciaPalla = M.pallaDiFuoco, lanciaDardi = M.dardiDiGhiaccio, lanciaSaetta = M.saetta;
  M.pallaDiFuoco = function (m) {
    if (S.strumenti.some(s => s.tipo === 'vortice')) return lanciaPalla(m); // tornado di fuoco: subito
    carica('palla', m, c => { G.suona('raffica', { tono: 1.4, vol: 0.7 }); lanciaPalla(finta(c)); });
  };
  M.dardiDiGhiaccio = function (m) { carica('dardi', m, c => { G.suona('raffica', { tono: 1.8, vol: 0.5 }); lanciaDardi(finta(c)); }); };
  M.saetta = function (m) { carica('saetta', m, c => { lanciaSaetta(finta(c)); G.suona('saetta'); }); };

  G.disegnaPallaDiFuoco = function (ctx, x, y, r, alfa) {
    const SP = G.sprites(), t = S.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alfa;
    // alone
    ctx.globalAlpha = alfa * 0.45; ctx.drawImage(SP.fuocoA, x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
    // lingue di fiamma che girano attorno al nucleo
    ctx.globalAlpha = alfa * 0.9;
    for (let i = 0; i < 9; i++) {
      const a = t * 5 + i * 0.698, l = r * (1.1 + 0.35 * Math.sin(t * 13 + i * 2.1)), w = r * 0.55;
      const px = x + Math.cos(a) * r * 0.45, py = y + Math.sin(a) * r * 0.45;
      ctx.save(); ctx.translate(px, py); ctx.rotate(a + Math.PI / 2);
      const g = ctx.createLinearGradient(0, 0, 0, -l);
      g.addColorStop(0, 'rgba(255,170,60,0.9)'); g.addColorStop(1, 'rgba(200,40,10,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.quadraticCurveTo(0, -l * 1.2, w / 2, 0); ctx.fill();
      ctx.restore();
    }
    // nucleo quasi bianco
    ctx.globalAlpha = alfa;
    ctx.drawImage(SP.fuocoG, x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5);
    ctx.drawImage(SP.fuocoG, x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4);
    ctx.restore();
  };
  function aggiornaCariche(dt, dtR) {
    for (let i = X.cariche.length - 1; i >= 0; i--) {
      const c = X.cariche[i];
      const m = mano(c.slot);
      if (m) { c.x = lerp(c.x, m.punta.x, Math.min(1, dtR * 18)); c.y = lerp(c.y, m.punta.y, Math.min(1, dtR * 18)); }
      c.t += dtR;
      const k = Math.min(1, c.t / G.C.CARICA_PROIETTILE);
      if (c.tipo === 'palla') {
        // scintille risucchiate verso il nucleo
        for (let j = 0; j < 4; j++) { const a = rnd(0, 6.28), d = rnd(40, 90); G.emetti('fuoco', c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, -Math.cos(a) * d * 3, -Math.sin(a) * d * 3, 0.3, 8 + k * 10); }
      } else if (c.tipo === 'saetta') {
        if (Math.random() < 0.6) { const a = rnd(0, 6.28); S.fulmini.push({ x1: c.x, y1: c.y, x2: c.x + Math.cos(a) * (30 + k * 50), y2: c.y + Math.sin(a) * (30 + k * 50), vita: 0.08, max: 0.08, prossimo: 0, f: null, scala: 0.5, rami: 0 }); }
      } else if (c.tipo === 'sasso' || c.tipo === 'aereo') { /* disegno soltanto */ }
      if (c.t >= G.C.CARICA_PROIETTILE) { X.cariche.splice(i, 1); c.rilascia(c); }
    }
  }
  function disegnaCariche(ctx) {
    const SP = G.sprites();
    for (const c of X.cariche) {
      const k = Math.min(1, c.t / G.C.CARICA_PROIETTILE), pulsa = 1 + 0.08 * Math.sin(S.t * 30);
      if (c.tipo === 'palla') {
        // luce calda sulla scena attorno alla punta
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 * k;
        const L = 260 * k + 60; ctx.drawImage(SP.fuocoA, c.x - L, c.y - L, L * 2, L * 2); ctx.restore();
        G.disegnaPallaDiFuoco(ctx, c.x, c.y, (12 + 36 * k) * pulsa, 0.5 + 0.5 * k);
      } else if (c.tipo === 'dardi') {
        ctx.save();
        for (let j = 0; j < 3; j++) {
          const a = S.t * 6 + j * 2.094 + c.fase, r = 34 - k * 10;
          ctx.save(); ctx.translate(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); ctx.rotate(a + Math.PI / 2); ctx.scale(0.5 + k * 0.8, 0.5 + k * 0.8);
          scheggia(ctx); ctx.restore();
        }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * k; ctx.drawImage(SP.brina, c.x - 50, c.y - 50, 100, 100);
        ctx.restore();
      } else if (c.tipo === 'saetta') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.5 * k;
        const r = (14 + 22 * k) * pulsa; ctx.drawImage(SP.lampo, c.x - r * 2, c.y - r * 2, r * 4, r * 4);
        ctx.restore();
      } else if (c.tipo === 'sasso') {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(S.t * 8); ctx.scale(0.6 + 0.6 * k, 0.6 + 0.6 * k); sasso(ctx); ctx.restore();
      } else if (c.tipo === 'aereo') {
        ctx.save(); ctx.translate(c.x, c.y); ctx.scale(0.3 + 0.9 * k, 0.3 + 0.9 * k); aereo(ctx, 0); ctx.restore();
      }
    }
  }
  function scheggia(ctx) {
    const g = ctx.createLinearGradient(-6, -16, 6, 10);
    g.addColorStop(0, '#f2fbff'); g.addColorStop(1, '#7cc7ee');
    ctx.fillStyle = g; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, 0); ctx.lineTo(0, 11); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function sasso(ctx) {
    ctx.fillStyle = '#7d7f86'; ctx.strokeStyle = '#3b3d44'; ctx.lineWidth = 2;
    ctx.beginPath(); [[-14, -6], [-6, -15], [9, -13], [16, -2], [11, 12], [-4, 15], [-15, 6]].forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-4, -6, 6, 3, -0.5, 0, 6.283); ctx.fill();
  }

  // ================= Cristallo (stella) =================
  // Ragnatela di crepe: raggi dal centro e anelli che li collegano
  function ragnatela(raggioMax, nRaggi = 12) {
    const raggi = [];
    for (let i = 0; i < nRaggi; i++) {
      let a = i / nRaggi * 6.283 + rnd(-0.15, 0.15), r = 0; const pts = [{ x: 0, y: 0 }], L = raggioMax * rnd(0.55, 1);
      while (r < L) { r += rnd(14, 30); a += rnd(-0.12, 0.12); pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r }); }
      raggi.push(pts);
    }
    const anelli = [];
    for (const f of [0.18, 0.36, 0.6]) {
      for (let i = 0; i < nRaggi; i++) {
        if (Math.random() < 0.25) continue;
        const A = raggi[i], B = raggi[(i + 1) % nRaggi];
        const pa = A[Math.min(A.length - 1, Math.round(A.length * f))], pb = B[Math.min(B.length - 1, Math.round(B.length * f))];
        const mx = (pa.x + pb.x) / 2 * 0.92, my = (pa.y + pb.y) / 2 * 0.92;
        anelli.push([pa, { x: mx, y: my }, pb]);
      }
    }
    return { raggi, anelli };
  }
  function disegnaRagnatela(ctx, x, y, rg, alfa, crescita = 1) {
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [col, lw, off] of [['rgba(0,15,30,0.4)', 1.8, 1.2], ['rgba(255,255,255,0.85)', 1.2, 0]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.globalAlpha = alfa;
      for (const r of rg.raggi) {
        const n = Math.max(2, Math.ceil(r.length * crescita));
        ctx.beginPath(); for (let i = 0; i < n; i++) i ? ctx.lineTo(r[i].x + off, r[i].y + off) : ctx.moveTo(r[i].x + off, r[i].y + off); ctx.stroke();
      }
      if (crescita >= 0.6) for (const a of rg.anelli) { ctx.beginPath(); ctx.moveTo(a[0].x + off, a[0].y + off); ctx.lineTo(a[1].x + off, a[1].y + off); ctx.lineTo(a[2].x + off, a[2].y + off); ctx.stroke(); }
    }
    // il punto d'impatto: vetro sbriciolato e lucido
    ctx.globalAlpha = alfa * 0.8; ctx.fillStyle = 'rgba(230,245,255,0.55)';
    ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 10 + (i % 2) * 8; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  M.colpoSulVetro = function (m) {
    carica('sasso', m, c => {
      G.suona('raffica', { tono: 1.2, vol: 0.6 });
      X.aerei.push({ tipo: 'sasso', x0: c.x, y0: c.y, t: 0, d: 0.3, x: c.x, y: c.y, rot: 0 });
    });
  };
  function impattoSasso(x, y) {
    if (G.impatto(x, y, 'sasso')) return;
    G.suona('frantumi2', { tono: 1.25 }); G.suona('dardo', { tono: 0.7 }); G.scuoti(0.45);
    X.crepe.push({ x, y, rg: ragnatela(rnd(170, 250)), vita: D().colpoSulVetro, max: D().colpoSulVetro, crescita: 0 });
    G.esplosione('brina', x, y, 25, 80, 380, 0.5, 6);
    const f = F(); if (f && f.attivo && Math.hypot(f.x - x, f.y - y) < 260) f.evento('colpo', { x, y });
  }

  M.prisma = function (m) {
    if (X.prisma) { X.prisma.via = true; G.suona('congedo', { tono: 1.4 }); return; }
    X.prisma = { x: clamp(m.punta.x, 120, G.W - 120), y: clamp(m.punta.y, 120, G.H - 120), t: 0, alfa: 0, via: false, rot: 0, dir: Math.PI * 0.15 };
    G.suona('caleido', { tono: 1.4 });
  };
  const ARCOBALENO = ['#ff5a5a', '#ffa24a', '#ffe35a', '#6be37a', '#5ab8ff', '#8a7bff', '#d07bff'];

  // Dopo i frantumi lo schermo resta nero; poi le schegge tornano al loro posto
  G.dopoFrantumi = function (schegge) {
    X.vetro = { fase: 'cade', t: 0, pezzi: schegge.map(q => ({ pts: q.pts, cx: q.cx, cy: q.cy, snap: q.snap })) };
  };
  G.schermoNero = function () {
    const c = X.carta, v = X.vetro;
    return (c && c.pronta && c.fase !== 'svela') || (v && v.fase !== 'svela');
  };
  function disegnaPezzo(ctx, p, x, y, rot, alfa, bordo) {
    ctx.save(); ctx.globalAlpha = alfa; ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath(); p.pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
    ctx.save(); ctx.clip(); ctx.drawImage(p.snap, -p.cx, -p.cy, G.W, G.H); ctx.restore();
    if (bordo > 0) { ctx.strokeStyle = `rgba(230,245,255,${bordo})`; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.restore();
  }
  function disegnaRitornoVetro(ctx) {
    const v = X.vetro; if (!v || (v.fase !== 'ritorno' && v.fase !== 'svela')) return;
    const dmax = Math.hypot(G.W, G.H) / 2;
    for (const p of v.pezzi) {
      if (v.fase === 'svela') { disegnaPezzo(ctx, p, p.cx, p.cy, 0, 1 - Math.min(1, v.t / 0.6), 0.6 * (1 - Math.min(1, v.t / 0.6))); continue; }
      const k = clamp((v.t - p.ritardo) / 0.9, 0, 1);
      if (k <= 0) continue;
      const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); // arriva con un piccolo rimbalzo
      disegnaPezzo(ctx, p, lerp(p.sx, p.cx, e), lerp(p.sy, p.cy, e), lerp(p.srot, 0, Math.min(1, e)), 1, 0.8);
      if (k >= 1 && !p.posato) { p.posato = true; G.emetti('brina', p.cx, p.cy, rnd(-60, 60), rnd(-60, 60), 0.5, 8); }
    }
  }

  M.vetroInFrantumi = function (m) {
    if (X.rompi) return;
    if (S.gelo && S.gelo.stato !== 'scioglie') { G.frantuma(m.punta.x, m.punta.y); return 'frantumi'; }
    X.rompi = { x: m.punta.x, y: m.punta.y, t: 0, rg: ragnatela(Math.hypot(G.W, G.H) * 0.7, 16), rompi: false };
    G.suona('frantumi2', { tono: 0.7 }); G.scuoti(0.2);
  };

  M.specchio = function (m) {
    S.strumenti = S.strumenti.filter(q => q.tipo !== 'specchio');
    const s = { tipo: 'specchio', slot: m.slot, fine: G.ora + D().specchio, x: m.punta.x, alfa: 0 };
    S.strumenti.push(s); m.strumento = s;
    G.suona('caleido', { tono: 0.9 });
  };

  // ================= Carta (quadrato) =================
  function aereo(ctx, flap) {
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#fbf6ea'; ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-18, -14 - flap); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8dfc8';
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-18, 12 + flap); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(138,122,90,0.6)'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-10, 0); ctx.stroke();
  }
  M.aeroplanino = function (m) {
    carica('aereo', m, c => {
      G.suona('raffica', { tono: 1.6, vol: 0.5 });
      // un giro della morte e poi dritto contro il vetro
      const W = G.W, H = G.H, dx = c.x < W / 2 ? 1 : -1;
      const pts = [{ x: c.x, y: c.y }, { x: c.x + dx * W * 0.3, y: c.y - H * 0.25 }, { x: c.x + dx * W * 0.45, y: c.y + H * 0.05 }, { x: c.x + dx * W * 0.25, y: c.y + H * 0.15 }, { x: c.x + dx * W * 0.15, y: c.y - H * 0.05 }, { x: W / 2 + rnd(-W * 0.2, W * 0.2), y: H * 0.45 }];
      X.aerei.push({ tipo: 'aereo', pts: pts.map(p => ({ x: clamp(p.x, 40, W - 40), y: clamp(p.y, 40, H - 40) })), t: 0, d: 2.6, x: c.x, y: c.y, ang: 0, scia: [] });
    });
  };
  // posizione su una curva Catmull-Rom attraverso i punti
  function curva(pts, k) {
    const n = pts.length - 1, f = Math.min(n - 1e-6, k * n), i = Math.floor(f), t = f - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    return { x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y) };
  }

  M.gru = function (m) {
    if (X.gru) { X.gru.via = true; G.suona('congedo'); return; }
    X.gru = { x: m.punta.x, y: m.punta.y - 40, vx: 0, vy: -120, t: 0, ali: 0, via: false, alfa: 0, posata: 0, verso: 1 };
    G.suona('spirito', { tono: 1.3 });
  };
  function disegnaGru(ctx, g) {
    const flap = Math.sin(g.ali) * (g.posata > 0.5 ? 0.15 : 1);
    ctx.save(); ctx.translate(g.x, g.y); ctx.scale(g.verso * 1.8, 1.8); ctx.globalAlpha = g.alfa;
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1.1;
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); ctx.stroke(); };
    poly([[-22, 2], [-6, -4], [-10, 6]], '#efe6d0');                 // coda
    poly([[-8, 0], [12, -2], [6, 8], [-6, 8]], '#fbf6ea');           // corpo
    poly([[10, -1], [18, -22], [21, -21], [14, 2]], '#f4ecd8');      // collo
    poly([[18, -22], [27, -18], [21, -19]], '#e8dfc8');              // testa e becco
    poly([[-4, -2], [6, -2], [-2, -30 * flap - 4]], '#fffaf0');      // ala lontana
    poly([[-6, 0], [8, 0], [0, -34 * flap + 2]], '#ffffff');         // ala vicina
    ctx.restore();
  }

  M.cartaAccartocciata = function () {
    if (X.carta) return;
    X.carta = { t: 0, fase: 'chiudi', pronta: false };
    G.suona('foglie', { tono: 0.6 }); G.suona('fiammata', { tono: 1.8, vol: 0.4 });
  };
  // Griglia di vertici: si accartoccia verso il centro, ogni triangolo prende un'ombra sua
  function preparaCarta(snap) {
    const C = 12, R = 8, W = G.W, H = G.H, v = [];
    for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) v.push({ sx: i / C * W, sy: j / R * H, ox: rnd(-1, 1), oy: rnd(-1, 1), z: rnd(0, 1) });
    const tri = [];
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      const a = j * (C + 1) + i, b = a + 1, c = a + C + 1, d = c + 1;
      tri.push([a, b, c, rnd(0.1, 0.55)], [b, d, c, rnd(0.1, 0.55)]);
    }
    X.carta.snap = snap; X.carta.v = v; X.carta.tri = tri; X.carta.pronta = true;
    X.carta.palla = { x: W / 2, y: H / 2, vy: -300, r: 70 };
  }
  function disegnaCarta(ctx) {
    const c = X.carta, W = G.W, H = G.H;
    if (!c.pronta) return;
    if (c.fase === 'nero') return;
    const liscio = k => k * k * (3 - 2 * k);
    const e = c.fase === 'chiudi' ? liscio(Math.min(1, c.t / 1.1)) : c.fase === 'apre' ? 1 - liscio(Math.min(1, c.t / 1.1)) : c.fase === 'svela' ? 0 : 1;
    const alfa = c.fase === 'svela' ? 1 - Math.min(1, c.t / 0.6) : 1;
    const cx = c.palla.x, cy = c.palla.y, raggio = lerp(Math.hypot(W, H) / 2, c.palla.r, e);
    ctx.save(); ctx.globalAlpha = alfa;
    const pos = c.v.map(p => {
      const dx = p.sx - W / 2, dy = p.sy - H / 2, d = Math.hypot(dx, dy) || 1, dmax = Math.hypot(W, H) / 2;
      const rr = (d / dmax) * raggio, a = Math.atan2(dy, dx) + p.z * e * 2.2;
      return { x: lerp(p.sx, cx + Math.cos(a) * rr + p.ox * 30 * e, e), y: lerp(p.sy, cy + Math.sin(a) * rr + p.oy * 30 * e, e) };
    });
    const dpr = G.canvas.width / W;
    for (const [ia, ib, ic, ombra] of c.tri) {
      const A = c.v[ia], B = c.v[ib], Cc = c.v[ic], a = pos[ia], b = pos[ib], cc = pos[ic];
      // trasformazione affine dal triangolo sorgente a quello di destinazione
      const den = (B.sx - A.sx) * (Cc.sy - A.sy) - (Cc.sx - A.sx) * (B.sy - A.sy);
      if (Math.abs(den) < 1e-6) continue;
      const m11 = ((b.x - a.x) * (Cc.sy - A.sy) - (cc.x - a.x) * (B.sy - A.sy)) / den;
      const m12 = ((cc.x - a.x) * (B.sx - A.sx) - (b.x - a.x) * (Cc.sx - A.sx)) / den;
      const m21 = ((b.y - a.y) * (Cc.sy - A.sy) - (cc.y - a.y) * (B.sy - A.sy)) / den;
      const m22 = ((cc.y - a.y) * (B.sx - A.sx) - (b.y - a.y) * (Cc.sx - A.sx)) / den;
      const dx = a.x - m11 * A.sx - m12 * A.sy, dy = a.y - m21 * A.sx - m22 * A.sy;
      ctx.save();
      // un filo più grande per non lasciare fessure fra i triangoli
      const gx = (a.x + b.x + cc.x) / 3, gy = (a.y + b.y + cc.y) / 3, gr = (p) => ({ x: p.x + (p.x - gx) * 0.04, y: p.y + (p.y - gy) * 0.04 });
      const qa = gr(a), qb = gr(b), qc = gr(cc);
      ctx.beginPath(); ctx.moveTo(qa.x, qa.y); ctx.lineTo(qb.x, qb.y); ctx.lineTo(qc.x, qc.y); ctx.closePath(); ctx.clip();
      ctx.setTransform(m11 * dpr, m21 * dpr, m12 * dpr, m22 * dpr, dx * dpr, dy * dpr);
      ctx.drawImage(c.snap, 0, 0, W, H);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (e > 0.02) { ctx.fillStyle = `rgba(30,20,10,${ombra * e})`; ctx.fill(); ctx.strokeStyle = `rgba(255,250,235,${0.35 * e})`; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
  }

  M.coriandoli = function (m) {
    S.strumenti = S.strumenti.filter(q => q.tipo !== 'coriandoli');
    const s = { tipo: 'coriandoli', slot: m.slot, fine: G.ora + D().coriandoli, ultima: null };
    S.strumenti.push(s); m.strumento = s;
    G.suona('foglie', { tono: 1.5 });
  };
  const CORIANDOLI = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#ff8fe0', '#ffffff'];

  // ================= Visione (zeta): filtri dell'immagine e spada =================
  X.filtri = {};
  function filtro(id, suono) {
    X.filtri[id] = { t: 0, durata: D()[id] };
    if (suono) G.suona(suono[0], { tono: suono[1] });
    const f = F(); if (f && f.attivo) f.evento(id === 'sottosopra' ? 'capriola' : 'stupore');
  }
  M.negativo = () => filtro('negativo', ['eco', 1.3]);
  M.biancoENero = () => filtro('biancoENero', ['caleido', 0.6]);
  M.sottosopra = () => { filtro('sottosopra', ['raffica', 0.8]); G.suona('salto'); };
  M.mosaico = () => filtro('mosaico', ['glifo', 0.5]);
  const dentroFuori = (f, tin = 0.6) => clamp(Math.min(f.t / tin, (f.durata - f.t) / tin), 0, 1);
  let telaMosaico = null, telaTaglio = null;
  function disegnaFiltri(ctx) {
    const W = G.W, H = G.H, fl = X.filtri;
    if (fl.sottosopra) {
      // l'immagine si gira come una carta da gioco
      const k = dentroFuori(fl.sottosopra, 0.7), sy = Math.cos(Math.PI * k);
      ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      ctx.translate(0, H / 2); ctx.scale(1, sy); ctx.translate(0, -H / 2); ctx.drawImage(G.base, 0, 0, W, H);
      ctx.restore();
    }
    if (fl.mosaico) {
      const k = dentroFuori(fl.mosaico), px = 1 + Math.round(17 * k);
      if (px > 1) {
        const w = Math.ceil(W / px), h = Math.ceil(H / px);
        if (!telaMosaico || telaMosaico.width !== w || telaMosaico.height !== h) telaMosaico = G.tela(w, h);
        const t = telaMosaico.getContext('2d'); t.imageSmoothingEnabled = true; t.drawImage(G.canvas, 0, 0, w, h);
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(telaMosaico, 0, 0, w * px, h * px); ctx.restore();
      }
    }
    // bianco e nero e negativo entrano con una passata, da sinistra e da destra
    for (const [id, modo, col, daDestra] of [['biancoENero', 'saturation', '#808080', false], ['negativo', 'difference', '#ffffff', true]]) {
      const f = fl[id]; if (!f) continue;
      const k = dentroFuori(f), x0 = daDestra ? W * (1 - k) : 0;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, W * k, H); ctx.clip();
      ctx.globalCompositeOperation = modo; ctx.fillStyle = col; ctx.fillRect(0, 0, W, H);
      ctx.restore();
      if (k < 1) { const xb = daDestra ? x0 : W * k; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffb3c7'; ctx.lineWidth = 3; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.moveTo(xb, 0); ctx.lineTo(xb, H); ctx.stroke(); ctx.restore(); }
    }
  }

  // Spada: con la punta veloce si squarcia il video; i tagli si richiudono da soli
  X.tagli = []; X.fendente = null;
  M.spada = function (m) {
    S.strumenti = S.strumenti.filter(q => q.tipo !== 'spada');
    const s = { tipo: 'spada', slot: m.slot, fine: G.ora + D().spada };
    S.strumenti.push(s); m.strumento = s;
    G.suona('raffica', { tono: 1.8 });
  };
  // La lama: l'elsa sta sulla punta, la lama a riposo punta in alto e quando si colpisce
  // resta indietro rispetto al movimento, come una spada vera che fende l'aria.
  const RIPOSO = -Math.PI / 2 + 0.35;
  const giro = a => { while (a > Math.PI) a -= 6.283; while (a < -Math.PI) a += 6.283; return a; };
  function aggiornaLama(s, m, dt) {
    if (s.ang === undefined) { s.ang = RIPOSO; s.va = 0; s.nascita = G.ora; s.scia = []; G.esplosione('luce', m.punta.x, m.punta.y, 30, 60, 300, 0.6, 8); }
    const v = Math.hypot(m.vel.x, m.vel.y);
    let bersaglio = RIPOSO;
    if (v > 150) bersaglio = RIPOSO + giro(Math.atan2(-m.vel.y, -m.vel.x) - RIPOSO) * Math.min(1, (v - 150) / 700) * 0.9;
    s.va += (giro(bersaglio - s.ang) * 70 - s.va * 13) * dt;
    s.ang = giro(s.ang + s.va * dt);
    const cresci = Math.min(1, (G.ora - s.nascita) / 0.35), L = 0.32 * G.H * cresci;
    s.hx = m.punta.x; s.hy = m.punta.y; s.L = L; s.veloce = v;
    s.bx = s.hx + Math.cos(s.ang) * L; s.by = s.hy + Math.sin(s.ang) * L;
    s.scia.push({ hx: s.hx, hy: s.hy, bx: s.bx, by: s.by, t: S.t });
    while (s.scia.length && S.t - s.scia[0].t > 0.16) s.scia.shift();
    if (v > 0.9 * G.H && Math.random() < 0.6) G.emetti('scintilla', s.bx, s.by, rnd(-100, 100), rnd(-100, 100), 0.3, 1.4, { col: '#ffe3ec' });
  }
  function disegnaLama(ctx) {
    const s = S.strumenti.find(q => q.tipo === 'spada');
    if (!s || s.ang === undefined || !mano(s.slot)) return;
    const resta = s.fine - G.ora, alfa = clamp(Math.min((G.ora - s.nascita) / 0.25, resta / 0.4), 0, 1);
    const L = Math.max(1, s.L), w = L * 0.05;
    // fendente: un nastro di luce fra elsa e punta delle posizioni appena passate
    if (s.scia.length > 1 && s.veloce > 0.6 * G.H) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < s.scia.length; i++) {
        const a = s.scia[i - 1], b = s.scia[i], k = i / s.scia.length;
        ctx.globalAlpha = 0.2 * k * alfa; ctx.fillStyle = '#ffb3c7';
        ctx.beginPath(); ctx.moveTo(a.hx, a.hy); ctx.lineTo(a.bx, a.by); ctx.lineTo(b.bx, b.by); ctx.lineTo(b.hx, b.hy); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    ctx.save(); ctx.globalAlpha = alfa; ctx.translate(s.hx, s.hy); ctx.rotate(s.ang + Math.PI / 2);
    ctx.lineJoin = 'round';
    // impugnatura, verso il basso: copre il corpo della penna
    ctx.fillStyle = '#4a2c1c'; ctx.strokeStyle = '#2a170e'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-L * 0.022, L * 0.02, L * 0.044, L * 0.2, L * 0.01); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,80,50,0.9)'; ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) { const y = L * (0.04 + k * 0.03); ctx.beginPath(); ctx.moveTo(-L * 0.022, y); ctx.lineTo(L * 0.022, y + L * 0.018); ctx.stroke(); }
    const oro = ctx.createLinearGradient(0, -L * 0.03, 0, L * 0.03); oro.addColorStop(0, '#ffe9a8'); oro.addColorStop(1, '#b8862f');
    ctx.fillStyle = oro; ctx.strokeStyle = '#7a5418';
    ctx.beginPath(); ctx.arc(0, L * 0.235, L * 0.032, 0, 6.283); ctx.fill(); ctx.stroke(); // pomolo
    ctx.beginPath(); ctx.roundRect(-L * 0.14, -L * 0.022, L * 0.28, L * 0.04, L * 0.02); ctx.fill(); ctx.stroke(); // guardia
    ctx.fillStyle = '#ff8fb0'; ctx.beginPath(); ctx.arc(0, -L * 0.002, L * 0.016, 0, 6.283); ctx.fill(); // gemma
    // lama
    const forma = () => { ctx.beginPath(); ctx.moveTo(-w / 2, -L * 0.022); ctx.lineTo(-w / 2, -L * 0.86); ctx.lineTo(0, -L); ctx.lineTo(w / 2, -L * 0.86); ctx.lineTo(w / 2, -L * 0.022); ctx.closePath(); };
    const acciaio = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    acciaio.addColorStop(0, '#8f98a3'); acciaio.addColorStop(0.45, '#f6f9fc'); acciaio.addColorStop(0.55, '#dfe5ea'); acciaio.addColorStop(1, '#a9b2bb');
    if (s.veloce > 0.6 * G.H) { ctx.shadowColor = '#ff9fc0'; ctx.shadowBlur = 18; }
    forma(); ctx.fillStyle = acciaio; ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#5f6872'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(90,100,110,0.6)'; ctx.beginPath(); ctx.moveTo(0, -L * 0.06); ctx.lineTo(0, -L * 0.8); ctx.stroke(); // scanalatura
    // riflesso che scorre lungo la lama
    ctx.save(); forma(); ctx.clip();
    const yb = -L * ((S.t * 0.7) % 1.6);
    const luce = ctx.createLinearGradient(0, yb - L * 0.12, 0, yb + L * 0.12);
    luce.addColorStop(0, 'rgba(255,255,255,0)'); luce.addColorStop(0.5, 'rgba(255,255,255,0.9)'); luce.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = luce; ctx.fillRect(-w, yb - L * 0.12, w * 2, L * 0.24);
    ctx.restore();
    ctx.restore();
  }

  function aggiornaSpada(dt) {
    const s = S.strumenti.find(q => q.tipo === 'spada');
    const m = s && mano(s.slot), veloce = 0.9 * G.H, lento = 0.45 * G.H;
    if (s && m) aggiornaLama(s, m, dt);
    if (m && m.velocita > veloce) {
      if (!X.fendente) X.fendente = { punti: [] };
      X.fendente.punti.push({ x: m.punta.x, y: m.punta.y, t: S.t });
    } else if (X.fendente && (!m || m.velocita < lento)) {
      const p = X.fendente.punti; X.fendente = null;
      if (p.length >= 2) {
        const a = p[0], b = p[p.length - 1], L = Math.hypot(b.x - a.x, b.y - a.y);
        if (L > 0.18 * Math.min(G.W, G.H)) {
          if (X.tagli.length >= 4) X.tagli.shift();
          X.tagli.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, t: 0, vita: 4.5, scia: p.slice() });
          G.suona('raffica', { tono: 2.1 }); G.suona('dardo', { tono: 0.55, vol: 0.7 }); G.scuoti(0.3);
          const f = F();
          if (f && f.attivo) { const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, d = Math.abs((f.x - a.x) * uy - (f.y - a.y) * ux); if (d < 120) f.evento('colpo', { x: f.x - uy * 50, y: f.y + ux * 50 }); }
        }
      }
    }
    for (let i = X.tagli.length - 1; i >= 0; i--) { X.tagli[i].t += dt; if (X.tagli[i].t >= X.tagli[i].vita) X.tagli.splice(i, 1); }
    for (const k of Object.keys(X.filtri)) { X.filtri[k].t += dt; if (X.filtri[k].t >= X.filtri[k].durata) delete X.filtri[k]; }
  }
  function disegnaTagli(ctx) {
    if (!X.tagli.length) return;
    const W = G.W, H = G.H, L = Math.hypot(W, H) * 2;
    for (const tg of X.tagli) {
      // apertura: si spalanca subito, poi si richiude piano
      const ap = tg.t < 0.12 ? tg.t / 0.12 : Math.max(0, 1 - (tg.t - 1.5) / (tg.vita - 1.5));
      if (ap <= 0) continue;
      const len = Math.hypot(tg.x2 - tg.x1, tg.y2 - tg.y1) || 1, ux = (tg.x2 - tg.x1) / len, uy = (tg.y2 - tg.y1) / len, nx = -uy, ny = ux;
      const d = 16 * ap, sl = 12 * ap, cx = tg.x1, cy = tg.y1;
      if (!telaTaglio || telaTaglio.width !== G.canvas.width || telaTaglio.height !== G.canvas.height) telaTaglio = G.tela(G.canvas.width, G.canvas.height);
      const t = telaTaglio.getContext('2d'); t.clearRect(0, 0, telaTaglio.width, telaTaglio.height); t.drawImage(G.canvas, 0, 0);
      ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(-20, -20, W + 40, H + 40); ctx.restore();
      for (const sg of [1, -1]) {
        ctx.save(); ctx.beginPath();
        ctx.moveTo(cx - ux * L, cy - uy * L); ctx.lineTo(cx + ux * L, cy + uy * L);
        ctx.lineTo(cx + ux * L + nx * L * sg, cy + uy * L + ny * L * sg); ctx.lineTo(cx - ux * L + nx * L * sg, cy - uy * L + ny * L * sg); ctx.closePath(); ctx.clip();
        ctx.drawImage(telaTaglio, nx * d * sg + ux * sl * sg, ny * d * sg + uy * sl * sg, W, H);
        ctx.restore();
      }
      // i bordi del taglio brillano, il primo istante è un lampo
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const lampo = Math.max(0, 1 - tg.t / 0.4);
      for (const sg of [1, -1]) {
        ctx.strokeStyle = '#ffd6e2'; ctx.globalAlpha = 0.35 * ap + 0.6 * lampo; ctx.lineWidth = 2 + 6 * lampo;
        ctx.beginPath(); ctx.moveTo(cx - ux * L + nx * d * sg, cy - uy * L + ny * d * sg); ctx.lineTo(cx + ux * L + nx * d * sg, cy + uy * L + ny * d * sg); ctx.stroke();
      }
      ctx.restore();
    }
  }
  function disegnaFendente(ctx) {
    // la scia luminosa della lama mentre si muove veloce
    const p = X.fendente && X.fendente.punti;
    if (!p || p.length < 2) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, a, col] of [[22, 0.18, '#ffb3c7'], [8, 0.5, '#ffe3ec'], [3, 1, '#ffffff']]) {
      ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.lineWidth = w;
      ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    }
    ctx.restore();
  }

  // Vortice: l'immagine gira come in un gorgo attorno alla punta
  function disegnaGorgo(ctx) {
    const v = S.strumenti.find(q => q.tipo === 'vortice');
    if (!v) return;
    const eta = G.ora - (v.fine - D().vortice), forza = clamp(Math.min(eta / 0.8, (v.fine - G.ora) / 0.6), 0, 1);
    if (forza <= 0) return;
    const R = v.R * 1.25, N = 44;
    for (let i = N - 1; i >= 0; i--) {
      const r = R * (i + 1) / N, u = (i + 0.5) / N, w = (1 - u);
      // torsione liscia: niente scalini fra un anello e l'altro
      const ang = forza * w * w * (2.4 + 0.6 * Math.sin(S.t * 1.5)), zoom = 1 + forza * 0.3 * w * w;
      ctx.save(); ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, 6.283); ctx.clip();
      ctx.translate(v.x, v.y); ctx.rotate(ang); ctx.scale(zoom, zoom); ctx.translate(-v.x, -v.y);
      ctx.drawImage(G.base, 0, 0, G.W, G.H);
      ctx.restore();
    }
  }

  // ================= Famigli (cuore) e bolle di sapone =================
  for (const sp of ['volpe', 'gufo', 'pipistrello', 'draghetto']) M[sp] = m => { G.famiglio.alterna(sp, m.punta.x, m.punta.y); };

  M.bolle = function (m) {
    if (X.bolle && !X.bolle.via) { X.bolle.via = true; return; }
    X.bolle = { lista: [], t: 0, via: false, acc: 3, x: m.punta.x, y: m.punta.y };
    G.suona('fumo', { tono: 1.4 });
  };
  G.scoppiaBolla = function (b) {
    const L = X.bolle && X.bolle.lista, i = L ? L.indexOf(b) : -1;
    if (i < 0) return;
    L.splice(i, 1);
    G.suona('fumo', { tono: 1.5 + Math.random() * 0.6, vol: 0.7 });
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; G.emetti('brina', b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, Math.cos(a) * 120, Math.sin(a) * 120, 0.35, 5); }
  };
  function aggiornaBolle(dt) {
    const bo = X.bolle; if (!bo) return;
    bo.t += dt;
    if (bo.t > D().bolle) bo.via = true;
    const m = [...G.mani.values()].find(q => q.presente);
    if (m) { bo.x = m.punta.x; bo.y = m.punta.y; }
    if (!bo.via) {
      bo.acc += dt * 2.4;
      while (bo.acc >= 1) { bo.acc--; bo.lista.push({ x: bo.x + rnd(-20, 20), y: bo.y + rnd(-20, 10), r: rnd(14, 34), vx: rnd(-35, 35), vy: rnd(-75, -35), fase: rnd(0, 6.28), vita: rnd(7, 11), tinta: rnd(0, 360), nascita: S.t }); }
    }
    for (const b of bo.lista.slice()) {
      b.x += (b.vx + Math.sin(S.t * 2 + b.fase) * 25) * dt; b.y += b.vy * dt; b.vita -= dt;
      if (b.vita <= 0 || b.y < -60) { G.scoppiaBolla(b); continue; }
      // la punta le fa scoppiare, ma non appena escono dalla bacchetta
      if (m && S.t - b.nascita > 0.6 && Math.hypot(m.punta.x - b.x, m.punta.y - b.y) < b.r + 10) G.scoppiaBolla(b);
    }
    if (bo.via && !bo.lista.length) X.bolle = null;
  }
  function disegnaBolle(ctx) {
    const bo = X.bolle; if (!bo) return;
    for (const b of bo.lista) {
      const cresci = Math.min(1, (S.t - b.nascita) / 0.3), r = b.r * cresci;
      if (r < 1) continue;
      ctx.save();
      const g = ctx.createRadialGradient(b.x, b.y, r * 0.5, b.x, b.y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(255,255,255,0.18)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.fill();
      // bordo iridescente che gira piano
      const h = b.tinta + S.t * 60, a = S.t * 0.8 + b.fase;
      const iri = ctx.createLinearGradient(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, b.x - Math.cos(a) * r, b.y - Math.sin(a) * r);
      iri.addColorStop(0, `hsla(${h},90%,75%,0.75)`); iri.addColorStop(0.5, `hsla(${h + 120},90%,75%,0.6)`); iri.addColorStop(1, `hsla(${h + 240},90%,75%,0.75)`);
      ctx.strokeStyle = iri; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.72, -2.6, -1.9); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(b.x + r * 0.35, b.y + r * 0.4, r * 0.08, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  // ================= Aggiornamento =================
  const aggiornaBase = G.aggiornaScena;
  G.aggiornaScena = function (dt, dtR) {
    aggiornaCariche(dt, dtR);
    aggiornaBase(dt, dtR);
    const W = G.W, H = G.H;

    // proiettili nuovi: sasso e aeroplanino
    for (let i = X.aerei.length - 1; i >= 0; i--) {
      const a = X.aerei[i]; a.t += dt;
      const k = Math.min(1, a.t / a.d);
      if (a.tipo === 'sasso') { a.rot += dt * 14; if (k >= 1) { X.aerei.splice(i, 1); impattoSasso(a.x, a.y); } }
      else {
        const p = curva(a.pts, k), q = curva(a.pts, Math.min(1, k + 0.01));
        a.ang = Math.atan2(q.y - p.y, q.x - p.x); a.x = p.x; a.y = p.y;
        a.scia.push({ x: p.x, y: p.y }); if (a.scia.length > 40) a.scia.shift();
        if (k >= 1) { X.aerei.splice(i, 1); G.suona('tonfo', { tono: 1.4 }); G.scuoti(0.2); G.esplosione('cenere', p.x, p.y, 10, 40, 160, 1, 3); X.crepe.push({ x: p.x, y: p.y, rg: ragnatela(60, 7), vita: 4, max: 4, crescita: 0 }); }
      }
    }
    for (let i = X.crepe.length - 1; i >= 0; i--) { const c = X.crepe[i]; c.vita -= dt; c.crescita = Math.min(1, c.crescita + dt * 6); if (c.vita <= 0) X.crepe.splice(i, 1); }

    // prisma
    const pr = X.prisma;
    if (pr) {
      pr.t += dt; pr.rot += dt * 0.6;
      if (pr.t > D().prisma) pr.via = true;
      pr.alfa = pr.via ? pr.alfa - dt * 1.5 : Math.min(1, pr.alfa + dt * 2);
      if (pr.via && pr.alfa <= 0) X.prisma = null;
      else {
        // il fascio esce dalla parte opposta alla punta della bacchetta
        const m = [...G.mani.values()].find(q => q.presente);
        const tgt = m ? Math.atan2(pr.y - m.punta.y, pr.x - m.punta.x) : pr.dir + dt * 0.3;
        let d = tgt - pr.dir; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283;
        pr.dir += d * Math.min(1, dt * 3);
        if (Math.random() < dt * 10) G.emetti('luce', pr.x + rnd(-30, 30), pr.y + rnd(-30, 30), rnd(-20, 20), rnd(-40, 0), 0.8, rnd(4, 8));
      }
    }

    aggiornaSpada(dt);
    aggiornaBolle(dt);
    // vetro rotto: cade, schermo nero, poi le schegge tornano
    const vr = X.vetro;
    if (vr) {
      vr.t += dt;
      if (vr.fase === 'cade' && (S.schegge.length === 0 || vr.t > 3)) { vr.fase = 'nero'; vr.t = 0; }
      else if (vr.fase === 'nero' && vr.t >= D().buio) {
        vr.fase = 'ritorno'; vr.t = 0; G.suona('caleido', { tono: 1.3 });
        const dmax = Math.hypot(W, H) / 2;
        for (const p of vr.pezzi) { p.ritardo = Math.hypot(p.cx - W / 2, p.cy - H / 2) / dmax * 0.6; p.sx = p.cx + (p.cx - W / 2) * 0.4 + rnd(-60, 60); p.sy = H + 120 + rnd(0, 200); p.srot = rnd(-3, 3); p.posato = false; }
      } else if (vr.fase === 'ritorno' && vr.t >= 1.6) { vr.fase = 'svela'; vr.t = 0; G.suona('glifo', { tono: 1.6 }); S.lampo = { a: 0.35, col: '255,250,235' }; }
      else if (vr.fase === 'svela' && vr.t >= 0.6) X.vetro = null;
    }
    // vetro che si crepa e poi cade
    const ro = X.rompi;
    if (ro) { ro.t += dt; if (ro.t > 0.75 && !ro.rompi) ro.rompi = true; }

    // gru di carta
    const g = X.gru;
    if (g) {
      g.t += dt; g.ali += dt * (g.posata > 0.5 ? 2 : 11);
      if (g.t > D().gru) g.via = true;
      g.alfa = g.via ? g.alfa - dt * 1.2 : Math.min(1, g.alfa + dt * 2);
      if (g.via && g.alfa <= 0) X.gru = null;
      else {
        const m = [...G.mani.values()].find(q => q.presente);
        let tx = W / 2 + Math.cos(g.t * 0.5) * W * 0.3, ty = H * 0.35 + Math.sin(g.t * 0.8) * H * 0.15;
        if (m && !g.via) {
          if (m.velocita < 80) g.posata += dt; else g.posata = 0;
          // con la punta ferma la gru ci si posa sopra, sennò le gira attorno
          if (g.posata > 1) { tx = m.punta.x; ty = m.punta.y - 16; }
          else { const a = g.t * 1.6; tx = m.punta.x + Math.cos(a) * 110; ty = m.punta.y - 60 + Math.sin(a) * 50; }
        }
        g.vx += ((tx - g.x) * 3 - g.vx * 2.2) * dt; g.vy += ((ty - g.y) * 3 - g.vy * 2.2) * dt;
        g.x += g.vx * dt; g.y += g.vy * dt + Math.sin(g.ali) * (g.posata > 1 ? 0 : 0.6);
        if (Math.abs(g.vx) > 20) g.verso = Math.sign(g.vx);
      }
    }

    // carta accartocciata: chiude, cade, sparisce
    const ca = X.carta;
    if (ca && ca.pronta) {
      ca.t += dt;
      if (ca.fase === 'chiudi' && ca.t >= 1.1) { ca.fase = 'cade'; ca.t = 0; G.suona('salto', { tono: 0.8 }); }
      else if (ca.fase === 'cade') {
        const p = ca.palla; p.vy += 1800 * dt; p.y += p.vy * dt; p.x += 160 * dt;
        if (p.y > H - p.r && p.vy > 0 && !p.rimbalzata) { p.y = H - p.r; p.vy = -p.vy * 0.45; p.rimbalzata = true; G.suona('tonfo', { tono: 1.2 }); G.scuoti(0.25); }
        if (p.y > H + p.r * 2) { ca.fase = 'nero'; ca.t = 0; }
      } else if (ca.fase === 'nero' && ca.t >= D().buio) {
        // ritorno: la pallina risale dal basso e si riapre
        ca.fase = 'risale'; ca.t = 0; ca.palla.x = W / 2; ca.palla.y = H + ca.palla.r; G.suona('salto', { tono: 1.3 });
      } else if (ca.fase === 'risale') {
        const k = Math.min(1, ca.t / 0.7), e = 1 - Math.pow(1 - k, 3);
        ca.palla.y = lerp(H + ca.palla.r, H / 2, e);
        if (k >= 1) { ca.fase = 'apre'; ca.t = 0; G.suona('foglie', { tono: 0.7 }); }
      } else if (ca.fase === 'apre' && ca.t >= 1.1) { ca.fase = 'svela'; ca.t = 0; G.suona('glifo', { tono: 1.5 }); G.esplosione('luce', W / 2, H / 2, 40, 100, 500, 0.8, 10); }
      else if (ca.fase === 'svela' && ca.t >= 0.6) X.carta = null;
    }

    // strumenti nuovi: specchio e coriandoli
    for (const s of S.strumenti) {
      const m = mano(s.slot);
      if (s.tipo === 'specchio') { if (m) s.x = lerp(s.x, m.punta.x, Math.min(1, dtR * 10)); s.alfa = Math.min(1, s.alfa + dtR * 3, (s.fine - G.ora) / 0.5); }
      else if (s.tipo === 'coriandoli' && m) {
        const n = Math.round(rnd(2, 4));
        for (let i = 0; i < n; i++) G.emetti('coriandolo', m.punta.x, m.punta.y, rnd(-220, 220) + m.vel.x * 0.3, rnd(-320, -60) + m.vel.y * 0.3, rnd(2, 3.5), rnd(4, 7), { col: CORIANDOLI[(Math.random() * CORIANDOLI.length) | 0] });
      }
    }
    // gli strumenti nuovi scadono come gli altri
    for (const s of S.strumenti.slice()) if ((s.tipo === 'specchio' || s.tipo === 'coriandoli') && G.ora > s.fine) { S.strumenti = S.strumenti.filter(q => q !== s); const m = G.mani.get(s.slot); if (m && m.strumento === s) m.strumento = null; }

    // gocce che scivolano sul vetro durante il temporale
    if (S.temporale && X.goccioline.length < 70 && Math.random() < dt * 12 * S.temporale.alfa) X.goccioline.push({ x: rnd(0, W), y: rnd(-20, H * 0.8), r: rnd(2.5, 6), vy: 0, ferma: rnd(0.2, 1.5), vita: rnd(4, 9) });
    for (let i = X.goccioline.length - 1; i >= 0; i--) {
      const d = X.goccioline[i]; d.vita -= dt;
      if (d.ferma > 0) d.ferma -= dt; else { d.vy = Math.min(d.r * 50, d.vy + 300 * dt); d.y += d.vy * dt; if (Math.random() < dt * 1.2) { d.ferma = rnd(0.1, 0.6); d.vy = 0; } }
      if (d.vita <= 0 || d.y > H + 10) X.goccioline.splice(i, 1);
    }
  };

  // ================= Disegno =================
  const disegnaBaseOrig = G.disegnaBase;
  G.disegnaBase = function (ctx) {
    disegnaBaseOrig(ctx);
    disegnaGorgo(ctx);
    const sp = S.strumenti.find(s => s.tipo === 'specchio');
    if (sp && sp.alfa > 0) {
      const L = sp.x, W = G.W, H = G.H;
      // si specchia la metà più larga sull'altra
      const destra = L < W / 2;
      ctx.save(); ctx.globalAlpha = sp.alfa;
      ctx.beginPath(); destra ? ctx.rect(L, 0, W - L, H) : ctx.rect(0, 0, L, H); ctx.clip();
      ctx.translate(2 * L, 0); ctx.scale(-1, 1); ctx.drawImage(G.base, 0, 0, W, H);
      ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#dfe8ff'; ctx.globalAlpha = 0.6 * sp.alfa; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(L, H); ctx.stroke(); ctx.restore();
    }
    disegnaFiltri(ctx);
    disegnaTagli(ctx);
    if (G.schermoNero()) { ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(-20, -20, G.W + 40, G.H + 40); ctx.restore(); }
  };

  const disegnaMondoOrig = G.disegnaMondo;
  G.disegnaMondo = function (ctx, disegnaFamiglio) {
    const SP = G.sprites();
    // luce calda del falò sulla scena
    const fa = S.evoc.falo;
    if (fa) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.16 + 0.05 * Math.sin(S.t * 11) + 0.03 * Math.sin(S.t * 23);
      const r = Math.max(G.W, G.H) * 0.55; ctx.drawImage(SP.fuocoA, fa.x - r, fa.y - r * 0.8, r * 2, r * 2);
      ctx.restore();
    }
    // prisma: fasci d'arcobaleno sotto al cristallo
    const pr = X.prisma;
    if (pr) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const L = Math.hypot(G.W, G.H);
      // fascio bianco in arrivo
      ctx.globalAlpha = 0.35 * pr.alfa; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(pr.x - Math.cos(pr.dir) * L, pr.y - Math.sin(pr.dir) * L); ctx.lineTo(pr.x, pr.y); ctx.stroke();
      ARCOBALENO.forEach((col, i) => {
        const a = pr.dir + (i - 3) * 0.06 + Math.sin(S.t * 2 + i) * 0.01;
        const g = ctx.createLinearGradient(pr.x, pr.y, pr.x + Math.cos(a) * L, pr.y + Math.sin(a) * L);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.45 * pr.alfa; ctx.strokeStyle = g; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x + Math.cos(a) * L, pr.y + Math.sin(a) * L); ctx.stroke();
      });
      ctx.restore();
    }
    disegnaMondoOrig(ctx, c => {
      if (pr) disegnaPrisma(ctx, pr);
      if (X.gru) disegnaGru(ctx, X.gru);
      disegnaBolle(ctx);
      for (const a of X.aerei) {
        if (a.tipo === 'sasso') { const k = Math.min(1, a.t / a.d); ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot); ctx.scale(1.2 + k * 2.5, 1.2 + k * 2.5); sasso(ctx); ctx.restore(); }
        else {
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([6, 8]); ctx.lineWidth = 1.5;
          ctx.beginPath(); a.scia.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke(); ctx.restore();
          const k = Math.min(1, a.t / a.d), s = 1.6 * (k > 0.85 ? 1 + (k - 0.85) / 0.15 * 2.5 : 1);
          ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.ang); ctx.scale(s, s); aereo(ctx, Math.sin(S.t * 20) * 2); ctx.restore();
        }
      }
      disegnaCariche(ctx);
      if (disegnaFamiglio) disegnaFamiglio(c);
      disegnaLama(ctx);
    });
  };
  function disegnaPrisma(ctx, pr) {
    ctx.save(); ctx.translate(pr.x, pr.y + Math.sin(S.t * 1.5) * 6); ctx.globalAlpha = pr.alfa;
    const w = 26, h = 46, r = Math.sin(pr.rot) * 0.5 + 0.5;
    // tre facce di un prisma esagonale
    const facce = [[-w, -w * r * 0.4, 'rgba(210,230,255,0.75)'], [-w * r * 0.4, w * (1 - r) * 0.8, 'rgba(255,255,255,0.9)'], [w * (1 - r) * 0.8, w, 'rgba(180,200,255,0.7)']];
    for (const [x0, x1, col] of facce) {
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x0, -h * 0.55); ctx.lineTo(x1, -h * 0.55); ctx.lineTo(x1, h * 0.55); ctx.lineTo(x0, h * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.moveTo(-w, -h * 0.55); ctx.lineTo(0, -h); ctx.lineTo(w, -h * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(170,190,240,0.8)'; ctx.beginPath(); ctx.moveTo(-w, h * 0.55); ctx.lineTo(0, h); ctx.lineTo(w, h * 0.55); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = pr.alfa * 0.6; const SP = G.sprites(); ctx.drawImage(SP.brina, -60, -60, 120, 120);
    ctx.restore();
  }

  const disegnaVetroOrig = G.disegnaVetro;
  G.disegnaVetro = function (ctx) {
    // gocce sul vetro: piccole lenti con riflesso
    for (const d of X.goccioline) {
      ctx.save(); ctx.globalAlpha = Math.min(1, d.vita);
      const g = ctx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, 0, d.x, d.y, d.r);
      g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.5, 'rgba(160,190,220,0.25)'); g.addColorStop(1, 'rgba(20,30,45,0.45)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 1.2, 0, 0, 6.283); ctx.fill();
      if (d.vy > 0) { ctx.strokeStyle = 'rgba(200,220,240,0.18)'; ctx.lineWidth = d.r * 0.8; ctx.beginPath(); ctx.moveTo(d.x, d.y - d.r); ctx.lineTo(d.x, d.y - d.r - d.vy * 0.25); ctx.stroke(); }
      ctx.restore();
    }
    for (const c of X.crepe) disegnaRagnatela(ctx, c.x, c.y, c.rg, Math.min(1, c.vita / 1.5), c.crescita);
    const ro = X.rompi;
    if (ro) disegnaRagnatela(ctx, ro.x, ro.y, ro.rg, 1, Math.min(1, ro.t / 0.6));
    disegnaVetroOrig(ctx);
    // la carta e il vetro in frantumi prendono l'immagine così com'è adesso
    if (ro && ro.rompi) {
      const snap = G.tela(G.canvas.width, G.canvas.height); snap.getContext('2d').drawImage(G.canvas, 0, 0);
      X.rompi = null;
      G.frantuma(ro.x, ro.y, snap);
      const f = F(); if (f && f.attivo) f.evento('colpo', { x: ro.x, y: ro.y });
    }
    const ca = X.carta;
    if (ca && !ca.pronta) { const snap = G.tela(G.canvas.width, G.canvas.height); snap.getContext('2d').drawImage(G.canvas, 0, 0); preparaCarta(snap); }
    if (ca && ca.pronta) disegnaCarta(ctx);
    disegnaRitornoVetro(ctx);
  };

  // ================= Contromagia: pulisce anche le magie nuove =================
  const contromagiaOrig = M.contromagia;
  M.contromagia = function (m) {
    X.cariche = []; X.crepe = []; X.prisma = null; X.gru = null; X.carta = null; X.rompi = null; X.aerei = []; X.goccioline = [];
    X.vetro = null; X.filtri = {}; X.tagli = []; X.fendente = null; X.bolle = null;
    return contromagiaOrig(m);
  };
})(window.GLIFI);
