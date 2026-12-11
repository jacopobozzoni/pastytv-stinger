// PASTYTV_ — motore delle schermate OBS (Starting / Pausa / Ending)
// Stesso stile della transizione stinger.html. La configurazione di ogni schermata
// sta nel file .html corrispondente (window.SCENE).
(() => {
'use strict';
const CFG = Object.assign({ type: 'start', hud: 'LIVE' }, window.SCENE || {});
const P = new URLSearchParams(location.search);

// ================= BRAND =================
const CYAN = '#2BE6F7', TEAL = '#18A6B8', PINK = '#FF2BD6', DEEP = '#010508', ICE = '#ECFDFF', PALE = '#86F1FF';

// verticale se richiesto con ?v oppure se la sorgente e' piu' alta che larga (es. 1080x1920)
const VERT = P.has('v') ? true : P.has('h') ? false : innerHeight > innerWidth;
const W = VERT ? 1080 : 1920, H = VERT ? 1920 : 1080, CX = W / 2;
const TYPE = CFG.type;

// ================= helpers =================
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const frac = x => x - Math.floor(x);
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function hash(a, b) { let h = Math.imul((a * 374761393 + b * 668265263) | 0, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mk(w = W, h = H) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const FONT = (w, s) => `${w} ${Math.round(s)}px Orbitron, sans-serif`;
const pad = n => String(n).padStart(2, '0');
function clock(ms) { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s % 60); }

// ================= layout per schermata e formato =================
const LAY = {
  start: VERT ? { logoY: 660, sz: 330, ring: 250, titleY: 1070, bigY: 1230, msgY: 1390, title: 62, big: 150, msg: 34, horizon: 1580 }
              : { logoY: 330, sz: 210, ring: 158, titleY: 556, bigY: 682, msgY: 800, title: 60, big: 108, msg: 28, horizon: 770 },
  pausa: VERT ? { logoY: 720, sz: 400, ring: 300, titleY: 1170, subY: 1270, msgY: 1360, title: 84, sub: 36, msg: 30, horizon: 1580 }
              : { logoY: 352, sz: 280, ring: 205, titleY: 636, subY: 716, msgY: 786, title: 84, sub: 30, msg: 25, horizon: 790 },
  end:   VERT ? { logoY: 560, sz: 300, ring: 230, titleY: 930, subY: 1040, socialY: 1190, title: 64, sub: 36, social: 34, horizon: 1580 }
              : { logoY: 300, sz: 200, ring: 150, titleY: 540, subY: 618, socialY: 742, title: 60, sub: 30, social: 28, horizon: 805 },
}[TYPE];
const SPEED = { start: { floor: 0.9, stars: 0.12 }, pausa: { floor: 0.22, stars: 0.035 }, end: { floor: 0.4, stars: -0.05 } }[TYPE];
const SZ = LAY.sz, LY = LAY.logoY, MAXW = VERT ? 940 : 1500;
const BAND = VERT ? 150 : 132;

// ================= canvas =================
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const c = cv.getContext('2d');
function fit() { const s = Math.min(innerWidth / W, innerHeight / H); cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; }
addEventListener('resize', fit); fit();
const meas = mk(8, 8).getContext('2d');

// ================= dati deterministici =================
const R = rng(5555);
const stars = Array.from({ length: 240 }, () => ({ x: (R() - 0.5) * 2.4 * W / 1920, y: (R() - 0.5) * 1.5 * H / 1080, z0: R() }));
const bokeh = Array.from({ length: 22 }, () => ({ x: R() * W, y: R() * H, r: 30 + R() * 120, vx: -8 - R() * 22, vy: -4 + R() * 8, a: 0.04 + R() * 0.1, z: 0.4 + R() * 0.8, ph: R() * 6.28 }));

// ================= asset =================
let logo, logoGlow, logoPink, logoCyan, logoWhite, sheenC, raysC, bokehC, grainPat, vignette;
function tint(src, col) { const k = mk(src.width, src.height), x = k.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, k.width, k.height); return k; }

function buildLogo(img) {
  const k = mk(img.width, img.height), x = k.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, k.width, k.height), p = d.data, cw = k.width, ch = k.height, rr = Math.min(cw, ch) * 0.455;
  for (let i = 0; i < p.length; i += 4) {
    const px = (i / 4) % cw, py = Math.floor(i / 4 / cw);
    const inside = clamp((rr - Math.hypot(px - cw / 2, py - ch / 2)) / 6);
    const m = Math.max(p[i], p[i + 1], p[i + 2]);
    p[i + 3] = clamp((m - 14) / 70) * inside * 255;
    p[i] = Math.min(255, p[i] * 0.5); p[i + 1] = Math.min(255, p[i + 1] * 1.45 + 35); p[i + 2] = Math.min(255, p[i + 2] * 1.45 + 35);
  }
  x.putImageData(d, 0, 0);
  logo = k;
  logoGlow = mk(800, 800); { const g = logoGlow.getContext('2d'); g.filter = 'blur(30px)'; g.drawImage(logo, 100, 100, 600, 600); g.drawImage(logo, 100, 100, 600, 600); }
  logoPink = tint(logo, PINK); logoCyan = tint(logo, '#5FF3FF'); logoWhite = tint(logo, '#FFFFFF');
  sheenC = mk(logo.width, logo.height);
}

function buildFx() {
  raysC = mk(2200, 2200); const rx = raysC.getContext('2d'), RR = rng(77);
  rx.translate(1100, 1100); rx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const a = RR() * Math.PI * 2, w = 0.01 + RR() * 0.05, L = 500 + RR() * 600;
    const g = rx.createRadialGradient(0, 0, 0, 0, 0, L);
    g.addColorStop(0, `rgba(120,240,255,${0.25 + RR() * 0.3})`); g.addColorStop(0.35, 'rgba(43,200,230,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    rx.fillStyle = g; rx.beginPath(); rx.moveTo(0, 0);
    rx.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); rx.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); rx.closePath(); rx.fill();
  }
  bokehC = mk(256, 256); const bx = bokehC.getContext('2d');
  const bg = bx.createRadialGradient(128, 128, 0, 128, 128, 126);
  bg.addColorStop(0, 'rgba(140,240,255,0.35)'); bg.addColorStop(0.82, 'rgba(140,240,255,0.5)'); bg.addColorStop(0.92, 'rgba(190,250,255,0.9)'); bg.addColorStop(1, 'rgba(140,240,255,0)');
  bx.fillStyle = bg; bx.beginPath(); bx.arc(128, 128, 126, 0, 6.283); bx.fill();
  const grainC = mk(512, 512), gx = grainC.getContext('2d'), gd = gx.createImageData(512, 512), GR = rng(9);
  for (let i = 0; i < gd.data.length; i += 4) { const v = GR() * 255; gd.data[i] = gd.data[i + 1] = gd.data[i + 2] = v; gd.data[i + 3] = 255; }
  gx.putImageData(gd, 0, 0); grainPat = c.createPattern(grainC, 'repeat');
  vignette = mk(); const v = vignette.getContext('2d');
  const vg = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.hypot(W, H) * 0.575);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.78)');
  v.fillStyle = vg; v.fillRect(0, 0, W, H);
}

