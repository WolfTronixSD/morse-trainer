// Dit Dah Dojo: the Copy tab. Shared state and helpers are in app.js.
"use strict";

/* ---------- COPY tab ---------- */
let copyText = "", copyScored = "", copyWarm = false;
function newCopyText() {
  const c = S.copy;
  copyWarm = false;
  if (c.mode === "groups") {
    if (c.chars === "weak") copyText = weakText(c.size, c.count);
    else if (c.chars === "mix") copyText = mixText(c.size, c.count) || weakText(c.size, c.count);
    else copyText = groups(c.chars === "koch" ? kochSet(c.koch) : SETS[c.chars], c.size, c.count);
  } else if (c.mode === "words") copyText = Array.from({ length: c.count }, () => pick(WORDS)).join(" ");
  else if (c.mode === "calls") {
    const calls = Array.from({ length: Math.max(3, Math.round(c.count / 2)) }, callsign), me = myStation();
    if (me) calls[rnd(calls.length)] = me.call; // v1.23: your own call is in every set, somewhere
    copyText = calls.join(" ");
  }
  else copyText = ($("#customText").value || "CQ").toUpperCase().trim();
  showCopyText();
}
function showCopyText() {
  copyPlayer.out.innerHTML = spanify(copyText);
  copyPlayer.out.classList.add("blurred");
  $("#copyResult").innerHTML = "";
  $("#copyInput").value = "";
  headReset();
}

