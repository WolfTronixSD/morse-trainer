// Dit Dah Dojo: the Games tab: Reflex, Call Sprint, the key, paddles and the mic decoder.
"use strict";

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
  noteChar(RX.cur, b.dataset.c === RX.cur); noteMix(RX.cur, b.dataset.c);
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
const SP = { on: false, n: 0, pts: 0, wpm: 20, call: "", repeated: false, total: 25, meAt: [] };
function spHud() { $("#spN").textContent = `${SP.n}/${SP.total}`; $("#spPts").textContent = SP.pts; $("#spWpm").textContent = SP.wpm; $("#spBest").textContent = S.stats.spBest; }
// Callsigns, or random 3 to 5 character groups from A–Z, 0–9 or both mixed
function spTarget() {
  const set = S.games.spSet;
  if (set === "calls") return SP.meAt.includes(SP.n + 1) ? myStation().call : callsign(); // v1.23: twice a sprint, it's you
  const n = 3 + rnd(3), pool = set === "weak" ? weakPool() : null;
  let t = ""; for (let i = 0; i < n; i++) t += pool ? weakPick(pool) : pick(SETS[set]);
  return t;
}
function spSetUi() {
  $$("#spSet button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.games.spSet));
  $("#spInput").placeholder = S.games.spSet === "calls" ? "Callsign" : "What you heard";
}
// the 📡 Band rows on Copy, QSO and Call Sprint share one set of toggles
for (const id in BAND_ROWS) seg(id, (v) => {
  S.games.band[v] = !S.games.band[v]; save(); bandUi();
  bandChanged.forEach((fn) => fn());
  const n = bandOn(BAND_ROWS[id]).length; // Pileup only counts in the sprint
  toast(S.games.band[v] ? { noise: "🌫️ Band noise on", qrm: "📻 QRM on: other stations nearby", qsb: "🌊 Deep fading on", pile: "👥 Pileup on: copy the steady one on your tone" }[v] : "📡 " + (n ? `${n} band effect${n > 1 ? "s" : ""} left on` : "Clean band"), 1600);
});
function spPlay() { Sound.play(SP.call, { wpm: SP.wpm, fw: SP.wpm, band: bandOpts("sprint"), onTone: (on) => $("#spLed").classList.toggle("on", on) }); }
function spNext() {
  SP.waiting = false;
  if (!SP.on) return;
  if (SP.n >= SP.total) return spEnd();
  SP.call = spTarget(); SP.repeated = false; SP.n++;
  $("#spInput").value = ""; $("#spInput").focus();
  spHud(); spPlay();
}
function spStop(msg = "Sprint stopped. Tap Start to try again.") { SP.on = false; $("#spGo").textContent = "🏁 Start"; $("#spMsg").textContent = msg; }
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
  if (ok) { p = Math.round(SP.call.length * SP.wpm * (SP.repeated ? 0.5 : 1) * bandBonus("sprint")); SP.pts += p; SP.wpm = Math.min(60, SP.wpm + 2); fx("good"); }
  else { SP.wpm = Math.max(8, SP.wpm - 2); fx("bad"); }
  $("#spLog").insertAdjacentHTML("afterbegin", `<div class="${ok ? "ok" : "bad"}"><span>${ok ? "✅" : "❌"} ${SP.call}</span><span>${ok ? "" : escapeHtml(got) + " · "}${ok ? "+" + p : "0"}</span></div>`);
  $("#spMsg").textContent = ok ? pick(["🎯 Logged!", "📝 In the log!", "⚡ Next!", "🔥 You're a pileup machine"]) : `😬 It was ${SP.call}`;
  setTimeout(spNext, ok ? 350 : 900);
}
$("#spGo").addEventListener("click", () => {
  if (SP.on) return spSubmit();
  Sound.prime();
  Object.assign(SP, { on: true, n: 0, pts: 0, wpm: S.set.wpm, meAt: myStation() ? [3 + rnd(10), 14 + rnd(11)] : [] });
  $("#spLog").innerHTML = ""; $("#spGo").textContent = "✅ Submit"; $("#spMsg").textContent = "Go go go! Type the call and hit Submit.";
  spNext();
});
$("#spInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); spSubmit(); } });
$("#spRepeat").addEventListener("click", () => { if (SP.on) { SP.repeated = true; spPlay(); } });
seg("#spSet", (v) => {
  S.games.spSet = v; save(); spSetUi();
  if (SP.on) { spStop("Set changed. Tap Start!"); Sound.stop(); }
});
seg("#gameMode", (v) => {
  $$("#gameMode button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  $("#reflexGame").classList.toggle("hidden", v !== "reflex"); $("#sprintGame").classList.toggle("hidden", v !== "sprint");
  $("#keyGame").classList.toggle("hidden", v !== "key"); $("#gamesHelp").classList.toggle("hidden", v === "key" || v === "words");
  $("#wordGame").classList.toggle("hidden", v !== "words");
  rxStop();
  if (SP.on) spStop();
  if (WD.on) wdStop();
  Sound.stop();
  if (v !== "key") keyReset();
});

/* ---------- GAMES: Common words at speed (v1.23) ---------- */
// The 100 words heard most on the air (TOP_WORDS in lingo.js), ten lessons of ten. Each word
// plays at speed as one sound; tap it among four. 18 of 20 right opens the next lesson.
const WD = { on: false, n: 0, right: 0, total: 20, cur: "", locked: true, round: 0, t: 0 };
const wdLesson = () => Math.max(1, Math.min(10, S.games.wordLesson | 0 || 1));
const wdPool = () => TOP_WORDS.slice(0, wdLesson() * 10);
const wdKnown = () => TOP_WORDS.filter((w) => { const r = S.stats.words[w]; return r && r[0] >= 3 && r[1] < 0.2; }).length;
function noteWord(w, ok) { // same running miss rate as the weak letters
  const r = S.stats.words[w] || [0, 0], a = Math.max(0.2, 1 / (r[0] + 1));
  S.stats.words[w] = [Math.min(999, r[0] + 1), Math.round((r[1] + ((ok ? 0 : 1) - r[1]) * a) * 1000) / 1000];
}
function wdHud() {
  $("#wdN").textContent = `${WD.n}/${WD.total}`; $("#wdRight").textContent = WD.right;
  $("#wdWpm").textContent = S.games.wordWpm; $("#wdKnown").textContent = `${wdKnown()}/100`;
}
function wdUi() {
  const l = wdLesson();
  $("#wdLesson").textContent = l; $("#wdLessonPick").value = l;
  $("#wdLessonWords").textContent = TOP_WORDS.slice((l - 1) * 10, l * 10).join(" ");
  $$("#wdSpeed button").forEach((b) => b.classList.toggle("on", +b.dataset.v === S.games.wordWpm));
  wdHud();
}
function wdMsg(t, cls = "") { const m = $("#wdMsg"); m.textContent = t; m.className = "rx-msg " + cls; }
const wdPlay = (w, opts = {}) => Sound.play(w, { wpm: S.games.wordWpm, fw: S.games.wordWpm, onTone: (on) => $("#wdLed").classList.toggle("on", on), ...opts });
// the word you hear, weighted toward this lesson's new words and the ones you miss
function wdPick() {
  const pool = wdPool(), fresh = pool.slice(-10);
  const wt = pool.map((w) => { const r = S.stats.words[w]; return [w, (fresh.includes(w) ? 2 : 1) + (r ? r[1] * 4 : 1)]; });
  let w; do w = weakPick(wt); while (w === WD.cur && pool.length > 1);
  return w;
}
// three other choices, words that look alike first (same length, then same first letter)
function wdChoices(w) {
  const others = shuffle(wdPool().filter((x) => x !== w));
  const like = (x) => (x.length === w.length ? 2 : 0) + (x[0] === w[0] ? 1 : 0) + Math.random() * 1.5;
  return shuffle([w, ...others.sort((x, y) => like(y) - like(x)).slice(0, 3)]);
}
function wdNext() {
  if (!WD.on) return;
  if (WD.n >= WD.total) return wdEnd();
  WD.cur = wdPick(); WD.n++; WD.locked = false; WD.t = performance.now();
  $("#wdPad").innerHTML = wdChoices(WD.cur).map((x) => `<button data-w="${escapeHtml(x)}">${escapeHtml(x)}</button>`).join("");
  $("#wdMeaning").textContent = "";
  wdMsg("👂 Listen for the whole word…"); wdHud();
  wdPlay(WD.cur);
}
function wdStart() {
  Sound.prime();
  Object.assign(WD, { on: true, n: 0, right: 0, cur: "", round: WD.round + 1 });
  $("#wdStart").textContent = "⏹ Stop"; wdNext();
}
function wdStop(msg) {
  WD.on = false; WD.locked = true; Sound.stop();
  $("#wdStart").textContent = "🗣️ Start";
  if (msg) wdMsg(msg);
}
function wdEnd() {
  const pct = Math.round((WD.right / WD.total) * 100), xp = Math.round(WD.right * (S.games.wordWpm / 5));
  S.stats.wordRounds = (S.stats.wordRounds || 0) + 1;
  let msg = `🏁 ${WD.right}/${WD.total} right. +${xp} XP`;
  if (pct >= 90 && wdLesson() < 10) {
    S.games.wordLesson = wdLesson() + 1;
    msg += ` · 🎓 Lesson ${S.games.wordLesson} unlocked: ${TOP_WORDS.slice((S.games.wordLesson - 1) * 10, S.games.wordLesson * 10).join(" ")}`;
    Confetti(120, "🗣️"); fx("level");
  } else if (pct >= 90) { msg += " · 🏆 All 100 words!"; Confetti(120, "🗣️"); }
  else msg += ` · ${Math.ceil(WD.total * 0.9)} right opens the next lesson`;
  wdStop(msg); wdUi();
  addXp(xp);
}
$("#wdStart").addEventListener("click", () => (WD.on ? wdStop("Stopped. Tap Start for a fresh round.") : wdStart()));
$("#wdPad").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-w]"); if (!b) return;
  if (!WD.on) { wdPlay(b.dataset.w); return; }
  if (WD.locked) return;
  WD.locked = true;
  const ok = b.dataset.w === WD.cur, w = WD.cur, round = WD.round;
  noteWord(w, ok);
  $("#wdMeaning").textContent = WORD_MEANING[w] ? `${w} = ${WORD_MEANING[w]}` : "";
  if (ok) {
    WD.right++; b.classList.add("right"); fx("good");
    wdMsg(performance.now() - WD.t < 1500 ? pick(["⚡ Heard it as a word!", "🚀 Instant!", "😎 Like a pro"]) : pick(["✅ Yep!", "👍 Got it", "🎯 Right"]), "good");
    setTimeout(() => WD.round === round && wdNext(), 700);
  } else {
    b.classList.add("wrong"); fx("bad");
    const rb = $(`#wdPad [data-w="${CSS.escape(w)}"]`); rb && rb.classList.add("hint");
    wdMsg(`❌ That was ${w}. Hear it again…`, "bad");
    let gone = false;
    const go = () => { if (!gone) { gone = true; setTimeout(() => WD.on && WD.round === round && WD.cur === w && wdNext(), 600); } };
    setTimeout(() => { if (WD.on && WD.round === round) wdPlay(w, { onEnd: go, onCancel: go }); }, 700);
  }
  wdHud(); save();
});
seg("#wdSpeed", (v) => { S.games.wordWpm = +v; save(); wdUi(); if (WD.on) wdStop("Speed changed. Tap Start!"); });
$("#wdLessonPick").addEventListener("input", (e) => { S.games.wordLesson = +e.target.value; save(); wdUi(); if (WD.on) wdStop("Lesson changed. Tap Start!"); });

