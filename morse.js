// Dit Dah Dojo: Morse table, sound engine and text generators.
"use strict";

const CODE = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---",
  K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-",
  U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "/": "-..-.", "=": "-...-", "+": ".-.-.", "-": "-....-",
  "'": ".----.", "(": "-.--.", ")": "-.--.-", ":": "---...", "@": ".--.-.", "!": "-.-.--", '"': ".-..-.",
  "<AR>": ".-.-.", "<SK>": "...-.-", "<BT>": "-...-", "<KN>": "-.--.", "<AS>": ".-...", "<BK>": "-...-.-", "<SOS>": "...---...",
  "<KA>": "-.-.-", "<HH>": "........", "<VE>": "...-.", "<CL>": "-.-..-..",
};
const DECODE = Object.fromEntries(Object.entries(CODE).filter(([k]) => !["<AR>", "<BT>", "<KN>"].includes(k)).map(([k, v]) => [v, k]));

const SETS = {
  letters: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  numbers: "0123456789",
  mixed: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  punct: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/=",
};
const KOCH = "KMURESNAPTLWI.JZ=FOY,VG5/Q92H38B?47C1D60X";
const kochSet = (n) => KOCH.slice(0, Math.max(2, n));

const tokenize = (text) => (text.toUpperCase().match(/<[A-Z]{2,3}>|\s+|./g) || []).map((t) => (/^\s+$/.test(t) ? " " : t));
const pretty = (tok) => (tok.startsWith("<") ? `<span class="pro">${tok.slice(1, -1)}</span>` : tok === " " ? " " : escapeHtml(tok));
function escapeHtml(s) { return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }

/* ---------- sound engine ---------- */
// CarPlay (v1.13.0), same fix as WRadio v2.73: a live WebKit AudioContext next to the sound makes
// wireless CarPlay stutter and drop out, even while it is only suspended (Apple developer forum
// thread 828298). So Morse and the little effects are now worked out ahead of time into a WAV
// clip and played by plain <audio> elements, with no Web Audio running at all. The realtime
// context is only opened for things that need it right away (straight key and paddles, the mic)
// and is closed, not suspended, as soon as they stop. Sleep mode has its own clips (sleep.js).
const WAV_RATE = 22050; // plenty for tones up to 1.3 kHz; keeps long QSO clips small

function wavUrl(x, rate = WAV_RATE, ch = 1) { // x: samples, interleaved when stereo
  const n = x.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2 * ch, true); v.setUint16(32, 2 * ch, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, n * 2, true);
  const pcm = new Int16Array(buf, 44); // little-endian, like every phone and computer
  for (let i = 0; i < n; i++) pcm[i] = Math.max(-1, Math.min(1, x[i])) * 32767;
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

// Loudness: up to 2x. A soft limiter rounds off the peaks so a boosted tone gets louder and
// fuller (great on the tiny iPhone speaker) instead of crackling.
const LIM_KNEE = 0.7;
function limit(s) {
  const a = Math.min(4, Math.abs(s));
  return Math.sign(s) * (a < LIM_KNEE ? a : LIM_KNEE + (1 - LIM_KNEE) * Math.tanh((a - LIM_KNEE) / (1 - LIM_KNEE))) * 0.98;
}

// Small radix-2 FFT for the analyser stand-in (in place, re/im arrays)
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// Looks like an AnalyserNode to the signal display, but reads the clip at the element's play position
function clipAnalyser(x, rate, pos) {
  const N = 2048, win = new Float32Array(N), re = new Float32Array(N), im = new Float32Array(N), smooth = new Float32Array(N / 2);
  for (let i = 0; i < N; i++) win[i] = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / N) + 0.08 * Math.cos((4 * Math.PI * i) / N);
  const at = () => Math.round(pos() * rate);
  return {
    fftSize: N, frequencyBinCount: N / 2, smoothingTimeConstant: 0.8, context: { sampleRate: rate },
    getFloatTimeDomainData(out) { const i0 = at() - out.length; for (let i = 0; i < out.length; i++) out[i] = x[i0 + i] || 0; },
    getByteFrequencyData(out) {
      const i0 = at() - N, k = this.smoothingTimeConstant;
      for (let i = 0; i < N; i++) { re[i] = (x[i0 + i] || 0) * win[i]; im[i] = 0; }
      fft(re, im);
      for (let i = 0; i < out.length; i++) {
        smooth[i] = k * smooth[i] + (1 - k) * (Math.hypot(re[i], im[i]) / N);
        const db = 20 * Math.log10(smooth[i] + 1e-12);
        out[i] = Math.max(0, Math.min(255, ((db + 100) / 70) * 255));
      }
    },
  };
}

