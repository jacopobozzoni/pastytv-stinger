// Sound design cinematografico sincronizzato con stinger.html — genera sfx.wav (48 kHz stereo)
// uso: node sfx.js sfx.wav
const fs = require('fs');
const SR = 48000, DUR = 3.4, N = Math.round(SR * DUR);
const TI = 1.25, OUT = 2.35, COVER = 1.05;
const L = new Float32Array(N), Rr = new Float32Array(N);

let seed = 1234567;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function add(i, v, pan = 0) { if (i >= 0 && i < N) { L[i] += v * (1 - Math.max(0, pan)); Rr[i] += v * (1 + Math.min(0, pan)); } }

// rumore filtrato passa-banda con frequenza che si muove
function sweep(start, end, f0, f1, q, gain, pan = 0, curve = 1) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const s0 = Math.floor(start * SR), s1 = Math.floor(end * SR);
  for (let i = s0; i < s1 && i < N; i++) {
    const p = (i - s0) / (s1 - s0);
    const f = f0 * Math.pow(f1 / f0, Math.pow(p, curve));
    const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), cw = Math.cos(w);
    const x = rnd();
    const y = (al * x - al * x2 + 2 * cw * y1 - (1 - al) * y2) / (1 + al);
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    add(i, y * gain(p), typeof pan === 'function' ? pan(p) : pan);
  }
}

// 1) whoosh di entrata lento (da destra a sinistra) + aria
sweep(0.0, COVER + 0.05, 250, 3800, 1.4, p => Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.15)), 2) * 2.2, p => 0.8 - p * 1.5, 1.2);
sweep(0.0, COVER, 120, 600, 0.8, p => Math.pow(p, 2) * 1.2, 0);

// 2) riser "reverse cymbal" che risucchia verso il colpo
sweep(0.35, TI, 2000, 9000, 0.6, p => Math.pow(p, 3.2) * 1.6, p => Math.sin(p * 9) * 0.3, 1);
for (let i = Math.floor(0.45 * SR); i < TI * SR; i++) {
  const t = i / SR, p = (t - 0.45) / (TI - 0.45);
  const f = 110 * Math.pow(4, p * p);
  add(i, (Math.sin(2 * Math.PI * f * t) * 0.08 + Math.sin(2 * Math.PI * f * 1.498 * t) * 0.05) * p * p);
}

// 3) IL COLPO: "braam" (accordo di saw filtrato) + sub + transiente
{
  const freqs = [[41.2, 0], [61.7, -0.3], [82.4, 0.3], [123.5, -0.5], [164.8, 0.5]];
  const ph = freqs.map(() => 0);
  let lpL = 0, lpR = 0, sub = 0;
  for (let i = Math.floor(TI * SR); i < N; i++) {
    const d = i / SR - TI;
    const amp = Math.min(1, d / 0.012) * Math.exp(-d * 1.15);
    let sl = 0, sr = 0;
    freqs.forEach(([f, pn], k) => {
      ph[k] += (f * (1 + 0.003 * Math.sin(d * 5 + k))) / SR;
      const v = (ph[k] % 1) * 2 - 1;
      sl += v * (1 - Math.max(0, pn)); sr += v * (1 + Math.min(0, pn));
    });
    const fc = 120 + 2600 * Math.exp(-d * 3.2);
    const a = 1 - Math.exp(-2 * Math.PI * fc / SR);
    lpL += a * (sl - lpL); lpR += a * (sr - lpR);
    L[i] += Math.tanh(lpL * 0.9) * amp * 0.42; Rr[i] += Math.tanh(lpR * 0.9) * amp * 0.42;
    // sub con caduta di intonazione
    sub += 2 * Math.PI * (34 + 70 * Math.exp(-d * 14)) / SR;
    add(i, Math.sin(sub) * Math.exp(-d * 1.8) * 0.9);
    // transiente
    add(i, rnd() * Math.exp(-d * 30) * 0.5);
  }
}

// 4) pad luminoso durante la pausa (shimmer)
for (let i = Math.floor(TI * SR); i < Math.floor((OUT + 0.6) * SR); i++) {
  const t = i / SR, d = t - TI;
  const e = Math.min(1, d / 0.3) * Math.exp(-Math.max(0, t - OUT) * 4) * 0.035;
  for (const [f, pn] of [[1046.5, -0.6], [1318.5, 0.6], [1568, -0.2], [2093, 0.3], [2637, -0.4]]) {
    add(i, Math.sin(2 * Math.PI * f * t + Math.sin(t * 6 + f) * 0.6) * e * (0.7 + 0.3 * Math.sin(t * 3 + f)), pn);
  }
}

