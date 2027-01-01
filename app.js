// Dit Dah Dojo: the app. Morse table, sound and generators live in morse.js.
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- saved state ---------- */
const KEY = "ditdahdojo-v1";
const DEFAULTS = {
  set: { wpm: 20, fw: 20, tone: 600, vol: 100, sfx: true, speak: false, vvv: true, haptic: true, theme: "neon", viz: "scope", vizColor: "", vizFlash: false, flashCap: true, vizMute: false, goal: 0, autoStep: true, daily: 10 },
  copy: { mode: "groups", chars: "letters", koch: 2, size: 5, count: 10, custom: "CQ CQ DE DL1ABC K", how: "write" },
  games: { rxSet: "letters", spSet: "calls", band: {}, wordWpm: 25, wordLesson: 1 },
  me: { call: "", name: "", qth: "" }, // v1.23 My station
  xp: 0, streak: 0, lastDay: "",
  stats: { sessions: 0, chars: 0, perfect: 0, qsos: 0, qsoPerfect: 0, sends: 0, history: [], rxBest: 0, spBest: 0, maxWpm: 0, chr: {}, speedLog: [], goalHits: 0, mix: {}, words: {} },
  badges: {},
  ui: {}, // last tab, QSO type, game, key type, chart page and mic settings
};
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { S = {}; }
S = { ...DEFAULTS, ...S, set: { ...DEFAULTS.set, ...S.set }, copy: { ...DEFAULTS.copy, ...S.copy }, games: { ...DEFAULTS.games, ...S.games }, stats: { ...DEFAULTS.stats, ...S.stats }, me: { ...DEFAULTS.me, ...S.me }, badges: { ...S.badges }, ui: { ...S.ui } };
S.stats.chr = { ...S.stats.chr }; S.stats.mix = { ...S.stats.mix }; S.stats.words = { ...S.stats.words };
S.games.band = { ...S.games.band };
// v1.22: band noise lives in one place, the 📡 Band row (Copy, QSO and Call Sprint). The old
// Settings QRN slider becomes 🌫️ Noise and the old gentle QSB box becomes the band's QSB.
if ("qrn" in S.set || "qsb" in S.set) {
  if (S.set.qrn > 0) S.games.band.noise = true;
  if (S.set.qsb) S.games.band.qsb = true;
  const { qrn, qsb, ...rest } = S.set; S.set = rest;
}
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
const daysAgo = (k) => { const x = new Date(); x.setDate(x.getDate() - k); return dayKey(x); };
const dayDiff = (a, b) => Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 86400000);
// v1.22: one missed day a week is forgiven (a streak freeze)
const freezeReady = () => !S.stats.freezeDay || dayDiff(S.stats.freezeDay, today()) >= 7;
// practising today (XP or the daily goal) keeps the streak going
function touchStreak() {
  const d = today();
  if (S.lastDay === d) return;
  if (S.lastDay === daysAgo(1)) S.streak++;
  else if (S.lastDay === daysAgo(2) && S.streak > 0 && freezeReady()) {
    S.streak++; S.stats.freezeDay = daysAgo(1);
    celebrate(() => toast("🧊 Streak freeze used for yesterday. Your streak lives on! (one a week)", 3200), 1900);
  } else S.streak = 1;
  S.lastDay = d;
  if (S.streak > 1) celebrate(() => toast(`🔥 ${S.streak} day streak! Keep the fist warm.`), 1900);
}
// streak: false for Sleep, so a night of sleepy Morse alone doesn't keep the streak going
function addXp(n, { streak = true } = {}) {
  n = Math.max(0, Math.round(n));
  const before = levelOf(S.xp);
  S.xp += n;
  if (streak) touchStreak();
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
  { id: "w20", i: "🚀", n: "20 WPM Club", d: "90%+ at 20 WPM effective", ok: () => S.stats.maxWpm >= 20 },
  { id: "w25", i: "🛸", n: "25 WPM Club", d: "90%+ at 25 WPM effective", ok: () => S.stats.maxWpm >= 25 },
  { id: "w30", i: "☄️", n: "30 WPM Club", d: "90%+ at 30 WPM effective", ok: () => S.stats.maxWpm >= 30 },
  { id: "chars1k", i: "🔤", n: "Thousand Chars", d: "Copy 1000 characters", ok: () => S.stats.chars >= 1000 },
  { id: "chars10k", i: "📚", n: "Morse Bookworm", d: "Copy 10000 characters", ok: () => S.stats.chars >= 10000 },
  { id: "qso", i: "📻", n: "Eavesdropper", d: "Finish a QSO quiz", ok: () => S.stats.qsos >= 1 },
  { id: "qso5", i: "🕵️", n: "Super Snoop", d: "5 perfect QSO quizzes", ok: () => S.stats.qsoPerfect >= 5 },
  { id: "rx25", i: "⚡", n: "Lightning Ears", d: "Reflex streak of 25", ok: () => S.stats.rxBest >= 25 },
  { id: "sp1k", i: "🏁", n: "Pileup Buster", d: "1000 points in Call Sprint", ok: () => S.stats.spBest >= 1000 },
  { id: "turn", i: "🎙️", n: "On the Air", d: "Run your first QSO on the QSO tab", ok: () => (S.stats.turns || 0) >= 1 },
  { id: "head", i: "🧠", n: "Head Copier", d: "Finish a head copy", ok: () => (S.stats.heads || 0) >= 1 },
  { id: "send", i: "🔑", n: "Golden Fist", d: "Send a challenge word", ok: () => S.stats.sends >= 1 },
  { id: "send10", i: "🥇", n: "Brass Pounder", d: "Send 10 challenge words", ok: () => S.stats.sends >= 10 },
  { id: "streak3", i: "🔥", n: "On Fire", d: "3 day streak", ok: () => S.streak >= 3 },
  { id: "streak7", i: "🌋", n: "Volcano", d: "7 day streak", ok: () => S.streak >= 7 },
  { id: "owl", i: "🦉", n: "Night Owl", d: "Practice after midnight", ok: () => { const h = new Date().getHours(); return h >= 0 && h < 4 && S.stats.sessions > 0; } },
  { id: "warm7", i: "☀️", n: "Early Bird", d: "7 daily warm-ups", ok: () => (S.stats.warmups || 0) >= 7 },
  { id: "words", i: "🗣️", n: "Word Wolf", d: "Open all 10 word lessons", ok: () => (S.games.wordLesson || 1) >= 10 },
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
  const g = S.set.daily, m = todayMin();
  $("#streak").innerHTML = (g ? `<i class="day-ring${m >= g ? " done" : ""}" style="--day:${Math.min(100, (m / g) * 100)}" aria-hidden="true"></i>` : "") + `🔥 ${S.streak}`;
  $("#streak").setAttribute("aria-label", `Daily streak ${S.streak} days${g ? `, ${m} of ${g} minutes practised today` : ""}`);
  const s = S.set;
  $("#speedChip").textContent = s.fw < s.wpm ? `${s.wpm}/${s.fw} WPM` : `${s.wpm} WPM`;
}

