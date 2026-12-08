const { setSeed, ctx, synth, reverb, agcNoise, decode, ed, FS, rand } = require('./lib.js');
const cases = [];
for (const [name, rt60, wet, qsb, snr] of [['dry', 0, 0], ['qsb', 0, 0, 1], ['noisy', 0, 0, 0, 8], ['room', 0.3, -10], ['echo', 0.5, -6], ['strong echo', 0.8, -3]])
  for (const wpm of [15, 20, 28]) cases.push({ name, rt60, wet, wpm, qsb, snr });
let tot = 0, totN = 0; const by = {};
for (const c of cases) {
  for (let rep = 0; rep < (+process.env.REPS || 6); rep++) {
    setSeed(1000 * c.wpm + 7 * rep + 1 + (+process.env.SEEDOFF || 0));
    const words = []; for (let k = 0; k < 10; k++) words.push(rand() < 0.3 ? ctx.callsign().replace('/', '') : ctx.WORDS[Math.floor(rand() * ctx.WORDS.length)]);
    const ref = words.join(' ');
    let x = synth(ref, c.wpm, 0.06); x = reverb(x, c.rt60, c.wet);
    if (c.qsb) { const ph = rand() * 6; for (let i = 0; i < x.length; i++) x[i] *= Math.pow(10, (-9 + 9 * Math.sin(ph + i * 2 * Math.PI * 0.25 / FS)) / 20); }
    x = agcNoise(x, c.snr || 18, !process.env.NOAGC && !c.qsb);
    const got = decode(x, 20);
    const e = Math.min(ref.length, ed(ref, got)); tot += e; totN += ref.length;
    (by[c.name] ||= [0, 0]); by[c.name][0] += e; by[c.name][1] += ref.length;
    if (process.env.V) console.log(c.name, c.wpm, rep, (100*e/ref.length).toFixed(0)+'%', '|', ref, '|', got);
  }
}
for (const [k, [e, n]] of Object.entries(by)) console.log(k.padEnd(12), (100 * e / n).toFixed(1) + '%');
console.log('ALL'.padEnd(12), (100 * tot / totN).toFixed(1) + '%');