const Sound = {
  ctx: null, master: null, an: null, current: null, keyOsc: null,
  toneBus: null, toneOn: false, // toneOn: is a Morse tone sounding right now (drives the lamp, tape and flash)
  el: null, fxEl: null, primed: false, closeT: 0,
  opts: { wpm: 20, fw: 20, tone: 600, vol: 1, qrn: 0, qsb: false },

  // the signal display reads this: the clip while one plays, else the live context (key)
  get analyser() { return (this.current && this.current.an) || this.an; },

  makeEl() {
    const a = document.createElement("audio");
    a.setAttribute("playsinline", ""); a.preload = "auto";
    return a;
  },

  // Called on the first tap: iPhone only lets an <audio> element play later without a tap
  // once it has played during one, so both players play a moment of silence now.
  prime() {
    if (!this.el) {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      this.el = this.makeEl(); this.fxEl = this.makeEl();
      this.bgEl = this.makeEl(); this.bg2El = this.makeEl(); this.slEl = this.makeEl(); // Sleep mode: two background players that crossfade, and Morse
    }
    if (this.primed) return;
    this.primed = true;
    const url = wavUrl(new Float32Array(2205));
    for (const a of [this.el, this.fxEl, this.bgEl, this.bg2El, this.slEl]) {
      if (a === this.el && this.current) continue; // a clip is already playing on it
      a.src = url;
      a.play().catch(() => { this.primed = false; });
    }
  },

  // The realtime context, only for the key and the mic. Closed again by idleClose().
  unlock() {
    clearTimeout(this.closeT);
    this.prime();
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.an = this.ctx.createAnalyser();
      this.an.fftSize = 2048;
      this.master = this.ctx.createGain();
      const pre = this.ctx.createGain(); pre.gain.value = 1 / 4;
      const lim = this.ctx.createWaveShaper(), n = 4096, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) curve[i] = limit(((i / (n - 1)) * 2 - 1) * 4);
      lim.curve = curve; lim.oversample = "4x";
      this.master.connect(pre).connect(lim).connect(this.an);
      this.an.connect(this.ctx.destination);
      // Morse tones go through their own bus so "light only" can mute them
      this.toneBus = this.ctx.createGain();
      this.toneBus.connect(this.master);
      // iOS 16: a silent <audio> element keeps Web Audio playing with the ringer switch on silent
      try {
        if (!this.silent) { this.silent = this.makeEl(); this.silent.src = wavUrl(new Float32Array(WAV_RATE / 2)); this.silent.loop = true; }
        this.silent.play().catch(() => {});
      } catch {}
    }
    if (this.ctx.state !== "running") this.ctx.resume();
    this.master.gain.value = this.opts.vol;
    this.toneBus.gain.value = this.opts.mute ? 0 : 1;
    return this.ctx;
  },

  // Close the realtime context when nothing live needs it, so none exists next to CarPlay.
  // A closed context can't be reused; unlock() makes a fresh one on the next key press.
  idleClose(ms = 0) {
    clearTimeout(this.closeT);
    if (!this.ctx) return;
    if (ms) { this.closeT = setTimeout(() => this.idleClose(), ms); return; }
    const sleepOn = typeof Sleep !== "undefined" && Sleep.on;
    const micOn = typeof MicDecoder !== "undefined" && MicDecoder.ctx === this.ctx && MicDecoder.stream;
    if (this.keyOsc || sleepOn || micOn) return;
    try { this.ctx.close().catch(() => {}); } catch {}
    try { this.silent && this.silent.pause(); } catch {}
    this.ctx = this.master = this.an = this.toneBus = null;
  },

  timing(wpm = this.opts.wpm, fw = this.opts.fw) {
    const dit = 1.2 / wpm;
    let charGap = 3 * dit, wordGap = 7 * dit;
    if (fw < wpm) { // ARRL Farnsworth
      const ta = (60 * wpm - 37.2 * fw) / (wpm * fw);
      charGap = (3 * ta) / 19; wordGap = (7 * ta) / 19;
    }
    return { dit, charGap, wordGap };
  },

  // Turns text into tone segments and character marks.
  plan(text, wpm, fw) {
    const { dit, charGap, wordGap } = this.timing(wpm, fw);
    const toks = tokenize(text), tones = [], marks = [];
    let t = 0;
    toks.forEach((tok, i) => {
      if (tok === " ") { t += wordGap - charGap; marks.push({ i, t, end: t }); return; }
      const code = CODE[tok];
      if (!code) { marks.push({ i, t, end: t }); return; }
      const start = t;
      [...code].forEach((e, j) => {
        const d = e === "." ? dit : 3 * dit;
        tones.push({ t, d });
        t += d + (j < code.length - 1 ? dit : 0);
      });
      marks.push({ i, t: start, end: t });
      t += charGap;
    });
    return { toks, tones, marks, total: t, wpm };
  },

  // Real-band fading: two slow waves, sometimes down to a whisper, never quite gone
  deepFade() {
    const R = WAV_RATE, p1 = Math.random() * 6, p2 = Math.random() * 6;
    const w1 = ((0.08 + Math.random() * 0.15) * 2 * Math.PI) / R, w2 = ((0.4 + Math.random() * 0.5) * 2 * Math.PI) / R;
    return (i) => Math.max(0.06, Math.min(1, 0.55 + 0.42 * Math.sin(p1 + i * w1) + 0.22 * Math.sin(p2 + i * w2)));
  },
  // adds one station's Morse to the clip: tones of plan p from sample `at`, at pitch f
  addTones(x, p, at, f, amp, fade) {
    const R = WAV_RATE, n = x.length, w = (2 * Math.PI * f) / R, r = 0.005 * R;
    for (const s of p.tones) {
      const a = at + Math.round(s.t * R), b = at + Math.round((s.t + s.d) * R);
      if (b < 0) continue; if (a >= n) break;
      for (let i = Math.max(0, a); i < b && i < n; i++) x[i] += Math.sin(w * i) * Math.min(1, (i - a) / r, (b - i) / r) * amp * (fade ? fade(i) : 1);
    }
  },
  // Morse clip: tone with 5 ms edges, optional fading (QSB) and band noise (QRN), then volume and limiter.
  // band (Call Sprint and QSOs): qrm = other stations near the frequency, qsb = deep fading,
  // pile = other callers sending their calls on top of the one you have to copy
  render(p, lead, band = {}) {
    const o = this.opts, R = WAV_RATE, n = Math.ceil((lead + p.total + 0.15) * R), x = new Float32Array(n);
    const rise = 0.005, w = (2 * Math.PI * o.tone) / R;
    const qsb = o.qsb && p.total > 1, ph = Math.random() * 6, qw = ((0.15 + Math.random() * 0.2) * 2 * Math.PI) / R;
    const deep = band.qsb ? this.deepFade() : null;
    if (!o.mute) for (const s of p.tones) {
      const a = Math.round((lead + s.t) * R), b = Math.round((lead + s.t + s.d) * R), r = rise * R;
      // fading (QSB) only touches the tone, like the old gain node did
      const fade = qsb ? 0.55 + 0.45 * Math.sin(ph + (a - lead * R) * qw) : 1;
      for (let i = a; i < b && i < n; i++) x[i] = Math.sin(w * i) * Math.min(1, (i - a) / r, (b - i) / r) * fade * (deep ? deep(i) : 1);
    }
    if (!o.mute && (band.qrm || band.pile)) {
      const wpm = p.wpm || this.opts.wpm, side = () => (Math.random() < 0.5 ? -1 : 1);
      if (band.pile) { // 2 to 4 other callers, starting a moment before or after, a little off frequency
        const k = 2 + rnd(3);
        for (let j = 0; j < k; j++) {
          const cw = Math.max(10, wpm + rnd(9) - 4), c = callsign();
          const q = this.plan(Math.random() < 0.3 ? `${c} ${c}` : c, cw, cw);
          const at = Math.round((lead + (Math.random() * 0.9 - 0.3) * Math.min(1.2, p.total)) * R);
          this.addTones(x, q, at, o.tone + side() * (50 + rnd(260)), 0.3 + Math.random() * 0.5, Math.random() < 0.5 ? this.deepFade() : null);
        }
      }
      if (band.qrm) { // one or two QSOs going on nearby, all the way through
        const k = 1 + rnd(2);
        for (let j = 0; j < k; j++) {
          const f = o.tone + side() * (140 + rnd(330)), amp = 0.2 + Math.random() * 0.35, sw = 14 + rnd(16), fd = this.deepFade();
          let t = -Math.random() * 3;
          while ((t + lead) * R < n) {
            const msg = pick([`CQ CQ DE ${callsign()} K`, `${callsign()} DE ${callsign()} 5NN TU`, `R R TNX FER QSO 73`, `QRZ? DE ${callsign()}`, `UR RST 579 579 BK`, `TEST ${callsign()}`]);
            const q = this.plan(msg, sw, sw);
            this.addTones(x, q, Math.round((lead + t) * R), f, amp, fd);
            t += q.total + 0.6 + Math.random() * 2;
          }
        }
      }
    }
    const qrn = Math.max(o.qrn, band.qrm || band.pile || band.qsb ? 0.12 : 0); // a real band always hisses a little
    if (qrn > 0) { // white noise through a 700 Hz bandpass (Q 0.8), fading in like before
      const w0 = (2 * Math.PI * 700) / R, al = Math.sin(w0) / (2 * 0.8), a0 = 1 + al;
      const b0 = al / a0, b2 = -al / a0, a1 = (-2 * Math.cos(w0)) / a0, a2 = (1 - al) / a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < n; i++) {
        const v = Math.random() * 2 - 1, y = b0 * v + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = v; y2 = y1; y1 = y;
        x[i] += y * qrn * 0.9 * (1 - Math.exp(-i / (0.1 * R))) * Math.min(1, (n - i) / (0.1 * R));
      }
    }
    for (let i = 0; i < n; i++) if (x[i]) x[i] = limit(x[i] * o.vol);
    return x;
  },

  play(text, { wpm, fw, onChar, onEnd, onTone, onCancel, band } = {}) {
    this.stop();
    this.prime();
    this.idleClose(); // no live context next to the clip
    const o = this.opts, lead = 0.05;
    const p = this.plan(text, wpm || o.wpm, fw || Math.min(o.fw, wpm || o.wpm));
    const x = this.render(p, lead, band), el = this.el;
    const job = { p, alive: true, onCancel, onTone, url: wavUrl(x) };
    job.an = clipAnalyser(x, WAV_RATE, () => el.currentTime);
    this.current = job;
    const old = el.dataset.url;
    el.src = job.url; el.dataset.url = job.url;
    if (old) URL.revokeObjectURL(old);
    el.play().catch(() => { if (job.alive) { this.finish(job); onCancel && onCancel(); } });
    try {
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: text.length > 40 ? text.slice(0, 40) + "…" : text, artist: "Dit Dah Dojo" });
        navigator.mediaSession.setActionHandler("pause", () => this.stop());
        navigator.mediaSession.setActionHandler("stop", () => this.stop());
      }
    } catch {}
    let lastMark = -1, toneIdx = 0, wasOn = false;
    const done = () => { if (!job.alive) return; this.finish(job); onEnd && onEnd(); };
    el.onended = done;
    const tick = () => {
      if (!job.alive) return;
      const now = el.currentTime - lead;
      while (lastMark + 1 < p.marks.length && p.marks[lastMark + 1].t <= now) { lastMark++; onChar && onChar(p.marks[lastMark].i, p.toks); }
      while (toneIdx < p.tones.length && p.tones[toneIdx].t + p.tones[toneIdx].d < now) toneIdx++;
      const on = toneIdx < p.tones.length && p.tones[toneIdx].t <= now;
      if (on !== wasOn) { wasOn = on; this.toneOn = on; onTone && onTone(on); }
      if (now >= p.total + 0.05) { done(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return job;
  },

  finish(job) {
    job.alive = false;
    if (!this.keyOsc) this.toneOn = false;
    job.onTone && job.onTone(false);
    if (this.current === job) this.current = null;
  },

  stop() {
    const j = this.current;
    if (!j) return;
    try { this.el.pause(); } catch {}
    this.finish(j);
    j.onCancel && j.onCancel();
  },

  // Live tone for the key (needs the realtime context: a clip can't know how long you hold the key)
  keyDown() {
    const ctx = this.unlock();
    if (this.keyOsc) return;
    const osc = ctx.createOscillator(); osc.frequency.value = this.opts.tone;
    const g = ctx.createGain(); g.gain.value = 0;
    osc.connect(g).connect(this.toneBus); osc.start();
    this.toneOn = true;
    g.gain.setTargetAtTime(1, ctx.currentTime, 0.002);
    this.keyOsc = { osc, g };
  },
  keyUp() {
    const k = this.keyOsc; if (!k) return;
    this.keyOsc = null;
    this.toneOn = false;
    const t = this.ctx.currentTime;
    k.g.gain.setTargetAtTime(0, t, 0.002);
    k.osc.stop(t + 0.03);
    k.osc.onended = () => { try { k.osc.disconnect(); k.g.disconnect(); } catch {} };
    this.idleClose(20000); // keep it a while for the next press, then close it
  },

  // Little fun effects, as a short clip on their own player so they can sound over Morse
  fxCache: {},
  fx(kind) {
    this.prime();
    const seqs = {
      good: [[660, 0.07], [880, 0.07], [1320, 0.12]],
      bad: [[220, 0.12], [165, 0.2]],
      level: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]],
      tick: [[1200, 0.03]],
    };
    const seq = seqs[kind]; if (!seq) return;
    const key = kind + "@" + this.opts.vol;
    if (!this.fxCache[key]) {
      const R = WAV_RATE, saw = kind === "bad";
      let len = 0.03; { let t = 0.01; for (const [, d] of seq) { len = Math.max(len, t + d + 0.03); t += d * 0.9; } }
      const x = new Float32Array(Math.ceil(len * R));
      let t = 0.01;
      for (const [f, d] of seq) {
        const a = Math.round(t * R), m = Math.round((d + 0.02) * R), H = Math.floor(R / 2 / f);
        for (let i = 0; i < m && a + i < x.length; i++) {
          const s = i / R, ph = 2 * Math.PI * f * s;
          // band-limited sawtooth / triangle
          let v = 0;
          if (saw) for (let h = 1; h <= H; h++) v += Math.sin(h * ph) / h * (h % 2 ? 1 : -1) * (2 / Math.PI);
          else for (let h = 1; h <= H; h += 2) v += Math.sin(h * ph) / (h * h) * ((h - 1) / 2 % 2 ? -1 : 1) * (8 / (Math.PI * Math.PI));
          const env = s < 0.01 ? 0.0001 * Math.pow(2500, s / 0.01) : s < d ? 0.25 * Math.pow(0.0004, (s - 0.01) / (d - 0.01)) : 0;
          x[a + i] += v * env;
        }
        t += d * 0.9;
      }
      for (let i = 0; i < x.length; i++) x[i] = limit(x[i] * this.opts.vol);
      this.fxCache[key] = wavUrl(x);
    }
    const a = this.fxEl;
    a.src = this.fxCache[key]; a.currentTime = 0;
    a.play().catch(() => {});
  },
};