// ================= testo spaziato (stile titolo dello stinger) =================
const wCache = new Map();
function charW(font, ch) { const k = font + '|' + ch; let w = wCache.get(k); if (w === undefined) { meas.font = font; w = meas.measureText(ch).width; wCache.set(k, w); } return w; }
function textW(text, font, sp) { let w = 0; for (const ch of text) w += charW(font, ch); return w + sp * Math.max(0, [...text].length - 1); }

// adatta il testo alla larghezza: rimpicciolisce o va a capo (in verticale)
function block(text, weight, size, sp) {
  const wOf = (s, tx) => textW(tx, FONT(weight, s), sp * s / size);
  const w = wOf(size, text);
  if (w <= MAXW) return { lines: [text], weight, size, sp };
  if (MAXW / w < 0.72 && text.includes(' ')) {
    const mid = text.length / 2; let best = -1;
    for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    const lines = [text.slice(0, best), text.slice(best + 1)];
    const s2 = size * Math.min(1, MAXW / Math.max(...lines.map(l => wOf(size, l))));
    return { lines, weight, size: s2, sp: sp * s2 / size };
  }
  const s2 = size * MAXW / w;
  return { lines: [text], weight, size: s2, sp: sp * s2 / size };
}
const lineH = b => b.size * 1.3;
const blockExtra = b => (b.lines.length - 1) * lineH(b);

