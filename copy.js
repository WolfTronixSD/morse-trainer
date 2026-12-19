// Dit Dah Dojo: the Copy tab. Shared state and helpers are in app.js.
"use strict";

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
