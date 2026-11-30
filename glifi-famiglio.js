'use strict';
// Il famiglio: una volpe fatta di luce. Segue la mano, dorme, e reagisce alle magie.
(function (G) {
  const { rnd, clamp, lerp } = G;
  const U = 30; // unità di disegno in pixel

  const F = G.famiglio = {
    attivo: false, fase: '', alfa: 0, x: 0, y: 0, vx: 0, vy: 0, verso: 1, anim: 0, posa: 'piedi', rotazione: 0,
    codaFumo: 0, elettrico: 0, tremola: 0, stordito: 0, preda: 0, scuote: 0, barcolla: 0, gioca: 0, prossimoGioco: 4,
    ghiacciato: false, caduta: false, salto: null, rotola: false, risucchio: null, palmoDa: 0, tremo: 0,
    funambolo: { dir: 1, ultimoPasso: 0 },
  };

  F.evoca = function (x, y) {
    Object.assign(F, { attivo: true, fase: 'appare', alfa: 0, x, y: y - 60, vx: 0, vy: 0, ghiacciato: false, caduta: false, salto: null, rotola: false, risucchio: null, stordito: 0 });
    for (let i = 0; i < 50; i++) { const a = rnd(0, 6.28), r = rnd(40, 120); G.emetti('luce', x + Math.cos(a) * r, y - 60 + Math.sin(a) * r, -Math.cos(a) * r * 2, -Math.sin(a) * r * 2, 0.5, rnd(6, 12)); }
  };
  F.congeda = function () { if (F.attivo) F.fase = 'congedo'; };

  F.naso = function () {
    if (F.posa === 'dorme') return { x: F.x + F.verso * 0.9 * U, y: F.y };
    return { x: F.x + F.verso * 1.75 * U, y: F.y - 0.42 * U };
  };

  F.evento = function (nome, d = {}) {
    if (!F.attivo || F.fase === 'congedo') return;
    const dd = d.x !== undefined ? Math.hypot(F.x - d.x, F.y - d.y) : 0;
    switch (nome) {
      case 'fuoco':
        if (dd < 210 && !F.ghiacciato) {
          if (Math.random() < 0.7) salta(F.x + Math.sign(F.x - d.x || 1) * 230, F.y - 20, 130, 0.55);
          else F.codaFumo = 4;
        }
        break;
      case 'raffica':
        if (dd < d.R && !F.ghiacciato) { const k = 1 - dd / d.R; F.vx = (F.x - d.x) / (dd || 1) * 900 * k + 200 * Math.sign(F.x - d.x || 1); F.vy = (F.y - d.y) / (dd || 1) * 500 * k; F.rotola = true; F.salto = null; }
        break;
      case 'saetta': F.elettrico = 3; break;
      case 'dardo': F.preda = 2.2; break;
      case 'contromagia': F.tremola = 0.6; F.ghiacciato = false; F.risucchio = null; break;
      case 'congelato': F.ghiacciato = true; F.salto = null; F.rotola = false; break;
      case 'frantumi': if (F.ghiacciato) { F.ghiacciato = false; F.caduta = true; F.vy = -250; F.vx = 0; } break;
      case 'disgelo': if (F.ghiacciato) { F.ghiacciato = false; F.scuote = 0.9; } break;
      case 'rilascio':
        if (F.risucchio) { const a = F.risucchio.a; F.risucchio = null; F.vx = Math.cos(a) * 900; F.vy = Math.sin(a) * 900; F.rotola = true; F.barcolla = 2.5; }
        break;
      case 'tuono': if (!F.salto && !F.ghiacciato) salta(F.x, F.y, 35, 0.25); break;
    }
  };
  function salta(x1, y1, h, d) {
    F.salto = { x0: F.x, y0: F.y, x1: clamp(x1, 60, G.W - 60), y1: clamp(y1, 80, G.H - 50), h, d, t: 0 };
    F.verso = Math.sign(x1 - F.x) || F.verso;
  }

  F.aggiorna = function (dt) {
    if (!F.attivo) return;
    const S = G.scena, W = G.W, H = G.H;
    for (const k of ['codaFumo', 'elettrico', 'tremola', 'stordito', 'preda', 'scuote', 'barcolla', 'gioca']) F[k] = Math.max(0, F[k] - dt);

    if (F.fase === 'appare') { F.alfa = Math.min(1, F.alfa + dt / 0.8); if (F.alfa >= 1) F.fase = ''; }
    if (F.fase === 'congedo') {
      F.alfa -= dt / 0.8;
      if (Math.random() < 0.8) G.emetti('luce', F.x + rnd(-40, 40), F.y + rnd(-30, 20), rnd(-20, 20), rnd(-160, -60), 0.8, rnd(5, 10));
      if (F.alfa <= 0) { F.attivo = false; return; }
    }
    if (F.elettrico > 0 && Math.random() < 0.5) G.emetti('scintilla', F.x + rnd(-40, 40), F.y + rnd(-30, 20), rnd(-150, 150), rnd(-150, 150), 0.25, 1.2, { col: '#fff1a0' });
    if (F.codaFumo > 0 && Math.random() < 0.5) G.emetti('fumo', F.x - F.verso * 1.9 * U, F.y - 0.8 * U, rnd(-10, 10), -40, 1.2, 10);

    if (F.ghiacciato) { if (!S.gelo) F.ghiacciato = false; else return; }
    if (F.caduta) {
      F.vy += 1800 * dt; F.y += F.vy * dt;
      if (F.y >= H - 50) { F.y = H - 50; F.caduta = false; F.vy = 0; F.stordito = 2.5; }
      return;
    }

    const vo = S.strumenti.find(s => s.tipo === 'vortice');
    if (!F.risucchio && vo && Math.hypot(F.x - vo.x, F.y - vo.y) < vo.R * 0.6) F.risucchio = { a: Math.atan2(F.y - vo.y, F.x - vo.x), r: Math.hypot(F.x - vo.x, F.y - vo.y) };
    if (F.risucchio) {
      if (!vo) { F.risucchio = null; F.barcolla = 2; }
      else {
        F.risucchio.a += dt * 6; F.risucchio.r = Math.max(50, F.risucchio.r - dt * 80);
        F.x = vo.x + Math.cos(F.risucchio.a) * F.risucchio.r; F.y = vo.y + Math.sin(F.risucchio.a) * F.risucchio.r;
        F.rotazione += dt * 9; F.posa = 'salto';
        return;
      }
    }
    if (F.salto) {
      const s = F.salto; s.t += dt; const k = Math.min(1, s.t / s.d);
      F.x = lerp(s.x0, s.x1, k); F.y = lerp(s.y0, s.y1, k) - Math.sin(Math.PI * k) * s.h; F.posa = 'salto';
      if (k >= 1) F.salto = null;
      return;
    }
    if (F.rotola) {
      F.x += F.vx * dt; F.y += F.vy * dt;
      F.vx *= Math.pow(0.08, dt); F.vy *= Math.pow(0.08, dt);
      F.rotazione += F.vx * dt / 25 + Math.sign(F.vx || 1) * dt * 2;
      if (F.x < 50 || F.x > W - 50) { F.x = clamp(F.x, 50, W - 50); F.vx = -F.vx * 0.5; }
      if (F.y < 60 || F.y > H - 40) { F.y = clamp(F.y, 60, H - 40); F.vy = -F.vy * 0.5; }
      if (Math.hypot(F.vx, F.vy) < 70) { F.rotola = false; F.rotazione = 0; F.scuote = 0.6; }
      F.posa = 'salto';
      return;
    }
    F.rotazione = 0;
    if (F.stordito > 0 || F.scuote > 0) { F.posa = 'piedi'; F.vx = F.vy = 0; return; }

    // ---- scelta del bersaglio ----
    const mani = [...G.mani.values()].filter(m => m.presente);
    let vicina = null, best = Infinity;
    for (const m of mani) { const d = Math.hypot(m.centro.x - F.x, m.centro.y - F.y); if (d < best) { best = d; vicina = m; } }
    let tx = F.x, ty = F.y, posa = 'piedi', guarda = 0, k = 14;
    F.tremo = 0;
    const dita = S.strumenti.find(s => s.tipo === 'dita');
    const dorme = G.ora - (G.ultimaMagia || 0) > G.C.FAMIGLIO_SONNO && mani.every(m => m.velocita < 300);

    if (S.temporale) {
      if (vicina) { tx = vicina.centro.x; ty = vicina.centro.y + vicina.dim * 1.1; } else { tx = 90; ty = H - 50; }
      posa = 'basso'; F.tremo = 1;
    } else if (S.carta && S.carta.fase === 'brucia') {
      tx = W / 2; ty = H / 2; posa = 'basso'; F.tremo = 0.6;
    } else if (S.evoc.falo) {
      const fa = S.evoc.falo; tx = fa.x + 120; ty = H - 52;
      posa = Math.hypot(tx - F.x, ty - F.y) < 40 ? 'dorme' : 'piedi'; guarda = -1;
    } else if (dita && dita.scia.length) {
      const indietro = dita.scia.find(q => G.ora - q.t < 0.35) || dita.scia[dita.scia.length - 1];
      tx = indietro.x; ty = indietro.y + U; k = 20;
    } else if (S.evoc.foglie && !S.evoc.foglie.via) {
      let fb = null, fd = Infinity; for (const b of S.evoc.foglie.b) { const d = Math.hypot(b.x - F.x, b.y - F.y); if (d < fd) { fd = d; fb = b; } }
      if (fb) { tx = fb.x; ty = fb.y + 0.6 * U; k = 18; if (fd < 70 && Math.random() < dt * 2) salta(fb.x + rnd(-60, 60), fb.y, 60, 0.35); }
    } else if (S.evoc.corde && !S.evoc.corde.via) {
      const co = S.evoc.corde, fu = F.funambolo;
      if (F.x > co.x1 - 70) fu.dir = -1; else if (F.x < co.x0 + 70) fu.dir = 1;
      ty = co.ys[0] - 0.85 * U;
      if (Math.abs(F.y - ty) > 30) { tx = clamp(F.x, co.x0 + 70, co.x1 - 70); }
      else {
        tx = F.x + fu.dir * 140; k = 8;
        const passo = Math.floor(F.anim / Math.PI);
        if (passo !== fu.ultimoPasso) { fu.ultimoPasso = passo; G.pizzicaCorda(0, 300, (F.x - co.x0) / (co.x1 - co.x0)); }
      }
    } else if (S.evoc.sfera) {
      const sf = S.evoc.sfera, a = Math.atan2(F.y - sf.y, F.x - sf.x) || 0;
      const lato = Math.cos(a) >= 0 ? 1 : -1;
      tx = sf.x + lato * (sf.r + 1.65 * U); ty = sf.y + 0.4 * U; guarda = -lato;
      if (Math.hypot(tx - F.x, ty - F.y) < 20) F.elettrico = Math.max(F.elettrico, 0.3);
    } else if (S.evoc.nuvola && !S.evoc.nuvola.via) {
      const nu = S.evoc.nuvola; tx = nu.x + Math.sin(G.scena.t * 0.7) * 90; ty = H - 50;
      F.prossimoGioco -= dt;
      if (F.prossimoGioco <= 0 && Math.abs(F.y - ty) < 30) { F.prossimoGioco = rnd(3, 6); F.gioca = 0.9; }
      if (F.gioca > 0) { F.rotazione = (1 - F.gioca / 0.9) * 6.283 * F.verso; if (F.gioca < 0.05) F.scuote = 0.6; }
    } else if (dorme) {
      posa = 'dorme'; tx = F.x; ty = F.y;
    } else if (vicina) {
      const fermo = vicina.aperta && vicina.velocita < 140;
      if (fermo && !F.palmoDa) F.palmoDa = G.ora;
      if (!fermo) F.palmoDa = 0;
      if (F.palmoDa && G.ora - F.palmoDa > 1 && best < 360) {
        tx = vicina.p[9].x; ty = vicina.p[9].y - 0.75 * U; posa = 'seduto'; k = 22;
      } else {
        const lato = F.x < vicina.centro.x ? -1 : 1;
        tx = vicina.centro.x + lato * vicina.dim * 1.7; ty = vicina.centro.y - vicina.dim * 0.1; guarda = -lato;
      }
    }

    // ---- movimento a molla ----
    const c = 2 * Math.sqrt(k);
    F.vx += ((tx - F.x) * k - F.vx * c) * dt; F.vy += ((ty - F.y) * k - F.vy * c) * dt;
    const v = Math.hypot(F.vx, F.vy); if (v > 900) { F.vx *= 900 / v; F.vy *= 900 / v; }
    if (F.barcolla > 0) F.vx += Math.sin(G.scena.t * 9) * 300 * dt;
    F.x += F.vx * dt; F.y += F.vy * dt;
    F.x = clamp(F.x, 40, W - 40); F.y = clamp(F.y, 60, H - 40);
    if (Math.abs(F.vx) > 50) F.verso = Math.sign(F.vx); else if (guarda) F.verso = guarda;
    F.velocita = v;
    if (posa === 'piedi' && v < 30 && !vicina) posa = 'piedi';
    F.posa = posa;
    F.anim += dt * (v > 30 ? 4 + v / 35 : 0);
    if (v > 120 && Math.random() < 0.4) G.emetti('luce', F.x - F.verso * U * 1.2, F.y + rnd(-10, 10), rnd(-20, 20), rnd(-30, 10), 0.6, rnd(4, 8));
  };

  // ---------- Disegno ----------
  function corpo(ctx, posa, anim, mov) {
    const gr = ctx.createLinearGradient(0, -1.4, 0, 0.8);
    gr.addColorStop(0, '#fff6d2'); gr.addColorStop(1, '#ffb24c');
    ctx.fillStyle = gr; ctx.strokeStyle = gr;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (posa === 'dorme') {
      ctx.beginPath(); ctx.ellipse(0, 0.25, 0.95, 0.55, 0, 0, 6.283); ctx.fill();
      ctx.lineWidth = 0.42; ctx.beginPath(); ctx.ellipse(0.05, 0.3, 1.05, 0.62, 0, 0.3, 2.9); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-0.92, 0.42, 0.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = gr;
      ctx.save(); ctx.translate(0.55, -0.05); ctx.rotate(0.35); ctx.scale(0.75, 0.75); testa(ctx, true); ctx.restore();
      return;
    }
    const sedere = posa === 'seduto', basso = posa === 'basso', salto = posa === 'salto';
    // coda
    ctx.save(); ctx.translate(-0.75, -0.1);
    ctx.rotate((basso ? 0.7 : sedere ? 0.5 : 0) + Math.sin(anim * 0.6 + G.scena.t * 3) * 0.12);
    ctx.beginPath(); ctx.moveTo(0, -0.15); ctx.quadraticCurveTo(-0.65, -1.0, -1.25, -0.65); ctx.quadraticCurveTo(-0.8, 0.25, 0, 0.12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-1.12, -0.62, 0.17, 0, 6.283); ctx.fill(); ctx.fillStyle = gr;
    ctx.restore();
    // zampe
    ctx.lineWidth = 0.17;
    const zampe = [[-0.55, 0], [-0.35, Math.PI], [0.42, Math.PI], [0.6, 0]];
    for (const [zx, of] of zampe) {
      let ang = mov ? Math.sin(anim + of) * 0.55 : 0, L = 0.62;
      if (salto) ang = zx < 0 ? 0.9 : -0.9;
      if (sedere && zx < 0) { L = 0.3; ang = 1.2; }
      if (basso) L = 0.4;
      ctx.beginPath(); ctx.moveTo(zx, 0.2); ctx.lineTo(zx + Math.sin(ang) * L, 0.2 + Math.cos(ang) * L); ctx.stroke();
    }
    // corpo
    ctx.save();
    if (sedere) { ctx.translate(-0.4, 0.3); ctx.rotate(-0.45); ctx.translate(0.4, -0.3); }
    if (basso) ctx.translate(0, 0.2);
    ctx.beginPath(); ctx.ellipse(0, 0, 0.85, 0.42, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.62, -0.2, 0.36, 0.32, 0, 0, 6.283); ctx.fill();
    testa(ctx, false, basso);
    ctx.restore();
  }
  function testa(ctx, occhiChiusi, basso) {
    ctx.save();
    if (basso) { ctx.translate(0.1, 0.25); ctx.rotate(0.15); }
    ctx.beginPath();
    const pts = [[0.62, -0.62], [0.74, -0.95], basso ? [0.5, -1.15] : [0.82, -1.35], [0.98, -0.98], [1.08, -1.0], basso ? [0.85, -1.2] : [1.17, -1.38], [1.27, -0.9], [1.36, -0.62], [1.75, -0.42], [1.32, -0.22], [0.86, -0.14], [0.6, -0.3]];
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a2a05'; ctx.strokeStyle = '#5a2a05'; ctx.lineWidth = 0.06;
    if (occhiChiusi) { ctx.beginPath(); ctx.arc(1.18, -0.62, 0.08, 0.2, Math.PI - 0.2); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(1.2, -0.62, 0.065, 0, 6.283); ctx.fill(); }
    ctx.beginPath(); ctx.arc(1.73, -0.42, 0.06, 0, 6.283); ctx.fill();
    ctx.restore();
  }

  function volpe(ctx, x, y, a) {
    const SP = G.sprites();
    ctx.save();
    ctx.globalAlpha = a * 0.45; ctx.globalCompositeOperation = 'lighter';
    const r = U * 2.8; ctx.drawImage(SP.luce, x - r, y - r, r * 2, r * 2);
    ctx.restore();
    ctx.save();
    ctx.translate(x + (F.tremo ? rnd(-1.5, 1.5) * F.tremo : 0) + (F.scuote > 0 ? Math.sin(G.scena.t * 60) * 4 : 0), y + (F.posa === 'piedi' && F.velocita < 30 ? Math.sin(G.scena.t * 2) * 2 : 0));
    ctx.scale(U, U);
    if (F.verso < 0) ctx.scale(-1, 1);
    ctx.rotate(F.rotazione * F.verso);
    ctx.globalAlpha = a * 0.95;
    ctx.shadowColor = 'rgba(255,180,80,0.9)'; ctx.shadowBlur = 16;
    corpo(ctx, F.posa, F.anim, F.velocita > 30);
    ctx.shadowBlur = 0;
    if (F.preda > 0) { ctx.save(); ctx.translate(1.75, -0.38); ctx.rotate(1.2); ctx.fillStyle = '#d6f3ff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.lineTo(0.18, 0); ctx.lineTo(0, 0.3); ctx.lineTo(-0.18, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    if (F.elettrico > 0) {
      ctx.strokeStyle = '#fff1a0'; ctx.lineWidth = 0.06; ctx.globalAlpha = a * Math.min(1, F.elettrico);
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const t = i / 16 * 6.283, bx = Math.cos(t) * 0.9, by = Math.sin(t) * 0.48, l = rnd(0.15, 0.4); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(t) * l, by + Math.sin(t) * l); }
      ctx.stroke();
    }
    if (G.scena.eco && F.posa !== 'dorme') {
      ctx.strokeStyle = '#e3c27e'; ctx.lineWidth = 0.06; ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin(G.scena.t * 12));
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(1.95, -0.7 + i * 0.25); ctx.lineTo(2.1, -0.62 + i * 0.25); ctx.lineTo(2.25, -0.72 + i * 0.25); ctx.stroke(); }
    }
    if (F.stordito > 0) {
      ctx.fillStyle = '#fff1a0'; ctx.globalAlpha = a;
      for (let i = 0; i < 3; i++) { const t = G.scena.t * 4 + i * 2.094, sx = 0.9 + Math.cos(t) * 0.6, sy = -1.45 + Math.sin(t) * 0.18; stella(ctx, sx, sy, 0.16); }
    }
    if (F.ghiacciato) {
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(190,235,255,0.45)'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.05;
      ctx.beginPath(); ctx.roundRect(-2.2, -1.65, 4.2, 2.65, 0.25); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.9, -1.3); ctx.lineTo(-1.2, -1.45); ctx.moveTo(1.2, 0.7); ctx.lineTo(1.7, 0.4); ctx.stroke();
    }
    ctx.restore();
    if (F.posa === 'dorme') {
      ctx.save(); ctx.fillStyle = '#e3c27e'; ctx.font = 'italic 600 18px "Palatino Linotype", Palatino, serif';
      for (let i = 0; i < 3; i++) { const t = (G.scena.t * 0.5 + i / 3) % 1; ctx.globalAlpha = a * Math.sin(t * Math.PI); ctx.fillText('z', x + F.verso * (20 + t * 30), y - 30 - t * 50); }
      ctx.restore();
    }
  }
  function stella(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  F.disegna = function (ctx) {
    if (!F.attivo) return;
    let a = F.alfa * (F.tremola > 0 ? 0.25 + 0.75 * Math.random() : 1);
    const nb = G.densitaNebbia(F.x, F.y);
    if (nb > 0.45) {
      // nella nebbia si vedono solo gli occhi
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff1a0'; ctx.globalAlpha = a;
      const ex = F.x + F.verso * 1.2 * U, ey = F.y - 0.62 * U;
      ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, 6.283); ctx.arc(ex - F.verso * 9, ey + 1, 3.5, 0, 6.283); ctx.fill(); ctx.restore();
      return;
    }
    volpe(ctx, F.x, F.y, a);
    const ca = G.scena.strumenti.find(s => s.tipo === 'caleido');
    if (ca && ca.alfa > 0.1) {
      const cx = G.W / 2, cy = G.H / 2, w = Math.PI / 4;
      for (let i = 1; i < 8; i++) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * w); if (i % 2) ctx.scale(1, -1); ctx.translate(-cx, -cy);
        volpe(ctx, F.x, F.y, a * ca.alfa * 0.8); ctx.restore();
      }
    }
  };
})(window.GLIFI);