/* ---------- generators ---------- */
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function groups(chars, size, count) {
  const out = [];
  for (let g = 0; g < count; g++) { let s = ""; for (let i = 0; i < size; i++) s += pick(chars); out.push(s); }
  return out.join(" ");
}

const WORDS = ("THE AND FOR ARE BUT NOT YOU ALL ANY CAN HAD HER WAS ONE OUR OUT DAY GET HAS HIM HIS HOW MAN NEW NOW OLD SEE TWO WAY WHO BOY DID ITS LET PUT SAY SHE TOO USE " +
  "ABOUT RADIO MORSE CODE SIGNAL ANTENNA POWER TUBE WIRE SOLDER SPARK QUICK HAPPY COFFEE PIZZA TACO BEACH SUNNY WORLD FRIEND MUSIC NIGHT LIGHT GREEN HOUSE WATER " +
  "CQ DE ES FB OM YL XYL RST TNX PSE AGN HR UR WX RIG ANT QTH QRZ QSL QSO QRM QRN QSB QRP QRO 73 88 GM GA GE GN OP HW CUL BK SRI NAME TEST DX").split(" ");

const PREFIXES = ["W", "K", "N", "AA", "AB", "AC", "AD", "KA", "KB", "KC", "KD", "KE", "KF", "KI", "WA", "WB", "N0", "VE", "VA", "DL", "DK", "DJ", "DF", "DO", "G", "M", "F", "EA", "I", "IK", "ON", "PA", "OH", "SM", "LA", "OZ", "OK", "SP", "HA", "YO", "LZ", "S5", "9A", "OE", "HB9", "JA", "JH", "VK", "ZL", "PY", "LU", "ZS", "UA", "R", "4X", "EI", "GM", "CT", "SV", "TA"];
function callsign() {
  let p = pick(PREFIXES);
  const needsDigit = !/\d$/.test(p);
  const sufLen = 1 + rnd(3);
  let suf = ""; for (let i = 0; i < sufLen; i++) suf += SETS.letters[rnd(26)];
  let c = p + (needsDigit ? rnd(10) : "") + suf;
  if (Math.random() < 0.05) c += "/P";
  return c;
}

