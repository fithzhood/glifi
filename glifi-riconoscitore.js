'use strict';
// Riconoscitore di glifi: algoritmo "$1 Unistroke" (Wobbrock, Wilson, Li 2007).
// I modelli si generano dalle forme ideali, con più versi e punti di partenza.
(function (G) {
  const N = 64, LATO = 250;
  const META_DIAG = 0.5 * Math.sqrt(2 * LATO * LATO);
  const PHI = 0.5 * (-1 + Math.sqrt(5));
  const AMPIEZZA = Math.PI / 4, PASSO = Math.PI / 90;

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function lunghezza(p) { let d = 0; for (let i = 1; i < p.length; i++) d += dist(p[i - 1], p[i]); return d; }

  function ricampiona(punti, n) {
    const p = punti.map(q => ({ x: q.x, y: q.y }));
    const I = lunghezza(p) / (n - 1);
    let D = 0;
    const out = [{ x: p[0].x, y: p[0].y }];
    for (let i = 1; i < p.length; i++) {
      const d = dist(p[i - 1], p[i]);
      if (D + d >= I && d > 0) {
        const t = (I - D) / d;
        const q = { x: p[i - 1].x + t * (p[i].x - p[i - 1].x), y: p[i - 1].y + t * (p[i].y - p[i - 1].y) };
        out.push(q);
        p.splice(i, 0, q);
        D = 0;
      } else D += d;
    }
    while (out.length < n) out.push({ x: p[p.length - 1].x, y: p[p.length - 1].y });
    return out.slice(0, n);
  }
  function centroide(p) { let x = 0, y = 0; for (const q of p) { x += q.x; y += q.y; } return { x: x / p.length, y: y / p.length }; }
  function ruota(p, a) {
    const c = centroide(p), cos = Math.cos(a), sin = Math.sin(a);
    return p.map(q => ({ x: (q.x - c.x) * cos - (q.y - c.y) * sin + c.x, y: (q.x - c.x) * sin + (q.y - c.y) * cos + c.y }));
  }
  function scala(p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of p) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const w = Math.max(x1 - x0, 1e-3), h = Math.max(y1 - y0, 1e-3);
    // Forme molto schiacciate: scala uniforme, sennò il tremolio diventa la forma
    if (Math.min(w, h) / Math.max(w, h) < 0.25) { const s = LATO / Math.max(w, h); return p.map(q => ({ x: q.x * s, y: q.y * s })); }
    return p.map(q => ({ x: q.x * LATO / w, y: q.y * LATO / h }));
  }
  function trasla(p) { const c = centroide(p); return p.map(q => ({ x: q.x - c.x, y: q.y - c.y })); }
  // Niente rotazione all'"angolo indicativo" del $1: con la spirale il primo punto sta quasi sul
  // baricentro e l'angolo impazzisce. Scala uniforme e ricerca della rotazione su tutto il giro.
  function normalizza(punti) {
    const p = ricampiona(punti, N);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of p) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const s = LATO / Math.max(x1 - x0, y1 - y0, 1e-3);
    return trasla(p.map(q => ({ x: q.x * s, y: q.y * s })));
  }
  function distanzaPercorso(a, b) { let d = 0; for (let i = 0; i < a.length; i++) d += dist(a[i], b[i]); return d / a.length; }
  function distanzaAngolo(p, T, a) { return distanzaPercorso(ruota(p, a), T); }
  function migliorAngolo(p, T) {
    let a0 = 0, f0 = Infinity;
    for (let k = 0; k < 16; k++) { const ang = k * Math.PI / 8 - Math.PI; const f = distanzaAngolo(p, T, ang); if (f < f0) { f0 = f; a0 = ang; } }
    let a = a0 - Math.PI / 8, b = a0 + Math.PI / 8;
    let x1 = PHI * a + (1 - PHI) * b, f1 = distanzaAngolo(p, T, x1);
    let x2 = (1 - PHI) * a + PHI * b, f2 = distanzaAngolo(p, T, x2);
    while (Math.abs(b - a) > PASSO) {
      if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = PHI * a + (1 - PHI) * b; f1 = distanzaAngolo(p, T, x1); }
      else { a = x1; x1 = x2; f1 = f2; x2 = (1 - PHI) * a + PHI * b; f2 = distanzaAngolo(p, T, x2); }
    }
    return Math.min(f1, f2, f0);
  }

  // ---- Forme ideali (coordinate con y verso il basso) ----
  const FORME = {
    cerchio(giri = 1, verso = 1, a0 = -Math.PI / 2) {
      const p = []; const n = 72;
      for (let i = 0; i <= n; i++) { const a = a0 + verso * giri * 2 * Math.PI * i / n; p.push({ x: Math.cos(a), y: Math.sin(a) }); }
      return p;
    },
    triangolo(verso = 1, inizio = 0) {
      const v = [{ x: 0, y: -1 }, { x: 0.87, y: 0.5 }, { x: -0.87, y: 0.5 }];
      const ord = verso > 0 ? [0, 1, 2] : [0, 2, 1];
      const p = [];
      for (let k = 0; k <= 3; k++) p.push(v[ord[(k + inizio) % 3]]);
      return interpola(p, 24);
    },
    zigzag(segmenti = 4, inverti = false, suGiu = false) {
      const p = [];
      for (let i = 0; i <= segmenti; i++) p.push({ x: i / segmenti, y: ((i % 2 === 0) !== suGiu) ? 0 : 0.55 });
      if (inverti) p.reverse();
      return interpola(p, 16);
    },
    spirale(giri = 2.25, verso = 1, fuori = true) {
      const p = []; const n = 120;
      for (let i = 0; i <= n; i++) { const t = i / n; const r = 0.12 + 0.88 * t; const a = verso * giri * 2 * Math.PI * t; p.push({ x: r * Math.cos(a), y: r * Math.sin(a) }); }
      return fuori ? p : p.reverse();
    },
    // stella a cinque punte disegnata in un tratto solo (pentagramma)
    stella(verso = 1, inizio = 0) {
      const v = [];
      for (let k = 0; k <= 5; k++) { const a = -Math.PI / 2 + verso * ((k * 2 + inizio) % 5) * 2 * Math.PI / 5; v.push({ x: Math.cos(a), y: Math.sin(a) }); }
      return interpola(v, 14);
    },
    // zeta: sopra, diagonale, sotto
    zeta(inverti = false, alta = 0.8) {
      const v = [{ x: -1, y: -alta }, { x: 1, y: -alta }, { x: -1, y: alta }, { x: 1, y: alta }];
      return interpola(inverti ? v.reverse() : v, 24);
    },
    // clessidra: due triangoli punta contro punta, chiusa, si incrocia una volta al centro
    clessidra(verso = 1, inizio = 0, largo = 0.8) {
      const v0 = [{ x: -largo, y: -1 }, { x: largo, y: -1 }, { x: -largo, y: 1 }, { x: largo, y: 1 }];
      const ord = verso > 0 ? [0, 1, 2, 3] : [0, 2, 1, 3].reverse();
      const v = []; for (let k = 0; k <= 4; k++) v.push(v0[ord[(k + inizio) % 4]]);
      return interpola(v, 18);
    },
    // quadrato chiuso, partendo da un angolo qualunque
    quadrato(verso = 1, inizio = 0) {
      const v0 = [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }];
      const ord = verso > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
      const v = []; for (let k = 0; k <= 4; k++) v.push(v0[ord[(k + inizio) % 4]]);
      return interpola(v, 16);
    },
    infinito(verso = 1, specchio = 1, t0 = Math.PI / 2) {
      const p = []; const n = 96;
      for (let i = 0; i <= n; i++) { const t = t0 + verso * 2 * Math.PI * i / n; p.push({ x: specchio * Math.cos(t), y: Math.sin(t) * Math.cos(t) }); }
      return p;
    },
  };
  function interpola(v, perLato) {
    const p = [];
    for (let i = 0; i < v.length - 1; i++) for (let k = 0; k < perLato; k++) {
      const t = k / perLato; p.push({ x: v[i].x + (v[i + 1].x - v[i].x) * t, y: v[i].y + (v[i + 1].y - v[i].y) * t });
    }
    p.push(v[v.length - 1]);
    return p;
  }

  const modelli = [];
  function aggiungi(id, punti) { modelli.push({ id, punti: normalizza(punti) }); }
  for (const v of [1, -1]) for (const g of [1, 1.12]) aggiungi('cerchio', FORME.cerchio(g, v));
  for (const v of [1, -1]) for (const s of [0, 1, 2]) aggiungi('triangolo', FORME.triangolo(v, s));
  for (const n of [4, 5, 6]) for (const inv of [false, true]) for (const sg of [false, true]) aggiungi('zigzag', FORME.zigzag(n, inv, sg));
  for (const v of [1, -1]) for (const f of [true, false]) for (const g of [1.8, 2.4]) aggiungi('spirale', FORME.spirale(g, v, f));
  for (const v of [1, -1]) for (const s of [1, -1]) for (let k = 0; k < 8; k++) aggiungi('infinito', FORME.infinito(v, s, k * Math.PI / 4));
  for (const v of [1, -1]) for (let k = 0; k < 5; k++) aggiungi('stella', FORME.stella(v, k));
  for (const v of [1, -1]) for (let k = 0; k < 4; k++) aggiungi('quadrato', FORME.quadrato(v, k));
  for (const inv of [false, true]) for (const al of [0.6, 0.9, 1.2]) aggiungi('zeta', FORME.zeta(inv, al));
  for (const v of [1, -1]) for (let k = 0; k < 4; k++) for (const l of [0.6, 0.9]) aggiungi('clessidra', FORME.clessidra(v, k, l));

  G.riconosci = function (punti) {
    if (!punti || punti.length < 10) return null;
    const p = normalizza(punti);
    const migliori = {};
    for (const m of modelli) {
      const d = migliorAngolo(p, m.punti);
      if (!(m.id in migliori) || d < migliori[m.id]) migliori[m.id] = d;
    }
    const ord = Object.entries(migliori).sort((a, b) => a[1] - b[1]);
    const ris = { id: ord[0][0], punteggio: 1 - ord[0][1] / META_DIAG, secondo: ord[1][0], punteggio2: 1 - ord[1][1] / META_DIAG, angoli: contaAngoli(punti) };
    // Cerchio, triangolo e quadrato fatti in fretta si somigliano: decidono i vertici
    // dell'involucro convesso semplificato. Stella e spirale: la stella si incrocia, la spirale no.
    const sc = id => id in migliori ? 1 - migliori[id] / META_DIAG : 0;
    const scegli = id => { ris.punteggio = Math.max(ris.punteggio, sc(id)); ris.id = id; };
    if (['cerchio', 'triangolo', 'quadrato'].includes(ris.id)) {
      const v = verticiInvolucro(punti); ris.vertici = v;
      if (v <= 3) scegli('triangolo');
      else if (v === 4) scegli('quadrato');
      else if (v >= 6) scegli('cerchio');
    } else if (ris.id === 'clessidra' || ris.id === 'infinito') {
      // la clessidra ha i fianchi dritti e si incrocia una volta sola; l'infinito è tutto curve,
      // la stella si incrocia cinque volte, la zeta mai
      const n = incroci(punti);
      if (n >= 3) scegli('stella');
      else if (n === 0 && ris.id === 'clessidra') scegli('zeta');
      else scegli(curvatura(punti) < 0.17 ? 'clessidra' : 'infinito');
    } else if (ris.id === 'zeta' && incroci(punti) >= 1) {
      scegli(curvatura(punti) < 0.17 ? 'clessidra' : 'infinito'); // la zeta non si incrocia mai
    } else if (ris.id === 'zeta' && ris.angoli >= 4) {
      scegli('zigzag'); // una zeta ha due spigoli: con quattro è uno zigzag
    } else if (ris.id === 'spirale' || ris.id === 'stella') {
      ris.incroci = incroci(punti);
      scegli(ris.incroci >= 3 ? 'stella' : 'spirale');
    }
    return ris;
  };

  // Involucro convesso (catena monotona), poi semplificato: quanti vertici veri ha la figura
  function verticiInvolucro(punti) {
    const p = ricampiona(punti, 64).map(q => [q.x, q.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const giu = [], su = [];
    for (const q of p) { while (giu.length >= 2 && cr(giu[giu.length - 2], giu[giu.length - 1], q) <= 0) giu.pop(); giu.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (su.length >= 2 && cr(su[su.length - 2], su[su.length - 1], q) <= 0) su.pop(); su.push(q); }
    const h = giu.slice(0, -1).concat(su.slice(0, -1));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of h) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const eps = 0.09 * Math.hypot(x1 - x0, y1 - y0);
    // Douglas-Peucker sul poligono chiuso, partendo dai due punti più lontani
    let ia = 0, ib = 0, dm = -1;
    for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) { const d = Math.hypot(h[i][0] - h[j][0], h[i][1] - h[j][1]); if (d > dm) { dm = d; ia = i; ib = j; } }
    const dp = (a, b) => {
      const seg = []; for (let k = a; k !== b; k = (k + 1) % h.length) seg.push(h[k]); seg.push(h[b]);
      const out = [];
      (function r(i0, i1) {
        const A = seg[i0], Bq = seg[i1], L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]) || 1;
        let im = -1, dmx = 0;
        for (let i = i0 + 1; i < i1; i++) { const d = Math.abs((Bq[0] - A[0]) * (A[1] - seg[i][1]) - (A[0] - seg[i][0]) * (Bq[1] - A[1])) / L; if (d > dmx) { dmx = d; im = i; } }
        if (dmx > eps) { r(i0, im); out.push(seg[im]); r(im, i1); }
      })(0, seg.length - 1);
      return out.length;
    };
    return 2 + dp(ia, ib) + dp(ib, ia);
  }
  // Quanto il tratto curva di solito: mediana delle svolte, bassa per i tratti a segmenti dritti
  function curvatura(punti) {
    const p = ricampiona(punti, 48), k = 2, giri = [];
    for (let i = k; i < p.length - k; i++) {
      const a1 = Math.atan2(p[i].y - p[i - k].y, p[i].x - p[i - k].x), a2 = Math.atan2(p[i + k].y - p[i].y, p[i + k].x - p[i].x);
      let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d; giri.push(d);
    }
    giri.sort((a, b) => a - b);
    return giri[giri.length >> 1];
  }
  G._curvatura = p => curvatura(p);

  // Quante volte il tratto si incrocia
  function incroci(punti) {
    const p = ricampiona(punti, 48); let n = 0;
    const inc = (a, b, c, d) => { const o = (p1, p2, p3) => Math.sign((p2.x - p1.x) * (p3.y - p1.y) - (p2.y - p1.y) * (p3.x - p1.x)); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
    for (let i = 0; i < p.length - 1; i++) for (let j = i + 2; j < p.length - 1; j++) { if (i === 0 && j === p.length - 2) continue; if (inc(p[i], p[i + 1], p[j], p[j + 1])) n++; }
    return n;
  }

  // Spigoli: punti in cui la direzione gira di colpo (più di 55° su un breve tratto)
  function contaAngoli(punti) {
    const p = ricampiona(punti, 48), k = 3, giri = [];
    for (let i = k; i < p.length - k; i++) {
      const a1 = Math.atan2(p[i].y - p[i - k].y, p[i].x - p[i - k].x), a2 = Math.atan2(p[i + k].y - p[i].y, p[i + k].x - p[i].x);
      let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
      giri.push(d);
    }
    let n = 0;
    for (let i = 0; i < giri.length; i++) {
      if (giri[i] > 55 * Math.PI / 180 && giri[i] >= (giri[i - 1] || 0) && giri[i] >= (giri[i + 1] || 0)) { n++; i += k; }
    }
    return n;
  }

  // Forma ideale per disegnare l'icona di un glifo (normalizzata in [-1,1])
  G.formaGlifo = function (id) {
    const p = { cerchio: FORME.cerchio(1), triangolo: FORME.triangolo(1), zigzag: FORME.zigzag(4).map(q => ({ x: q.x * 2 - 1, y: q.y * 1.6 - 0.45 })),
      spirale: FORME.spirale(2.25), infinito: FORME.infinito().map(q => ({ x: q.x, y: q.y * 1.5 })),
      stella: FORME.stella(), zeta: FORME.zeta(), clessidra: FORME.clessidra(), quadrato: FORME.quadrato().map(q => ({ x: q.x * 0.85, y: q.y * 0.85 })) }[id];
    return p;
  };
  G._FORME = FORME;
})(typeof window !== 'undefined' ? (window.GLIFI = window.GLIFI || {}) : (globalThis.GLIFI = globalThis.GLIFI || {}));
