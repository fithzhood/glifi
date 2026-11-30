'use strict';
// Mani: tracciamento (MediaPipe o mano finta col mouse), pizzico, pugno, gesti, glifi.
(function (G) {
  const C = G.C;
  const mani = new Map();       // slot -> Mano
  G.mani = mani;

  const DITA = [[8, 6], [12, 10], [16, 14], [20, 18]];

  function nuovaMano(slot) {
    return {
      slot, p: null, vista: 0, presente: false,
      dim: 100, centro: { x: 0, y: 0 }, penna: { x: 0, y: 0 }, punta: { x: 0, y: 0 }, puntaPrec: null,
      vel: { x: 0, y: 0 }, velocita: 0, angolo: 0, angoloTot: 0,
      pizzicata: false, pizzicoDa: 0, lasciatoDa: 0, rapportoPizzico: 1, pugno: false, pugnoDa: 0, aperta: false, apertaDa: 0, piegate: 0,
      storia: [], stato: 'libera', tratto: null, carica: null, strumento: null,
    };
  }

  // ---------- Aggiornamento da landmark in pixel schermo ----------
  // elenco: [{slot, punti:[{x,y}×21]}]
  G.aggiornaMani = function (elenco, t, lisciatura = C.LISCIATURA) {
    const visti = new Set();
    for (const e of elenco) {
      let m = mani.get(e.slot);
      if (!m) { m = nuovaMano(e.slot); mani.set(e.slot, m); }
      visti.add(e.slot);
      if (!m.p || t - m.vista > 0.3) { m.p = e.punti.map(q => ({ x: q.x, y: q.y })); m.storia = []; m.tPrec = 0; }
      else {
        const a = lisciatura;
        for (let i = 0; i < 21; i++) { m.p[i].x = m.p[i].x * a + e.punti[i].x * (1 - a); m.p[i].y = m.p[i].y * a + e.punti[i].y * (1 - a); }
      }
      m.vista = t; m.presente = true;
      analizza(m, t);
    }
    for (const [slot, m] of mani) {
      if (visti.has(slot)) continue;
      m.presente = false;
      if (m.stato === 'disegna' && t - m.vista > C.MANO_PERSA_GRAZIA) chiudiTratto(m, t);
      if (t - m.vista > 1.5 && m.stato !== 'carica') mani.delete(slot);
      if (m.carica && t - m.carica.t0 > C.CARICA_DURATA) spegniCarica(m);
      if (t - m.vista > 3) mani.delete(slot);
    }
  };

  function analizza(m, t) {
    const p = m.p;
    const d = (a, b) => Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y);
    const dt = Math.max(1e-3, t - (m.tPrec || t - 0.016));
    m.dim = Math.max(20, d(0, 9));
    const cx = (p[0].x + p[5].x + p[9].x + p[13].x + p[17].x) / 5;
    const cy = (p[0].y + p[5].y + p[9].y + p[13].y + p[17].y) / 5;
    if (m.tPrec) {
      const vx = (cx - m.centro.x) / dt, vy = (cy - m.centro.y) / dt;
      m.vel.x = m.vel.x * 0.6 + vx * 0.4; m.vel.y = m.vel.y * 0.6 + vy * 0.4;
      m.velocita = Math.hypot(m.vel.x, m.vel.y);
    }
    m.centro.x = cx; m.centro.y = cy;
    m.puntaPrec = m.tPrec ? { x: m.punta.x, y: m.punta.y } : null;
    m.punta.x = p[8].x; m.punta.y = p[8].y;
    m.penna.x = (p[4].x + p[8].x) / 2; m.penna.y = (p[4].y + p[8].y) / 2;
    (m.scia || (m.scia = [])).push({ x: m.penna.x, y: m.penna.y, t });
    while (m.scia.length && t - m.scia[0].t > 0.4) m.scia.shift();

    let piegate = 0;
    for (const [tip, pip] of DITA) if (d(tip, 0) < d(pip, 0) * 1.05) piegate++;
    m.piegate = piegate;

    // Pizzico: pollice e indice vicini con l'indice non chiuso nel palmo. Le altre dita possono
    // stare come vogliono: molti pizzicano con medio, anulare e mignolo piegati.
    // il pollice spesso tocca il fianco dell'indice, non la punta: conta anche la falange vicina
    const piz = Math.min(d(4, 8), d(4, 7) * 1.1) / m.dim;
    const indiceChiuso = d(8, 0) < d(5, 0) * 1.05;
    // mentre si disegna la mano si muove e il modello sbava: per mollare il tratto serve aprire davvero
    const su = m.stato === 'disegna' ? C.PIZZICO_SU_TRATTO : C.PIZZICO_SU;
    const ora = !indiceChiuso && (m.pizzicata ? piz < su : piz < C.PIZZICO_GIU);
    if (ora && !m.pizzicata) m.pizzicoDa = t;
    if (!ora && m.pizzicata) m.lasciatoDa = t;
    m.pizzicata = ora;
    m.rapportoPizzico = piz;

    const ePugno = piegate >= 3 && !ora;
    if (ePugno && !m.pugno) m.pugnoDa = t;
    m.pugno = ePugno;
    const eAperta = piegate === 0;
    if (eAperta && !m.aperta) m.apertaDa = t;
    m.aperta = eAperta;

    const ang = Math.atan2(p[17].y - p[5].y, p[17].x - p[5].x);
    if (m.tPrec) { let da = ang - m.angolo; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; m.angoloTot += da; }
    m.angolo = ang;
    m.tPrec = t;

    m.storia.push({ t, x: cx, y: cy, dim: m.dim, ang: m.angoloTot });
    while (m.storia.length && t - m.storia[0].t > 1.2) m.storia.shift();

    macchina(m, t);
  }

  // ---------- Macchina a stati: libera → disegna → carica → magia ----------
  function macchina(m, t) {
    if (m.strumento && G.strumentoAttivo && !G.strumentoAttivo(m.strumento)) m.strumento = null;
    const bloccata = !!m.strumento && m.strumento.tipo === 'dita'; // con le dita ardenti l'indice scrive col fuoco

    if (m.stato === 'disegna') {
      // anche durante una breve perdita del pizzico la penna continua a scrivere: il glifo non si deforma
      if (m.pizzicata || t - m.lasciatoDa <= C.TRATTO_PAUSA) {
        const u = m.tratto.punti[m.tratto.punti.length - 1];
        if (Math.hypot(m.penna.x - u.x, m.penna.y - u.y) > 3) m.tratto.punti.push({ x: m.penna.x, y: m.penna.y, t, perso: !m.pizzicata, piz: m.rapportoPizzico });
      } else {
        // togli la coda scritta dopo l'ultimo pizzico vero: è la mano che si apre
        const pt = m.tratto.punti; while (pt.length > 2 && pt[pt.length - 1].perso) pt.pop();
        chiudiTratto(m, t);
      }
      return;
    }

    if (m.stato === 'carica') {
      const c = m.carica;
      if (t - c.t0 > C.CARICA_DURATA) { spegniCarica(m); return; }
      if (m.pizzicata && t - m.pizzicoDa > C.PIZZICO_ATTESA_CARICA && t - c.t0 > C.CARICA_GRAZIA) {
        spegniCarica(m); iniziaTratto(m, t); return;
      }
      if (t - c.t0 < C.CARICA_GRAZIA) return;
      const g = rilevaGesto(m, t, c.t0);
      if (g) {
        const id = G.GRIGLIA[c.glifo][g];
        m.carica = null; m.stato = 'libera';
        G.lancia(id, m, { glifo: c.glifo, gesto: g });
      }
      return;
    }

    // libera
    if (!bloccata && m.pizzicata && t - m.pizzicoDa > C.PIZZICO_ATTESA_LIBERA) iniziaTratto(m, t);
  }

  function iniziaTratto(m, t) {
    m.stato = 'disegna';
    // il tratto parte da quando il pizzico è cominciato, non da quando è stato confermato
    const prima = (m.scia || []).filter(q => q.t >= m.pizzicoDa - 0.02).map(q => ({ x: q.x, y: q.y, t: q.t }));
    m.tratto = { punti: prima.length ? prima : [{ x: m.penna.x, y: m.penna.y, t }], t0: t };
  }

  function chiudiTratto(m, t) {
    const punti = m.tratto ? m.tratto.punti : [];
    m.tratto = null; m.stato = 'libera';
    const lato = p => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of p) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); } return { l: Math.max(x1 - x0, y1 - y0) || 0, x: (x0 + x1) / 2, y: (y0 + y1) / 2 }; };
    const b = lato(punti);
    if (punti.length < 10 || b.l < C.TRATTO_MIN_PX) { G.ultimoEsito = { n: punti.length, lato: Math.round(b.l), breve: true }; return; } // pizzico breve: nessun glifo

    // Quando si apre la mano per fare il gesto, in coda al glifo finisce un pezzo di movimento.
    // Si prova il tratto intero e alcune versioni con la coda tagliata, e vince la più convincente.
    let fineVera = punti.length;
    while (fineVera > 10 && (punti[fineVera - 1].piz ?? 0) > C.PIZZICO_GIU + 0.07) fineVera--;
    // anche la testa può avere un pezzo in più: la mano che arriva al punto di partenza
    const candidati = [punti];
    for (const s0 of [0, 0.08, 0.16]) {
      const da = Math.round(fineVera * s0);
      for (const f of [0, 0.08, 0.16, 0.24, 0.32]) candidati.push(punti.slice(da, Math.round(fineVera * (1 - f))));
    }
    let best = null;
    for (const c of candidati) {
      if (c.length < 10 || lato(c).l < C.TRATTO_MIN_PX) continue;
      const r = G.riconosci(c);
      if (!r) continue;
      const passa = r.punteggio >= C.SOGLIE_GLIFO[r.id] && (r.id !== 'zigzag' || r.angoli >= 3);
      const margine = r.punteggio - C.SOGLIE_GLIFO[r.id] + c.length / punti.length * 0.02;
      if (!best || (passa && !best.passa) || (passa === best.passa && margine > best.margine)) best = { r, c, passa, margine };
    }
    if (!best) { G.ultimoEsito = { n: punti.length, lato: Math.round(b.l), breve: true }; return; }
    const r = best.r;
    G.ultimoEsito = { n: best.c.length, di: punti.length, lato: Math.round(lato(best.c).l), id: r.id, punteggio: r.punteggio, angoli: r.angoli };
    if (best.passa) {
      m.carica = { glifo: r.id, t0: t, punteggio: r.punteggio };
      m.stato = 'carica';
      if (G.glifoRiuscito) G.glifoRiuscito(m, r.id, best.c, b);
    } else if (G.glifoFallito) G.glifoFallito(m, punti, r);
  }

  function spegniCarica(m) {
    if (m.carica && G.caricaSpenta) G.caricaSpenta(m, m.carica.glifo);
    m.carica = null;
    if (m.stato === 'carica') m.stato = 'libera';
  }

  function rilevaGesto(m, t, da) {
    if (m.pugno && t - m.pugnoDa >= C.PUGNO_TENUTA && m.pugnoDa >= da - 0.05) return 'pugno';
    const s = m.storia.filter(q => q.t >= da);
    if (s.length < 3) return null;
    // Ruota: variazione d'angolo del palmo nella finestra
    const sr = s.filter(q => t - q.t <= C.RUOTA_FINESTRA);
    let amin = Infinity, amax = -Infinity;
    for (const q of sr) { amin = Math.min(amin, q.ang); amax = Math.max(amax, q.ang); }
    const sogliaR = C.RUOTA_GRADI * Math.PI / 180;
    if (m.angoloTot - amin >= sogliaR || amax - m.angoloTot >= sogliaR) return 'ruota';
    if (m.pugno) return null;
    // Spingi: la mano si ingrandisce
    const ss = s.filter(q => t - q.t <= C.SPINTA_FINESTRA);
    let dmin = Infinity; for (const q of ss) dmin = Math.min(dmin, q.dim);
    if (m.dim / dmin >= C.SPINTA_RAPPORTO) return 'spingi';
    // Alza: la mano sale
    const sa = s.filter(q => t - q.t <= C.ALZA_FINESTRA);
    let ymax = -Infinity; for (const q of sa) ymax = Math.max(ymax, q.y);
    if (ymax - m.centro.y >= C.ALZA_FRAZIONE * G.H) return 'alza';
    return null;
  }

  // ---------- Mano finta: il mouse è la punta dell'indice ----------
  // Posa canonica di una mano destra, palmo verso la camera: polso in (0,0), nocca del medio in (0,-1)
  const POSA = [
    [0, 0], [-0.35, -0.15], [-0.6, -0.4], [-0.78, -0.65], [-0.9, -0.88],
    [-0.32, -0.95], [-0.36, -1.4], [-0.38, -1.68], [-0.4, -1.92],
    [0, -1], [0, -1.5], [0, -1.8], [0, -2.05],
    [0.28, -0.93], [0.31, -1.38], [0.33, -1.65], [0.35, -1.86],
    [0.52, -0.8], [0.6, -1.15], [0.65, -1.36], [0.7, -1.55],
  ];
  const sim = G.sim = { attiva: false, x: 0, y: 0, s: 105, a: 0, piega: 0, pizzico: 0, dy: 0, ds: 1, da: 0, base: 0, anim: [] };

  function animaSim(prop, verso, durata, ritorno, tenuta = 0) {
    sim.anim.push({ prop, da: sim[prop], a: verso, t: 0, durata, ritorno, tenuta, fase: 0 });
  }
  G.simGesto = function (g) {
    if (g === 'pugno') animaSim('piega', 1, 0.12, 0.2, 0.5);
    if (g === 'spingi') animaSim('ds', 1.55, 0.22, 0.3, 0.05);
    if (g === 'alza') animaSim('dy', -0.24 * G.H, 0.28, 0.35, 0.05);
    if (g === 'ruota') animaSim('da', Math.PI * 0.6, 0.35, 0.35, 0.1);
  };
  G.simAggiorna = function (dt) {
    for (const a of sim.anim) {
      a.t += dt;
      if (a.fase === 0) { const k = Math.min(1, a.t / a.durata); sim[a.prop] = a.da + (a.a - a.da) * k; if (k >= 1) { a.fase = 1; a.t = 0; } }
      else if (a.fase === 1) { if (a.t >= a.tenuta) { a.fase = 2; a.t = 0; } }
      else { const k = Math.min(1, a.t / a.ritorno); sim[a.prop] = a.a + (a.da - a.a) * k; if (k >= 1) a.fase = 3; }
    }
    sim.anim = sim.anim.filter(a => a.fase < 3);
  };
  G.simPunti = function () {
    const s = sim.s * sim.ds, ang = sim.a + sim.da + sim.base, cos = Math.cos(ang), sin = Math.sin(ang);
    const P = POSA.map(q => [q[0], q[1]]);
    // piega le dita verso il palmo
    const k = sim.piega;
    if (k > 0) {
      for (const [mcp, pip, dip, tip] of [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]]) {
        const [mx, my] = POSA[mcp];
        const curl = [[mx, my - 0.3], [mx, my - 0.05], [mx * 0.9, my + 0.2]];
        [pip, dip, tip].forEach((i, j) => { P[i][0] += (curl[j][0] - P[i][0]) * k; P[i][1] += (curl[j][1] - P[i][1]) * k; });
      }
      P[4][0] += (-0.1 - P[4][0]) * k; P[4][1] += (-0.7 - P[4][1]) * k;
      P[3][0] += (-0.35 - P[3][0]) * k; P[3][1] += (-0.6 - P[3][1]) * k;
    }
    const z = sim.pizzico;
    if (z > 0) {
      const bx = -0.5, by = -1.55;
      P[8][0] += (bx - P[8][0]) * z; P[8][1] += (by - P[8][1]) * z;
      P[7][0] += (-0.45 - P[7][0]) * z; P[7][1] += (-1.55 - P[7][1]) * z;
      P[4][0] += (bx - P[4][0]) * z; P[4][1] += (by + 0.02 - P[4][1]) * z;
      P[3][0] += (-0.72 - P[3][0]) * z; P[3][1] += (-1.15 - P[3][1]) * z;
    }
    // ancora: la punta dell'indice aperta (o il pizzico) sta sul mouse
    const ax = z > 0.5 ? -0.5 : POSA[8][0], ay = z > 0.5 ? -1.55 : POSA[8][1];
    const ox = sim.x - (ax * cos - ay * sin) * sim.s, oy = sim.y + sim.dy - (ax * sin + ay * cos) * sim.s;
    return P.map(([x, y]) => ({ x: ox + (x * cos - y * sin) * s, y: oy + (x * sin + y * cos) * s }));
  };

  // Strumenti di prova per il collaudo: disegna un glifo con la mano finta
  // la bacchetta riusa chiusura del tratto e spegnimento del glifo
  G._chiudiTratto = chiudiTratto; G._spegniCarica = spegniCarica; G._nuovaMano = nuovaMano;

  G.prova = {
    disegna(id, cx = G.W / 2, cy = G.H / 2, r = 120, durata = 0.9) {
      const forma = G.formaGlifo(id);
      return new Promise(fine => {
        let t = 0; sim.x = cx + forma[0].x * r; sim.y = cy + forma[0].y * r;
        const passo = () => {
          t += 1 / 60;
          const i = Math.min(forma.length - 1, Math.floor(t / durata * (forma.length - 1)));
          sim.x = cx + forma[i].x * r; sim.y = cy + forma[i].y * r;
          if (t < durata + 0.15) setTimeout(passo, 16); else { sim.pizzico = 0; setTimeout(fine, 120); }
        };
        setTimeout(() => { sim.pizzico = 1; passo(); }, 150);
      });
    },
  };
})(window.GLIFI);
