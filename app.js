// Dit Dah Dojo: the app. Morse table, sound and generators live in morse.js.
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- saved state ---------- */
const KEY = "ditdahdojo-v1";
const DEFAULTS = {
  set: { wpm: 20, fw: 20, tone: 600, vol: 100, qrn: 0, qsb: false, sfx: true, speak: false, vvv: true, haptic: true, theme: "neon", viz: "scope", vizColor: "", vizFlash: false, flashCap: true, vizMute: false, goal: 0, autoStep: true },
  copy: { mode: "groups", chars: "letters", koch: 2, size: 5, count: 10, custom: "CQ CQ DE DL1ABC K" },
  games: { rxSet: "letters", spSet: "calls", band: {} },
  xp: 0, streak: 0, lastDay: "",
  stats: { sessions: 0, chars: 0, perfect: 0, qsos: 0, qsoPerfect: 0, sends: 0, history: [], rxBest: 0, spBest: 0, maxWpm: 0, chr: {}, speedLog: [], goalHits: 0 },
  badges: {},
  ui: {}, // last tab, QSO type, game, key type, chart page and mic settings
};
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { S = {}; }
S = { ...DEFAULTS, ...S, set: { ...DEFAULTS.set, ...S.set }, copy: { ...DEFAULTS.copy, ...S.copy }, games: { ...DEFAULTS.games, ...S.games }, stats: { ...DEFAULTS.stats, ...S.stats }, badges: { ...S.badges }, ui: { ...S.ui } };
S.stats.chr = { ...S.stats.chr };
S.games.band = { ...S.games.band };
// v1.9: the tone got a louder range, so lift old quiet volumes once
if (!S.ui.loud) { S.ui.loud = 1; if (S.set.vol < 100) S.set.vol = 100; }
// Another open copy of the app (an old Safari tab, say) must not overwrite newer settings:
// once someone else has saved, this copy stops saving and reloads the next time it's shown.
let staleCopy = false, saveWarned = false;
const save = () => {
  if (staleCopy) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); return; } catch {}
  try { localStorage.removeItem("ddd-news"); localStorage.setItem(KEY, JSON.stringify(S)); return; } catch {}
  if (!saveWarned) { saveWarned = true; setTimeout(() => toast("⚠️ Can't save your settings: phone storage is full or this is a Private tab", 5000), 500); }
};
addEventListener("storage", (e) => { if (e.key === KEY) staleCopy = true; });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && staleCopy && !(typeof Sleep !== "undefined" && Sleep.on)) location.reload();
});
addEventListener("pagehide", save);
// v1.12 and older kept the whole news feed, which could fill the storage and block saving
try { const n = localStorage.getItem("ddd-news"); if (n && n.length > 60000) localStorage.removeItem("ddd-news"); } catch {}

/* ---------- fun text ---------- */
const LEVELS = [
  ["Lid in Training", "🐣"], ["Dit Dabbler", "🐥"], ["Dah Dreamer", "🐤"], ["Key Clicker", "🔑"], ["Novice Squeaker", "📟"],
  ["QRP Padawan", "🪫"], ["Rag Chewer", "💬"], ["Pileup Survivor", "🛟"], ["DX Hunter", "🎯"], ["Contest Beast", "🦁"],
  ["Speed Demon", "😈"], ["Iron Fist", "✊"], ["Morse Wizard", "🧙"], ["Samuel Morse Reincarnated", "👑"],
];
const QUIPS = {
  100: ["PERFECT! Your ears have a built-in decoder. 🤖", "Flawless copy. Samuel Morse just shed a tear of joy.", "100%! Even the QRM is impressed.", "Solid copy, OM. FB FB FB!"],
  90: ["Excellent! Barely a dit out of place.", "So close to perfect, the DX station would QSL.", "That's some contest-grade copy right there."],
  70: ["Nice work! A few dits went to the bit bucket.", "Good copy! Some characters took a scenic route.", "Solid. Now let's tighten that fist… er, ear."],
  40: ["Not bad! Your brain is warming up its tubes.", "Getting there. Some letters were in a pileup.", "Half QSL, half QRM. Keep going!"],
  0: ["Hmm, was that copy or abstract art? 🎨", "Your ears called in sick. Try 🐢 slower?", "That was more QRN than CW. Again!", "Lid alert! 🚨 (We all start there. Try again!)"],
};
const JOKES = [
  "Why did the ham break up with his XYL? Too much QRM at home.",
  "A CW op walks into a bar. Dah-dit-dah-dah.",
  "My antenna is a wet noodle and I still work Japan. Propagation is magic.",
  "Real hams don't need a microphone. They have fingers.",
  "What do you call a ham with no radio? A sandwich.",
  "Dit dit. That's Morse for 'hi hi', which is ham for 'LOL'.",
  "The best time to learn Morse was 1844. The second best time is now.",
  "CW: the original texting. No autocorrect, no regrets.",
  "My cat learned Morse. She only sends ...-.- when she wants food.",
  "QRP: when you want to talk to Europe using the power of a flashlight.",
  "Why are CW ops good at parties? They know how to keep it short. 73!",
];
const PHONETIC = { A: "Alfa", B: "Bravo", C: "Charlie", D: "Delta", E: "Echo", F: "Foxtrot", G: "Golf", H: "Hotel", I: "India", J: "Juliett", K: "Kilo", L: "Lima", M: "Mike", N: "November", O: "Oscar", P: "Papa", Q: "Quebec", R: "Romeo", S: "Sierra", T: "Tango", U: "Uniform", V: "Victor", W: "Whiskey", X: "X-ray", Y: "Yankee", Z: "Zulu", ".": "period", ",": "comma", "?": "question mark", "/": "slash", "=": "break" };

/* ---------- little helpers ---------- */
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function toast(msg, ms = 1800) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), ms);
}
let quietFx = false;
function fx(kind) { if (quietFx) return; if (S.set.sfx) Sound.fx(kind); buzz(kind === "bad" ? 2 : kind === "level" ? 3 : 1); }