// disegna un riga centrata; le lettere entrano con sfocatura come nel titolo dello stinger
function drawSpaced(text, cx, y, font, sp, o) {
  const tot = textW(text, font, sp);
  let x = cx - tot / 2;
  c.save(); c.font = font; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = o.color || ICE;
  if (o.glow) { c.shadowColor = CYAN; c.shadowBlur = o.glow; }
  const chars = [...text], a0 = o.alpha === undefined ? 1 : o.alpha;
  chars.forEach((ch, i) => {
    const pi = o.t0 === undefined ? 1 : clamp((o.t - o.t0 - i * (o.stagger || 0.045)) / 0.5);
    if (pi > 0 && a0 > 0) {
      c.globalAlpha = a0 * easeOutCubic(pi);
      c.filter = pi < 1 ? `blur(${((1 - pi) * 12).toFixed(1)}px)` : 'none';
      c.fillText(ch, x, y);
    }
    x += charW(font, ch) + sp;
  });
  c.restore();
}
function drawBlock(b, y, o) { b.lines.forEach((l, i) => drawSpaced(l, CX, y + i * lineH(b), FONT(b.weight, b.size), b.sp, o)); }

// ================= scenografia comune =================
function drawNebula(t) {
  const neb = 0.3 + 0.06 * Math.sin(t * 0.5);
  const g = c.createRadialGradient(CX, LY, 0, CX, LY, Math.max(W, H) * 0.6);
  g.addColorStop(0, `rgba(30,175,195,${neb})`); g.addColorStop(0.4, 'rgba(8,70,92,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.translate(CX, LY); c.scale(1, VERT ? 0.8 : 0.45); c.translate(-CX, -LY); c.fillStyle = g; c.fillRect(-200, -H, W + 400, H * 3); c.restore();
}

function drawFloor(t) {
  const yh = LAY.horizon, f = 700;
  c.save(); c.beginPath(); c.rect(-300, yh, W + 600, H); c.clip();
  const vg = c.createLinearGradient(0, yh, 0, H);
  vg.addColorStop(0, 'rgba(43,230,247,0)'); vg.addColorStop(1, 'rgba(43,230,247,0.26)');
  c.strokeStyle = vg; c.lineWidth = 1.4; c.beginPath();
  for (let i = -30; i <= 30; i++) { c.moveTo(CX + i * 0.6 * f / 40, yh + 0.5 * f / 40); c.lineTo(CX + i * 0.6 * f / 0.3, yh + 0.5 * f / 0.3); }
  c.stroke();
  const off = frac(t * SPEED.floor);
  for (let k = 0; k < 40; k++) {
    const z = 0.35 + k - off; if (z < 0.3) continue;
    const y = yh + 0.5 * f / z; if (y > H + 10) continue;
    c.strokeStyle = `rgba(43,230,247,${clamp((y - yh) / 380) * 0.28})`;
    c.beginPath(); c.moveTo(-300, y); c.lineTo(W + 300, y); c.stroke();
  }
  c.restore();
  const hg = c.createLinearGradient(0, 0, W, 0);
  hg.addColorStop(0, 'rgba(43,230,247,0)'); hg.addColorStop(0.5, 'rgba(43,230,247,0.4)'); hg.addColorStop(1, 'rgba(43,230,247,0)');
  c.fillStyle = hg; c.fillRect(-300, yh - 1, W + 600, 2);
}

function drawStars(t) {
  const F = 620, tr = t * SPEED.stars, trp = (t - 0.09) * SPEED.stars;
  c.save(); c.lineCap = 'round';
  for (const s of stars) {
    const z = 0.03 + 0.97 * frac(s.z0 - tr), zp = 0.03 + 0.97 * frac(s.z0 - trp);
    if (Math.abs(zp - z) > 0.5) continue;
    const x1 = CX + s.x / z * F * 0.5, y1 = LY + s.y / z * F * 0.5;
    const x0 = CX + s.x / zp * F * 0.5, y0 = LY + s.y / zp * F * 0.5;
    const a = Math.pow(1 - z, 1.8);
    c.strokeStyle = `rgba(170,248,255,${a * 0.85})`; c.lineWidth = 0.8 + (1 - z) * 2.2;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + 0.01, y1); c.stroke();
  }
  c.restore();
}