/* ---------- daily practice goal ---------- */
// Practice time: any tab but Sleep, while you tap or type, or while Morse plays or the mic listens.
// S.stats.days keeps seconds per day for the last 60 days.
const todaySec = () => (S.stats.days || {})[today()] || 0;
const todayMin = () => Math.floor(todaySec() / 60);
let lastActive = 0;
for (const ev of ["pointerdown", "keydown"]) document.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true, capture: true });
function addPractice(sec) {
  const d = today(), days = { ...(S.stats.days || {}) }, g = S.set.daily;
  const before = Math.floor((days[d] || 0) / 60);
  days[d] = (days[d] || 0) + sec;
  S.stats.days = Object.fromEntries(Object.entries(days).sort().slice(-60));
  const after = Math.floor(days[d] / 60);
  if (g && before < g && after >= g) {
    touchStreak();
    celebrate(() => { fx("good"); Confetti(90, "📅"); toast(`📅 Daily goal done: ${g} min today! See you tomorrow.`, 3000); }, 300);
  }
  if (after !== before) { save(); renderHeader(); }
}
setInterval(() => {
  if (document.hidden || sleeping()) return;
  const live = !!(Sound.current && Sound.current.alive) || (typeof MicDecoder !== "undefined" && MicDecoder.on);
  if (!live && Date.now() - lastActive > 60000) return;
  if (!live && $("#tab-sleep").classList.contains("active")) return; // picking sleep settings isn't practice
  addPractice(15);
}, 15000);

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

/* ---------- band conditions (Copy, QSO and Call Sprint) ---------- */
// noise = band hiss, qrm = other stations nearby, qsb = deep fading, pile = other callers (Sprint only)
const bandOn = (where) => ["noise", "qrm", "qsb", ...(where === "sprint" ? ["pile"] : [])].filter((k) => S.games.band[k]);
const bandOpts = (where) => Object.fromEntries(bandOn(where).map((k) => [k, true]));
const bandBonus = (where) => 1 + 0.25 * bandOn(where).length; // each effect adds 25% to the XP or points
const BAND_ROWS = { "#copyBand": "copy", "#qsoBand": "qso", "#spBand": "sprint" };
function bandUi() { for (const id in BAND_ROWS) $$(id + " button").forEach((b) => b.classList.toggle("on", !!S.games.band[b.dataset.v])); }
const bandChanged = []; // each tab adds what to do when a toggle changes (restart its player)