// Haptics: Android has navigator.vibrate; iPhone Safari (iOS 18+) gives a tick when a switch control toggles.
const buzz = (() => {
  let lbl;
  const tick = () => {
    if (!lbl) {
      const id = "hapticSwitch";
      const inp = document.createElement("input"); inp.type = "checkbox"; inp.setAttribute("switch", ""); inp.id = id;
      lbl = document.createElement("label"); lbl.htmlFor = id;
      for (const el of [inp, lbl]) { el.style.cssText = "position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none"; el.setAttribute("aria-hidden", "true"); document.body.appendChild(el); }
    }
    lbl.click();
  };
  return (times = 1) => {
    if (!S.set.haptic) return;
    if (navigator.vibrate) { navigator.vibrate(times === 1 ? 15 : Array.from({ length: times * 2 - 1 }, (_, i) => (i % 2 ? 60 : 25))); return; }
    for (let i = 0; i < times; i++) setTimeout(tick, i * 110);
  };
})();
function speak(text) {
  if (!S.set.speak || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text); u.rate = 1.1; u.pitch = 0.8;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
const sayChar = (c) => PHONETIC[c] || c;
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => dayKey(new Date());

/* ---------- confetti ---------- */
const Confetti = (() => {
  const cv = $("#confetti"), cx = cv.getContext("2d");
  let parts = [], running = false;
  const colors = ["#4dffb0", "#b06bff", "#ffcf5a", "#ff6bd5", "#3dd6ff", "#ff5a7a"];
  const loop = () => {
    cx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter((p) => p.y < cv.height + 20 && p.life-- > 0);
    for (const p of parts) {
      p.vy += 0.12; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c;
      if (p.t) { cx.font = `${p.s * 2}px sans-serif`; cx.fillText(p.t, 0, 0); } else cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      cx.restore();
    }
    if (parts.length) requestAnimationFrame(loop); else running = false;
  };
  return (n = 120, emoji) => {
    if (reducedMotion()) return;
    cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
    const dpr = devicePixelRatio;
    for (let i = 0; i < n; i++) parts.push({
      x: cv.width / 2 + (Math.random() - 0.5) * 80 * dpr, y: cv.height * 0.35, vx: (Math.random() - 0.5) * 16 * dpr, vy: (-Math.random() * 12 - 4) * dpr,
      r: 0, vr: (Math.random() - 0.5) * 0.4, s: (6 + Math.random() * 8) * dpr, c: colors[i % colors.length], life: 220,
      t: emoji && Math.random() < 0.3 ? emoji : null,
    });
    if (!running) { running = true; requestAnimationFrame(loop); }
  };
})();

/* ---------- XP, levels, streak, badges ---------- */
const xpFor = (lvl) => 60 * lvl * (lvl - 1); // total XP to reach level
const levelOf = (xp) => { let l = 1; while (xp >= xpFor(l + 1)) l++; return l; };
const titleOf = (l) => LEVELS[Math.min(l, LEVELS.length) - 1];

const sleeping = () => typeof Sleep !== "undefined" && Sleep.on;
const laterParty = [];
function celebrate(fn, ms) { if (sleeping()) laterParty.push(fn); else setTimeout(fn, ms); }
function flushCelebrations() { laterParty.splice(0).forEach((fn, i) => setTimeout(fn, 1200 + i * 2800)); }
function addXp(n) {
  n = Math.max(0, Math.round(n));
  const before = levelOf(S.xp);
  S.xp += n;
  const d = today();
  if (S.lastDay !== d) {
    const yd = new Date(); yd.setDate(yd.getDate() - 1); const y = dayKey(yd);
    S.streak = S.lastDay === y ? S.streak + 1 : 1;
    S.lastDay = d;
    if (S.streak > 1) celebrate(() => toast(`🔥 ${S.streak} day streak! Keep the fist warm.`), 1900);
  }
  const after = levelOf(S.xp);
  if (after > before) {
    const [t, e] = titleOf(after);
    celebrate(() => { fx("level"); howl(); Confetti(160, e); toast(`${e} LEVEL UP! You are now a ${t}`, 3000); }, 700);
  }
  checkBadges(); save(); renderHeader();
}

const BADGES = [
  { id: "first", i: "🎧", n: "First Copy", d: "Check your first copy", ok: () => S.stats.sessions >= 1 },
  { id: "perfect", i: "💯", n: "Perfectionist", d: "100% on a copy", ok: () => S.stats.perfect >= 1 },
  { id: "perfect10", i: "🏅", n: "Golden Ears", d: "10 perfect copies", ok: () => S.stats.perfect >= 10 },
  { id: "w20", i: "🚀", n: "20 WPM Club", d: "90%+ at 20 WPM", ok: () => S.stats.maxWpm >= 20 },
  { id: "w25", i: "🛸", n: "25 WPM Club", d: "90%+ at 25 WPM", ok: () => S.stats.maxWpm >= 25 },
  { id: "w30", i: "☄️", n: "30 WPM Club", d: "90%+ at 30 WPM", ok: () => S.stats.maxWpm >= 30 },
  { id: "chars1k", i: "🔤", n: "Thousand Chars", d: "Copy 1000 characters", ok: () => S.stats.chars >= 1000 },
  { id: "chars10k", i: "📚", n: "Morse Bookworm", d: "Copy 10000 characters", ok: () => S.stats.chars >= 10000 },
  { id: "qso", i: "📻", n: "Eavesdropper", d: "Finish a QSO quiz", ok: () => S.stats.qsos >= 1 },
  { id: "qso5", i: "🕵️", n: "Super Snoop", d: "5 perfect QSO quizzes", ok: () => S.stats.qsoPerfect >= 5 },
  { id: "rx25", i: "⚡", n: "Lightning Ears", d: "Reflex streak of 25", ok: () => S.stats.rxBest >= 25 },
  { id: "sp1k", i: "🏁", n: "Pileup Buster", d: "1000 points in Call Sprint", ok: () => S.stats.spBest >= 1000 },
  { id: "send", i: "🔑", n: "Golden Fist", d: "Send a challenge word", ok: () => S.stats.sends >= 1 },
  { id: "send10", i: "🥇", n: "Brass Pounder", d: "Send 10 challenge words", ok: () => S.stats.sends >= 10 },
  { id: "streak3", i: "🔥", n: "On Fire", d: "3 day streak", ok: () => S.streak >= 3 },
  { id: "streak7", i: "🌋", n: "Volcano", d: "7 day streak", ok: () => S.streak >= 7 },
  { id: "owl", i: "🦉", n: "Night Owl", d: "Practice after midnight", ok: () => { const h = new Date().getHours(); return h >= 0 && h < 4 && S.stats.sessions > 0; } },
  { id: "goal", i: "🎯", n: "Goal Getter", d: "Reach your speed goal", ok: () => S.stats.goalHits >= 1 },
  { id: "koch", i: "🎓", n: "Koch Graduate", d: "Learn every Koch character", ok: () => S.copy.koch >= KOCH.length },
  { id: "lvl5", i: "⭐", n: "Rising Star", d: "Reach level 5", ok: () => levelOf(S.xp) >= 5 },
  { id: "lvl10", i: "🌟", n: "Legend", d: "Reach level 10", ok: () => levelOf(S.xp) >= 10 },
];
function checkBadges() {
  for (const b of BADGES) {
    if (!S.badges[b.id] && b.ok()) {
      S.badges[b.id] = Date.now();
      celebrate(() => { fx("level"); Confetti(80, b.i); toast(`${b.i} Badge unlocked: ${b.n}!`, 2600); }, 1200);
    }
  }
}

function renderHeader() {
  const l = levelOf(S.xp), [t, e] = titleOf(l);
  const lo = xpFor(l), hi = xpFor(l + 1);
  $("#xpFill").style.width = `${Math.min(100, ((S.xp - lo) / (hi - lo)) * 100)}%`;
  $("#xpText").textContent = `${e} Lvl ${l} · ${S.xp} / ${hi} XP`;
  $("#rankTitle").textContent = t;
  $("#streak").textContent = `🔥 ${S.streak}`;
  const s = S.set;
  $("#speedChip").textContent = s.fw < s.wpm ? `${s.wpm}/${s.fw} WPM` : `${s.wpm} WPM`;
}

/* ---------- signal display: see viz.js ---------- */

/* ---------- reusable player ---------- */
function makePlayer(root, { getText, render, prefix = () => "", band = () => undefined }) {
  const led = $(".led", root), btn = $(".play", root), out = $("[data-out=text]", root);
  let job = null;
  const setLed = (on) => led.classList.toggle("on", on);
  const idle = () => { job = null; btn.classList.remove("playing"); $(".pi", btn).textContent = "▶"; btn.setAttribute("aria-label", "Play"); setLed(false); };
  const stop = () => { if (job && Sound.current === job) Sound.stop(); idle(); };
  const play = () => {
    if (job) return stop();
    const text = getText();
    const pre = prefix();
    const skip = pre ? tokenize(pre).length : 0;
    render(out, text);
    btn.classList.add("playing"); $(".pi", btn).textContent = "■"; btn.setAttribute("aria-label", "Stop");
    job = Sound.play(pre + text, {
      band: band(),
      onTone: setLed,
      onChar: (i) => {
        const k = i - skip; if (k < 0) return;
        const spans = $$("[data-i]", out);
        spans.forEach((s) => { const n = +s.dataset.i; s.classList.toggle("cur", n === k); s.classList.toggle("done", n < k); });
      },
      onCancel: idle,
      onEnd: () => { idle(); $$("[data-i]", out).forEach((s) => { s.classList.remove("cur"); s.classList.add("done"); }); },
    });
  };
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act;
    if (a === "play") { buzz(); play(); }
    else if (a === "slower" || a === "faster") {
      changeWpm(a === "faster" ? 2 : -2);
      if (job) { stop(); play(); }
    } else if (a === "reveal") { out.classList.toggle("blurred"); fx("tick"); }
  });
  return { play, stop, out, isPlaying: () => !!job };
}
const spanify = (text, offset = 0) => tokenize(text).map((t, i) => `<span data-i="${i + offset}">${pretty(t)}</span>`).join("");

function changeWpm(d) {
  const s = S.set;
  const was = s.wpm;
  s.wpm = Math.max(5, Math.min(50, s.wpm + d));
  if (s.fw === was || s.fw > s.wpm) s.fw = s.wpm;
  syncSettings(); save();
  toast(`${d > 0 ? "🐇" : "🐢"} ${s.wpm} WPM`, 900);
}

/* ---------- weak letters ---------- */
// Every character you hear in Copy, Reflex and Call Sprint updates its miss rate (recent
// tries count most), so a letter you've since learned drops out of the weak list by itself.
function noteChar(c, ok) {
  if (!c || c === " " || !CODE[c]) return;
  const r = S.stats.chr[c] || [0, 0];
  const a = Math.max(0.15, 1 / (r[0] + 1)); // the first few tries count fully, then a running average
  S.stats.chr[c] = [Math.min(999, r[0] + 1), Math.round((r[1] + ((ok ? 0 : 1) - r[1]) * a) * 1000) / 1000];
}
function noteAlign(ops) {
  for (const [k, a] of ops) { if (k === "ok") noteChar(a, true); else if (k === "sub" || k === "miss") noteChar(a, false); }
}
// weakest first: seen at least 3 times and missed at least 1 in 8 lately
const weakList = (n = 8) => Object.entries(S.stats.chr).filter(([, [k, r]]) => k >= 3 && r >= 0.125).sort((a, b) => b[1][1] - a[1][1]).slice(0, n);
const weakReady = () => weakList().length >= 2;
// the drill: weak characters weighted by how often you miss them, with a few others mixed in
function weakPool() {
  const w = weakList(10);
  const pool = w.map(([c, [, r]]) => [c, 1 + r * 4]);
  const base = (S.copy.chars === "koch" ? kochSet(S.copy.koch) : Object.keys(S.stats.chr).join("")) || SETS.letters;
  for (const c of base.length >= 4 ? base : SETS.letters) if (!pool.some((p) => p[0] === c)) pool.push([c, 0.35]);
  return pool;
}
function weakPick(pool) {
  let t = Math.random() * pool.reduce((a, p) => a + p[1], 0);
  for (const [c, wt] of pool) if ((t -= wt) <= 0) return c;
  return pool[0][0];
}
function weakText(size, count) {
  const pool = weakPool(), out = [];
  for (let g = 0; g < count; g++) { let s = ""; for (let i = 0; i < size; i++) s += weakPick(pool); out.push(s); }
  return out.join(" ");
}
const pctTxt = (r) => `${Math.round(r * 100)}%`;
function renderWeak() {
  const w = weakList();
  $("#weakList").innerHTML = w.length
    ? w.map(([c, [, r]]) => `<button data-play="${escapeHtml(c)}"><b>${escapeHtml(c)}</b><small>missed ${pctTxt(r)}</small></button>`).join("")
    : `<p class="hint">Nothing weak yet. Copy, Reflex and Call Sprint keep track of the characters you miss.</p>`;
  $("#weakDrill").classList.toggle("hidden", !weakReady());
}
$("#weakList").addEventListener("click", (e) => { const b = e.target.closest("[data-play]"); if (b) Sound.play(b.dataset.play); });