function drawRays(t, imp) {
  c.save(); c.globalCompositeOperation = 'lighter';
  c.translate(CX, LY); c.rotate(t * 0.05); c.globalAlpha = (0.13 + imp * 0.25) * (VERT ? 0.7 : 1);
  c.drawImage(raysC, -1100, -1100);
  c.rotate(-t * 0.09 + 1.3); c.scale(1.2, 1.2); c.globalAlpha *= 0.55;
  c.drawImage(raysC, -1100, -1100);
  c.restore();
}

// anelli triangolari in 3D attorno al logo
function drawRings(t, cy) {
  const k = easeOutCubic(clamp((t - 0.3) / 1.0));
  if (k <= 0) return;
  const f = 1500, spd = TYPE === 'pausa' ? 0.5 : 1;
  for (let j = 0; j < 3; j++) {
    const Rr = (300 + j * 90) * SZ / 430 * lerp(0.7, 1, k), a = t * spd * (0.35 + j * 0.16) * (j % 2 ? -1 : 1) + j * 1.7, b = 0.4 + j * 0.12;
    const pts = [0, 1, 2].map(i => {
      const ang = -Math.PI / 2 + i * Math.PI * 2 / 3;
      const x = Math.cos(ang) * Rr, y = Math.sin(ang) * Rr;
      const x2 = x * Math.cos(a), z2 = x * Math.sin(a);
      const y3 = y * Math.cos(b) - z2 * Math.sin(b), z3 = y * Math.sin(b) + z2 * Math.cos(b);
      const s = f / (f + z3); return [CX + x2 * s, cy + 15 * SZ / 430 + y3 * s];
    });
    c.save(); c.globalAlpha = (0.42 - j * 0.1) * k; c.strokeStyle = j === 1 ? TEAL : CYAN; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(...pts[0]); c.lineTo(...pts[1]); c.lineTo(...pts[2]); c.closePath(); c.stroke();
    c.fillStyle = '#CFFBFF'; for (const p of pts) { c.beginPath(); c.arc(p[0], p[1], 3.2, 0, 6.283); c.fill(); }
    c.restore();
  }
}

function drawLogo(t, imp, cy) {
  const rp = clamp((t - 0.15) / 0.6);
  if (rp <= 0) return;
  const breathe = TYPE === 'pausa' ? 0.03 * Math.sin(t * 1.7) : 0.012 * Math.sin(t * 1.3);
  const s = lerp(0.92, 1, easeOutCubic(clamp((t - 0.15) / 0.9))) * (1 + breathe) + 0.035 * imp;
  const sz = SZ * s, x = CX - sz / 2, y = cy - sz / 2;
  const er = easeInOutCubic(rp), yl = y + sz * (1 - er);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = (er * (0.5 + 0.1 * Math.sin(t * 2.2)) + imp * 0.5) * (VERT ? 0.6 : 1);
  const gs = sz * 800 / 600; c.drawImage(logoGlow, CX - gs / 2, cy - gs / 2, gs, gs);
  if (imp > 0.05) { const ca = imp * 14; c.globalAlpha = 0.6 * imp; c.drawImage(logoPink, x - ca, y, sz, sz); c.drawImage(logoCyan, x + ca, y, sz, sz); }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.save(); c.beginPath(); c.rect(x - 60, yl, sz + 120, sz + 60); c.clip(); c.drawImage(logo, x, y, sz, sz); c.restore();
  if (rp < 1) { // linea di scansione dell'entrata
    const hl = c.createLinearGradient(CX - sz * 1.6, 0, CX + sz * 1.6, 0);
    hl.addColorStop(0, 'rgba(43,230,247,0)'); hl.addColorStop(0.5, `rgba(200,252,255,${0.8 * Math.sin(Math.PI * rp)})`); hl.addColorStop(1, 'rgba(43,230,247,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = hl; c.fillRect(CX - sz * 1.6, yl - 1, sz * 3.2, 2);
  }
  if (imp > 0.02) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = imp * 0.5; c.drawImage(logoWhite, x, y, sz, sz); }
  const sp = t > 2 ? ((t - 2) % 6.5) / 1.0 : -1; // riflesso diagonale periodico
  if (sp > 0 && sp < 1) {
    const L = logo.width, sx = sheenC.getContext('2d');
    sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, L, L); sx.drawImage(logo, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    const bx = lerp(-L / 3, L * 4 / 3, sp), sg = sx.createLinearGradient(bx - L * 0.18, 0, bx + L * 0.18, L * 0.32);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    sx.fillStyle = sg; sx.fillRect(0, 0, L, L);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.8; c.drawImage(sheenC, x, y, sz, sz);
  }
  c.restore();
}

