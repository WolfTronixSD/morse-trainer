// Decoder bench (v1.18): synthetic Morse through a room (Schroeder reverb), phone AGC, noise and
// timing jitter, decoded by the real decoder.js. Run: node tools/decoder-bench/bench.js
// Env: REPS (default 6), SEEDOFF (another set of texts), NOAGC=1, V=1 (print every case), SRC (app folder).
// Decoder bench: synth Morse through a room (Schroeder reverb), AGC, noise and jitter; CER per case.
const fs = require('fs'), vm = require('vm');
const SRC = process.env.SRC || require('path').join(__dirname, '../..');
const ctx = { console, Math, Float32Array, Float64Array, Int16Array, Array, Object, JSON, setTimeout, clearTimeout };
vm.createContext(ctx);
for (const f of ['morse.js', 'dsp.js', 'decoder.js']) vm.runInContext(fs.readFileSync(`${SRC}/${f}`, 'utf8').replace(/^"use strict";/m, '') + '\n;globalThis.__x=1;', ctx, { filename: f });
vm.runInContext('globalThis.MorseCore = MorseCore; globalThis.EnvDSP = EnvDSP; globalThis.CODE = CODE; globalThis.WORDS = WORDS; globalThis.callsign = callsign;', ctx);
let seed = 12345; const setSeed = (s) => (seed = s); const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const FS = 16000;
function synth(text, wpm, jit) {
  const dit = 1.2 / wpm, segs = []; let t = 0.6;
  for (const ch of text) {
    if (ch === ' ') { t += 4 * dit; continue; }
    const code = ctx.CODE[ch]; if (!code) continue;
    for (let j = 0; j < code.length; j++) {
      const d = (code[j] === '.' ? dit : 3 * dit) * (1 + jit * gauss());
      segs.push([t, Math.max(dit * 0.4, d)]); t += d + dit * (1 + jit * gauss());
    }
    t += 2 * dit * (1 + jit * gauss());
  }
  const n = Math.ceil((t + 1.5) * FS), x = new Float32Array(n), w = 2 * Math.PI * 650 / FS, r = 0.005 * FS;
  for (const [a0, d] of segs) { const a = Math.round(a0 * FS), b = Math.round((a0 + d) * FS); for (let i = a; i < b; i++) x[i] = Math.sin(w * i) * Math.min(1, (i - a) / r, (b - i) / r); }
  return x;
}
function reverb(x, rt60, wet) {
  if (!rt60) return x;
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => Math.round(d * FS / 44100 * 1.6));
  const out = new Float32Array(x.length);
  for (const d of combs) {
    const g = Math.pow(10, -3 * d / FS / rt60), buf = new Float32Array(d); let k = 0, lp = 0;
    for (let i = 0; i < x.length; i++) { const y = buf[k]; lp = y * 0.8 + lp * 0.2; buf[k] = x[i] + lp * g; k = (k + 1) % d; out[i] += y / combs.length; }
  }
  for (const d of [225, 556, 441].map((d) => Math.round(d * FS / 44100))) {
    const buf = new Float32Array(d); let k = 0;
    for (let i = 0; i < x.length; i++) { const b = buf[k], v = out[i] + b * 0.5; out[i] = b - v * 0.5; buf[k] = v; k = (k + 1) % d; }
  }
  // wet = reverb-to-direct energy ratio in dB (0 dB: echo as loud as the direct sound)
  let ex = 0, eo = 0; for (let i = 0; i < x.length; i++) { ex += x[i] * x[i]; eo += out[i] * out[i]; }
  const g = Math.sqrt(ex / eo) * Math.pow(10, wet / 20), y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] + g * out[i];
  return y;
}
function agcNoise(x, snrDb, agc) {
  const nAmp = Math.pow(10, -snrDb / 20) * 0.707;
  let env = 0.01; const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = x[i] + nAmp * gauss();
    if (agc) { const a = Math.abs(v); env += (a - env) * (a > env ? 0.01 : 0.00005); y[i] = v / Math.max(0.05, env) * 0.3; } else y[i] = v * 0.3;
  }
  return y;
}
function decode(x, wpmGuess) {
  const core = new ctx.MorseCore(wpmGuess); let text = '';
  core.cb = { text: (t) => (text = t) };
  const dsp = new ctx.EnvDSP(FS); dsp.setFreq(650, 110);
  const buf = [];
  for (let i = 0; i < x.length; i += 2048) { buf.length = 0; dsp.process(x.subarray(i, i + 2048), buf); core.feed(buf); }
  // flush with trailing silence
  for (let k = 0; k < 2000; k++) core.step(1e-6);
  core.flush();
  return (core.committed + core.sessText).replace(/\s+/g, ' ').trim();
}
function ed(a, b) { const D = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) D[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return D[a.length][b.length]; }
module.exports = { setSeed, ctx, synth, reverb, agcNoise, decode, ed, FS, rand };