/* ---------- speed goal ---------- */
const effWpm = () => Math.min(S.set.fw, S.set.wpm);
// after every scored copy: log the speed for the chart, then step toward the goal
function stepSpeed(pct) {
  const s = S.set, st = S.stats;
  st.speedLog = [...(st.speedLog || []), [Date.now(), effWpm(), s.wpm, pct]].slice(-80);
  if (!s.goal || !s.autoStep || effWpm() >= s.goal) return;
  if (pct >= 90) {
    S.ui.lowRun = 0;
    if (s.fw < s.wpm) s.fw++; else { s.wpm++; s.fw = s.wpm; } // spacing first, then the letters
    syncSettings();
    if (effWpm() >= s.goal) {
      st.goalHits++;
      celebrate(() => { fx("level"); Confetti(160, "🎯"); toast(`🎯 GOAL! You copy at ${s.goal} WPM now. Set a new one on Me.`, 3600); }, 1500);
    } else setTimeout(() => toast(`📈 Up to ${effWpm()} WPM · ${s.goal - effWpm()} to your goal`, 2200), 1500);
  } else if (pct < 60) {
    S.ui.lowRun = (S.ui.lowRun || 0) + 1;
    if (S.ui.lowRun >= 2 && s.fw > 5) {
      S.ui.lowRun = 0; s.fw--; syncSettings();
      setTimeout(() => toast(`🐢 Back to ${effWpm()} WPM for a bit. You'll get it!`, 2200), 1500);
    }
  } else S.ui.lowRun = 0;
}
function renderGoal() {
  const s = S.set, log = S.stats.speedLog || [];
  $("#goalSum").innerHTML = s.goal
    ? (effWpm() >= s.goal ? `🏆 Goal reached: <b>${s.goal} WPM</b>. Time for a faster one?` : `Now <b>${effWpm()} WPM</b> · goal <b>${s.goal} WPM</b> · ${s.goal - effWpm()} to go${s.autoStep ? "" : " (stepping up is off)"}`)
    : `No goal yet. Pick one and every good copy brings you a step closer.`;
  $("#goalSet").textContent = s.goal ? "🎯 Change my goal" : "🎯 Set my goal";
  const c = $("#speedChart"), dpr = devicePixelRatio, w = (c.width = c.clientWidth * dpr), h = (c.height = 140 * dpr), x = c.getContext("2d");
  const css = getComputedStyle(document.body), accent = css.getPropertyValue("--accent").trim(), muted = css.getPropertyValue("--muted").trim(), warn = css.getPropertyValue("--warn").trim();
  x.clearRect(0, 0, w, h);
  if (log.length < 2) { x.fillStyle = muted; x.font = `${13 * dpr}px sans-serif`; x.textAlign = "center"; x.fillText("Check a few copies to see your speed climb", w / 2, h / 2); return; }
  const vals = log.flatMap((r) => [r[1], r[2]]).concat(s.goal ? [s.goal] : []);
  const lo = Math.max(0, Math.min(...vals) - 2), hi = Math.max(...vals) + 2, L = 26 * dpr, T = 8 * dpr, B = 8 * dpr;
  const X = (i) => L + (i / (log.length - 1)) * (w - L - 6 * dpr), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (h - T - B);
  x.font = `${11 * dpr}px sans-serif`; x.fillStyle = muted; x.textAlign = "right"; x.textBaseline = "middle";
  for (const v of [lo, Math.round((lo + hi) / 2), hi]) x.fillText(Math.round(v), L - 5 * dpr, Y(v));
  if (s.goal) { // goal line
    x.strokeStyle = warn; x.setLineDash([6 * dpr, 5 * dpr]); x.lineWidth = 1.5 * dpr;
    x.beginPath(); x.moveTo(L, Y(s.goal)); x.lineTo(w, Y(s.goal)); x.stroke(); x.setLineDash([]);
    x.fillStyle = warn; x.textAlign = "left"; x.textBaseline = "bottom"; x.fillText(`🎯 ${s.goal}`, L + 4 * dpr, Y(s.goal) - 2 * dpr);
  }
  const line = (k, col, wd, alpha) => {
    x.globalAlpha = alpha; x.strokeStyle = col; x.lineWidth = wd * dpr; x.lineJoin = "round";
    x.beginPath(); log.forEach((r, i) => (i ? x.lineTo : x.moveTo).call(x, X(i), Y(r[k]))); x.stroke(); x.globalAlpha = 1;
  };
  line(2, muted, 1.5, 0.6); // character speed
  line(1, accent, 3, 1); // effective speed
  log.forEach((r, i) => { if (r[3] >= 90) { x.fillStyle = accent; x.beginPath(); x.arc(X(i), Y(r[1]), 3 * dpr, 0, 7); x.fill(); } });
}

/* ---------- COPY tab ---------- */
let copyText = "", copyScored = "";
function newCopyText() {
  const c = S.copy;
  if (c.mode === "groups") {
    if (c.chars === "weak") copyText = weakText(c.size, c.count);
    else copyText = groups(c.chars === "koch" ? kochSet(c.koch) : SETS[c.chars], c.size, c.count);
  } else if (c.mode === "words") copyText = Array.from({ length: c.count }, () => pick(WORDS)).join(" ");
  else if (c.mode === "calls") copyText = Array.from({ length: Math.max(3, Math.round(c.count / 2)) }, callsign).join(" ");
  else copyText = ($("#customText").value || "CQ").toUpperCase().trim();
  copyPlayer.out.innerHTML = spanify(copyText);
  copyPlayer.out.classList.add("blurred");
  $("#copyResult").innerHTML = "";
  $("#copyInput").value = "";
}
const copyPlayer = makePlayer($("#copyPlayer"), {
  getText: () => { if (S.copy.mode === "custom") { const t = ($("#customText").value || "CQ").toUpperCase().trim(); if (t !== copyText) newCopyText(); } return copyText; },
  render: (out, text) => { out.innerHTML = spanify(text); },
  prefix: () => (S.set.vvv ? "VVV <BT> " : ""),
});
$("#copyPlayer").addEventListener("click", (e) => {
  const a = e.target.closest("[data-act]")?.dataset.act;
  if (a === "new") { copyPlayer.stop(); newCopyText(); fx("tick"); copyPlayer.play(); }
  if (a === "share") shareText(`I'm training Morse on Dit Dah Dojo at ${S.set.wpm} WPM! Can you copy this? ${copyText}`);
});

function syncCopyUi() {
  const c = S.copy;
  $$("#copyMode button").forEach((b) => b.classList.toggle("on", b.dataset.v === c.mode));
  $$("#charSet button").forEach((b) => b.classList.toggle("on", b.dataset.v === c.chars));
  $("#groupOpts").classList.toggle("hidden", c.mode === "custom");
  $("#charSet").parentElement.querySelector(".lbl").classList.toggle("hidden", c.mode !== "groups");
  $("#charSet").classList.toggle("hidden", c.mode !== "groups");
  $("#kochRow").classList.toggle("hidden", !(c.mode === "groups" && c.chars === "koch"));
  const wk = c.mode === "groups" && c.chars === "weak";
  $("#weakInfo").classList.toggle("hidden", !wk);
  if (wk) $("#weakInfo").textContent = weakReady() ? `🎯 Mostly ${weakList(6).map(([ch]) => ch).join(" ")} with a few others mixed in` : "🎯 Not enough to go on yet: copy a few groups first. Until then you get a mix of everything you've heard.";
  $("#groupSize").parentElement.classList.toggle("hidden", c.mode !== "groups");
  $("#customOpts").classList.toggle("hidden", c.mode !== "custom");
  $("#kochLesson").value = c.koch; $("#kochVal").textContent = c.koch;
  $("#kochChars").textContent = kochSet(c.koch).split("").join(" ");
  $("#groupSize").value = c.size; $("#gsVal").textContent = c.size;
  $("#groupCount").value = c.count; $("#gcVal").textContent = c.count;
  $("#customText").value = c.custom;
}
const seg = (id, fn) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (!b) return; fx("tick"); fn(b.dataset.v); });
seg("#copyMode", (v) => { S.copy.mode = v; save(); syncCopyUi(); copyPlayer.stop(); newCopyText(); });
seg("#charSet", (v) => { S.copy.chars = v; save(); syncCopyUi(); copyPlayer.stop(); newCopyText(); });
const slider = (id, fn) => $(id).addEventListener("input", (e) => { fn(+e.target.value); save(); syncCopyUi(); });
slider("#kochLesson", (v) => { S.copy.koch = v; });
slider("#groupSize", (v) => { S.copy.size = v; });
slider("#groupCount", (v) => { S.copy.count = v; });
["#kochLesson", "#groupSize", "#groupCount"].forEach((id) => $(id).addEventListener("change", () => { copyPlayer.stop(); newCopyText(); }));
$("#customText").addEventListener("input", (e) => { S.copy.custom = e.target.value; save(); });