function drawBokeh(t) {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const b of bokeh) {
    const x = ((b.x + b.vx * t * b.z) % (W + 300) + W + 300) % (W + 300) - 150;
    const y = b.y + b.vy * Math.sin(t * 0.2 + b.ph) * 10;
    c.globalAlpha = b.a * (0.8 + 0.2 * Math.sin(t * 2 + b.ph));
    c.drawImage(bokehC, x - b.r, y - b.r, b.r * 2, b.r * 2);
  }
  c.restore();
}

function drawHud(t) {
  const bp = easeOutCubic(clamp((t - 0.3) / 0.9));
  const hw = VERT ? lerp(560, 470, bp) : lerp(900, 820, bp), hh = VERT ? lerp(840, 760, bp) : lerp(420, 362, bp), L = 46, cy = H / 2;
  c.save(); c.globalAlpha = bp * 0.6; c.strokeStyle = CYAN; c.lineWidth = 2;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = CX + sx * hw, y = cy + sy * hh;
    c.beginPath(); c.moveTo(x - sx * L, y); c.lineTo(x, y); c.lineTo(x, y - sy * L); c.stroke();
  }
  const fs = VERT ? 19 : 15;
  c.font = FONT(600, fs); c.fillStyle = 'rgba(127,239,255,0.85)'; c.textBaseline = 'middle';
  c.letterSpacing = '2px';
  const top = cy - hh + 26, bot = cy + hh - 26;
  // stato con punto lampeggiante
  c.globalAlpha = bp * 0.6 * (0.35 + 0.65 * (Math.sin(t * 4) > -0.2 ? 1 : 0));
  c.fillStyle = CYAN; c.beginPath(); c.arc(CX - hw + 20, top, 4.5, 0, 6.283); c.fill();
  c.globalAlpha = bp * 0.85; c.fillStyle = 'rgba(127,239,255,0.85)';
  c.fillText('PASTY  //  ' + CFG.hud, CX - hw + 36, top);
  c.textAlign = 'right';
  const d = new Date(); c.fillText(pad(d.getHours()) + ':' + pad(d.getMinutes()), CX + hw - 14, top);
  c.fillText(VERT ? 'GAMING & DIVERTIMENTO' : 'GAMING  &  DIVERTIMENTO', CX + hw - 14, bot);
  c.textAlign = 'left'; c.fillText('TWITCH.TV/PASTYTV_', CX - hw + 14, bot);
  c.restore();
}

function drawFinish(t, imp) {
  c.drawImage(vignette, 0, 0);
  c.save(); c.globalAlpha = 0.045; c.globalCompositeOperation = 'overlay';
  const go = Math.floor(t * 24); c.translate(-hash(go, 1) * 512, -hash(go, 2) * 512);
  c.fillStyle = grainPat; c.fillRect(0, 0, W + 512, H + 512); c.restore();
  c.fillStyle = '#000'; c.fillRect(0, 0, W, BAND); c.fillRect(0, H - BAND, W, BAND);
  c.fillStyle = 'rgba(43,230,247,0.25)'; c.fillRect(0, BAND - 1, W, 1); c.fillRect(0, H - BAND, W, 1);
  if (imp > 0.25) { // glitch: strisce orizzontali spostate
    const slot = Math.floor(t * 30);
    for (let k = 0; k < 5; k++) {
      if (hash(slot, k) > 0.6) continue;
      const y = hash(slot, k + 9) * H, h = 6 + hash(slot, k + 19) * 46, dx = (hash(slot, k + 29) - 0.5) * 70 * imp;
      c.drawImage(cv, 0, y, W, h, dx, y, W, h);
    }
  }
}