/* ---------- KEY tab ---------- */
const K = { type: "straight", elems: "", text: "", ditMs: 60, gapT: null, wordT: null, target: "", lastDown: 0, lastUp: 0, fist: { dit: [], dah: [], egap: [], cgap: [] } };
const keyDitMs = () => 1200 / S.set.wpm;
function keyRender() {
  $("#keyElems").textContent = K.elems.replace(/\./g, "·").replace(/-/g, "–") || " ";
  $("#keyText").textContent = K.text || "…";
  $("#keyWpm").textContent = `Your speed: ~${Math.round(1200 / K.ditMs)} WPM`;
}
function keyNewTarget() {
  const me = myStation();
  K.target = Math.random() < 0.3 ? (me && Math.random() < 0.5 ? me.call : callsign()) : pick(WORDS.filter((w) => w.length <= 5));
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
// ✋ your fist: how long your dahs and gaps are, in dits, from the last 30 of each (straight key only)
const fistMedian = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
function fistNote(kind, ms) { const l = K.fist[kind]; l.push(ms); if (l.length > 30) l.shift(); }
function fistRender() {
  const f = K.fist, el = $("#keyFist");
  if (K.type !== "straight") { el.textContent = ""; return; }
  if (f.dit.length < 3 || f.dah.length < 2) { el.textContent = "✋ Send a few letters and the wolf rates your fist"; return; }
  const dit = fistMedian(f.dit), r = fistMedian(f.dah) / dit, eg = f.egap.length ? fistMedian(f.egap) / dit : 1, cg = f.cgap.length >= 2 ? fistMedian(f.cgap) / dit : 0;
  const tip = r < 2.5 ? "Hold your dahs a little longer" : r > 3.6 ? "Your dahs are long: shorten them a touch"
    : eg > 1.6 ? "Close up the gaps inside each letter" : cg && cg < 2.4 ? "Leave more room between letters so they don't run together"
    : cg > 4.5 ? "Letters are far apart: tighten the spacing" : "👌 Nice even fist";
  el.innerHTML = `✋ Dahs <b>${r.toFixed(1)}×</b> a dit <small>(aim 3)</small> · gaps in letters <b>${eg.toFixed(1)}</b> <small>(1)</small>${cg ? ` · between letters <b>${cg.toFixed(1)}</b> <small>(3)</small>` : ""}<br>${tip}`;
}
function keyAddElem(e) { K.elems += e; if (K.elems.length > 8) K.elems = K.elems.slice(-8); keyRender(); }

// straight key: classify by duration, adapt to the operator's speed
const sk = $("#skBtn");
const skDown = (e) => {
  e.preventDefault(); if (K.down) return;
  K.down = true; K.lastDown = performance.now(); sk.classList.add("down"); buzz();
  const gap = K.lastDown - K.lastUp; // the gap before this element: inside a letter, or between letters
  if (K.lastUp && gap < 2.5 * K.ditMs) fistNote("egap", gap); else if (K.lastUp && gap < 5 * K.ditMs) fistNote("cgap", gap);
  clearTimeout(K.gapT); clearTimeout(K.wordT); Sound.keyDown();
};
const skUp = (e) => {
  e && e.preventDefault(); if (!K.down) return;
  K.down = false; sk.classList.remove("down"); Sound.keyUp();
  const d = performance.now() - K.lastDown; K.lastUp = performance.now();
  if (d < 2 * K.ditMs) { keyAddElem("."); K.ditMs = K.ditMs * 0.8 + d * 0.2; fistNote("dit", d); } else { keyAddElem("-"); K.ditMs = K.ditMs * 0.8 + (d / 3) * 0.2; fistNote("dah", d); }
  fistRender();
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
  fistRender();
  if (v !== "mic" && (MicDecoder.on || micBusy)) micStop();
});
// leaving the key (another game, another tab, the app in the background): nothing stays pressed or listening
function keyReset() {
  Sound.keyUp(); if (MicDecoder.on || micBusy) micStop();
  K.down = false; P.dit = P.dah = false; sk.classList.remove("down"); $$(".paddle").forEach((b) => b.classList.remove("down"));
}
$("#keyClear").addEventListener("click", () => { K.text = ""; K.elems = ""; K.lastUp = 0; K.fist = { dit: [], dah: [], egap: [], cgap: [] }; keyRender(); fistRender(); });
$("#keyNewTarget").addEventListener("click", () => { fx("tick"); keyNewTarget(); });
$("#keyHear").addEventListener("click", () => Sound.play(K.target));
fistRender();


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
