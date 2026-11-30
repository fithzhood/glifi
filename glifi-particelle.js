'use strict';
// Particelle, sprite luminosi, fulmini e rumore: i mattoni con cui sono fatte le magie.
(function (G) {
  const rnd = (a, b) => a + Math.random() * (b - a);
  G.rnd = rnd;
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  G.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  // ---------- Sprite radiali ----------
  function sprite(stops, lato = 64) {
    const c = document.createElement('canvas'); c.width = c.height = lato;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(lato / 2, lato / 2, 0, lato / 2, lato / 2, lato / 2);
    for (const [o, col] of stops) g.addColorStop(o, col);
    x.fillStyle = g; x.fillRect(0, 0, lato, lato);
    return c;
  }
  let SP = null;
  function sprites() {
    if (SP) return SP;
    SP = {
      fuocoG: sprite([[0, 'rgba(255,250,220,1)'], [0.3, 'rgba(255,214,120,0.8)'], [1, 'rgba(255,140,40,0)']]),
      fuocoA: sprite([[0, 'rgba(255,190,90,0.95)'], [0.4, 'rgba(255,120,30,0.6)'], [1, 'rgba(200,50,10,0)']]),
      fuocoR: sprite([[0, 'rgba(230,80,20,0.8)'], [0.5, 'rgba(150,30,10,0.4)'], [1, 'rgba(80,10,5,0)']]),
      luce: sprite([[0, 'rgba(255,246,210,1)'], [0.35, 'rgba(227,194,126,0.7)'], [1, 'rgba(227,194,126,0)']]),
      brina: sprite([[0, 'rgba(240,252,255,1)'], [0.4, 'rgba(168,230,255,0.6)'], [1, 'rgba(120,200,255,0)']]),
      lampo: sprite([[0, 'rgba(255,255,240,1)'], [0.35, 'rgba(255,241,160,0.6)'], [1, 'rgba(143,211,255,0)']]),
      salvia: sprite([[0, 'rgba(235,255,240,0.9)'], [0.4, 'rgba(184,232,196,0.5)'], [1, 'rgba(184,232,196,0)']]),
      fumo: sprite([[0, 'rgba(120,115,110,0.55)'], [0.6, 'rgba(100,95,90,0.25)'], [1, 'rgba(90,85,80,0)']]),
      vapore: sprite([[0, 'rgba(235,240,245,0.6)'], [1, 'rgba(235,240,245,0)']]),
    };
    return SP;
  }
  G.sprites = sprites;

  // ---------- Particelle ----------
  const P = G.particelle = [];
  const ADDITIVE = { fuoco: 1, fiamma: 1, scintilla: 1, luce: 1, brina: 1, lampo: 1, salvia: 1 };

  G.emetti = function (tipo, x, y, vx, vy, vita, r, extra) {
    if (P.length >= G.C.MAX_PARTICELLE) P.splice(0, P.length - G.C.MAX_PARTICELLE + 1);
    const p = { tipo, x, y, vx, vy, vita, max: vita, r, rot: Math.random() * 6.28, fase: Math.random() * 6.28 };
    if (extra) Object.assign(p, extra);
    P.push(p);
    return p;
  };
  G.esplosione = function (tipo, x, y, n, vmin, vmax, vita, r) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = rnd(vmin, vmax);
      G.emetti(tipo, x, y, Math.cos(a) * v, Math.sin(a) * v, vita * rnd(0.6, 1.2), r * rnd(0.6, 1.3));
    }
  };

  G.aggiornaParticelle = function (dt, campi) {
    const H = G.H;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      if (p.attaccata) continue; // neve sulle mani: la muove la nuvola
      p.vita -= dt;
      if (p.vita <= 0) { P.splice(i, 1); continue; }
      const k = (d) => Math.pow(d, dt * 60);
      switch (p.tipo) {
        case 'fuoco': case 'fiamma': p.vy -= 170 * dt; p.vx *= k(0.95); p.vy *= k(0.97); p.vx += rnd(-30, 30) * dt; break;
        case 'scintilla': p.vy += 320 * dt; p.vx *= k(0.98); break;
        case 'fumo': p.vy -= 35 * dt; p.vx *= k(0.97); p.vy *= k(0.98); p.vx += Math.sin(p.fase + p.vita * 2) * 10 * dt; break;
        case 'vapore': p.vy -= 50 * dt; p.vx *= k(0.96); break;
        case 'cenere': p.vy += 35 * dt; p.vx += Math.sin(p.fase + p.vita * 3) * 30 * dt; p.vx *= k(0.98); p.vy *= k(0.985); p.rot += dt * 3; break;
        case 'goccia': p.vy += 260 * dt; break;
        case 'coriandolo': p.vy += 260 * dt; p.vx *= k(0.96); p.vy *= k(0.97); p.vx += Math.sin(p.fase + p.vita * 7) * 90 * dt; p.rot += dt * 6; break;
        case 'cuore': p.vx *= k(0.95); p.vy *= k(0.985); p.rot = Math.sin(p.fase + p.vita * 4) * 0.3; break;
        case 'neve':
          if (p.posata) { p.vx = 0; p.vy = 0; break; }
          p.vy += (75 - p.vy) * Math.min(1, dt * 1.5);
          p.vx += (Math.sin(p.fase + p.vita * 1.7) * 28 - p.vx) * Math.min(1, dt * 1.2);
          if (p.y >= H - 4 - p.r) { p.y = H - 4 - p.r; p.posata = true; p.vita = Math.min(p.vita, 9); }
          break;
        default: p.vx *= k(0.94); p.vy *= k(0.94);
      }
      if (campi) for (const f of campi) f(p, dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  };

  G.disegnaParticelle = function (ctx) {
    const S = sprites();
    ctx.save();
    // passata normale
    for (const p of P) {
      const f = p.vita / p.max;
      if (ADDITIVE[p.tipo]) continue;
      if (p.tipo === 'fumo' || p.tipo === 'vapore') {
        const r = p.r * (1 + (1 - f) * 2.2);
        ctx.globalAlpha = (p.tipo === 'fumo' ? 0.55 : 0.35) * f;
        ctx.drawImage(S[p.tipo], p.x - r, p.y - r, r * 2, r * 2);
      } else if (p.tipo === 'cenere') {
        ctx.globalAlpha = Math.min(1, f * 2); ctx.fillStyle = p.col || '#2e2722';
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); ctx.restore();
      } else if (p.tipo === 'neve') {
        ctx.globalAlpha = Math.min(1, f * 3) * 0.95; ctx.fillStyle = '#f4f9ff';
        if (p.r > 3.1) {
          // i fiocchi più grandi sono cristalli a sei punte
          ctx.strokeStyle = '#f4f9ff'; ctx.lineWidth = 1; ctx.beginPath();
          for (let i = 0; i < 3; i++) { const a = p.rot + i * Math.PI / 3, r = p.r * 1.6; ctx.moveTo(p.x - Math.cos(a) * r, p.y - Math.sin(a) * r); ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
          ctx.stroke(); ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, 6.283); ctx.fill();
        } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
      } else if (p.tipo === 'goccia') {
        ctx.globalAlpha = Math.min(1, f * 2) * 0.7; ctx.strokeStyle = '#cfeeff'; ctx.lineWidth = p.r;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - Math.min(30, p.vy * 0.05)); ctx.stroke();
      } else if (p.tipo === 'coriandolo') {
        ctx.globalAlpha = Math.min(1, f * 3); ctx.fillStyle = p.col;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.cos(p.fase + p.vita * 9), 1);
        ctx.fillRect(-p.r * 0.5, -p.r * 0.3, p.r, p.r * 0.6); ctx.restore();
      } else if (p.tipo === 'cuore') {
        ctx.globalAlpha = Math.min(1, f * 2); ctx.fillStyle = '#ff8fab';
        const r = p.r * (0.7 + 0.3 * f);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath();
        ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.4);
        ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.4, -r * 0.1, 0, r * 0.9); ctx.fill(); ctx.restore();
      } else if (p.tipo === 'polvere') {
        ctx.globalAlpha = f * 0.8; ctx.fillStyle = '#d9f2df';
        ctx.fillRect(p.x, p.y, p.r, p.r);
      }
    }
    // passata additiva
    ctx.globalCompositeOperation = 'lighter';
    for (const p of P) {
      if (!ADDITIVE[p.tipo]) continue;
      const f = p.vita / p.max;
      if (p.tipo === 'scintilla') {
        ctx.globalAlpha = f; ctx.strokeStyle = p.col || '#ffd27a'; ctx.lineWidth = p.r;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
        continue;
      }
      let img, r = p.r;
      if (p.tipo === 'fuoco' || p.tipo === 'fiamma') {
        img = f > 0.62 ? S.fuocoG : f > 0.3 ? S.fuocoA : S.fuocoR;
        r = p.r * (0.35 + 0.65 * f) * (p.tipo === 'fiamma' ? 0.85 + 0.25 * Math.sin(p.fase + p.vita * 18) : 1);
        ctx.globalAlpha = Math.min(1, f * 1.4);
      } else { img = S[p.tipo]; ctx.globalAlpha = f; r = p.r * (0.5 + 0.5 * f); }
      ctx.drawImage(img, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.restore();
  };

  // ---------- Fulmini (spostamento del punto medio, con rami) ----------
  G.fulmine = function (x1, y1, x2, y2, opz = {}) {
    const rami = opz.rami ?? 3, out = [];
    function linea(ax, ay, bx, by, prof, spessore) {
      let pts = [{ x: ax, y: ay }, { x: bx, y: by }];
      let sp = Math.hypot(bx - ax, by - ay) * (opz.spostamento ?? 0.22);
      for (let k = 0; k < prof; k++) {
        const nuovi = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const nx = -(b.y - a.y), ny = b.x - a.x, l = Math.hypot(nx, ny) || 1;
          const o = rnd(-sp, sp);
          nuovi.push({ x: mx + nx / l * o, y: my + ny / l * o }, b);
        }
        pts = nuovi; sp *= 0.52;
      }
      out.push({ pts, spessore });
      return pts;
    }
    const tronco = linea(x1, y1, x2, y2, 6, 1);
    for (let r = 0; r < rami; r++) {
      const i = Math.floor(rnd(0.15, 0.75) * tronco.length);
      const a = tronco[i], b = tronco[Math.min(tronco.length - 1, i + 4)];
      const dir = Math.atan2(b.y - a.y, b.x - a.x) + rnd(-0.9, 0.9);
      const L = Math.hypot(x2 - x1, y2 - y1) * rnd(0.15, 0.4);
      linea(a.x, a.y, a.x + Math.cos(dir) * L, a.y + Math.sin(dir) * L, 4, 0.5);
    }
    return out;
  };
  G.disegnaFulmine = function (ctx, f, alfa, scala = 1, colore = '#8fd3ff') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, a, col] of [[10, 0.12, colore], [4, 0.4, '#fff1a0'], [1.6, 1, '#ffffff']]) {
      ctx.strokeStyle = col;
      for (const l of f) {
        ctx.globalAlpha = a * alfa; ctx.lineWidth = w * l.spessore * scala;
        ctx.beginPath(); ctx.moveTo(l.pts[0].x, l.pts[0].y);
        for (let i = 1; i < l.pts.length; i++) ctx.lineTo(l.pts[i].x, l.pts[i].y);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // ---------- Rumore a valori, liscio ----------
  const RG = 256, griglia = new Float32Array(RG * RG);
  for (let i = 0; i < griglia.length; i++) griglia[i] = Math.random();
  const sm = t => t * t * (3 - 2 * t);
  G.rumore = function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
    const g = (a, b) => griglia[((b & 255) * RG) + (a & 255)];
    const a = g(xi, yi), b = g(xi + 1, yi), c = g(xi, yi + 1), d = g(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  G.rumoreFrattale = (x, y) => G.rumore(x, y) * 0.6 + G.rumore(x * 2.1 + 17, y * 2.1 + 9) * 0.3 + G.rumore(x * 4.3 + 5, y * 4.3 + 31) * 0.1;

  G.tela = function (w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
})(window.GLIFI);