// ================= triangolo come percorso =================
function triPts(cx, cy, r) { return [-90, 30, 150].map(a => [cx + Math.cos(a * Math.PI / 180) * r, cy + Math.sin(a * Math.PI / 180) * r]); }
function triAt(p, u) { const v = frac(u) * 3, i = Math.floor(v), f = v - i, a = p[i], b = p[(i + 1) % 3]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }
function triPath(p, u0, u1) {
  c.beginPath(); c.moveTo(...triAt(p, u0));
  for (let k = Math.floor(u0 * 3) + 1; k / 3 < u1; k++) c.lineTo(...p[((k % 3) + 3) % 3]);
  c.lineTo(...triAt(p, u1 - 1e-6));
}

// ================= icone social (24x24) =================
const ICON = {
  twitch: new Path2D('M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z'),
  tiktok: new Path2D('M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z'),
};
function drawIcon(name, x, y, size) {
  c.save(); c.translate(x, y); c.scale(size / 24, size / 24);
  c.fillStyle = CYAN; c.strokeStyle = CYAN; c.shadowColor = CYAN; c.shadowBlur = 14;
  if (name === 'instagram') {
    c.lineWidth = 2.2; c.beginPath(); c.roundRect(1.6, 1.6, 20.8, 20.8, 6); c.stroke();
    c.beginPath(); c.arc(12, 12, 4.9, 0, 6.283); c.stroke();
    c.beginPath(); c.arc(17.9, 6.1, 1.4, 0, 6.283); c.fill();
  } else c.fill(ICON[name]);
  c.restore();
}