/* ---------- two-minute daily warm-up (v1.23) ---------- */
// One tap: two groups of your weak letters, a group of your mix-ups if you have any, a few
// common words and one callsign. Write it down and check it like any copy. Once a day it pays a bonus.
const WARM_XP = 20;
function warmText() {
  const c = S.copy, base = c.chars === "koch" ? kochSet(c.koch) : SETS.letters;
  const parts = [weakReady() ? weakText(5, 2) : groups(base, 5, 2)];
  const mx = mixText(5, 1); if (mx) parts.push(mx);
  parts.push(shuffle(TOP_WORDS.slice(0, Math.max(3, S.games.wordLesson || 1) * 10)).slice(0, 4).join(" "));
  parts.push(callsign());
  return parts.join(" ");
}
function warmUi() {
  const done = S.stats.warmDay === today();
  $("#warmGo").innerHTML = done ? "☀️ Warm-up done today ✅ <small>tap for another</small>" : `☀️ Two-minute warm-up <small>+${WARM_XP} XP once a day</small>`;
  $("#warmGo").classList.toggle("done", done);
}
function warmStart() {
  copyPlayer.stop(); Sound.stop();
  copyText = warmText(); copyWarm = true; copyScored = "";
  showCopyText();
  fx("tick");
  toast("☀️ Warm-up: weak letters, a few words and a callsign. Write it down, then ✅ Check.", 3200);
  $("#copyPlayer").scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
  if (S.copy.how === "head") headPlay(); else copyPlayer.play();
}
$("#warmGo").addEventListener("click", warmStart);
const copyPlayer = makePlayer($("#copyPlayer"), {
  getText: () => { if (copyWarm) return copyText; if (S.copy.mode === "custom") { const t = ($("#customText").value || "CQ").toUpperCase().trim(); if (t !== copyText) newCopyText(); } return copyText; },
  render: (out, text) => { out.innerHTML = spanify(text); },
  prefix: () => (S.set.vvv ? "VVV <BT> " : ""),
  band: () => bandOpts("copy"),
});
bandChanged.push(() => { if (copyPlayer.isPlaying()) { copyPlayer.stop(); copyPlayer.play(); } });
$("#copyPlayer").addEventListener("click", (e) => {
  const a = e.target.closest("[data-act]")?.dataset.act;
  if (a === "new") { copyPlayer.stop(); newCopyText(); fx("tick"); if (S.copy.how === "head") headPlay(); else copyPlayer.play(); }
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
  const wk = c.mode === "groups" && c.chars === "weak", mx = c.mode === "groups" && c.chars === "mix";
  $("#weakInfo").classList.toggle("hidden", !wk && !mx);
  if (mx) { const ps = mixPairs(4); $("#weakInfo").textContent = ps.length ? `🔀 Side by side: ${ps.map((p) => `${p.a} and ${p.b}`).join(", ")}` : "🔀 No mix-ups yet. When you type one character for another, the pair lands here. Until then you get your weak ones."; }
  if (wk) $("#weakInfo").textContent = weakReady() ? `🎯 Mostly ${weakList(6).map(([ch]) => ch).join(" ")} with a few others mixed in` : "🎯 Not enough to go on yet: copy a few groups first. Until then you get a mix of everything you've heard.";
  $("#groupSize").parentElement.classList.toggle("hidden", c.mode !== "groups");
  $("#customOpts").classList.toggle("hidden", c.mode !== "custom");
  $("#kochLesson").value = c.koch; $("#kochVal").textContent = c.koch;
  $("#kochRunTxt").textContent = c.koch >= KOCH.length ? "all learned 🎓" : `${Math.min(KOCH_NEED - 1, S.ui.kochRun || 0)} / ${KOCH_NEED} toward the next letter`;
  const head = c.how === "head";
  $$("#copyHow button").forEach((b) => b.classList.toggle("on", b.dataset.v === (head ? "head" : "write")));
  $("#tab-copy").classList.toggle("head-mode", head);
  $("#headCard").classList.toggle("hidden", !head); $("#writeCard").classList.toggle("hidden", head);
  $("#kochChars").textContent = kochSet(c.koch).split("").join(" ");
  $("#groupSize").value = c.size; $("#gsVal").textContent = c.size;
  $("#groupCount").value = c.count; $("#gcVal").textContent = c.count;
  $("#customText").value = c.custom;
}
const seg = (id, fn) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (!b) return; fx("tick"); fn(b.dataset.v); });
seg("#copyMode", (v) => { S.copy.mode = v; save(); syncCopyUi(); copyPlayer.stop(); newCopyText(); });
seg("#charSet", (v) => { S.copy.chars = v; save(); syncCopyUi(); copyPlayer.stop(); newCopyText(); });
const slider = (id, fn) => $(id).addEventListener("input", (e) => { fn(+e.target.value); save(); syncCopyUi(); });
slider("#kochLesson", (v) => { S.copy.koch = v; S.ui.kochRun = 0; });
seg("#copyHow", (v) => { S.copy.how = v; save(); copyPlayer.stop(); Sound.stop(); syncCopyUi(); headReset(); });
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
  const eff = effWpm(); // v1.22: speed credit is the effective (Farnsworth) speed, like the speed goal
  const gainFull = right * (eff / 10) * (pct === 100 ? 1.5 : 1) * bandBonus("copy");
  let gain = firstTry ? gainFull : 0; // a re-check shows the score but doesn't pay again
  const warmBonus = firstTry && copyWarm && st.warmDay !== today();
  if (warmBonus) { gain += WARM_XP; st.warmDay = today(); st.warmups = (st.warmups || 0) + 1; warmUi(); }
  if (firstTry) {
  noteAlign(ops);
  st.sessions++; st.chars += right; if (pct === 100) st.perfect++;
  if (pct >= 90) st.maxWpm = Math.max(st.maxWpm, eff);
  stepSpeed(pct, !copyWarm && kochProgress(pct, want.replace(/ /g, "").length)); // a warm-up isn't a Koch lesson
  st.history = [...st.history, pct].slice(-20);
  }
  $("#copyResult").innerHTML = `<div class="result">
    <div class="score-big">${pct}%</div>
    <div class="quip">${pick(QUIPS[band])}</div>
    <div class="diff">${diff}</div>
    <div class="xp-gain">${firstTry ? `+${Math.round(gain)} XP${warmBonus ? ` · ☀️ warm-up bonus ${WARM_XP}` : ""}` : "Re-check: no extra XP"}</div></div>`;
  copyPlayer.out.classList.remove("blurred");
  if (pct >= 90) { fx("good"); Confetti(pct === 100 ? 160 : 70, pct === 100 ? "💯" : "✨"); } else fx(pct >= 50 ? "tick" : "bad");
  addXp(gain);
}
$("#copyCheck").addEventListener("click", scoreCopy);

// Koch: 90%+ on KOCH_NEED characters in a row (one long check or several short ones) unlocks the
// next letter, so a single lucky check of three characters no longer does. True when one unlocked.
const KOCH_NEED = 50;
function kochProgress(pct, n) {
  if (!(S.copy.mode === "groups" && S.copy.chars === "koch" && S.copy.koch < KOCH.length)) return false;
  if (pct < 90) {
    if (S.ui.kochRun) setTimeout(() => toast("🎓 Under 90%: the count toward the next letter starts again", 2600), 1200);
    S.ui.kochRun = 0; syncCopyUi(); return false;
  }
  S.ui.kochRun = (S.ui.kochRun || 0) + n;
  if (S.ui.kochRun < KOCH_NEED) {
    setTimeout(() => toast(`🎓 90%+! ${S.ui.kochRun} of ${KOCH_NEED} characters toward the next letter`, 2600), 1200);
    syncCopyUi(); return false;
  }
  S.ui.kochRun = 0; S.copy.koch++; syncCopyUi();
  setTimeout(() => toast(`🎓 Koch lesson ${S.copy.koch} unlocked: new char "${KOCH[S.copy.koch - 1]}"`, 3200), 1200);
  return true;
}