// Edit-distance alignment between what was sent and what was typed
function align(want, got) {
  const n = want.length, m = got.length;
  const D = Array.from({ length: n + 1 }, (_, i) => { const r = new Array(m + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= m; j++) D[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (want[i - 1] === got[j - 1] ? 0 : 1));
  const ops = []; let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (want[i - 1] === got[j - 1] ? 0 : 1)) {
      ops.push(want[i - 1] === got[j - 1] ? ["ok", want[i - 1]] : ["sub", want[i - 1], got[j - 1]]); i--; j--;
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { ops.push(["miss", want[i - 1]]); i--; }
    else { ops.push(["extra", got[j - 1]]); j--; }
  }
  return { dist: D[n][m], ops: ops.reverse() };
}

function scoreCopy() {
  const norm = (s) => s.toUpperCase().replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  const want = norm(copyText), got = norm($("#copyInput").value);
  if (!got) { toast("✍️ Type what you heard first!"); return; }
  if (copyScored === copyText + "\u0000" + got) { toast("✅ Already checked. Tap 🎲 New for a fresh one!"); return; }
  const firstTry = copyScored.split("\u0000")[0] !== copyText;
  copyScored = copyText + "\u0000" + got;
  const { dist, ops } = align(want, got);
  const pct = Math.max(0, Math.round((1 - dist / want.length) * 100));
  const right = ops.filter((o) => o[0] === "ok" && o[1] !== " ").length;
  const esc = (c) => (c === " " ? "&nbsp;" : escapeHtml(c));
  const diff = ops.map(([k, a, b]) =>
    k === "ok" ? `<span class="ok">${esc(a)}</span>` :
    k === "sub" ? `<span class="bad">${esc(b)}</span><span class="miss">${esc(a)}</span>` :
    k === "miss" ? `<span class="miss">${esc(a)}</span>` : `<span class="bad">${esc(a)}</span>`).join("");
  const band = pct === 100 ? 100 : pct >= 90 ? 90 : pct >= 70 ? 70 : pct >= 40 ? 40 : 0;
  const st = S.stats;
  const gainFull = right * (S.set.wpm / 10) * (pct === 100 ? 1.5 : 1);
  const gain = firstTry ? gainFull : 0; // a re-check shows the score but doesn't pay again
  if (firstTry) {
  noteAlign(ops);
  st.sessions++; st.chars += right; if (pct === 100) st.perfect++;
  if (pct >= 90) st.maxWpm = Math.max(st.maxWpm, S.set.wpm);
  stepSpeed(pct);
  st.history = [...st.history, pct].slice(-20);
  if (S.copy.mode === "groups" && S.copy.chars === "koch" && pct >= 90 && S.copy.koch < KOCH.length) {
    S.copy.koch++; syncCopyUi();
    setTimeout(() => toast(`🎓 90%+! Koch lesson ${S.copy.koch} unlocked: new char "${KOCH[S.copy.koch - 1]}"`, 3200), 1200);
  }
  }
  $("#copyResult").innerHTML = `<div class="result">
    <div class="score-big">${pct}%</div>
    <div class="quip">${pick(QUIPS[band])}</div>
    <div class="diff">${diff}</div>
    <div class="xp-gain">${firstTry ? `+${Math.round(gain)} XP` : "Re-check: no extra XP"}</div></div>`;
  copyPlayer.out.classList.remove("blurred");
  if (pct >= 90) { fx("good"); Confetti(pct === 100 ? 160 : 70, pct === 100 ? "💯" : "✨"); } else fx(pct >= 50 ? "tick" : "bad");
  addXp(gain);
}
$("#copyCheck").addEventListener("click", scoreCopy);

/* ---------- QSO tab ---------- */
let qso = null, qsoKind = "rag";
function renderQso(out) {
  let idx = 0;
  out.innerHTML = qso.lines.map((l) => {
    const toks = tokenize(l.text);
    const html = toks.map((t) => `<span data-i="${idx++}">${pretty(t)}</span>`).join("");
    idx += tokenize("  ").length; // gap between overs
    return `<span class="line"><span class="who">${l.who}</span>${html}</span>`;
  }).join("");
}
function newQso() {
  qso = makeQso(qsoKind);
  renderQso(qsoPlayer.out);
  qsoPlayer.out.classList.add("blurred");
  $("#quizCard").classList.add("hidden");
}
const qsoPlayer = makePlayer($("#qsoPlayer"), {
  getText: () => qso.lines.map((l) => l.text).join("  "),
  render: (out) => renderQso(out),
  band: () => ({ qrm: S.games.band.qrm, qsb: S.games.band.qsb }),
});
$("#qsoPlayer").addEventListener("click", (e) => {
  const a = e.target.closest("[data-act]")?.dataset.act;
  if (a === "new") { qsoPlayer.stop(); newQso(); fx("tick"); }
  if (a === "quiz") startQuiz();
});
seg("#qsoType", (v) => { qsoKind = v; $$("#qsoType button").forEach((b) => b.classList.toggle("on", b.dataset.v === v)); qsoPlayer.stop(); newQso(); });

function startQuiz() {
  const qs = shuffle(qsoQuiz(qso.facts)).slice(0, 5);
  const paid = qso.quizPaid; qso.quizPaid = true; // retaking the quiz on the same QSO is just for fun
  let answered = 0, right = 0;
  const box = $("#quiz");
  box.innerHTML = qs.map((q, n) => `<div class="q" data-n="${n}"><p>${n + 1}. ${q.q}</p><div class="opts">${q.opts.map((o) => `<button>${o}</button>`).join("")}</div></div>`).join("");
  $("#quizCard").classList.remove("hidden");
  $("#quizCard").scrollIntoView({ behavior: "smooth", block: "start" });
  box.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const qd = b.closest(".q"); if (qd.dataset.done) return;
    qd.dataset.done = 1; answered++;
    const q = qs[+qd.dataset.n];
    if (b.textContent === q.right) { b.classList.add("right"); right++; fx("good"); }
    else { b.classList.add("wrong"); $$("button", qd).find((x) => x.textContent === q.right).classList.add("right"); fx("bad"); }
    if (answered === qs.length) {
      const perfect = right === qs.length;
      if (!paid) { S.stats.qsos++; if (perfect) S.stats.qsoPerfect++; }
      if (perfect) Confetti(150, "📻");
      qsoPlayer.out.classList.remove("blurred");
      const msg = perfect ? "🕵️ Perfect! Nothing gets past your ears." : right >= qs.length - 1 ? "👂 Great copy! Almost a full QSL." : right >= 2 ? "📡 Decent! Maybe replay with 🐢?" : "🙉 Were you making coffee during that QSO?";
      box.insertAdjacentHTML("beforeend", `<div class="result"><div class="score-big">${right}/${qs.length}</div><div class="quip">${msg}</div><div class="xp-gain">${paid ? "Retake: no extra XP" : `+${right * 15 * (S.set.wpm / 15) | 0} XP`}</div></div>`);
      if (!paid) addXp(right * 15 * (S.set.wpm / 15));
    }
  };
}

/* ---------- GAMES: Reflex ---------- */
const RX = { on: false, set: S.games.rxSet, streak: 0, score: 0, wpm: 20, lives: 3, cur: "", locked: true, n: 0 };
function rxChars() {
  if (RX.set === "weak") { const p = weakPool(); return p.slice(0, Math.max(6, weakList(10).length)).map((x) => x[0]).join(""); }
  return RX.set === "koch" ? kochSet(S.copy.koch).replace(/[^A-Z0-9.,?/=]/g, "") : SETS[RX.set];
}
function rxKochUi() {
  $("#rxKochRow").classList.toggle("hidden", RX.set !== "koch");
  $("#rxKochLesson").value = S.copy.koch; $("#rxKochVal").textContent = S.copy.koch;
  $("#rxKochChars").textContent = kochSet(S.copy.koch).split("").join(" ");
}
function rxPad() { rxKochUi(); RX.chars = rxChars(); $("#rxPad").innerHTML = RX.chars.split("").map((c) => `<button data-c="${c}">${c}</button>`).join(""); }
function rxHud() {
  $("#rxStreak").textContent = RX.streak; $("#rxScore").textContent = RX.score; $("#rxWpm").textContent = RX.wpm; $("#rxBest").textContent = S.stats.rxBest;
}
function rxMsg(t, cls = "") { const m = $("#rxMsg"); m.textContent = t; m.className = "rx-msg " + cls; }
function rxNext() {
  if (!RX.on) return;
  const chars = RX.chars || rxChars();
  const pool = RX.set === "weak" ? weakPool().filter((p) => chars.includes(p[0])) : null;
  let c; do c = pool ? weakPick(pool) : pick(chars); while (c === RX.cur && chars.length > 1);
  RX.cur = c; RX.locked = false; RX.t = performance.now();
  rxMsg(`${"❤️".repeat(RX.lives)}${"🖤".repeat(3 - RX.lives)}  Listen…`);
  Sound.play(c, { wpm: RX.wpm, fw: RX.wpm, onTone: (on) => $("#rxLed").classList.toggle("on", on) });
}
function rxStart() {
  Sound.prime();
  if (RX.set === "weak") rxPad(); // the latest weak letters
  Object.assign(RX, { round: (RX.round || 0) + 1, on: true, streak: 0, score: 0, wpm: S.set.wpm, lives: 3, cur: "", n: 0 });
  $("#rxStart").textContent = "⏹ Stop"; rxHud(); rxNext();
}
function rxStop(msg) {
  RX.on = false; RX.locked = true; Sound.stop();
  $("#rxStart").textContent = "⚡ Start";
  if (msg) rxMsg(msg);
}
$("#rxStart").addEventListener("click", () => (RX.on ? rxStop("Paused. Tap Start for a fresh round.") : rxStart()));
$("#rxPad").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-c]"); if (!b) return;
  if (!RX.on) { Sound.play(b.dataset.c, { onTone: (on) => $("#rxLed").classList.toggle("on", on) }); return; }
  if (RX.locked) return;
  RX.locked = true;
  const ms = performance.now() - RX.t;
  noteChar(RX.cur, b.dataset.c === RX.cur);
  if (b.dataset.c === RX.cur) {
    RX.streak++; RX.n++;
    const bonus = ms < 1200 ? 2 : 1;
    RX.score += RX.wpm * bonus;
    if (RX.streak % 3 === 0) RX.wpm = Math.min(50, RX.wpm + 1);
    b.classList.add("right"); fx("good");
    rxMsg(bonus > 1 ? pick(["⚡ LIGHTNING!", "🔥 Blazing!", "🚀 Instant!", "😎 Too easy"]) : pick(["✅ Yep!", "👍 Got it", "🎯 Bullseye"]), "good");
    if (RX.streak > S.stats.rxBest) { S.stats.rxBest = RX.streak; checkBadges(); save(); }
    if (RX.set === "koch" && RX.streak % 20 === 0 && S.copy.koch < KOCH.length) { // Koch level-up inside the game
      S.copy.koch++; save(); syncCopyUi(); setTimeout(rxPad, 560);
      setTimeout(() => toast(`🎓 20 in a row! Koch lesson ${S.copy.koch} unlocked: new char "${KOCH[S.copy.koch - 1]}"`, 3200), 600);
    }
    speak(sayChar(RX.cur));
    setTimeout(() => { b.classList.remove("right"); rxNext(); }, 550);
  } else {
    RX.lives--; RX.streak = 0; RX.wpm = Math.max(5, RX.wpm - 1);
    b.classList.add("wrong"); fx("bad");
    const rb = $(`#rxPad [data-c="${CSS.escape(RX.cur)}"]`); rb && rb.classList.add("hint");
    rxMsg(`❌ That was ${RX.cur}  ${CODE[RX.cur].replace(/\./g, "·").replace(/-/g, "–")}`, "bad");
    speak(`That was ${sayChar(RX.cur)}`);
    const round = RX.round;
    setTimeout(() => {
      b.classList.remove("wrong"); rb && rb.classList.remove("hint");
      if (!RX.on || RX.round !== round) return;
      if (RX.lives <= 0) {
        addXp(RX.score / 4);
        if (RX.score > 0) Confetti(60, "⚡");
        rxStop(`💀 Game over! Score ${RX.score}. Best streak ever: ${S.stats.rxBest}. +${Math.round(RX.score / 4)} XP`);
      } else Sound.play(RX.cur, { wpm: RX.wpm, onTone: (on) => $("#rxLed").classList.toggle("on", on), onEnd: () => setTimeout(rxNext, 500), onCancel: () => { if (RX.round === round) setTimeout(() => RX.round === round && rxNext(), 500); } });
    }, 900);
  }
  rxHud();
});
$("#rxKochLesson").addEventListener("input", (e) => { S.copy.koch = +e.target.value; save(); syncCopyUi(); rxPad(); if (RX.on) rxStop("Lesson changed. Tap Start!"); });
function rxSetUi() { $$("#rxSet button").forEach((b) => b.classList.toggle("on", b.dataset.v === RX.set)); }
seg("#rxSet", (v) => { RX.set = S.games.rxSet = v; save(); rxSetUi(); rxPad(); if (RX.on) rxStop("Set changed. Tap Start!"); });