// 5) scariche elettriche brevi dopo il colpo
for (let slot = Math.ceil(TI * 20); slot < (TI + 0.7) * 20; slot++) {
  const h = Math.abs(Math.sin(slot * 12.9898) * 43758.5453) % 1;
  if (h > 0.5) continue;
  const s0 = Math.floor(slot / 20 * SR), len = Math.floor(SR * 0.03), pan = (h - 0.25) * 2.4;
  const fade = 1 - (slot / 20 - TI) / 0.7;
  for (let k = 0; k < len; k++) add(s0 + k, (Math.random() < 0.2 ? rnd() : 0) * Math.exp(-k / len * 3) * 0.3 * fade, pan);
}

// 6) tick del titolo (una lettera ogni 55 ms)
for (let i = 0; i < 8; i++) {
  const s0 = Math.floor((1.38 + i * 0.055) * SR), f = 2600 + i * 90, pan = -0.6 + i * 0.17;
  for (let k = 0; k < SR * 0.04; k++) add(s0 + k, Math.sin(2 * Math.PI * f * k / SR) * Math.exp(-k / (SR * 0.006)) * 0.09, pan);
}

// 7) riflesso sul logo: "swish" morbido
sweep(1.85, 2.4, 3000, 8000, 2.5, p => Math.sin(Math.PI * p) * 0.35, p => -0.6 + p * 1.2);

// 8) apertura: risucchio, crepa, schegge di vetro, whoosh che esce
sweep(OUT - 0.3, OUT + 0.02, 600, 4000, 1.2, p => Math.pow(p, 2.5) * 1.1, 0, 1);
for (let i = Math.floor(OUT * SR); i < N; i++) {
  const d = i / SR - OUT;
  add(i, rnd() * Math.exp(-d * 16) * 0.45);
  add(i, Math.sin(2 * Math.PI * (55 + 40 * Math.exp(-d * 10)) * d) * Math.exp(-d * 5) * 0.45);
  if (Math.random() < 0.0035 * Math.exp(-d * 2.5)) {
    const f = 2500 + Math.random() * 6000, pn = Math.random() * 1.8 - 0.9;
    for (let k = 0; k < SR * 0.08 && i + k < N; k++) add(i + k, Math.sin(2 * Math.PI * f * k / SR) * Math.exp(-k / (SR * 0.02)) * 0.1, pn);
  }
}
sweep(OUT, DUR, 4500, 250, 1.3, p => Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.3)), 1.5) * 1.8 * (1 - p), p => -0.1 - p * 0.7, 0.8);

// ---- riverbero (Schroeder: 4 comb + 2 allpass per canale) ----
function reverb(inp, offs) {
  const out = new Float32Array(N);
  const combs = [1557, 1617, 1491, 1422].map(d => ({ d: d + offs, b: new Float32Array(d + offs), i: 0, fb: 0.84, lp: 0 }));
  for (let n = 0; n < N; n++) {
    let s = 0;
    for (const c of combs) { const y = c.b[c.i]; c.lp = y * 0.7 + c.lp * 0.3; c.b[c.i] = inp[n] + c.lp * c.fb; c.i = (c.i + 1) % c.d; s += y; }
    out[n] = s * 0.25;
  }
  for (const d of [556 + offs, 225 + offs]) {
    const b = new Float32Array(d); let i = 0;
    for (let n = 0; n < N; n++) { const bv = b[i]; const y = -out[n] + bv; b[i] = out[n] + bv * 0.5; i = (i + 1) % d; out[n] = y; }
  }
  return out;
}
const scale = 2.2; // stanza grande
const revL = reverb(L, 0), revR = reverb(Rr, 23);
for (let i = 0; i < N; i++) { L[i] += revL[i] * 0.35; Rr[i] += revR[i] * 0.35; }

// fade-out, limiter morbido, normalizzazione
const fo = Math.floor(0.25 * SR);
for (let k = 0; k < fo; k++) { const g = Math.pow(k / fo, 1.5); L[N - 1 - k] *= g; Rr[N - 1 - k] *= g; }
let peak = 0;
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.05); Rr[i] = Math.tanh(Rr[i] * 1.05); peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i])); }
const norm = 0.89 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Rr[i] * norm * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'sfx.wav', buf);
console.log('ok', (N / SR).toFixed(2) + 's, peak', peak.toFixed(2));
