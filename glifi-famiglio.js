'use strict';
// I famigli: volpe, gufo, pipistrello e draghetto, creature di luce. Seguono la bacchetta,
// dormono, reagiscono alle magie, e quando ne arriva uno nuovo si salutano o si azzuffano.
(function (G) {
  const { rnd, clamp, lerp } = G;
  const U = 36; // unità di disegno in pixel
  const SPECIE = ['volpe', 'gufo', 'pipistrello', 'draghetto'];
  const VOLANTI = { gufo: true, pipistrello: true };
  const PAL = {
    volpe:       { pelo: ['#ffd27f', '#ff9f43'], crema: '#fff4dc', bordo: '#c9692a', alone: 'rgba(255,190,90,0.8)' },
    gufo:        { pelo: ['#d9b48a', '#9a6e45'], crema: '#fbf0dc', bordo: '#6b4526', alone: 'rgba(255,215,150,0.7)' },
    pipistrello: { pelo: ['#a99bd0', '#5f5287'], crema: '#e6ddf5', bordo: '#3b2f5e', alone: 'rgba(190,170,255,0.75)' },
    draghetto:   { pelo: ['#a7ecc0', '#3fb27a'], crema: '#fff3cc', bordo: '#2c7a55', alone: 'rgba(150,255,190,0.7)' },
  };
  const ROSA = '#ff9fb0', OCCHI = '#3b1d0a';

  function crea(specie) {
    const P = PAL[specie], PELO = P.pelo, CREMA = P.crema, BORDO = P.bordo;
    const vola = !!VOLANTI[specie];
    const F = {
      specie, attivo: false, fase: '', alfa: 0, x: 0, y: 0, vx: 0, vy: 0, verso: 1, anim: 0, posa: 'piedi', rotazione: 0,
      codaFumo: 0, elettrico: 0, tremola: 0, stordito: 0, preda: 0, scuote: 0, barcolla: 0, gioca: 0, prossimoGioco: 4,
      ghiacciato: false, caduta: false, salto: null, rotola: false, risucchio: null, palmoDa: 0, tremo: 0,
      funambolo: { dir: 1, ultimoPasso: 0 }, inter: null, nascosto: false, fase0: rnd(0, 6.28),
    };

    F.evoca = function (x, y) {
      G.suona('spirito', { tono: { volpe: 1, gufo: 0.85, pipistrello: 1.3, draghetto: 1.1 }[specie] });
      Object.assign(F, { attivo: true, fase: 'appare', alfa: 0, x, y: y - 60, vx: 0, vy: 0, ghiacciato: false, caduta: false, salto: null, rotola: false, risucchio: null, stordito: 0, inter: null, nascosto: false });
      for (let i = 0; i < 50; i++) { const a = rnd(0, 6.28), r = rnd(40, 120); G.emetti('luce', x + Math.cos(a) * r, y - 60 + Math.sin(a) * r, -Math.cos(a) * r * 2, -Math.sin(a) * r * 2, 0.5, rnd(6, 12)); }
    };
    F.congeda = function () { if (F.attivo && F.fase !== 'congedo') { F.fase = 'congedo'; F.inter = null; G.suona('congedo'); } };

    F.naso = function () {
      if (F.posa === 'dorme') return { x: F.x + F.verso * 0.75 * U, y: F.y };
      return { x: F.x + F.verso * 0.95 * U, y: F.y - 0.4 * U };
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
          if (dd < d.R && !F.ghiacciato) { const k = 1 - dd / d.R; F.vx = (F.x - d.x) / (dd || 1) * 900 * k + 200 * Math.sign(F.x - d.x || 1); F.vy = (F.y - d.y) / (dd || 1) * 500 * k; F.rotola = true; F.salto = null; G.suona('rimbalzo'); }
          break;
        case 'saetta': F.elettrico = 3; G.suona('zap', { tono: 1.4 }); break;
        case 'dardo': F.preda = 2.2; break;
        case 'contromagia': F.tremola = 0.6; F.ghiacciato = false; F.risucchio = null; break;
        case 'congelato': F.ghiacciato = true; F.salto = null; F.rotola = false; break;
        case 'frantumi': if (F.ghiacciato) { F.ghiacciato = false; F.caduta = true; F.vy = -250; F.vx = 0; } break;
        case 'disgelo': if (F.ghiacciato) { F.ghiacciato = false; F.scuote = 0.9; } break;
        case 'rilascio':
          if (F.risucchio) { const a = F.risucchio.a; F.risucchio = null; F.vx = Math.cos(a) * 900; F.vy = Math.sin(a) * 900; F.rotola = true; F.barcolla = 2.5; }
          break;
        case 'tuono': if (!F.salto && !F.ghiacciato) salta(F.x, F.y, 35, 0.25); break;
        case 'capriola': if (!F.ghiacciato) { salta(F.x, F.y - 10, 95, 0.6); F.salto.giro = true; } break;
        case 'stupore': F.scuote = 0.5; break;
        // colpo sul vetro o vetro che si rompe: salto all'indietro e un attimo di spavento
        case 'colpo': if (!F.ghiacciato) { salta(F.x + Math.sign(F.x - (d.x ?? F.x - 1) || 1) * 160, F.y - 10, 110, 0.5); F.spavento = 1.2; } break;
      }
    };
    function salta(x1, y1, h, d) {
      F.salto = { x0: F.x, y0: F.y, x1: clamp(x1, 60, G.W - 60), y1: clamp(y1, 80, G.H - 50), h, d, t: 0 };
      if (h > 40) G.suona('salto', { tono: 1.2 });
      F.verso = Math.sign(x1 - F.x) || F.verso;
    }
    F.salta = salta;

    // ---- saluto o zuffa con un altro famiglio ----
    function incontro(dt) {
      const I = F.inter, altro = I.a === F ? I.b : I.a, lato = I.a === F ? -1 : 1;
      if (!altro.attivo || altro.fase === 'congedo') { F.inter = null; F.nascosto = false; return false; }
      if (I.t < 0) return false; // il nuovo arrivato sta ancora comparendo
      const t = I.t, W = G.W, H = G.H;
      if (t < 0.8) {
        // si vengono incontro e si guardano
        const tx = clamp(I.mx + lato * U * 1.1, 60, W - 60), ty = clamp(I.my, 80, H - 50);
        F.vx += ((tx - F.x) * 22 - F.vx * 9) * dt; F.vy += ((ty - F.y) * 22 - F.vy * 9) * dt;
        F.x += F.vx * dt; F.y += F.vy * dt; F.verso = -lato; F.posa = 'piedi'; F.velocita = Math.hypot(F.vx, F.vy);
        F.anim += dt * 10;
        return true;
      }
      if (I.tipo === 'saluto') {
        // saltelli felici e cuoricini, poi si torna a fare i fatti propri
        F.posa = 'seduto'; F.verso = -lato; F.velocita = 0;
        F.yRimbalzo = -Math.abs(Math.sin((t - 0.8) * 7 + (lato > 0 ? 0.6 : 0))) * 18;
        if (I.a === F && !I.cuori) { I.cuori = true; G.suona('contento'); for (let i = 0; i < 8; i++) G.emetti('cuore', I.mx + rnd(-30, 30), I.my - 40 + rnd(-20, 10), rnd(-40, 40), rnd(-90, -40), 1.6, rnd(6, 10)); }
        if (t > 2) { F.inter = null; F.yRimbalzo = 0; }
        return true;
      }
      // zuffa: spariscono in una nuvola di polvere, poi rotolano fuori storditi e fanno pace
      if (t < 2.2) {
        F.nascosto = true; F.x = I.mx + rnd(-8, 8); F.y = I.my + rnd(-8, 8); F.velocita = 0;
        if (I.a === F && Math.random() < dt * 9) G.suona(Math.random() < 0.5 ? 'rimbalzo' : 'tonfo', { tono: rnd(1.1, 1.6), vol: 0.6 });
        if (I.a === F && Math.random() < dt * 14) G.emetti('polvere', I.mx + rnd(-50, 50), I.my + rnd(-30, 30), rnd(-200, 200), rnd(-200, 100), 0.5, rnd(2, 4));
        return true;
      }
      if (F.nascosto) {
        F.nascosto = false; F.x = clamp(I.mx + lato * U * 2.2, 60, W - 60); F.y = clamp(I.my + 10, 80, H - 50);
        F.stordito = 1.1; F.schiaccia = 1; G.scuoti(0.15);
      }
      if (t > 3.3) {
        if (I.a === F) { G.suona('contento'); G.emetti('cuore', I.mx, I.my - 50, 0, -60, 1.5, 9); }
        F.inter = null;
      }
      return false;
    }

    F.aggiorna = function (dt) {
      if (!F.attivo) return;
      // battito di ciglia, orecchie che fremono, schiacciata dopo un atterraggio
      F.ciglia = (F.ciglia ?? 2) - dt;
      if (F.ciglia < -0.13) F.ciglia = rnd(2, 5);
      F.orecchio = (F.orecchio ?? 5) - dt;
      if (F.orecchio < -0.25) F.orecchio = rnd(4, 9);
      F.schiaccia = Math.max(0, (F.schiaccia || 0) - dt * 4);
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
      // il draghetto contento sbuffa fiammelle
      if (specie === 'draghetto' && (F.posa === 'seduto' || F.gioca > 0) && Math.random() < dt * 0.7) {
        const n = F.naso(); G.suona('fuoco2', { vol: 0.25, tono: 1.5 });
        for (let i = 0; i < 10; i++) G.emetti('fuoco', n.x, n.y, F.verso * rnd(60, 160), rnd(-40, 20), rnd(0.25, 0.45), rnd(6, 10));
      }

      if (F.ghiacciato) { if (!S.gelo) F.ghiacciato = false; else return; }
      if (F.caduta) {
        F.vy += 1800 * dt; F.y += F.vy * dt;
        if (F.y >= H - 50) { F.y = H - 50; F.caduta = false; F.vy = 0; F.stordito = 2.5; F.schiaccia = 1; G.suona('tonfo'); }
        return;
      }
      if (F.inter && incontro(dt)) return;
      F.yRimbalzo = 0;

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
        F.rotazione = s.giro ? k * 6.283 : 0;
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

      const X = S.extra || { aerei: [] };
      F.spavento = Math.max(0, (F.spavento || 0) - dt);
      const bolle = X.bolle && !X.bolle.via && X.bolle.lista.length ? X.bolle.lista : null;
      if (S.temporale) {
        if (vicina) { tx = vicina.centro.x; ty = vicina.centro.y + vicina.dim * 1.1; } else { tx = 90; ty = H - 50; }
        posa = 'basso'; F.tremo = 1;
      } else if (G.schermoNero && G.schermoNero() && !(X.carta && X.carta.pronta && X.carta.fase !== 'nero')) {
        // schermo nero: si mette al centro a fare luce, e aspetta
        tx = W / 2; ty = H * 0.62; posa = 'seduto';
      } else if (X.carta && X.carta.pronta) {
        // la carta si accartoccia: prima si spaventa, poi rincorre la pallina che cade
        if (X.carta.fase === 'chiudi') { posa = 'basso'; F.tremo = 0.8; }
        else { tx = X.carta.palla.x - 60; ty = Math.min(H - 50, X.carta.palla.y); k = 22; }
      } else if (F.spavento > 0) {
        posa = 'basso'; F.tremo = 0.6;
      } else if (bolle) {
        // rincorre la bolla più vicina e la fa scoppiare
        let bb = null, bd = Infinity; for (const b of bolle) { const d = Math.hypot(b.x - F.x, b.y - F.y); if (d < bd) { bd = d; bb = b; } }
        tx = bb.x; ty = bb.y + 0.5 * U; k = 16;
        if (bd < bb.r + U * 0.9 && G.scoppiaBolla) { G.scoppiaBolla(bb); if (!vola) salta(F.x + rnd(-30, 30), F.y, 45, 0.3); }
      } else if (X.aerei.some(a => a.tipo === 'aereo')) {
        const a = X.aerei.find(q => q.tipo === 'aereo'); tx = a.x - Math.cos(a.ang) * 70; ty = a.y + 30; k = 20;
      } else if (X.gru && !X.gru.via) {
        const gr = X.gru;
        if (gr.posata > 1) { tx = gr.x + 70; ty = gr.y + 55; posa = 'seduto'; guarda = -1; } // seduto a guardarla
        else { tx = gr.x - gr.verso * 80; ty = gr.y + 35; k = 16; if (!vola && Math.random() < dt * 0.8 && !F.salto) salta(gr.x, gr.y + 20, 70, 0.45); }
      } else if (X.prisma && !X.prisma.via) {
        // si siede accanto al prisma, nella luce
        tx = X.prisma.x + 95; ty = X.prisma.y + 45; posa = 'seduto'; guarda = -1;
        if (Math.random() < dt * 4) G.emetti('luce', F.x + rnd(-30, 30), F.y - rnd(10, 50), rnd(-20, 20), rnd(-40, -10), 0.7, rnd(4, 7));
      } else if (S.strumenti.some(s => s.tipo === 'coriandoli')) {
        // festa: saltelli vicino alla punta
        if (vicina) { tx = vicina.punta.x + 90; ty = vicina.punta.y + 80; }
        F.gioca = 0.3;
        if (!F.salto && Math.random() < dt * 1.6) salta(F.x + rnd(-40, 40), F.y, 55, 0.4);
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
        if (fb) { tx = fb.x; ty = fb.y + 0.6 * U; k = 18; if (!vola && fd < 70 && Math.random() < dt * 2) salta(fb.x + rnd(-60, 60), fb.y, 60, 0.35); }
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
        posa = 'dorme'; tx = F.x; ty = specie === 'pipistrello' ? 70 : F.y; // il pipistrello va ad appendersi in alto
      } else if (vicina) {
        const fermo = (vicina.aperta || vicina.bacchetta) && vicina.velocita < 140;
        if (fermo && !F.palmoDa) F.palmoDa = G.ora;
        if (!fermo) F.palmoDa = 0;
        if (F.palmoDa && G.ora - F.palmoDa > 1 && best < 360) {
          if (vicina.bacchetta) { const lato = F.x < vicina.punta.x ? -1 : 1; tx = vicina.punta.x + lato * U * 2; ty = vicina.punta.y + U * 0.5; guarda = -lato; } // accanto alla punta, non sopra
          else { tx = vicina.p[9].x; ty = vicina.p[9].y - 0.75 * U; }
          posa = 'seduto'; k = 22;
        } else {
          const lato = F.x < vicina.centro.x ? -1 : 1;
          tx = vicina.centro.x + lato * vicina.dim * 1.7; ty = vicina.centro.y - vicina.dim * 0.1; guarda = -lato;
        }
      }

      // in gruppo ognuno tiene il suo posto, per non stare uno sopra l'altro
      if (posa !== 'dorme') { const o = G.famiglio.posto(F); tx += o.x; ty += o.y; }
      // chi vola svolazza un po'; il pipistrello zigzaga
      if (vola && posa !== 'dorme' && posa !== 'seduto') {
        ty += Math.sin(S.t * 3 + F.fase0) * 10 - U * 0.4;
        if (specie === 'pipistrello') { tx += Math.sin(S.t * 5.3 + F.fase0) * 26; ty += Math.cos(S.t * 4.1) * 14; }
      }

      // ---- movimento a molla ----
      const c = 2 * Math.sqrt(k);
      F.vx += ((tx - F.x) * k - F.vx * c) * dt; F.vy += ((ty - F.y) * k - F.vy * c) * dt;
      const v = Math.hypot(F.vx, F.vy); if (v > 900) { F.vx *= 900 / v; F.vy *= 900 / v; }
      if (F.barcolla > 0) F.vx += Math.sin(G.scena.t * 9) * 300 * dt;
      F.x += F.vx * dt; F.y += F.vy * dt;
      F.x = clamp(F.x, 40, W - 40); F.y = clamp(F.y, 60, H - 40);
      if (Math.abs(F.vx) > 50) F.verso = Math.sign(F.vx); else if (guarda) F.verso = guarda;
      const inclTarget = vicina && v < 60 ? clamp((vicina.centro.y - F.y) / 400, -0.25, 0.25) : 0;
      F.inclina = (F.inclina || 0) + (inclTarget - (F.inclina || 0)) * Math.min(1, dt * 4);
      F.velocita = v;
      // vicino alla punta: contento, coi cuoricini
      if (posa === 'seduto' && F.posa !== 'seduto') G.suona('contento');
      if (posa === 'seduto' && Math.random() < dt * 1.6) G.emetti('cuore', F.x + F.verso * 0.6 * U + rnd(-12, 12), F.y - 1.6 * U, rnd(-15, 15), rnd(-50, -30), 1.4, rnd(5, 8));
      F.posa = posa;
      F.anim += dt * (v > 30 ? 4 + v / 35 : 0);
      if (v > 120 && Math.random() < 0.4) G.emetti('luce', F.x - F.verso * U * 1.2, F.y + rnd(-10, 10), rnd(-20, 20), rnd(-30, 10), 0.6, rnd(4, 8));
    };

    // ---------- Disegno: testa grande, occhioni, guance rosa ----------
    function espressione() {
      if (F.posa === 'dorme') return 'dorme';
      if (F.stordito > 0) return 'stordito';
      if (F.elettrico > 0 || F.preda > 0) return 'sorpreso';
      if (F.posa === 'basso') return 'paura';
      if (F.posa === 'seduto' || F.gioca > 0 || F.scuote > 0) return 'felice';
      return F.ciglia < 0 ? 'ciglia' : 'normale';
    }
    function pelo(ctx) {
      const g = ctx.createLinearGradient(0, -1.3, 0, 0.7);
      g.addColorStop(0, PELO[0]); g.addColorStop(1, PELO[1]);
      return g;
    }
    function forma(ctx, f, colore, bordo = true) {
      ctx.beginPath(); f(); ctx.fillStyle = colore; ctx.fill();
      if (bordo) { ctx.strokeStyle = BORDO; ctx.lineWidth = 0.05; ctx.stroke(); }
    }
    function guance(ctx, x1, y1, x2, y2) {
      ctx.globalAlpha *= 0.55; ctx.fillStyle = ROSA;
      ctx.beginPath(); ctx.ellipse(x1, y1, 0.12, 0.07, 0, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x2, y2, 0.1, 0.06, 0, 0, 6.283); ctx.fill();
      ctx.globalAlpha /= 0.55;
    }
    function coda(ctx, g, ang) {
      ctx.save(); ctx.translate(-0.55, 0.05); ctx.rotate(ang);
      // una nuvola di batuffoli, punta bianca
      const b = [[-0.3, -0.12, 0.32], [-0.62, -0.36, 0.36], [-0.82, -0.72, 0.32]];
      ctx.beginPath(); for (const [x, y, r] of b) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.283); }
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = BORDO; ctx.lineWidth = 0.05; ctx.stroke();
      ctx.fillStyle = g; for (const [x, y, r] of b) { ctx.beginPath(); ctx.arc(x, y, r - 0.04, 0, 6.283); ctx.fill(); }
      forma(ctx, () => ctx.arc(-0.92, -0.98, 0.2, 0, 6.283), CREMA);
      ctx.restore();
    }
    function zampa(ctx, x, y, ang, L) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.beginPath(); ctx.roundRect(-0.1, 0, 0.2, L, 0.1);
      ctx.fillStyle = PELO[1]; ctx.fill(); ctx.strokeStyle = BORDO; ctx.lineWidth = 0.05; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, L - 0.02, 0.12, 0.07, 0, 0, 6.283); ctx.fillStyle = CREMA; ctx.fill();
      ctx.restore();
    }
    function orecchio(ctx, x, y, ang, g, alto = 0.62, interno = ROSA) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      forma(ctx, () => { ctx.moveTo(-0.22, 0.05); ctx.quadraticCurveTo(-0.12, -alto * 0.9, 0, -alto); ctx.quadraticCurveTo(0.12, -alto * 0.9, 0.22, 0.05); ctx.closePath(); }, g);
      forma(ctx, () => { ctx.moveTo(-0.11, 0); ctx.quadraticCurveTo(-0.06, -alto * 0.58, 0, -alto * 0.68); ctx.quadraticCurveTo(0.06, -alto * 0.58, 0.11, 0); ctx.closePath(); }, interno, false);
      ctx.restore();
    }
    function occhio(ctx, x, y, s, esp, iride) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.strokeStyle = OCCHI; ctx.fillStyle = OCCHI; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
      if (esp === 'felice') { ctx.beginPath(); ctx.arc(0, 0.05, 0.1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else if (esp === 'dorme' || esp === 'ciglia') { ctx.beginPath(); ctx.arc(0, -0.03, 0.1, 0.25, Math.PI - 0.25); ctx.stroke(); }
      else if (esp === 'stordito') {
        ctx.beginPath(); for (let k = 0; k <= 20; k++) { const a = k / 20 * 9 + G.scena.t * 8, r = 0.012 + k * 0.006; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke();
      } else {
        const grande = esp === 'paura' || esp === 'sorpreso';
        if (iride) { ctx.fillStyle = iride; ctx.beginPath(); ctx.arc(0, 0, 0.17, 0, 6.283); ctx.fill(); ctx.strokeStyle = BORDO; ctx.lineWidth = 0.03; ctx.stroke(); ctx.fillStyle = OCCHI; }
        ctx.beginPath(); ctx.ellipse(0, 0, grande ? 0.13 : 0.11, grande ? 0.17 : 0.15, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-0.035, -0.06, grande ? 0.035 : 0.05, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.arc(0.04, 0.05, 0.022, 0, 6.283); ctx.fill();
      }
      ctx.restore();
    }
    function bocca(ctx, x, y, esp) {
      ctx.strokeStyle = OCCHI; ctx.lineWidth = 0.04; ctx.lineCap = 'round';
      ctx.beginPath();
      if (esp === 'sorpreso' || esp === 'paura') ctx.arc(x, y + 0.08, 0.05, 0, 6.283);
      else { ctx.arc(x - 0.065, y, 0.065, 0.3, Math.PI - 0.3); ctx.moveTo(x + 0.13, y + 0.02); ctx.arc(x + 0.065, y, 0.065, 0.3, Math.PI - 0.3); }
      ctx.stroke();
    }
    function goccia(ctx, esp) {
      if (esp !== 'paura') return;
      ctx.fillStyle = '#bfe8ff'; ctx.beginPath(); ctx.moveTo(-0.55, -0.35); ctx.quadraticCurveTo(-0.45, -0.18, -0.55, -0.12); ctx.quadraticCurveTo(-0.65, -0.18, -0.55, -0.35); ctx.fill();
    }
    function ali(ctx, g, aperte, scaglie, quale) {
      // ali a membrana (pipistrello e draghetto), una dietro e una davanti
      const batti = aperte ? Math.sin(G.scena.t * (specie === 'pipistrello' ? 18 : 9) + F.fase0) : -0.6;
      const coppie = quale === 'dietro' ? [[-1, 0.85]] : quale === 'davanti' ? [[1, 1]] : [[-1, 0.85], [1, 1]];
      for (const [lato, alfa] of coppie) {
        ctx.save(); ctx.translate(lato * 0.05, -0.25); ctx.scale(lato < 0 ? 0.85 : 1, 1); ctx.rotate(-0.35 - batti * 0.55);
        ctx.globalAlpha *= alfa;
        forma(ctx, () => {
          ctx.moveTo(0, 0); ctx.lineTo(-0.35, -0.75); ctx.lineTo(-1.05, -0.55);
          if (scaglie) { ctx.quadraticCurveTo(-0.9, -0.3, -0.95, -0.15); ctx.quadraticCurveTo(-0.7, -0.15, -0.65, 0.05); ctx.quadraticCurveTo(-0.4, -0.05, -0.3, 0.15); }
          else { ctx.quadraticCurveTo(-0.7, -0.2, -0.3, 0.12); }
          ctx.closePath();
        }, g);
        ctx.strokeStyle = BORDO; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(-0.35, -0.75); ctx.lineTo(-0.45, -0.1); ctx.moveTo(-0.35, -0.75); ctx.lineTo(-0.8, -0.25); ctx.stroke();
        ctx.restore();
      }
    }

    // ---- volpe ----
    function testaVolpe(ctx, g, esp, posa) {
      const t = G.scena.t, fremito = F.orecchio < 0 ? Math.sin(t * 60) * 0.18 : 0;
      const giu = posa === 'basso' ? 0.5 : 0; // con la paura le orecchie si abbassano
      orecchio(ctx, -0.28, -0.42, -0.35 - giu, g);
      orecchio(ctx, 0.26, -0.44, 0.3 + giu + fremito, g);
      forma(ctx, () => ctx.arc(0, 0, 0.62, 0, 6.283), g);
      forma(ctx, () => ctx.ellipse(0.2, 0.22, 0.36, 0.26, 0, 0, 6.283), CREMA, false);
      guance(ctx, -0.3, 0.16, 0.5, 0.14);
      occhio(ctx, -0.12, -0.05, 1, esp);
      occhio(ctx, 0.3, -0.06, 0.88, esp);
      ctx.fillStyle = OCCHI; ctx.beginPath(); ctx.ellipse(0.42, 0.13, 0.06, 0.045, 0, 0, 6.283); ctx.fill();
      bocca(ctx, 0.395, 0.2, esp);
      goccia(ctx, esp);
    }
    function corpoVolpe(ctx, posa, anim, mov) {
      const g = pelo(ctx), esp = espressione(), t = G.scena.t;
      if (posa === 'dorme') {
        forma(ctx, () => ctx.ellipse(0, 0.25, 0.85, 0.55, 0, 0, 6.283), g);
        ctx.save(); ctx.translate(0.05, 0.25); ctx.rotate(0.15);
        forma(ctx, () => ctx.ellipse(-0.1, 0.25, 0.75, 0.3, 0, 0, 6.283), g);
        forma(ctx, () => ctx.arc(0.6, 0.2, 0.18, 0, 6.283), CREMA);
        ctx.restore();
        ctx.save(); ctx.translate(0.38, -0.12 + Math.sin(t * 2) * 0.02); ctx.rotate(0.25); ctx.scale(0.78, 0.78); testaVolpe(ctx, g, 'dorme', posa); ctx.restore();
        return;
      }
      const seduto = posa === 'seduto', basso = posa === 'basso', salto = posa === 'salto';
      const scod = Math.sin(t * (seduto ? 9 : 5) + anim * 0.3) * (seduto ? 0.25 : 0.14);
      coda(ctx, g, (seduto ? 0.6 : basso ? 0.9 : 0.2) + scod);
      zampe(ctx, posa, anim, mov);
      forma(ctx, () => ctx.ellipse(0, seduto ? 0.2 : 0.12, seduto ? 0.55 : 0.68, seduto ? 0.5 : 0.42, 0, 0, 6.283), g);
      forma(ctx, () => ctx.ellipse(0.3, 0.12, 0.26, 0.28, 0, 0, 6.283), CREMA, false);
      ctx.save(); posizionaTesta(ctx, posa, anim, mov, esp); testaVolpe(ctx, g, esp, posa); ctx.restore();
    }
    function zampe(ctx, posa, anim, mov) {
      const seduto = posa === 'seduto', basso = posa === 'basso', salto = posa === 'salto';
      const L = basso ? 0.22 : 0.32;
      for (const [zx, of] of [[-0.42, 0], [-0.22, Math.PI], [0.22, Math.PI], [0.42, 0]]) {
        let a = mov ? Math.sin(anim + of) * 0.5 : 0;
        if (salto) a = zx < 0 ? 0.7 : -0.7;
        if (seduto && zx < 0) continue;
        zampa(ctx, zx, seduto ? 0.42 : 0.38, a, seduto ? 0.26 : L);
      }
    }
    function posizionaTesta(ctx, posa, anim, mov, esp) {
      const t = G.scena.t, seduto = posa === 'seduto', basso = posa === 'basso';
      ctx.translate(0.48, (seduto ? -0.5 : -0.52) + (basso ? 0.28 : 0) + (mov ? -Math.abs(Math.sin(anim)) * 0.06 : Math.sin(t * 2) * 0.02));
      ctx.rotate((F.inclina || 0) + (esp === 'felice' ? Math.sin(t * 3) * 0.08 : 0));
    }

    // ---- gufo: un uovo piumato con due occhioni gialli ----
    function corpoGufo(ctx, posa, anim, mov) {
      const g = pelo(ctx), esp = espressione(), t = G.scena.t;
      const chiuso = posa === 'dorme' || posa === 'seduto';
      const batti = chiuso ? 0 : Math.sin(t * 14 + F.fase0);
      // ali ai lati
      for (const l of [-1, 1]) {
        ctx.save(); ctx.translate(l * 0.5, -0.05); ctx.rotate(l * (chiuso ? 0.15 : 0.5 + batti * 0.6));
        forma(ctx, () => ctx.ellipse(l * 0.12, 0.15, 0.2, 0.45, 0, 0, 6.283), PELO[1]);
        ctx.restore();
      }
      // zampette
      ctx.strokeStyle = '#e8932f'; ctx.lineWidth = 0.07; ctx.lineCap = 'round';
      for (const l of [-0.15, 0.15]) { ctx.beginPath(); ctx.moveTo(l, 0.55); ctx.lineTo(l - 0.06, 0.68); ctx.moveTo(l, 0.55); ctx.lineTo(l + 0.06, 0.68); ctx.stroke(); }
      // corpo
      forma(ctx, () => ctx.ellipse(0, 0.0, 0.6, 0.66, 0, 0, 6.283), g);
      forma(ctx, () => ctx.ellipse(0.02, 0.2, 0.38, 0.4, 0, 0, 6.283), CREMA, false);
      ctx.strokeStyle = 'rgba(107,69,38,0.45)'; ctx.lineWidth = 0.035;
      for (const [x, y] of [[-0.12, 0.1], [0.12, 0.1], [0, 0.28], [-0.15, 0.4], [0.15, 0.4]]) { ctx.beginPath(); ctx.moveTo(x - 0.06, y); ctx.lineTo(x, y + 0.05); ctx.lineTo(x + 0.06, y); ctx.stroke(); }
      // ciuffi e disco facciale
      ctx.save(); ctx.translate(0, -0.42 + (mov ? -Math.abs(Math.sin(anim)) * 0.04 : 0)); ctx.rotate(F.inclina || 0);
      forma(ctx, () => { ctx.moveTo(-0.45, -0.2); ctx.lineTo(-0.38, -0.62 + (F.orecchio < 0 ? Math.sin(t * 50) * 0.05 : 0)); ctx.lineTo(-0.18, -0.3); ctx.closePath(); }, g);
      forma(ctx, () => { ctx.moveTo(0.45, -0.2); ctx.lineTo(0.38, -0.62); ctx.lineTo(0.18, -0.3); ctx.closePath(); }, g);
      forma(ctx, () => ctx.ellipse(0, 0, 0.52, 0.42, 0, 0, 6.283), g);
      forma(ctx, () => { ctx.ellipse(-0.2, 0.02, 0.24, 0.24, 0, 0, 6.283); }, CREMA, false);
      forma(ctx, () => { ctx.ellipse(0.2, 0.02, 0.24, 0.24, 0, 0, 6.283); }, CREMA, false);
      occhio(ctx, -0.2, 0.02, 1.15, esp, '#ffd34d');
      occhio(ctx, 0.2, 0.02, 1.15, esp, '#ffd34d');
      guance(ctx, -0.38, 0.2, 0.38, 0.2);
      forma(ctx, () => { ctx.moveTo(-0.06, 0.16); ctx.lineTo(0.06, 0.16); ctx.lineTo(0, 0.28); ctx.closePath(); }, '#f0a23a', false);
      goccia(ctx, esp);
      ctx.restore();
    }

    // ---- pipistrello: pallina viola con orecchie grandi e ali a festone ----
    function corpoPipistrello(ctx, posa, anim, mov) {
      const g = pelo(ctx), esp = espressione(), t = G.scena.t;
      if (posa === 'dorme') {
        // appeso a testa in giù, avvolto nelle ali
        ctx.save(); ctx.rotate(Math.PI); ctx.translate(0, 0.2);
        ctx.strokeStyle = BORDO; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-0.1, 0.55); ctx.lineTo(-0.1, 0.8); ctx.moveTo(0.1, 0.55); ctx.lineTo(0.1, 0.8); ctx.stroke();
        forma(ctx, () => ctx.ellipse(0, 0.1, 0.48, 0.55, 0, 0, 6.283), PELO[1]);
        ctx.save(); ctx.translate(0, -0.35); ctx.rotate(Math.PI); testaPip(ctx, g, 'dorme'); ctx.restore();
        ctx.restore();
        return;
      }
      ali(ctx, g, posa !== 'seduto', true, 'dietro');
      forma(ctx, () => ctx.ellipse(0, 0.12, 0.42, 0.4, 0, 0, 6.283), g);
      ctx.save(); ctx.translate(-0.15, 0.08); ctx.scale(-0.9, 0.9); ali(ctx, g, posa !== 'seduto', true, 'davanti'); ctx.restore(); // l'ala dall'altra parte
      forma(ctx, () => ctx.ellipse(0.05, 0.2, 0.24, 0.24, 0, 0, 6.283), CREMA, false);
      ctx.save(); ctx.translate(0.15, -0.38 + (mov ? -Math.abs(Math.sin(anim)) * 0.05 : Math.sin(t * 2.5) * 0.03)); ctx.rotate(F.inclina || 0); testaPip(ctx, g, esp); ctx.restore();
    }
    function testaPip(ctx, g, esp) {
      const fremito = F.orecchio < 0 ? Math.sin(G.scena.t * 60) * 0.15 : 0;
      orecchio(ctx, -0.3, -0.3, -0.45, g, 0.75, '#ffb3c7');
      orecchio(ctx, 0.3, -0.3, 0.45 + fremito, g, 0.75, '#ffb3c7');
      forma(ctx, () => ctx.ellipse(0, 0, 0.52, 0.46, 0, 0, 6.283), g);
      occhio(ctx, -0.17, -0.04, 1.1, esp);
      occhio(ctx, 0.19, -0.05, 1.0, esp);
      guance(ctx, -0.32, 0.15, 0.36, 0.14);
      ctx.fillStyle = OCCHI; ctx.beginPath(); ctx.ellipse(0.02, 0.1, 0.045, 0.03, 0, 0, 6.283); ctx.fill();
      bocca(ctx, 0.02, 0.17, esp);
      // dentini
      ctx.fillStyle = '#ffffff'; for (const x of [-0.06, 0.1]) { ctx.beginPath(); ctx.moveTo(x - 0.03, 0.2); ctx.lineTo(x + 0.03, 0.2); ctx.lineTo(x, 0.27); ctx.closePath(); ctx.fill(); }
      goccia(ctx, esp);
    }

    // ---- draghetto: come la volpe ma con cornini, alucce e coda a punta ----
    function corpoDraghetto(ctx, posa, anim, mov) {
      const g = pelo(ctx), esp = espressione(), t = G.scena.t;
      const seduto = posa === 'seduto';
      if (posa === 'dorme') {
        ctx.save(); ctx.translate(-0.5, 0.35); ctx.rotate(0.2);
        codaDrago(ctx, g, 0.2); ctx.restore();
        forma(ctx, () => ctx.ellipse(0, 0.25, 0.8, 0.5, 0, 0, 6.283), g);
        ctx.save(); ctx.translate(0.4, -0.1); ctx.rotate(0.25); ctx.scale(0.78, 0.78); testaDrago(ctx, g, 'dorme'); ctx.restore();
        return;
      }
      ali(ctx, '#ffd98a', posa !== 'seduto' && (mov || posa === 'salto'), false);
      ctx.save(); ctx.translate(-0.55, 0.1); codaDrago(ctx, g, (seduto ? 0.5 : 0.1) + Math.sin(t * 4 + anim * 0.3) * 0.15); ctx.restore();
      zampe(ctx, posa, anim, mov);
      forma(ctx, () => ctx.ellipse(0, seduto ? 0.2 : 0.12, seduto ? 0.55 : 0.66, seduto ? 0.5 : 0.42, 0, 0, 6.283), g);
      forma(ctx, () => ctx.ellipse(0.28, 0.14, 0.26, 0.28, 0, 0, 6.283), CREMA, false);
      ctx.strokeStyle = 'rgba(200,160,80,0.5)'; ctx.lineWidth = 0.03;
      for (const y of [0.02, 0.14, 0.26]) { ctx.beginPath(); ctx.moveTo(0.1, y); ctx.lineTo(0.46, y); ctx.stroke(); }
      // creste sulla schiena
      for (const x of [-0.35, -0.12, 0.1]) forma(ctx, () => { ctx.moveTo(x - 0.08, -0.26); ctx.lineTo(x, -0.44); ctx.lineTo(x + 0.08, -0.26); ctx.closePath(); }, '#ffd98a');
      ctx.save(); posizionaTesta(ctx, posa, anim, mov, esp); testaDrago(ctx, g, esp); ctx.restore();
    }
    function codaDrago(ctx, g, ang) {
      ctx.rotate(ang);
      forma(ctx, () => { ctx.moveTo(0, -0.12); ctx.quadraticCurveTo(-0.5, -0.1, -0.85, -0.45); ctx.lineTo(-0.8, -0.3); ctx.quadraticCurveTo(-0.45, 0.1, 0, 0.14); ctx.closePath(); }, g);
      forma(ctx, () => { ctx.moveTo(-0.82, -0.38); ctx.lineTo(-1.08, -0.62); ctx.lineTo(-0.98, -0.32); ctx.lineTo(-1.1, -0.18); ctx.closePath(); }, '#ffd98a');
    }
    function testaDrago(ctx, g, esp) {
      for (const [x, a] of [[-0.22, -0.3], [0.18, 0.25]]) forma(ctx, () => { ctx.save(); ctx.translate(x, -0.48); ctx.rotate(a); ctx.moveTo(-0.07, 0.05); ctx.quadraticCurveTo(-0.02, -0.25, 0.04, -0.32); ctx.quadraticCurveTo(0.06, -0.15, 0.08, 0.05); ctx.closePath(); ctx.restore(); }, '#fff3cc');
      forma(ctx, () => ctx.arc(0, 0, 0.6, 0, 6.283), g);
      forma(ctx, () => ctx.ellipse(0.22, 0.22, 0.36, 0.25, 0, 0, 6.283), CREMA, false);
      guance(ctx, -0.3, 0.16, 0.5, 0.14);
      occhio(ctx, -0.12, -0.06, 1, esp);
      occhio(ctx, 0.3, -0.07, 0.88, esp);
      ctx.fillStyle = BORDO; for (const x of [0.4, 0.5]) { ctx.beginPath(); ctx.arc(x, 0.12, 0.025, 0, 6.283); ctx.fill(); }
      bocca(ctx, 0.36, 0.22, esp);
      goccia(ctx, esp);
    }

    const CORPI = { volpe: corpoVolpe, gufo: corpoGufo, pipistrello: corpoPipistrello, draghetto: corpoDraghetto };

    function figura(ctx, x, y, a) {
      const SP = G.sprites();
      ctx.save();
      ctx.globalAlpha = a * 0.4; ctx.globalCompositeOperation = 'lighter';
      const r = U * 2.6; ctx.drawImage(SP.luce, x - r, y - r - U * 0.3, r * 2, r * 2);
      ctx.restore();
      ctx.save();
      const sq = F.schiaccia || 0;
      ctx.translate(x + (F.tremo ? rnd(-1.5, 1.5) * F.tremo : 0) + (F.scuote > 0 ? Math.sin(G.scena.t * 60) * 4 : 0), y + U * 0.6 + (F.yRimbalzo || 0));
      ctx.scale(U * (1 + sq * 0.25), U * (1 - sq * 0.2));
      ctx.translate(0, -0.6);
      if (F.verso < 0) ctx.scale(-1, 1);
      ctx.rotate(F.rotazione * F.verso);
      ctx.globalAlpha = a; ctx.lineJoin = 'round';
      ctx.shadowColor = P.alone; ctx.shadowBlur = 14;
      CORPI[specie](ctx, F.posa, F.anim, F.velocita > 30);
      ctx.shadowBlur = 0;
      const tx = 0.48 + 0.42, ty = -0.52 + 0.2; // davanti al muso
      if (F.preda > 0) { ctx.save(); ctx.translate(tx + 0.1, ty); ctx.rotate(1.2); ctx.fillStyle = '#d6f3ff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(0, -0.45); ctx.lineTo(0.16, 0); ctx.lineTo(0, 0.28); ctx.lineTo(-0.16, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      if (F.elettrico > 0) {
        ctx.strokeStyle = '#fff1a0'; ctx.lineWidth = 0.06; ctx.globalAlpha = a * Math.min(1, F.elettrico);
        ctx.beginPath();
        for (let i = 0; i < 18; i++) { const t = i / 18 * 6.283, bx = Math.cos(t) * 0.95 + 0.2, by = Math.sin(t) * 0.8 - 0.2, l = rnd(0.12, 0.3); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(t) * l, by + Math.sin(t) * l); }
        ctx.stroke(); ctx.globalAlpha = a;
      }
      if (G.scena.eco && F.posa !== 'dorme') {
        ctx.strokeStyle = '#e3c27e'; ctx.lineWidth = 0.06; ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin(G.scena.t * 12));
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(1.25, -0.75 + i * 0.22); ctx.lineTo(1.4, -0.68 + i * 0.22); ctx.lineTo(1.55, -0.78 + i * 0.22); ctx.stroke(); }
        ctx.globalAlpha = a;
      }
      if (F.stordito > 0) {
        ctx.fillStyle = '#fff1a0';
        for (let i = 0; i < 3; i++) { const t = G.scena.t * 4 + i * 2.094; stella(ctx, 0.3 + Math.cos(t) * 0.55, -1.35 + Math.sin(t) * 0.15, 0.15); }
      }
      if (F.ghiacciato) {
        ctx.fillStyle = 'rgba(190,235,255,0.45)'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.05;
        ctx.beginPath(); ctx.roundRect(-1.55, -1.6, 2.85, 2.35, 0.25); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-1.3, -1.3); ctx.lineTo(-0.7, -1.45); ctx.moveTo(0.8, 0.5); ctx.lineTo(1.15, 0.25); ctx.stroke();
      }
      ctx.restore();
      if (F.posa === 'dorme') {
        ctx.save(); ctx.fillStyle = '#e3c27e'; ctx.font = 'italic 600 18px "Palatino Linotype", Palatino, serif';
        for (let i = 0; i < 3; i++) { const t = (G.scena.t * 0.5 + i / 3) % 1; ctx.globalAlpha = a * Math.sin(t * Math.PI); ctx.fillText('z', x + F.verso * (20 + t * 30), y - 30 - t * 50); }
        ctx.restore();
      }
    }

    F.disegna = function (ctx) {
      if (!F.attivo || F.nascosto) return;
      let a = F.alfa * (F.tremola > 0 ? 0.25 + 0.75 * Math.random() : 1);
      const nb = G.densitaNebbia(F.x, F.y);
      if (nb > 0.45) {
        // nella nebbia si vedono solo gli occhi
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff1a0'; ctx.globalAlpha = a;
        const ex = F.x + F.verso * 0.7 * U, ey = F.y - 0.55 * U;
        ctx.beginPath(); ctx.ellipse(ex, ey, 3.5, 5, 0, 0, 6.283); ctx.ellipse(ex - F.verso * 12, ey, 3.5, 5, 0, 0, 6.283); ctx.fill(); ctx.restore();
        return;
      }
      figura(ctx, F.x, F.y, a);
      const sp = G.scena.strumenti.find(s => s.tipo === 'specchio');
      if (sp && sp.alfa > 0.1) {
        // il riflesso allo specchio, che lo guarda
        ctx.save(); ctx.translate(2 * sp.x, 0); ctx.scale(-1, 1); figura(ctx, F.x, F.y, a * 0.75 * sp.alfa); ctx.restore();
      }
      const ca = G.scena.strumenti.find(s => s.tipo === 'caleido');
      if (ca && ca.alfa > 0.1) {
        const cx = G.W / 2, cy = G.H / 2, w = Math.PI / 4;
        for (let i = 1; i < 8; i++) {
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * w); if (i % 2) ctx.scale(1, -1); ctx.translate(-cx, -cy);
          figura(ctx, F.x, F.y, a * ca.alfa * 0.8); ctx.restore();
        }
      }
    };
    return F;
  }

  function stella(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  // ---------- Il branco ----------
  const branco = {}; for (const s of SPECIE) branco[s] = crea(s);
  G.famigli = branco;
  const attivi = () => SPECIE.map(s => branco[s]).filter(f => f.attivo && f.fase !== 'congedo');
  let incontro = null;
  // posti attorno alla punta: il primo davanti, gli altri ai lati e sopra
  const POSTI = [[0, 0], [-2.4, -1.0], [2.4, -1.0], [0, -2.3]];

  // G.famiglio parla a tutto il branco: le magie mandano gli eventi a tutti,
  // e chi chiede "dov'è il famiglio" riceve il primo presente
  const B = G.famiglio = {
    get attivo() { return attivi().length > 0; },
    get x() { const f = attivi()[0]; return f ? f.x : -9999; },
    get y() { const f = attivi()[0]; return f ? f.y : -9999; },
    get posa() { const f = attivi()[0]; return f ? f.posa : ''; },
    naso() { const f = attivi()[0]; return f ? f.naso() : { x: -9999, y: -9999 }; },
    evento(nome, d) { for (const s of SPECIE) branco[s].evento(nome, d); },
    posto(f) { const i = Math.max(0, attivi().indexOf(f)); const p = POSTI[i % POSTI.length]; return { x: p[0] * U, y: p[1] * U }; },
    attivi,
    alterna(specie, x, y) {
      const f = branco[specie];
      if (f.attivo && f.fase !== 'congedo') { f.congeda(); return; }
      const altri = attivi();
      f.evoca(x, y);
      // un nuovo arrivato: saluto o zuffa con il famiglio più vicino
      if (altri.length && !incontro) {
        let o = altri[0], d0 = Infinity; for (const a of altri) { const d = Math.hypot(a.x - x, a.y - y); if (d < d0) { d0 = d; o = a; } }
        incontro = { tipo: Math.random() < 0.6 ? 'saluto' : 'zuffa', a: o, b: f, t: -0.8, mx: (o.x + x) / 2, my: Math.min(o.y, y - 60) };
        o.inter = incontro; f.inter = incontro;
      }
    },
    evoca(x, y) { B.alterna('volpe', x, y); },
    congeda() { for (const f of attivi()) f.congeda(); },
    aggiorna(dt) {
      if (incontro) {
        incontro.t += dt;
        // il punto d'incontro segue i due mentre si avvicinano
        if (incontro.t < 0.1) { incontro.mx = (incontro.a.x + incontro.b.x) / 2; incontro.my = clamp((incontro.a.y + incontro.b.y) / 2, 120, G.H - 80); }
        if (!incontro.a.inter && !incontro.b.inter) incontro = null;
      }
      for (const s of SPECIE) branco[s].aggiorna(dt);
    },
    disegna(ctx) {
      for (const s of SPECIE) branco[s].disegna(ctx);
      if (incontro && incontro.tipo === 'zuffa' && incontro.t >= 0.8 && incontro.t < 2.2) nuvolaZuffa(ctx, incontro);
    },
  };

  // la nuvola di polvere dei cartoni animati, con stelline e zampe che spuntano
  function nuvolaZuffa(ctx, I) {
    const t = G.scena.t, x = I.mx, y = I.my;
    ctx.save(); ctx.lineJoin = 'round';
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283 + t * 3, r = 34 + Math.sin(t * 13 + i) * 8;
      const px = x + Math.cos(a) * r * 1.3, py = y + Math.sin(a) * r * 0.8, rr = 26 + Math.sin(t * 17 + i * 2) * 6;
      ctx.fillStyle = '#f1efe9'; ctx.strokeStyle = '#8f8a80'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, rr, 0, 6.283); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#f1efe9'; ctx.beginPath(); ctx.ellipse(x, y, 62, 40, 0, 0, 6.283); ctx.fill();
    // zampette e code che spuntano a caso
    const colori = [I.a, I.b].map(f => PAL[f.specie].pelo[1]);
    for (let i = 0; i < 3; i++) {
      const a = (Math.floor(t * 6) * 1.7 + i * 2.1) % 6.283, px = x + Math.cos(a) * 70, py = y + Math.sin(a) * 45;
      ctx.strokeStyle = colori[i % 2]; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 45, y + Math.sin(a) * 28); ctx.lineTo(px, py); ctx.stroke();
    }
    ctx.fillStyle = '#fff1a0';
    for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; stella(ctx, x + Math.cos(a) * 80, y - 30 + Math.sin(a) * 30, 9); }
    ctx.restore();
  }
})(window.GLIFI);