/* ---------- head copy ---------- */
// One word, call or group at a time, no writing: listen, decode it in your head, then say if you got it.
const H = { items: [], i: 0, got: 0, gotChars: 0, judging: false, paid: "" };
const headLed = (on) => $("#copyPlayer .led").classList.toggle("on", on);
function headReset() {
  Object.assign(H, { items: copyText.split(/\s+/).filter(Boolean), i: 0, got: 0, gotChars: 0, judging: false });
  $("#headLog").innerHTML = ""; $("#headResult").innerHTML = "";
  $("#headItem").textContent = "🧠 Listen, don't write";
  $("#headPlay").textContent = "▶ Play the first one"; $("#headPlay").classList.remove("hidden");
  $("#headJudge").classList.add("hidden");
  headHud();
}
function headHud() { $("#headN").textContent = `${Math.min(H.i + 1, H.items.length)} / ${H.items.length}`; $("#headScore").textContent = `✅ ${H.got}`; }
function headPlay() {
  if (H.i >= H.items.length) { headReset(); }
  Sound.prime();
  H.judging = true;
  $("#headPlay").classList.add("hidden"); $("#headJudge").classList.remove("hidden");
  $("#headItem").textContent = "👂 …";
  Sound.play(H.items[H.i], { band: bandOpts("copy"), onTone: headLed, onEnd: () => { if (H.judging) $("#headItem").textContent = "Got it?"; } });
  headHud();
}
function headJudge(ok) {
  if (!H.judging) return;
  H.judging = false; Sound.stop();
  const item = H.items[H.i];
  if (ok) { H.got++; H.gotChars += item.replace(/[<>]/g, "").length; fx("good"); } else fx("bad");
  $("#headItem").textContent = item;
  $("#headLog").insertAdjacentHTML("afterbegin", `<div class="${ok ? "ok" : "bad"}"><span>${ok ? "✅" : "❌"} ${escapeHtml(item)}</span><span>${H.i + 1}</span></div>`);
  H.i++; headHud();
  $("#headJudge").classList.add("hidden");
  if (H.i < H.items.length) setTimeout(() => { if (!H.judging && S.copy.how === "head" && $("#tab-copy").classList.contains("active") && H.items[H.i - 1] === item) headPlay(); }, 900);
  else headDone();
}
function headDone() {
  const n = H.items.length, pct = Math.round((H.got / n) * 100), first = H.paid !== copyText;
  H.paid = copyText;
  let xp = first ? H.gotChars * (effWpm() / 10) * bandBonus("copy") : 0;
  if (first) { S.stats.heads = (S.stats.heads || 0) + 1; S.stats.chars += H.gotChars; }
  if (first && copyWarm && S.stats.warmDay !== today()) { xp += WARM_XP; S.stats.warmDay = today(); S.stats.warmups = (S.stats.warmups || 0) + 1; warmUi(); }
  const band = pct === 100 ? 100 : pct >= 90 ? 90 : pct >= 70 ? 70 : pct >= 40 ? 40 : 0;
  $("#headResult").innerHTML = `<div class="result"><div class="score-big">${H.got}/${n}</div><div class="quip">${pick(QUIPS[band])}</div><div class="xp-gain">${first ? `+${Math.round(xp)} XP` : "Again: no extra XP"}</div></div>`;
  $("#headPlay").textContent = "🎲 New set"; $("#headPlay").classList.remove("hidden");
  if (pct >= 90) Confetti(pct === 100 ? 140 : 60, "🧠");
  addXp(xp);
}
$("#headPlay").addEventListener("click", () => { if (H.i >= H.items.length && H.items.length) { newCopyText(); } headPlay(); });
$("#headGot").addEventListener("click", () => headJudge(true));
$("#headMiss").addEventListener("click", () => headJudge(false));
$("#headAgain").addEventListener("click", () => {
  const i = H.judging ? H.i : H.i - 1; if (i < 0 || i >= H.items.length) return;
  Sound.play(H.items[i], { band: bandOpts("copy"), onTone: headLed });
});