const NAMES = ["BOB", "JIM", "ANN", "SUE", "TOM", "HANS", "KLAUS", "ERIKA", "PIERRE", "LUCA", "SVEN", "KENJI", "MIKE", "DAVE", "RON", "LISA", "PAT", "JOE", "AL", "ED", "BEN", "OLGA", "IGOR", "MARIA", "JOSE", "PETE", "WOLF", "SAM", "MAX", "ROSE", "KATE", "FRED"];
const QTHS = ["SAN DIEGO", "PHOENIX", "TEMPE", "DENVER", "BOSTON", "DALLAS", "SEATTLE", "MUNICH", "BERLIN", "HAMBURG", "LONDON", "PARIS", "ROME", "MADRID", "VIENNA", "OSLO", "TOKYO", "SYDNEY", "AUCKLAND", "TORONTO", "AUSTIN", "MIAMI", "CHICAGO", "PRAGUE", "ZURICH", "DUBLIN", "LISBON"];
const RIGS = ["IC7300", "FT991", "K3", "KX2", "FT DX10", "TS590", "IC705", "QCX", "HOMEBREW", "FT817", "K4", "IC7610", "FLEX 6600"];
const ANTS = ["DIPOLE", "VERTICAL", "YAGI", "END FED", "G5RV", "LOOP", "HEX BEAM", "WIRE IN TREE", "RAIN GUTTER", "HAMSTICK"];
const WXS = ["SUNNY", "RAINY", "CLOUDY", "FOGGY", "WINDY", "SNOWING", "HOT", "CLEAR"];
const PWRS = ["5", "10", "50", "100", "500"];
const JOKES_QSO = ["CAT STEPPED ON KEY", "XYL SAYS DINNER", "COFFEE IS COLD", "NEW KEY TODAY", "DOG SAYS HI", "ANT IS MY CLOTHESLINE"];