/* ---------- GAMES: Call Sprint ---------- */
const SP = { on: false, n: 0, pts: 0, wpm: 20, call: "", repeated: false, total: 25 };
function spHud() { $("#spN").textContent = `${SP.n}/${SP.total}`; $("#spPts").textContent = SP.pts; $("#spWpm").textContent = SP.wpm; $("#spBest").textContent = S.stats.spBest; }
// Callsigns, or random 3 to 5 character groups from A–Z, 0–9 or both mixed
function spTarget() {
  const set = S.games.spSet;
  if (set === "calls") return callsign();
  const n = 3 + rnd(3), pool = set === "weak" ? weakPool() : null;
  let t = ""; for (let i = 0; i < n; i++) t += pool ? weakPick(pool) : pick(SETS[set]);
  return t;
}
function spSetUi() {
  $$("#spSet button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.games.spSet));
  $("#spInput").placeholder = S.games.spSet === "calls" ? "Callsign" : "What you heard";
}
// band conditions, shared by Call Sprint and the QSO player
const bandOn = (sprint) => ["qrm", "qsb", ...(sprint ? ["pile"] : [])].filter((k) => S.games.band[k]);
function bandUi() { for (const id of ["#spBand", "#qsoBand"]) $$(id + " button").forEach((b) => b.classList.toggle("on", !!S.games.band[b.dataset.v])); }
for (const id of ["#spBand", "#qsoBand"]) seg(id, (v) => {
  S.games.band[v] = !S.games.band[v]; save(); bandUi();
  if (id === "#qsoBand" && qsoPlayer.isPlaying()) { qsoPlayer.stop(); qsoPlayer.play(); }
  const n = bandOn(id === "#spBand").length; // Pileup only counts in the sprint
  toast(S.games.band[v] ? { qrm: "📻 QRM on: other stations nearby", qsb: "🌊 Deep fading on", pile: "👥 Pileup on: copy the steady one on your tone" }[v] : "📡 " + (n ? `${n} band effect${n > 1 ? "s" : ""} left on` : "Clean band"), 1600);
});
function spPlay() { Sound.play(SP.call, { wpm: SP.wpm, fw: SP.wpm, band: { qrm: S.games.band.qrm, qsb: S.games.band.qsb, pile: S.games.band.pile }, onTone: (on) => $("#spLed").classList.toggle("on", on) }); }
function spNext() {
  SP.waiting = false;
  if (!SP.on) return;
  if (SP.n >= SP.total) return spEnd();
  SP.call = spTarget(); SP.repeated = false; SP.n++;
  $("#spInput").value = ""; $("#spInput").focus();
  spHud(); spPlay();
}
function spEnd() {
  SP.on = false; $("#spGo").textContent = "🏁 Start";
  const best = SP.pts > S.stats.spBest;
  if (best) { S.stats.spBest = SP.pts; Confetti(180, "🏆"); fx("level"); }
  $("#spMsg").textContent = best ? `🏆 NEW RECORD: ${SP.pts} points! The pileup fears you.` : `🏁 Done! ${SP.pts} points. Record is ${S.stats.spBest}.`;
  addXp(SP.pts / 10); spHud();
}
function spSubmit() {
  if (!SP.on || SP.waiting) return;
  const got = $("#spInput").value.toUpperCase().replace(/\s/g, "");
  if (!got) return spPlay();
  const ok = got === SP.call;
  SP.waiting = true;
  noteAlign(align(SP.call, got).ops);
  let p = 0;
  if (ok) { p = Math.round(SP.call.length * SP.wpm * (SP.repeated ? 0.5 : 1) * (1 + 0.25 * bandOn(true).length)); SP.pts += p; SP.wpm = Math.min(60, SP.wpm + 2); fx("good"); }
  else { SP.wpm = Math.max(8, SP.wpm - 2); fx("bad"); }
  $("#spLog").insertAdjacentHTML("afterbegin", `<div class="${ok ? "ok" : "bad"}"><span>${ok ? "✅" : "❌"} ${SP.call}</span><span>${ok ? "" : escapeHtml(got) + " · "}${ok ? "+" + p : "0"}</span></div>`);
  $("#spMsg").textContent = ok ? pick(["🎯 Logged!", "📝 In the log!", "⚡ Next!", "🔥 You're a pileup machine"]) : `😬 It was ${SP.call}`;
  setTimeout(spNext, ok ? 350 : 900);
}
$("#spGo").addEventListener("click", () => {
  if (SP.on) return spSubmit();
  Sound.prime();
  Object.assign(SP, { on: true, n: 0, pts: 0, wpm: S.set.wpm });
  $("#spLog").innerHTML = ""; $("#spGo").textContent = "✅ Submit"; $("#spMsg").textContent = "Go go go! Type the call and hit Submit.";
  spNext();
});
$("#spInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); spSubmit(); } });
$("#spRepeat").addEventListener("click", () => { if (SP.on) { SP.repeated = true; spPlay(); } });
seg("#spSet", (v) => {
  S.games.spSet = v; save(); spSetUi();
  if (SP.on) { SP.on = false; $("#spGo").textContent = "🏁 Start"; Sound.stop(); $("#spMsg").textContent = "Set changed. Tap Start!"; }
});
seg("#gameMode", (v) => {
  $$("#gameMode button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  $("#reflexGame").classList.toggle("hidden", v !== "reflex"); $("#sprintGame").classList.toggle("hidden", v !== "sprint");
  $("#keyGame").classList.toggle("hidden", v !== "key"); $("#gamesHelp").classList.toggle("hidden", v === "key");
  rxStop();
  if (SP.on) { SP.on = false; $("#spGo").textContent = "🏁 Start"; $("#spMsg").textContent = "Sprint stopped. Tap Start to try again."; }
  Sound.stop();
  if (v !== "key") keyReset();
});

/* ---------- KEY tab ---------- */
const K = { type: "straight", elems: "", text: "", ditMs: 60, gapT: null, wordT: null, target: "", lastDown: 0 };
const keyDitMs = () => 1200 / S.set.wpm;
function keyRender() {
  $("#keyElems").textContent = K.elems.replace(/\./g, "·").replace(/-/g, "–") || " ";
  $("#keyText").textContent = K.text || "…";
  $("#keyWpm").textContent = `Your speed: ~${Math.round(1200 / K.ditMs)} WPM`;
}
function keyNewTarget() {
  K.target = Math.random() < 0.3 ? callsign() : pick(WORDS.filter((w) => w.length <= 5));
  $("#keyTarget").textContent = K.target; K.text = ""; keyRender();
}
function keyCloseChar() {
  if (!K.elems) return;
  const ch = DECODE[K.elems] || "�";
  K.text = (K.text + ch).slice(-40); K.elems = "";
  keyRender();
  const sent = K.text.replace(/\s+/g, " ").trim();
  if (K.target && sent.endsWith(K.target)) {
    S.stats.sends++; fx("good"); Confetti(110, "🔑");
    toast(pick(["🔑 Beautiful fist!", "🎻 Sounds like music!", "🥇 Clean as a whistle!", "🤌 Chef's kiss keying"]));
    addXp(K.target.length * 8);
    setTimeout(keyNewTarget, 1200);
  }
}
function keySchedule() {
  clearTimeout(K.gapT); clearTimeout(K.wordT);
  const dit = K.type === "straight" ? K.ditMs : keyDitMs();
  K.gapT = setTimeout(keyCloseChar, dit * 2.5);
  K.wordT = setTimeout(() => { if (K.text && !K.text.endsWith(" ")) { K.text += " "; keyRender(); } }, dit * 7);
}
function keyAddElem(e) { K.elems += e; if (K.elems.length > 8) K.elems = K.elems.slice(-8); keyRender(); }

// straight key: classify by duration, adapt to the operator's speed
const sk = $("#skBtn");
const skDown = (e) => {
  e.preventDefault(); if (K.down) return;
  K.down = true; K.lastDown = performance.now(); sk.classList.add("down"); buzz();
  clearTimeout(K.gapT); clearTimeout(K.wordT); Sound.keyDown();
};
const skUp = (e) => {
  e && e.preventDefault(); if (!K.down) return;
  K.down = false; sk.classList.remove("down"); Sound.keyUp();
  const d = performance.now() - K.lastDown;
  if (d < 2 * K.ditMs) { keyAddElem("."); K.ditMs = K.ditMs * 0.8 + d * 0.2; } else { keyAddElem("-"); K.ditMs = K.ditMs * 0.8 + (d / 3) * 0.2; }
  K.ditMs = Math.max(20, Math.min(240, K.ditMs));
  keySchedule();
};
sk.addEventListener("pointerdown", skDown); sk.addEventListener("pointerup", skUp);
sk.addEventListener("pointercancel", skUp); sk.addEventListener("pointerleave", skUp);
sk.addEventListener("contextmenu", (e) => e.preventDefault());

// iambic paddles (mode A)
const P = { dit: false, dah: false, busy: false, last: "" };
function paddleLoop() {
  if (P.busy) return;
  let e = null;
  if (P.dit && P.dah) e = P.last === "." ? "-" : ".";
  else if (P.dit) e = "."; else if (P.dah) e = "-";
  if (!e) { keySchedule(); return; }
  P.busy = true; P.last = e;
  clearTimeout(K.gapT); clearTimeout(K.wordT);
  const dit = keyDitMs(), dur = e === "." ? dit : 3 * dit;
  Sound.keyDown(); keyAddElem(e);
  setTimeout(() => { Sound.keyUp(); setTimeout(() => { P.busy = false; paddleLoop(); }, dit); }, dur);
}
for (const [id, k] of [["#pdDit", "dit"], ["#pdDah", "dah"]]) {
  const b = $(id);
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); P[k] = true; b.classList.add("down"); buzz(); Sound.unlock(); paddleLoop(); });
  const up = (e) => { e.preventDefault(); P[k] = false; b.classList.remove("down"); };
  b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("pointerleave", up);
  b.addEventListener("contextmenu", (e) => e.preventDefault());
}
seg("#keyType", (v) => {
  K.type = v; $$("#keyType button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  $("#straightKey").classList.toggle("hidden", v !== "straight"); $("#paddleKey").classList.toggle("hidden", v !== "paddle");
  $("#keyPanel").classList.toggle("hidden", v === "mic"); $("#micPanel").classList.toggle("hidden", v !== "mic");
  if (v !== "mic" && (MicDecoder.on || micBusy)) micStop();
});
// leaving the key (another game, another tab, the app in the background): nothing stays pressed or listening
function keyReset() {
  Sound.keyUp(); if (MicDecoder.on || micBusy) micStop();
  K.down = false; P.dit = P.dah = false; sk.classList.remove("down"); $$(".paddle").forEach((b) => b.classList.remove("down"));
}
$("#keyClear").addEventListener("click", () => { K.text = ""; K.elems = ""; keyRender(); });
$("#keyNewTarget").addEventListener("click", () => { fx("tick"); keyNewTarget(); });
$("#keyHear").addEventListener("click", () => Sound.play(K.target));

/* ---------- CHART tab ---------- */
function patternHtml(code) { return `<div class="pattern">${[...code].map((e) => `<i class="${e === "-" ? "d" : ""}"></i>`).join("")}</div>`; }
const proHtml = (t) => escapeHtml(t).replace(/&lt;([A-Z]{2,3})&gt;/g, '<span class="pro">$1</span>');
function renderChart(set) {
  const f = ["abbr", "q"].includes(set) ? ($("#chartFilter").value || "").trim().toUpperCase() : "";
  $("#chartFilterRow").classList.toggle("hidden", !["abbr", "q"].includes(set));
  $("#chart").classList.toggle("guide", ["pro", "abbr", "q", "qso"].includes(set));
  if (set === "qso") {
    $("#chart").innerHTML = SAMPLE_QSOS.map((q) => `<h4>${q.title}</h4>` + q.lines.map(([line, note]) =>
      `<button data-play="${escapeHtml(line)}" class="g-line"><code>${tokenize(line).map(pretty).join("")}</code><small>${escapeHtml(note)}</small></button>`).join("")).join("")
      + `<p class="hint">Tap a line to hear it. Tip: the QSO tab plays endless random QSOs like these.</p>`;
    return;
  }
  if (["pro", "abbr", "q"].includes(set)) {
    const list = set === "pro" ? PROS : set === "abbr" ? LINGO : QCODES;
    const rows = list.filter(([k, d, ex]) => !f || (k + " " + d + " " + ex).toUpperCase().includes(f));
    $("#chart").innerHTML = rows.map(([k, d, ex]) => {
      const code = CODE[k];
      return `<button data-play="${escapeHtml(k)}" class="g-row"><b>${tokenize(k).map(pretty).join("")}${code ? patternHtml(code) : ""}</b><span><em>${escapeHtml(d)}</em>${ex ? `<small>${proHtml(ex)}</small>` : ""}</span></button>`;
    }).join("") || `<p class="hint">Nothing found for "${escapeHtml(f)}".</p>`;
    return;
  }
  const items = (set === "punct" ? ".,?/=+-'():@!\"" : SETS[set]).split("").map((c) => [c, set === "letters" ? PHONETIC[c] : "", CODE[c]]);
  $("#chart").innerHTML = items.map(([k, d, code]) => `<button data-play="${escapeHtml(k)}"><b>${escapeHtml(k)}</b>${code ? patternHtml(code) : ""}<small>${d}</small></button>`).join("");
}
let chartSet = "letters";
$("#chartFilter").addEventListener("input", () => renderChart(chartSet));
seg("#chartSet", (v) => { chartSet = v; $$("#chartSet button").forEach((b) => b.classList.toggle("on", b.dataset.v === v)); renderChart(v); });
$("#chart").addEventListener("click", (e) => {
  const b = e.target.closest("[data-play]"); if (!b) return;
  $$("#chart .playing").forEach((x) => x.classList.remove("playing"));
  b.classList.add("playing");
  const k = b.dataset.play;
  Sound.play(k, { onEnd: () => { b.classList.remove("playing"); if (k.length === 1) speak(sayChar(k)); } });
});

/* ---------- ME tab ---------- */
let meView = "progress";
seg("#meView", (v) => {
  meView = v; $$("#meView button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  $("#meChart").classList.toggle("hidden", v !== "chart"); $("#meProgress").classList.toggle("hidden", v !== "progress");
  if (v === "progress") renderMe(); else Sound.stop();
});
function renderMe() {
  const l = levelOf(S.xp), [t, e] = titleOf(l), st = S.stats;
  $("#avatar").textContent = e; $("#meTitle").textContent = t;
  const next = titleOf(l + 1)[0];
  $("#meSub").textContent = `Level ${l} · ${xpFor(l + 1) - S.xp} XP to ${next === t ? "glory" : next}`;
  const avg = st.history.length ? Math.round(st.history.reduce((a, b) => a + b, 0) / st.history.length) : 0;
  $("#stats").innerHTML = [["⭐", S.xp, "Total XP"], ["🔥", S.streak, "Day streak"], ["🎧", st.sessions, "Copies"], ["🔤", st.chars, "Chars copied"], ["🎯", avg + "%", "Avg accuracy"],
    ["🚀", st.maxWpm || "—", "Top WPM 90%+"], ["📻", st.qsos, "QSO quizzes"], ["⚡", st.rxBest, "Reflex streak"], ["🏁", st.spBest, "Sprint record"]]
    .map(([i, v, n]) => `<div><b>${i} ${v}</b><small>${n}</small></div>`).join("");
  renderWeak(); renderGoal(); renderBackup();
  $("#badges").innerHTML = BADGES.map((b) => `<div class="badge ${S.badges[b.id] ? "" : "locked"}"><i>${b.i}</i><b>${b.n}</b><small>${b.d}</small></div>`).join("");
  $("#joke").textContent = "😄 " + pick(JOKES);
  // accuracy bars
  const c = $("#histo"), w = (c.width = c.clientWidth * devicePixelRatio), h = (c.height = 120 * devicePixelRatio), x = c.getContext("2d");
  const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim(), a2 = getComputedStyle(document.body).getPropertyValue("--accent2").trim();
  x.clearRect(0, 0, w, h);
  const hs = st.history, bw = w / 20;
  if (!hs.length) { x.fillStyle = "rgba(255,255,255,.4)"; x.font = `${14 * devicePixelRatio}px sans-serif`; x.textAlign = "center"; x.fillText("Check a copy to see your progress here", w / 2, h / 2); }
  hs.forEach((v, i) => {
    const bh = Math.max(3, (v / 100) * (h - 8));
    const g = x.createLinearGradient(0, h, 0, h - bh); g.addColorStop(0, a2); g.addColorStop(1, accent);
    x.fillStyle = g; x.beginPath();
    x.roundRect ? x.roundRect(i * bw + bw * 0.15, h - bh, bw * 0.7, bh, 4 * devicePixelRatio) : x.rect(i * bw + bw * 0.15, h - bh, bw * 0.7, bh);
    x.fill();
  });
}
$("#goalSet").addEventListener("click", () => { openSheet(); setTimeout(() => $("#goal").scrollIntoView({ block: "center" }), 120); });
/* ---------- backup and restore ---------- */
const BACKUP_KIND = "ditdahdojo-backup";
function renderBackup() {
  const t = S.ui.lastBackup, days = t ? Math.floor((Date.now() - t) / 86400000) : -1;
  $("#backupWhen").textContent = t ? `Last backup: ${days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}${days >= 14 ? " · time for a fresh one" : ""}` : "No backup yet.";
}
async function backupSave() {
  const body = JSON.stringify({ kind: BACKUP_KIND, v: 1, at: new Date().toISOString(), level: levelOf(S.xp), data: S }, null, 1);
  const done = () => { S.ui.lastBackup = Date.now(); save(); renderBackup(); }; // v1.20.1: only once the file is on its way
  const name = `ditdahdojo-backup-${today()}.json`;
  try {
    const file = new File([body], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Dit Dah Dojo backup" });
      toast("💾 Backup ready. Pick Save to Files to keep it.", 2600); done(); return;
    }
  } catch (e) { if (e && e.name === "AbortError") return; } // closed the share sheet: no backup made
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type: "application/json" })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast("💾 Backup saved to your downloads", 2400); done();
}
function backupRestore(text) {
  let b;
  try { b = JSON.parse(text); } catch { toast("🙈 That file isn't a Dit Dah Dojo backup", 3000); return; }
  const d = b && b.kind === BACKUP_KIND ? b.data : b && b.stats && b.set ? b : null; // also takes a bare saved state
  if (!d || typeof d !== "object" || !d.stats || !d.set) { toast("🙈 That file isn't a Dit Dah Dojo backup", 3000); return; }
  const when = b.at ? new Date(b.at).toLocaleDateString() : "an earlier day";
  if (!confirm(`Restore the backup from ${when}?\n\nLevel ${levelOf(+d.xp || 0)}, ${+d.xp || 0} XP, ${Object.keys(d.badges || {}).length} badges.\nThis replaces your progress and settings on this phone.`)) return;
  d.ui = { ...(d.ui || {}), lastBackup: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { toast("⚠️ Couldn't write the backup: storage is full or this is a Private tab", 4000); return; }
  staleCopy = true; // this copy must not save its old state over the restored one on the way out
  toast("✅ Restored! Reloading…", 1500);
  setTimeout(() => location.reload(), 900);
}
$("#backupSave").addEventListener("click", () => { fx("tick"); backupSave(); });
$("#backupLoad").addEventListener("click", () => { $("#backupFile").value = ""; $("#backupFile").click(); });
$("#backupFile").addEventListener("change", async (e) => { const f = e.target.files && e.target.files[0]; if (f) backupRestore(await f.text()); });
$("#weakDrill").addEventListener("click", () => {
  Object.assign(S.copy, { mode: "groups", chars: "weak" }); save(); syncCopyUi(); newCopyText();
  $('.tabs button[data-tab="copy"]').click();
});
$("#settingsHere").innerHTML = `<button class="big" id="openSettings">🎛️ Speed, tone, noise &amp; theme</button>`;
$("#openSettings").addEventListener("click", () => openSheet());
$("#resetAll").addEventListener("click", () => {
  if (!confirm("Reset all XP, stats and badges? Your settings stay.")) return;
  const keep = { set: S.set, sleep: S.sleep, ui: S.ui, games: S.games }; // game sets and band toggles are settings too
  S = { ...JSON.parse(JSON.stringify(DEFAULTS)), ...keep }; S.stats.sleepMin = 0; save(); renderHeader(); renderMe(); syncCopyUi(); toast("🧹 Fresh start. Every legend was a lid once!");
});

/* ---------- KEY tab: mic decoder ---------- */
let micText = "";
function micRender() { $("#micText").textContent = micText || "…"; const el = $("#micText"); el.scrollTop = el.scrollHeight; }
let micBusy = false, micCancel = false;
async function micStartListening() {
  const btn = $("#micStart");
  if (micBusy) return;
  if (!navigator.mediaDevices?.getUserMedia) { toast("🙉 This browser can't use the microphone"); return; }
  MicDecoder.wpmGuess = S.set.wpm; micTrace.pts = [];
  if (!MicDecoder.locked) MicDecoder.freq = S.set.tone;
  micBusy = true; micCancel = false; btn.textContent = "⏳ Opening the mic…";
  try {
    await MicDecoder.start({
      level: (core) => micTracePush(core),
      tone: (on) => $("#micLed").classList.toggle("on", on),
      freq: (f) => { $("#micFreq").textContent = `🎵 ${Math.round(f)} Hz`; if (!MicDecoder.locked) { $("#micFreqSlider").value = Math.round(f); $("#micFreqVal").textContent = `auto · ${Math.round(f)} Hz`; } },
      elems: (el, wpm) => { $("#micElems").textContent = el.replace(/\./g, "·").replace(/-/g, "–") || "\u00a0"; $("#micWpm").textContent = `⚡ ~${wpm} WPM`; },
      text: (t) => { micText = t; micRender(); },
    });
  } catch (err) {
    micBusy = false; btn.textContent = "🎙️ Start listening";
    toast(err && err.name === "NotAllowedError" ? "🎙️ Mic blocked. Tap aA in Safari's address bar › Website Settings › Microphone › Allow" : `🙉 Couldn't open the microphone (${(err && (err.name || err.message)) || "unknown"})`, 5000);
    return;
  }
  micBusy = false;
  if (micCancel) { MicDecoder.stop(); btn.textContent = "🎙️ Start listening"; return; }
  btn.textContent = "⏹ Stop listening"; btn.classList.add("listening"); buzz();
  howl();
}
function micStop() {
  if (micBusy) micCancel = true;
  MicDecoder.stop();
  $("#micStart").textContent = "🎙️ Start listening"; $("#micStart").classList.remove("listening");
}
$("#micStart").addEventListener("click", () => (MicDecoder.on || micBusy ? micStop() : micStartListening()));
$("#micClear").addEventListener("click", () => { micText = ""; MicDecoder.core && MicDecoder.core.clearText(); micRender(); fx("tick"); });
$("#micSens").addEventListener("input", (e) => { $("#micSensVal").textContent = e.target.value; MicDecoder.setSens(e.target.value / 100); });

// Scrolling picture of what the wolf hears: signal level, the on/off threshold and the keyed tone
const micTrace = { pts: [], last: 0 };
function micTracePush(core) {
  micTrace.pts.push([core.L, core.th ?? core.floor, core.key, core.floor, core.sig]);
  if (micTrace.pts.length > 1500) micTrace.pts.splice(0, micTrace.pts.length - 1500);
  $("#micSnr").textContent = `📶 ${Math.max(0, Math.round(core.sig - core.floor))} dB`;
  $("#micDiag").textContent = `${MicDecoder.found ? `🎯 tone ${Math.round(MicDecoder.freq)} Hz` : "🔎 searching for a tone…"} · ${MicDecoder.silent ? "⚠️ mic sends silence" : `mic ${Math.round(core.L)} dB`} · ${MicDecoder.engine}`;
  const now = performance.now();
  if (now - micTrace.last < 33) return;
  micTrace.last = now;
  const c = $("#micTrace"), w = (c.width = c.clientWidth * devicePixelRatio), h = (c.height = c.clientHeight * devicePixelRatio), x = c.getContext("2d");
  const pts = micTrace.pts, n = pts.length, step = w / 1500;
  const [, , , floor, sig] = pts[n - 1];
  const lo = floor - 6, hi = Math.max(sig + 4, floor + 20), Y = (db) => h - ((Math.min(hi, Math.max(lo, db)) - lo) / (hi - lo)) * h;
  const css = getComputedStyle(document.body), accent = css.getPropertyValue("--accent").trim(), warn = css.getPropertyValue("--warn").trim();
  x.globalAlpha = 0.18; x.fillStyle = accent;
  pts.forEach((p, i) => { if (p[2]) x.fillRect(w - (n - i) * step, 0, step + 1, h); });
  x.globalAlpha = 1; x.lineWidth = 1.5 * devicePixelRatio;
  x.strokeStyle = warn; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, w - (n - i) * step, Y(p[1]))); x.stroke();
  x.strokeStyle = accent; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, w - (n - i) * step, Y(p[0]))); x.stroke();
}
$("#micCopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(micText.trim()); toast("📋 Copied!"); } catch { toast("🙈 Couldn't copy"); } });
$("#micTest").addEventListener("click", () => {
  const t = pick(["CQ CQ DE W6WLF K", "AWOO AWOO DE WOLF", "TEST DE DL1ABC", "PARIS PARIS", "73 ES GUD DX"]);
  Sound.play(t);
  toast(`🔊 Sending "${t}". Watch the wolf copy it!`, 2500);
});
$("#micLock").addEventListener("change", (e) => {
  MicDecoder.locked = e.target.checked;
  if (e.target.checked) MicDecoder.lockTo(+$("#micFreqSlider").value);
  $("#micFreqSlider").disabled = !e.target.checked;
  $("#micFreqVal").textContent = e.target.checked ? `${$("#micFreqSlider").value} Hz` : "auto";
});
$("#micFreqSlider").addEventListener("input", (e) => {
  MicDecoder.lockTo(+e.target.value);
  $("#micFreqVal").textContent = `${e.target.value} Hz`; $("#micFreq").textContent = `🎵 ${e.target.value} Hz`;
});
micRender();

/* ---------- the wolf ---------- */
function howl() { const w = $("#wolfLogo"); w.classList.remove("howl"); void w.offsetWidth; w.classList.add("howl"); }
$("#wolfLogo").addEventListener("click", () => {
  howl(); buzz(2);
  Sound.play("AWOO", { wpm: 25, fw: 25 });
  toast(pick(["🐺 AWOOOO! (that's ·– ·–– ––– ––– in wolf)", "🐺 The wolf says 73!", "🐺 Grrr... QRM!", "🐺 Who let the dits out?", "🐺 Wolf's fist: 100% organic", "🐺 Howl-o-meter: 599 +20 dB"]));
});

/* ---------- settings sheet ---------- */
function openSheet() {
  const sh = $("#sheet"); sh.inert = false; sh.classList.add("open"); $("#sheetBack").classList.remove("hidden");
  sh.scrollTop = 0; setTimeout(() => $("#sheetX").focus({ preventScroll: true }), 50);
}
function closeSheet() {
  const sh = $("#sheet"); if (!sh.classList.contains("open")) return;
  if ($("#tab-me").classList.contains("active") && meView === "progress") renderGoal();
  sh.classList.remove("open"); sh.inert = true; $("#sheetBack").classList.add("hidden"); $("#speedChip").focus({ preventScroll: true });
}
$("#speedChip").addEventListener("click", openSheet);
$("#sheetX").addEventListener("click", closeSheet);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
$("#sheetBack").addEventListener("click", closeSheet);
$("#sheetDone").addEventListener("click", closeSheet);

function syncSettings() {
  const s = S.set;
  for (const [id, v] of [["wpm", s.wpm], ["fw", s.fw], ["tone", s.tone], ["vol", s.vol], ["qrn", s.qrn]]) { $("#" + id).value = v; $(`#${id === "vol" ? "vol" : id}Val`).textContent = v; }
  for (const id of ["qsb", "sfx", "speak", "vvv", "haptic", "autoStep"]) $("#" + id).checked = s[id];
  $("#goal").value = s.goal || 4; $("#goalVal").textContent = s.goal ? `${s.goal} WPM` : "off";
  $("#goal").setAttribute("aria-valuetext", s.goal ? `${s.goal} WPM` : "off"); // VoiceOver: "off", not "4"
  $$("#themes button").forEach((b) => b.classList.toggle("on", b.dataset.v === s.theme));
  document.body.dataset.theme = s.theme;
  $('meta[name="theme-color"]').content = { neon: "#0b0820", tube: "#140904", ocean: "#021022", candy: "#2a0630" }[s.theme] || "#0b0820";
  Object.assign(Sound.opts, { wpm: s.wpm, fw: Math.min(s.fw, s.wpm), tone: s.tone, vol: s.vol / 100, qrn: s.qrn / 100, qsb: s.qsb });
  if (Sound.master) Sound.master.gain.value = s.vol / 100;
  renderHeader();
}
for (const id of ["wpm", "fw", "tone", "vol", "qrn"]) {
  $("#" + id).addEventListener("input", (e) => {
    const s = S.set, v = +e.target.value, old = s.wpm;
    s[id] = v;
    if (id === "wpm" && (s.fw === old || s.fw > v)) s.fw = v;
    if (id === "fw" && v > s.wpm) s.fw = s.wpm;
    syncSettings(); save();
  });
}
$("#goal").addEventListener("input", (e) => {
  const v = +e.target.value; S.set.goal = v < 5 ? 0 : v; S.ui.lowRun = 0; syncSettings(); save();
});
$("#autoStep").addEventListener("change", (e) => { S.set.autoStep = e.target.checked; save(); });
$("#tone").addEventListener("change", () => Sound.play("E", { wpm: 15 }));
$("#wpm").addEventListener("change", () => Sound.play("PARIS"));
for (const id of ["qsb", "sfx", "speak", "vvv", "haptic"]) $("#" + id).addEventListener("change", (e) => { S.set[id] = e.target.checked; save(); syncSettings(); if (id === "speak" && e.target.checked) { S.set.speak = true; speak("Robot announcer online. Seventy three!"); } if (id === "haptic" && e.target.checked) buzz(2); });
seg("#themes", (v) => { S.set.theme = v; save(); syncSettings(); Confetti(40); });

/* ---------- tabs, install hint, share ---------- */
$(".tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-tab]"); if (!b) return;
  $$(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
  $$(".tab").forEach((t) => t.classList.toggle("active", t.id === "tab-" + b.dataset.tab));
  copyPlayer.stop(); qsoPlayer.stop(); if (RX.on) rxStop("Paused. Tap Start for a fresh round.");
  if (SP.on) { SP.on = false; $("#spGo").textContent = "🏁 Start"; $("#spMsg").textContent = "Sprint stopped. Tap Start to try again."; }
  Sound.stop(); fx("tick"); if (MicDecoder.on || micBusy) micStop();
  if (b.dataset.tab === "me" && meView === "progress") renderMe();
  scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
});
async function shareText(text) {
  const url = location.href.split("#")[0];
  try {
    if (navigator.share) await navigator.share({ title: "Dit Dah Dojo", text, url });
    else { await navigator.clipboard.writeText(`${text} ${url}`); toast("📋 Copied to clipboard!"); }
  } catch {}
}
const SHARE_LINES = [
  "🐺 Learn Morse code the fun way with Dit Dah Dojo! Free, works on your phone, no sign-up. AWOO!",
  "📻 Dit Dah Dojo: a fun Morse trainer with games, QSOs, a mic decoder and sleepy Morse. Give it a try!",
  "··· Dit dah! I'm learning Morse with Dit Dah Dojo. Come join me, it's free.",
];
const shareApp = () => {
  buzz(); const l = levelOf(S.xp);
  shareText(pick(SHARE_LINES) + (S.xp ? ` I'm level ${l}, ${titleOf(l)[0]}.` : ""));
};
$("#shareApp").addEventListener("click", shareApp);
$("#shareApp2").addEventListener("click", shareApp);
const isIos = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
// install hint from the second visit on, so the first one isn't crowded
let launches = 0;
try { launches = +localStorage.getItem("ddd-launches") + 1; localStorage.setItem("ddd-launches", launches); } catch {}
let noHint = false; try { noHint = !!localStorage.getItem("ddd-nohint"); } catch {}
if (isIos && !standalone && launches >= 2 && !noHint) $("#installHint").classList.remove("hidden");
$$("[data-close]").forEach((b) => b.addEventListener("click", () => { $("#" + b.dataset.close).classList.add("hidden"); try { localStorage.setItem("ddd-nohint", "1"); } catch {} }));
for (const ev of ["pointerdown", "touchend", "click"]) document.addEventListener(ev, () => Sound.prime(), { once: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  copyPlayer.stop(); qsoPlayer.stop(); keyReset();
  Sound.idleClose(); // no live audio context left behind (CarPlay)
});