/* ---------- weak letters ---------- */
// Every character you hear in Copy, Reflex and Call Sprint updates its miss rate (recent
// tries count most), so a letter you've since learned drops out of the weak list by itself.
function noteChar(c, ok) {
  if (!c || c === " " || !CODE[c]) return;
  const r = S.stats.chr[c] || [0, 0];
  const a = Math.max(0.15, 1 / (r[0] + 1)); // the first few tries count fully, then a running average
  S.stats.chr[c] = [Math.min(999, r[0] + 1), Math.round((r[1] + ((ok ? 0 : 1) - r[1]) * a) * 1000) / 1000];
  if (ok) fadeMix(c);
}
function noteAlign(ops) {
  for (const [k, a, b] of ops) {
    if (k === "ok") noteChar(a, true);
    else if (k === "sub" || k === "miss") noteChar(a, false);
    if (k === "sub") noteMix(a, b);
  }
}

/* ---------- mix-ups (v1.23) ---------- */
// Not only which characters you miss, but what you hear instead: S.stats.mix.B6 counts B taken
// for 6. Each time you get B right, its mix-ups wear down a little, so a pair you've sorted out
// drops off the list by itself.
function noteMix(want, got) {
  if (!want || !got || want === got || want.length > 1 || got.length > 1 || !CODE[want] || !CODE[got]) return;
  const m = S.stats.mix, k = want + got;
  m[k] = Math.min(99, Math.round(((m[k] || 0) + 1) * 100) / 100);
}
function fadeMix(c) {
  const m = S.stats.mix;
  for (const k in m) if (k[0] === c) { m[k] = Math.round((m[k] - 0.25) * 100) / 100; if (m[k] <= 0.01) delete m[k]; }
}
// pairs either way round, worst first: [{ a, b, n, txt }], where txt says which way it mostly goes
function mixPairs(n = 6) {
  const m = S.stats.mix, seen = {};
  for (const k in m) {
    const key = [k[0], k[1]].sort().join("");
    const p = (seen[key] = seen[key] || { a: k[0], b: k[1], n: 0, top: 0 });
    p.n += m[k];
    if (m[k] > p.top) { p.top = m[k]; p.a = k[0]; p.b = k[1]; }
  }
  return Object.values(seen).filter((p) => p.n >= 2).sort((x, y) => y.n - x.n).slice(0, n)
    .map((p) => ({ ...p, n: Math.round(p.n), txt: `${p.a} heard as ${p.b}` }));
}
// groups made of one pair each, so the two sounds come side by side: B66B6 V4V44
function mixText(size, count) {
  const pairs = mixPairs(4);
  if (!pairs.length) return "";
  const pool = pairs.map((p) => [p, p.n]), out = [];
  for (let g = 0; g < count; g++) {
    const p = weakPick(pool), two = [p.a, p.b];
    const w = Array.from({ length: Math.max(2, size) }, () => pick(two));
    if (w.every((c) => c === w[0])) w[rnd(w.length)] = two.find((c) => c !== w[0]); // both in every group
    out.push(w.join(""));
  }
  return out.join(" ");
}
const pairBtn = (p) => `<button data-pair="${escapeHtml(p.a + " " + p.b)}" aria-label="${escapeHtml(p.txt)}, ${p.n} times"><b>${escapeHtml(p.a)} · ${escapeHtml(p.b)}</b><small>${escapeHtml(p.txt)} · ${p.n}×</small></button>`;
function renderMix() {
  const ps = mixPairs();
  $("#mixList").innerHTML = ps.length ? ps.map(pairBtn).join("")
    : `<p class="hint">No mix-ups yet. When you type one character for another in Copy, Reflex or Call Sprint, the pair shows up here.</p>`;
  $("#mixDrill").classList.toggle("hidden", !ps.length);
}
// tap a pair: hear the two side by side, twice
$("#mixList").addEventListener("click", (e) => { const b = e.target.closest("[data-pair]"); if (b) Sound.play(`${b.dataset.pair}  ${b.dataset.pair}`); });

/* ---------- my station (v1.23) ---------- */
// Your callsign, name and QTH, typed once. Your call turns up in Copy (Callsigns), Call Sprint
// and the key, and every QSO is a station calling you.
const cleanCall = (t) => String(t || "").toUpperCase().replace(/[^A-Z0-9/]/g, "").slice(0, 12);
const cleanWords = (t, n) => String(t || "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim().slice(0, n).trim();
function myStation() {
  const call = cleanCall(S.me.call);
  if (!/[A-Z]/.test(call) || !/\d/.test(call) || call.length < 3) return null;
  return { call, name: cleanWords(S.me.name, 12), qth: cleanWords(S.me.qth, 20) };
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
// hold: a new Koch letter just unlocked, which is enough of a step for one copy
function stepSpeed(pct, hold = false) {
  const s = S.set, st = S.stats;
  st.speedLog = [...(st.speedLog || []), [Date.now(), effWpm(), s.wpm, pct]].slice(-80);
  if (!s.goal || !s.autoStep || effWpm() >= s.goal || hold) return;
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