function makeQso(kind = "rag") {
  const a = { call: callsign(), name: pick(NAMES), qth: pick(QTHS), rig: pick(RIGS), ant: pick(ANTS), pwr: pick(PWRS), wx: pick(WXS), temp: String(5 + rnd(30)) };
  const b = { call: callsign(), name: pick(NAMES.filter((n) => n !== a.name)), qth: pick(QTHS.filter((q) => q !== a.qth)), rig: pick(RIGS), ant: pick(ANTS), pwr: pick(PWRS), wx: pick(WXS), temp: String(5 + rnd(30)) };
  const rstA = pick(["599", "579", "559", "449", "589", "569"]), rstB = pick(["599", "579", "559", "449", "589", "569"]);
  const lines = [];
  const L = (who, text) => lines.push({ who: who.call, text });
  let facts;
  if (kind === "contest") {
    const nrA = String(1 + rnd(1500)).padStart(3, "0"), nrB = String(1 + rnd(900)).padStart(3, "0");
    L(a, `CQ TEST ${a.call} ${a.call} TEST`);
    L(b, `${b.call}`);
    L(a, `${b.call} 5NN ${nrA}`);
    L(b, `TU 5NN ${nrB}`);
    L(a, `TU ${a.call} TEST`);
    facts = { kind, a, b, nrA, nrB };
  } else if (kind === "short") {
    L(a, `CQ CQ DE ${a.call} ${a.call} K`);
    L(b, `${a.call} DE ${b.call} ${b.call} K`);
    L(a, `${b.call} DE ${a.call} GM UR 5NN 5NN NAME ${a.name} QTH ${a.qth} <BK>`);
    L(b, `<BK> TU ${a.name} UR 5NN NAME ${b.name} QTH ${b.qth} 73 TU <SK>`);
    L(a, `TU ${b.name} 73 GL <SK> EE`);
    facts = { kind, a, b, rstA: "599", rstB: "599" };
  } else {
    const extra = Math.random() < 0.6 ? ` ${pick(JOKES_QSO)} HI HI` : "";
    L(a, `CQ CQ CQ DE ${a.call} ${a.call} ${a.call} PSE K`);
    L(b, `${a.call} DE ${b.call} ${b.call} <AR>`);
    L(a, `${b.call} DE ${a.call} GE OM TNX FER CALL <BT> UR RST ${rstA} ${rstA} <BT> NAME HR IS ${a.name} ${a.name} <BT> QTH ${a.qth} ${a.qth} <BT> HW CPY? ${b.call} DE ${a.call} <KN>`);
    L(b, `${a.call} DE ${b.call} R FB ${a.name} TNX FER RPT <BT> UR RST ${rstB} ${rstB} <BT> NAME ${b.name} ${b.name} QTH ${b.qth} ${b.qth} <BT> RIG ${b.rig} PWR ${b.pwr}W ANT ${b.ant} <BT> WX ${b.wx} TEMP ${b.temp}C${extra} <BT> ${a.call} DE ${b.call} <KN>`);
    L(a, `${b.call} DE ${a.call} R TNX ${b.name} FB <BT> RIG HR ${a.rig} ES ${a.pwr}W TO ${a.ant} <BT> WX ${a.wx} <BT> TNX FER NICE QSO HPE CUL 73 ES GUD DX <SK> ${b.call} DE ${a.call} EE`);
    L(b, `TU ${a.name} 73 <SK> EE`);
    facts = { kind, a, b, rstA, rstB };
  }
  return { lines, facts, text: lines.map((l) => l.text).join("  ") };
}