// ================= STARTING =================
let st = null;
function setupStart() {
  const now = Date.now(), at = P.get('at') || CFG.at;
  let target, total;
  if (at && /^\d{1,2}:\d{2}$/.test(at)) {
    const [hh, mm] = at.split(':').map(Number), d = new Date(); d.setHours(hh, mm, 0, 0);
    if (d.getTime() - now < -12 * 3600e3) d.setDate(d.getDate() + 1);
    target = d.getTime(); total = Math.max(target - now, 1000);
  } else {
    const min = Number(P.get('min') || CFG.minutes || 5);
    target = now + min * 60000; total = min * 60000;
  }
  st = { target, total, title: block(CFG.title, 900, LAY.title, LAY.title * 0.3) };
}
function contentStart(t, cy) {
  const rem = Math.max(0, st.target - Date.now()), prog = clamp(1 - rem / st.total);
  // il triangolo attorno al logo si riempie con il conto alla rovescia
  const ap = easeOutCubic(clamp((t - 0.3) / 0.9)), p = triPts(CX, cy + SZ * 0.03, LAY.ring * lerp(1.25, 1, ap));
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  c.globalAlpha = 0.2 * ap; c.strokeStyle = CYAN; c.lineWidth = 2; triPath(p, 0, 1); c.closePath(); c.stroke();
  for (let i = 0; i < 30; i++) { // tacche
    const [x, y] = triAt(p, i / 30); c.globalAlpha = 0.35 * ap; c.fillStyle = PALE; c.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  if (prog > 0.001) {
    c.globalAlpha = ap; c.shadowColor = CYAN; c.shadowBlur = 18; c.lineWidth = VERT ? 6 : 4.5; c.strokeStyle = CYAN;
    triPath(p, 0, prog); c.stroke();
    const [hx, hy] = triAt(p, Math.min(prog, 0.9999)), pulse = 0.5 + 0.5 * Math.sin(t * 5);
    c.fillStyle = ICE; c.shadowBlur = 26; c.beginPath(); c.arc(hx, hy, (VERT ? 8 : 6) + pulse * 2, 0, 6.283); c.fill();
  }
  c.restore();

  drawBlock(st.title, LAY.titleY, { t, t0: 0.55, glow: 22 });
  const dy = blockExtra(st.title);
  // conto alla rovescia (cifre a larghezza fissa: niente tremolio)
  const ba = clamp((t - 0.9) / 0.6);
  if (ba > 0) {
    const s = Math.ceil(rem / 1000), y = LAY.bigY + dy;
    if (rem <= 0) {
      const b = block(CFG.zeroText || 'SI PARTE!', 900, LAY.big * 0.8, LAY.big * 0.12);
      drawBlock(b, y, { glow: 30, alpha: ba * (0.8 + 0.2 * Math.sin(t * 6)) });
    } else {
      c.save(); c.globalAlpha = ba;
      const bump = s <= 10 ? Math.exp(-(1 - frac(rem / 1000)) * 7) * 0.14 : 0;
      c.translate(CX, y); c.scale(1 + bump, 1 + bump); c.translate(-CX, -y);
      const str = clock(rem + 999), f = FONT(900, LAY.big), cw = charW(f, '0') * 1.04, gap = LAY.big * 0.1;
      const ws = [...str].map(ch => ch === ':' ? charW(f, ':') : cw), tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
      let x = CX - tot / 2;
      c.font = f; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = ICE; c.shadowColor = CYAN; c.shadowBlur = 30;
      [...str].forEach((ch, i) => { c.fillText(ch, x + ws[i] / 2, y); x += ws[i] + gap; });
      c.restore();
    }
  }
  drawMessages(t, LAY.msgY + dy);
}

function drawMessages(t, y) {
  const msgs = CFG.messages || [];
  if (!msgs.length || t < 1.4) return;
  const per = 7, k = Math.floor((t - 1.4) / per), lt = (t - 1.4) - k * per, msg = msgs[k % msgs.length];
  const out = clamp((per - lt) / 0.6);
  const b = block(msg, 500, LAY.msg, LAY.msg * 0.12);
  drawBlock(b, y, { t: lt, t0: 0, stagger: 0.02, color: PALE, alpha: 0.9 * out });
}

// ================= PAUSA =================
let pa = null;
function setupPausa() { pa = { title: block(CFG.title, 900, LAY.title, LAY.title * 0.32), sub: CFG.sub ? block(CFG.sub, 500, LAY.sub, LAY.sub * 0.1) : null, since: Date.now() }; }
function contentPausa(t, cy) {
  // cometa che gira attorno al logo: il "caricamento" della pausa
  const ap = easeOutCubic(clamp((t - 0.3) / 0.9)), p = triPts(CX, cy + SZ * 0.03, LAY.ring * lerp(1.25, 1, ap));
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  c.globalAlpha = 0.16 * ap; c.strokeStyle = CYAN; c.lineWidth = 2; triPath(p, 0, 1); c.closePath(); c.stroke();
  const head = t * 0.16, N = 36, len = 0.22;
  c.strokeStyle = CYAN; c.shadowColor = CYAN; c.shadowBlur = 16;
  for (let i = 0; i < N; i++) {
    const u0 = head - len + len * i / N, u1 = head - len + len * (i + 1) / N, k = (i + 1) / N;
    c.globalAlpha = ap * k * k; c.lineWidth = (VERT ? 6 : 4.5) * (0.3 + 0.7 * k);
    c.beginPath(); c.moveTo(...triAt(p, u0)); c.lineTo(...triAt(p, u1)); c.stroke();
  }
  const [hx, hy] = triAt(p, head);
  c.globalAlpha = ap; c.fillStyle = ICE; c.shadowBlur = 26; c.beginPath(); c.arc(hx, hy, VERT ? 8 : 6, 0, 6.283); c.fill();
  c.restore();

  drawBlock(pa.title, LAY.titleY, { t, t0: 0.55, glow: 24 });
  const dy = blockExtra(pa.title);
  if (pa.sub) drawBlock(pa.sub, LAY.subY + dy, { t, t0: 1.0, stagger: 0.02, color: PALE, alpha: 0.9 });
  if (CFG.showElapsed !== false && t > 1.5) {
    const ea = clamp((t - 1.5) / 0.6);
    drawSpaced('In pausa da ' + clock(Date.now() - pa.since), CX, LAY.msgY + dy + (pa.sub ? blockExtra(pa.sub) : 0), FONT(500, LAY.msg), LAY.msg * 0.12, { color: 'rgba(127,239,255,0.7)', alpha: ea });
  }
}

// ================= ENDING =================
let en = null;
function setupEnd() {
  en = { title: block(CFG.title, 900, LAY.title, LAY.title * 0.24), sub: CFG.sub ? block(CFG.sub, 500, LAY.sub, LAY.sub * 0.1) : null };
  const f = FONT(600, LAY.social), sp = LAY.social * 0.1, isz = LAY.social * 1.35, gap = LAY.social * 0.6;
  en.items = (CFG.socials || []).map(s => ({ ...s, w: isz + gap + textW(s.text, f, sp) }));
  Object.assign(en, { f, sp, isz, gap });
}
function contentEnd(t) {
  drawBlock(en.title, LAY.titleY, { t, t0: 0.55, glow: 22 });
  const dy = blockExtra(en.title);
  if (en.sub) drawBlock(en.sub, LAY.subY + dy, { t, t0: 1.0, stagger: 0.02, color: PALE, alpha: 0.9 });
  const y0 = LAY.socialY + dy + (en.sub ? blockExtra(en.sub) : 0), sep = LAY.social * 3;
  const place = VERT
    ? (() => { const mw = Math.max(...en.items.map(i => i.w)); return en.items.map((it, i) => [CX - mw / 2, y0 + i * LAY.social * 3.1]); })()
    : (() => { const tot = en.items.reduce((a, i) => a + i.w, 0) + sep * (en.items.length - 1); let x = CX - tot / 2; return en.items.map(it => { const r = [x, y0]; x += it.w + sep; return r; }); })();
  en.items.forEach((it, i) => {
    const a = easeOutCubic(clamp((t - 1.3 - i * 0.18) / 0.6));
    if (a <= 0) return;
    const [x, y] = place[i];
    c.save(); c.globalAlpha = a;
    drawIcon(it.icon, x, y - en.isz / 2, en.isz);
    c.font = en.f; c.letterSpacing = en.sp + 'px'; c.textBaseline = 'middle'; c.fillStyle = ICE; c.shadowColor = CYAN; c.shadowBlur = 12;
    c.fillText(it.text, x + en.isz + en.gap, y + 1);
    c.restore();
    if (!VERT && i < en.items.length - 1) { // separatore sottile
      c.save(); c.globalAlpha = 0.35 * a; c.fillStyle = CYAN; c.fillRect(x + it.w + sep / 2, y - LAY.social * 0.9, 1.5, LAY.social * 1.8); c.restore();
    }
  });
}

// ================= frame =================
const SETUP = { start: setupStart, pausa: setupPausa, end: setupEnd }[TYPE];
const CONTENT = { start: contentStart, pausa: contentPausa, end: contentEnd }[TYPE];

function frame(t) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
  c.fillStyle = DEEP; c.fillRect(0, 0, W, H);
  // ogni 9 s un breve colpo di glitch sul logo, come l'impatto dello stinger
  const imp = t > 4 ? Math.exp(-((t - 4) % 9) * 6) : 0;
  const cy = LY + Math.sin(t * 0.9) * 5;
  const fade = clamp(t / 0.4);
  c.globalAlpha = fade;
  drawNebula(t); drawFloor(t); drawStars(t); drawRays(t, imp); drawRings(t, cy);
  c.globalAlpha = 1;
  CONTENT(t, cy);
  drawLogo(t, imp, cy);
  drawBokeh(t);
  drawHud(t);
  drawFinish(t, imp);
}

// ================= avvio =================
const img = new Image();
img.onload = async () => {
  await Promise.all([300, 500, 600, 900].map(w => document.fonts.load(FONT(w, 40))));
  buildLogo(img); buildFx(); SETUP();
  if (P.has('shot')) { frame(Number(P.get('shot')) || 5); return; } // fotogramma fisso per le catture
  const t0 = performance.now();
  (function loop(now) { frame((now - t0) / 1000); requestAnimationFrame(loop); })(t0);
};
img.src = 'assets/profile.png';
window.renderAt = t => frame(t); // per controlli e catture
})();
