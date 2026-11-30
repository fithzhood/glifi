'use strict';
// Bacchetta: la punta colorata di una penna (cappuccio rosso di serie) seguita nel video.
// Tratto: ferma la punta finché l'anello si chiude, disegna, fermati.
// Scelta della magia: col glifo carico compaiono quattro settori attorno alla punta (su, giù,
// destra, sinistra); portarci la punta lancia la magia. Coprire la punta vale come il settore giù.
(function (G) {
  const C = G.C;
  const DW = 240;                 // larghezza dell'immagine analizzata
  const CHIAVE = 'glifi-bacchetta-colore-2';
  localStorage.removeItem('glifi-bacchetta-colore'); // soglie vecchie, troppo larghe

  const B = G.bacchetta = {
    calibrata: false, h0: 0, s0: 0.85, v0: 0.7, sMin: C.BACCHETTA_SAT_MIN_SERIE, vMin: 0.22, toll: C.BACCHETTA_TINTA_SERIE,
    tenutaCentro: 0, ultimo: null, maschera: null, dw: DW, dh: 135, area: 0,
  };
  // Soglie dal colore del cappuccio: la saturazione minima sta poco sotto quella del cappuccio,
  // così labbra e pelle arrossata (rosse ma meno sature) restano fuori.
  function soglie() {
    B.sMin = Math.max(C.BACCHETTA_SAT_MIN, B.s0 * C.BACCHETTA_SAT_FATTORE);
    B.vMin = Math.max(0.15, B.v0 * 0.45);
    B.toll = C.BACCHETTA_TINTA;
  }
  try { const c = JSON.parse(localStorage.getItem(CHIAVE) || 'null'); if (c && typeof c.h0 === 'number') { Object.assign(B, c, { calibrata: true }); soglie(); } } catch (e) { /* colore salvato illeggibile: si ricalibra */ }

  let tela = null, tx = null;

  function hsv(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d > 0) {
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, mx ? d / mx : 0, mx / 255];
  }
  const distH = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

  // Analizza un fotogramma e restituisce la macchia del colore cercato più grande, in coordinate schermo
  G.rilevaBacchetta = function (fonte, vw, vh) {
    const dh = Math.max(20, Math.round(DW * vh / vw));
    if (!tela || tela.height !== dh) { tela = G.tela(DW, dh); tx = tela.getContext('2d', { willReadFrequently: true }); B.maschera = new Uint8Array(DW * dh); }
    B.dw = DW; B.dh = dh;
    tx.drawImage(fonte, 0, 0, DW, dh);
    const d = tx.getImageData(0, 0, DW, dh).data, mk = B.maschera;
    const h0 = B.calibrata ? B.h0 : 0, toll = B.calibrata ? B.toll : C.BACCHETTA_TINTA_SERIE;
    const sMin = B.calibrata ? B.sMin : C.BACCHETTA_SAT_MIN_SERIE, vMin = B.calibrata ? B.vMin : 0.22;
    const croma = C.BACCHETTA_CROMA_MIN;
    for (let i = 0, o = 0; i < mk.length; i++, o += 4) {
      const r = d[o], g = d[o + 1], b = d[o + 2];
      if (Math.max(r, g, b) - Math.min(r, g, b) < croma) { mk[i] = 0; continue; }
      const [h, s, v] = hsv(r, g, b);
      mk[i] = s >= sMin && v >= vMin && distH(h, h0) <= toll ? 1 : 0;
    }
    // componenti connesse: vince la più grande, a pari merito la più vicina all'ultima posizione
    const visto = new Uint8Array(mk.length), pila = [];
    let best = null;
    for (let i = 0; i < mk.length; i++) {
      if (!mk[i] || visto[i]) continue;
      let area = 0, sx = 0, sy = 0, ch = 0, sh = 0, ss = 0, sv = 0, x0 = DW, x1 = 0, y0 = dh, y1 = 0;
      pila.push(i); visto[i] = 1;
      while (pila.length) {
        const k = pila.pop(), x = k % DW, y = (k / DW) | 0;
        area++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const o = k * 4, [h, s, v] = hsv(d[o], d[o + 1], d[o + 2]);
        ch += Math.cos(h * Math.PI / 180); sh += Math.sin(h * Math.PI / 180); ss += s; sv += v;
        if (x > 0 && mk[k - 1] && !visto[k - 1]) { visto[k - 1] = 1; pila.push(k - 1); }
        if (x < DW - 1 && mk[k + 1] && !visto[k + 1]) { visto[k + 1] = 1; pila.push(k + 1); }
        if (y > 0 && mk[k - DW] && !visto[k - DW]) { visto[k - DW] = 1; pila.push(k - DW); }
        if (y < dh - 1 && mk[k + DW] && !visto[k + DW]) { visto[k + DW] = 1; pila.push(k + DW); }
      }
      if (area < 4) continue;
      const c = { x: sx / area, y: sy / area, area, h: (Math.atan2(sh, ch) * 180 / Math.PI + 360) % 360, s: ss / area, v: sv / area };
      let punti = area;
      // un cappuccio è tondo o poco allungato; le labbra sono larghe e basse
      const w = x1 - x0 + 1, hh = y1 - y0 + 1, allungata = Math.max(w, hh) / Math.min(w, hh);
      if (allungata > C.BACCHETTA_FORMA_MAX && area > 15) continue;
      // continuità: vicina all'ultima posizione e di misura simile
      if (B.ultimo) punti -= Math.hypot(c.x - B.ultimo.x, c.y - B.ultimo.y) * 0.6 + Math.abs(area - B.ultimo.area) * 0.3;
      c.punti = punti;
      if (!best || punti > best.punti) best = c;
    }
    B.ultimo = best;
    B.area = best ? best.area : 0;
    if (!best) return null;
    // da coordinate del fotogramma a coordinate schermo (video specchiato e ritagliato a pieno schermo)
    const s = Math.max(G.W / vw, G.H / vh), ox = (G.W - vw * s) / 2, oy = (G.H - vh * s) / 2;
    return { x: G.W - (ox + best.x / DW * vw * s), y: oy + best.y / dh * vh * s, lato: Math.sqrt(best.area) * vw * s / DW, colore: best };
  };

  // Prende il colore dalla zona al centro: i pixel più saturi dentro il cerchio
  G.calibraBacchetta = function () {
    if (!tx) return false;
    const d = tx.getImageData(0, 0, B.dw, B.dh).data, cx = B.dw / 2, cy = B.dh / 2, r = Math.min(B.dw, B.dh) * 0.16;
    const pix = [];
    for (let y = Math.floor(cy - r); y < cy + r; y++) for (let x = Math.floor(cx - r); x < cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const o = (y * B.dw + x) * 4; pix.push(hsv(d[o], d[o + 1], d[o + 2]));
    }
    pix.sort((a, b) => b[1] * b[2] - a[1] * a[2]);
    const top = pix.slice(0, Math.max(6, Math.floor(pix.length * 0.08)));
    if (!top.length || top[0][1] < 0.25) return false;
    let ch = 0, sh = 0, ss = 0, sv = 0;
    for (const [h, s, v] of top) { ch += Math.cos(h * Math.PI / 180); sh += Math.sin(h * Math.PI / 180); ss += s; sv += v; }
    impostaColore((Math.atan2(sh, ch) * 180 / Math.PI + 360) % 360, ss / top.length, sv / top.length);
    return true;
  };
  function impostaColore(h, s, v) {
    Object.assign(B, { calibrata: true, h0: h, s0: s, v0: v });
    soglie();
    localStorage.setItem(CHIAVE, JSON.stringify({ h0: B.h0, s0: B.s0, v0: B.v0 }));
  }
  G.scordaColoreBacchetta = function () { B.calibrata = false; localStorage.removeItem(CHIAVE); B.tenutaCentro = 0; };

  // ---------- La bacchetta come "mano" per il resto del gioco ----------
  function nuova() {
    const m = G._nuovaMano('Bacchetta');
    m.bacchetta = true; m.dim = 70; m.p = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
    m.fermoDa = 0; m.armata = false; m.persaDa = 0; m.lato = 0; m.coperta = false;
    return m;
  }
  G.aggiornaBacchetta = function (pt, t, dtReale) {
    // calibrazione automatica: una macchia rossa tenuta nel cerchio centrale per 0,8 s
    if (!B.calibrata) {
      const r = Math.min(G.W, G.H) * 0.14;
      if (pt && Math.hypot(pt.x - G.W / 2, pt.y - G.H / 2) < r) {
        B.tenutaCentro += dtReale;
        if (B.tenutaCentro >= 0.8) impostaColore(pt.colore.h, pt.colore.s, pt.colore.v);
      } else B.tenutaCentro = Math.max(0, B.tenutaCentro - dtReale * 2);
      return;
    }
    let m = G.mani.get('Bacchetta');
    if (!m) { m = nuova(); G.mani.set('Bacchetta', m); }
    if (pt) {
      const primo = !m.presente || t - m.vista > 0.4;
      const a = primo ? 0 : 0.4;
      const x = primo ? pt.x : m.centro.x * a + pt.x * (1 - a), y = primo ? pt.y : m.centro.y * a + pt.y * (1 - a);
      m.lato = primo ? pt.lato : m.lato * 0.6 + pt.lato * 0.4;
      if (primo) m.storia = [];
      m.puntaPrec = m.presente && !primo ? { x: m.punta.x, y: m.punta.y } : null;
      m.centro = { x, y }; m.punta = { x, y }; m.penna = { x, y };
      for (const q of m.p) { q.x = x; q.y = y; }
      m.angoloTot = x / (G.W / 4) * (Math.PI / 2);   // spostarsi di un quarto di schermo = un quarto di giro
      m.vista = t; m.presente = true;
      if (m.coperta && m.strumento && m.strumento.tipo === 'vortice') G.rilasciaVortice(m.strumento); // copri e scopri = pugno e mano aperta
      m.coperta = false; m.persaDa = 0;
      m.storia.push({ t, x, y, dim: m.lato, ang: m.angoloTot });
      while (m.storia.length && t - m.storia[0].t > 1.2) m.storia.shift();
      // velocità su un breve tratto, meno sensibile al tremolio della macchia
      const v0 = m.storia.find(q => t - q.t <= 0.15) || m.storia[0];
      const dtv = Math.max(0.03, t - v0.t);
      m.vel = { x: (x - v0.x) / dtv, y: (y - v0.y) / dtv };
      m.velocita = Math.hypot(m.vel.x, m.vel.y);
      (m.scia || (m.scia = [])).push({ x, y, t });
      while (m.scia.length && t - m.scia[0].t > 0.5) m.scia.shift();
    } else if (m.presente) {
      m.presente = false; m.persaDa = t;
      // sparita lontano dai bordi: è stata coperta, non è uscita dall'inquadratura
      const bordo = Math.min(m.centro.x, G.W - m.centro.x, m.centro.y, G.H - m.centro.y);
      m.copribile = bordo > G.H * 0.08;
    }
    macchina(m, t);
  };

  function macchina(m, t) {
    if (m.strumento && G.strumentoAttivo && !G.strumentoAttivo(m.strumento)) m.strumento = null;
    const VF = C.BACCHETTA_FERMA * G.H; // px/s sotto cui la punta è "ferma"

    if (!m.presente) {
      const persa = t - m.persaDa;
      if (m.stato === 'disegna' && persa > C.BACCHETTA_PERSA) G._chiudiTratto(m, t);
      if (m.copribile && persa > C.COPRI_TENUTA) {
        m.coperta = true;
        // conta solo se è sparita dopo che il glifo si è caricato
        if (m.stato === 'carica' && m.persaDa > m.carica.t0) lancia(m, 'pugno');
      }
      if (m.carica && t - m.carica.t0 > C.CARICA_DURATA_BACCHETTA) G._spegniCarica(m);
      m.armata = false; m.fermoDa = 0;
      return;
    }

    if (m.stato === 'disegna') {
      const u = m.tratto.punti[m.tratto.punti.length - 1];
      if (Math.hypot(m.penna.x - u.x, m.penna.y - u.y) > 3) m.tratto.punti.push({ x: m.penna.x, y: m.penna.y, t });
      if (m.velocita < VF) { if (!m.fermoDa) m.fermoDa = t; } else m.fermoDa = 0;
      if ((m.fermoDa && t - m.fermoDa > C.BACCHETTA_FINE) || t - m.tratto.t0 > 5) {
        // via la coda di quando era già ferma
        const pt = m.tratto.punti, da = m.fermoDa || t;
        while (pt.length > 2 && pt[pt.length - 1].t > da) pt.pop();
        // un tratto quasi dritto è la bacchetta che va al punto di partenza: niente glifo, e resta armata
        let lung = 0; for (let i = 1; i < pt.length; i++) lung += Math.hypot(pt[i].x - pt[i - 1].x, pt[i].y - pt[i - 1].y);
        const corda = Math.hypot(pt[pt.length - 1].x - pt[0].x, pt[pt.length - 1].y - pt[0].y);
        if (lung < corda * 1.3 + 20) { m.tratto = null; m.stato = 'libera'; m.armata = true; m.fermoDa = t; return; }
        G._chiudiTratto(m, t);
        m.fermoDa = 0; m.armata = false;
      }
      return;
    }

    if (m.stato === 'carica') {
      const c = m.carica;
      if (t - c.t0 > C.CARICA_DURATA_BACCHETTA) { G._spegniCarica(m); return; }
      if (!c.centro) preparaSettori(m, c);
      const s = settoreDi(m, c);
      // il settore in cui la punta si trova già all'inizio non conta finché non ne esce
      if (s !== c.bloccato) c.bloccato = null;
      if (s && s !== c.bloccato) {
        if (s !== c.settore) { c.settore = s; c.settoreDa = t; G.suona('settore'); }
        else if (t - c.settoreDa >= C.SETTORE_TENUTA) lancia(m, G.SETTORI[s]);
      } else c.settore = null;
      return;
    }

    // libera: tenere ferma la punta arma il tratto, muoverla lo comincia
    if (m.strumento && (m.strumento.tipo === 'dita' || m.strumento.tipo === 'spada')) { m.armata = false; m.fermoDa = 0; return; }
    if (m.velocita < VF) {
      if (!m.fermoDa) m.fermoDa = t;
      if (t - m.fermoDa >= C.BACCHETTA_ATTESA && !m.armata) { m.armata = true; G.suona('armata'); }
    } else if (m.armata && m.velocita > VF * 2.2) {
      m.stato = 'disegna'; m.armata = false; m.fermoDa = 0;
      const prima = (m.scia || []).filter(q => t - q.t <= 0.12).map(q => ({ x: q.x, y: q.y, t: q.t }));
      m.tratto = { punti: prima.length ? prima : [{ x: m.penna.x, y: m.penna.y, t }], t0: t };
    } else if (!m.armata) m.fermoDa = 0;
  }
  // per l'interfaccia: quanto manca all'armamento (0..1)
  G.caricaArmamento = m => m.armata ? 1 : m.fermoDa ? Math.min(1, (G.ora - m.fermoDa) / C.BACCHETTA_ATTESA) : 0;

  function lancia(m, g) {
    const c = m.carica; if (!c) return;
    m.carica = null; m.stato = 'libera'; m.armata = false; m.fermoDa = 0;
    G.lancia(G.GRIGLIA[c.glifo][g], m, { glifo: c.glifo, gesto: g });
  }

  // ---------- Settori ----------
  G.raggioSettori = () => C.SETTORE_RAGGIO * Math.min(G.W, G.H);
  // centro dei settori: dove è finito il glifo, spostato quanto basta perché i settori stiano nello schermo
  function preparaSettori(m, c) {
    const R = G.raggioSettori(), mx = R * 2.3, my = R * 2.3;
    c.centro = { x: Math.min(Math.max(m.punta.x, mx), G.W - mx), y: Math.min(Math.max(m.punta.y, my), G.H - my) };
    c.bloccato = settoreDi(m, c);
    c.settore = null;
  }
  function settoreDi(m, c) {
    const dx = m.punta.x - c.centro.x, dy = m.punta.y - c.centro.y;
    if (Math.hypot(dx, dy) < G.raggioSettori()) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'destra' : 'sinistra';
    return dy > 0 ? 'giu' : 'su';
  }

})(window.GLIFI);