function qsoQuiz(f) {
  const opts = (right, pool) => shuffle([right, ...shuffle([...new Set(pool)].filter((x) => x !== right)).slice(0, 3)]); // no answer twice
  const fakeCalls = () => [f.a.call, f.b.call, callsign(), callsign(), callsign()];
  const q = [];
  if (f.kind === "contest") {
    q.push({ q: "Who called CQ?", right: f.a.call, opts: opts(f.a.call, fakeCalls()) });
    q.push({ q: `What serial did ${f.a.call} send?`, right: f.nrA, opts: opts(f.nrA, [f.nrB, String(+f.nrA + 1).padStart(3, "0"), String(Math.max(1, +f.nrA - 10)).padStart(3, "0"), String(rnd(999)).padStart(3, "0")]) });
    q.push({ q: `What serial did ${f.b.call} send?`, right: f.nrB, opts: opts(f.nrB, [f.nrA, String(+f.nrB + 1).padStart(3, "0"), String(Math.max(1, +f.nrB - 10)).padStart(3, "0"), String(rnd(999)).padStart(3, "0")]) });
    return q;
  }
  q.push({ q: "Who called CQ?", right: f.a.call, opts: opts(f.a.call, fakeCalls()) });
  q.push({ q: "Who answered?", right: f.b.call, opts: opts(f.b.call, fakeCalls()) });
  q.push({ q: `${f.a.call}'s name?`, right: f.a.name, opts: opts(f.a.name, NAMES) });
  q.push({ q: `Where is ${f.b.call}?`, right: f.b.qth, opts: opts(f.b.qth, QTHS) });
  if (f.kind === "rag") {
    q.push({ q: `RST sent to ${f.b.call}?`, right: f.rstA, opts: opts(f.rstA, ["599", "579", "559", "449", "589", "569", "339"]) });
    q.push({ q: `${f.b.call}'s rig?`, right: f.b.rig, opts: opts(f.b.rig, RIGS) });
    q.push({ q: `${f.b.call}'s antenna?`, right: f.b.ant, opts: opts(f.b.ant, ANTS) });
    q.push({ q: `Weather at ${f.b.call}?`, right: f.b.wx, opts: opts(f.b.wx, WXS) });
  }
  return q;
}
