// Dit Dah Dojo: the Me tab (progress, chart and guide, backup), settings, tabs and start-up. Loads last.
"use strict";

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
  $("#stats").innerHTML = [["⭐", S.xp, "Total XP"], ["🔥", S.streak, "Day streak"], ["📅", S.set.daily ? `${todayMin()}/${S.set.daily}` : todayMin(), "Minutes today"], ["🎧", st.sessions, "Copies"], ["🔤", st.chars, "Chars copied"], ["🎯", avg + "%", "Avg accuracy"],
    ["🚀", st.maxWpm || "—", "Top WPM 90%+"], ["📻", st.qsos, "QSO quizzes"], ["🎙️", st.turns || 0, "QSOs you ran"], ["🧠", st.heads || 0, "Head copies"], ["⚡", st.rxBest, "Reflex streak"], ["🏁", st.spBest, "Sprint record"]]
    .map(([i, v, n]) => `<div><b>${i} ${v}</b><small>${n}</small></div>`).join("");
  renderWeak(); renderMix(); renderGoal(); renderBackup(); stationUi();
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
  const done = () => { S.ui.lastBackup = Date.now(); save(); renderBackup(); }; // v1.21.0: only once the file is on its way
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
$("#mixDrill").addEventListener("click", () => {
  Object.assign(S.copy, { mode: "groups", chars: "mix" }); save(); syncCopyUi(); newCopyText();
  $('.tabs button[data-tab="copy"]').click();
});
/* ---------- my station (v1.23) ---------- */
function stationUi() {
  for (const k of ["call", "name", "qth"]) { const el = $("#me_" + k); if (document.activeElement !== el) el.value = S.me[k] || ""; }
  const me = myStation();
  $("#stationSum").textContent = me ? `📻 You're ${me.call}${me.name ? `, ${me.name}` : ""}${me.qth ? ` in ${me.qth}` : ""}. Your call turns up in Copy (Callsigns), Call Sprint and the key, and QSOs call you.`
    : S.me.call ? "🤔 That doesn't look like a callsign yet (letters and a number, like W6ABC)." : "Add your callsign and the app starts calling you.";
}
for (const k of ["call", "name", "qth"]) {
  const el = $("#me_" + k);
  el.addEventListener("input", () => { S.me[k] = k === "call" ? cleanCall(el.value) : cleanWords(el.value, k === "name" ? 12 : 20); save(); stationUi(); });
  el.addEventListener("change", () => { el.value = S.me[k]; newQso(); if (S.copy.mode === "calls") newCopyText(); keyNewTarget(); });
}
$("#stationHear").addEventListener("click", () => { const me = myStation(); if (me) Sound.play(`${me.call} ${me.call}`); else toast("📻 Type your callsign first"); });
$("#weakDrill").addEventListener("click", () => {
  Object.assign(S.copy, { mode: "groups", chars: "weak" }); save(); syncCopyUi(); newCopyText();
  $('.tabs button[data-tab="copy"]').click();
});
$("#settingsHere").innerHTML = `<button class="big" id="openSettings">🎛️ Speed, tone, noise &amp; theme</button>`;
$("#openSettings").addEventListener("click", () => openSheet());
$("#resetAll").addEventListener("click", () => {
  if (!confirm("Reset all XP, stats and badges? Your settings stay.")) return;
  const keep = { set: S.set, sleep: S.sleep, ui: S.ui, games: S.games, me: S.me }; // game sets, band toggles and your station are settings too
  S = { ...JSON.parse(JSON.stringify(DEFAULTS)), ...keep }; S.stats.sleepMin = 0; save(); renderHeader(); renderMe(); syncCopyUi(); toast("🧹 Fresh start. Every legend was a lid once!");
});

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
  for (const [id, v] of [["wpm", s.wpm], ["fw", s.fw], ["tone", s.tone], ["vol", s.vol]]) { $("#" + id).value = v; $(`#${id}Val`).textContent = v; }
  for (const id of ["sfx", "speak", "vvv", "haptic", "autoStep"]) $("#" + id).checked = s[id];
  $("#goal").value = s.goal || 4; $("#goalVal").textContent = s.goal ? `${s.goal} WPM` : "off";
  $("#goal").setAttribute("aria-valuetext", s.goal ? `${s.goal} WPM` : "off"); // VoiceOver: "off", not "4"
  $$("#themes button").forEach((b) => b.classList.toggle("on", b.dataset.v === s.theme));
  $$("#dailyGoal button").forEach((b) => b.classList.toggle("on", +b.dataset.v === s.daily));
  document.body.dataset.theme = s.theme;
  $('meta[name="theme-color"]').content = { neon: "#0b0820", tube: "#140904", ocean: "#021022", candy: "#2a0630" }[s.theme] || "#0b0820";
  Object.assign(Sound.opts, { wpm: s.wpm, fw: Math.min(s.fw, s.wpm), tone: s.tone, vol: s.vol / 100 });
  if (Sound.master) Sound.master.gain.value = s.vol / 100;
  renderHeader();
}
for (const id of ["wpm", "fw", "tone", "vol"]) {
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
for (const id of ["sfx", "speak", "vvv", "haptic"]) $("#" + id).addEventListener("change", (e) => { S.set[id] = e.target.checked; save(); syncSettings(); if (id === "speak" && e.target.checked) { S.set.speak = true; speak("Robot announcer online. Seventy three!"); } if (id === "haptic" && e.target.checked) buzz(2); });
seg("#dailyGoal", (v) => { S.set.daily = +v; save(); syncSettings(); });
$("#streak").addEventListener("click", () => {
  const g = S.set.daily, m = todayMin();
  toast(`${g ? (m >= g ? `📅 Daily goal done: ${m} min today` : `📅 ${m} of ${g} min today`) : `📅 ${m} min today`} · 🔥 ${S.streak} day streak · 🧊 freeze ${freezeReady() ? "ready" : "used this week"}`, 3600);
});
seg("#themes", (v) => { S.set.theme = v; save(); syncSettings(); Confetti(40); });

/* ---------- tabs, install hint, share ---------- */
$(".tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-tab]"); if (!b) return;
  $$(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
  $$(".tab").forEach((t) => t.classList.toggle("active", t.id === "tab-" + b.dataset.tab));
  copyPlayer.stop(); qsoPlayer.stop(); if (RX.on) rxStop("Paused. Tap Start for a fresh round.");
  if (SP.on) spStop();
  if (WD.on) wdStop("Stopped. Tap Start for a fresh round.");
  turnStop("Stopped. Tap ▶ Start for a fresh QSO.");
  Sound.stop(); fx("tick"); if (MicDecoder.on || micBusy) micStop();
  if (b.dataset.tab === "me" && meView === "progress") renderMe();
  if (b.dataset.tab === "copy") warmUi(); // a new day since the last look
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
  copyPlayer.stop(); qsoPlayer.stop(); keyReset(); turnStop("Stopped. Tap ▶ Start for a fresh QSO.");
  Sound.idleClose(); // no live audio context left behind (CarPlay)
});

/* ---------- go ---------- */
syncSettings(); syncCopyUi(); newCopyText(); newQso(); bandUi(); turnUi(); rxSetUi(); rxPad(); rxHud(); spSetUi(); spHud(); wdUi(); keyNewTarget(); renderChart("letters"); renderHeader(); warmUi(); stationUi();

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
  };
  document.addEventListener("click", () => setTimeout(pressed, 0));
  pressed();
})();