/* ---------- go ---------- */
syncSettings(); syncCopyUi(); newCopyText(); newQso(); bandUi(); rxSetUi(); rxPad(); rxHud(); spSetUi(); spHud(); keyNewTarget(); renderChart("letters"); renderHeader();

/* ---------- remember the last screen and choices ---------- */
(() => {
  const SEGS = ["qsoType", "gameMode", "keyType", "chartSet", "meView"], INPUTS = ["micSens", "micLock", "micFreqSlider"];
  // v1.14: seven tabs became five. Key lives in Games, Chart in Me.
  if (S.ui.tab === "key") { S.ui.tab = "games"; S.ui.gameMode = "key"; save(); }
  if (S.ui.tab === "chart") { S.ui.tab = "me"; S.ui.meView = "chart"; save(); }
  // put everything back the way it was, without clicks or sounds
  quietFx = true;
  try {
    for (const id of SEGS) { const v = S.ui[id]; if (v != null) $(`#${id} button[data-v="${v}"]`)?.click(); }
    for (const id of INPUTS) {
      const v = S.ui[id], el = $("#" + id); if (v == null || !el) continue;
      if (el.type === "checkbox") el.checked = v; else el.value = v;
      el.dispatchEvent(new Event(el.type === "checkbox" ? "change" : "input"));
    }
    if (S.ui.micLock) $("#micFreqSlider").dispatchEvent(new Event("input"));
    if (S.ui.tab) $(`.tabs button[data-tab="${S.ui.tab}"]`)?.click();
    scrollTo(0, 0);
  } catch {}
  quietFx = false;
  // and keep track from now on
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v], button[data-tab]"); if (!b) return;
    const box = b.parentElement?.id;
    if (b.dataset.tab) S.ui.tab = b.dataset.tab; else if (SEGS.includes(box)) S.ui[box] = b.dataset.v; else return;
    save();
  });
  for (const id of INPUTS) $("#" + id)?.addEventListener("change", (e) => { S.ui[id] = e.target.type === "checkbox" ? e.target.checked : +e.target.value; save(); });
  try { navigator.storage?.persist?.(); } catch {}
})();
if (S.xp === 0) setTimeout(() => toast("👋 Welcome to the Dojo! Hit ▶ and copy what you hear.", 3200), 600);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------- accessibility helpers ---------- */
(() => {
  // tie every "lbl" caption to the slider or box after it, so VoiceOver reads a name
  let n = 0;
  for (const l of $$("label.lbl")) {
    if (l.htmlFor || l.querySelector("input,textarea")) continue;
    let el = l.nextElementSibling;
    while (el && !el.matches("input,textarea,select") && !(el.querySelector && el.querySelector("input,textarea"))) el = el.nextElementSibling;
    if (el && !el.matches("input,textarea,select")) el = el.querySelector("input,textarea");
    if (!el) continue;
    if (!el.id) el.id = "fld" + n++;
    l.htmlFor = el.id;
  }
  // selected state for buttons that only show it with color
  const pressed = () => {
    $$(".seg button[data-v], .pills button[data-v], .swatches button[data-v]").forEach((b) => b.setAttribute("aria-pressed", b.classList.contains("on")));
    $$(".tabs button").forEach((b) => b.toggleAttribute("aria-current", b.classList.contains("on")));
    $("#streak").setAttribute("aria-label", `Daily streak ${S.streak} days`);
  };
  document.addEventListener("click", () => setTimeout(pressed, 0));
  pressed();
})();
