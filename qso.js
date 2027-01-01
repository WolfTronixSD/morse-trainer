// Dit Dah Dojo: the QSO tab.
"use strict";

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
  qso = makeQso(qsoKind, myStation());
  renderQso(qsoPlayer.out);
  qsoPlayer.out.classList.add("blurred");
  $("#quizCard").classList.add("hidden");
  turnReset();
}
const qsoPlayer = makePlayer($("#qsoPlayer"), {
  getText: () => qso.lines.map((l) => l.text).join("  "),
  render: (out) => renderQso(out),
  band: () => bandOpts("qso"),
});
bandChanged.push(() => { if (qsoPlayer.isPlaying()) { qsoPlayer.stop(); qsoPlayer.play(); } });
$("#qsoPlayer").addEventListener("click", (e) => {
  const a = e.target.closest("[data-act]")?.dataset.act;
  if (a === "new") { qsoPlayer.stop(); newQso(); fx("tick"); }
  if (a === "quiz") startQuiz();
});
seg("#qsoType", (v) => { turnStop(); qsoKind = v; $$("#qsoType button").forEach((b) => b.classList.toggle("on", b.dataset.v === v)); qsoPlayer.stop(); newQso(); });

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
      const xp = Math.round(right * effWpm() * bandBonus("qso")); // v1.22: effective speed, band effects add 25% each
      box.insertAdjacentHTML("beforeend", `<div class="result"><div class="score-big">${right}/${qs.length}</div><div class="quip">${msg}</div><div class="xp-gain">${paid ? "Retake: no extra XP" : `+${xp} XP`}</div></div>`);
      if (!paid) addXp(xp);
    }
  };
}

/* ---------- your turn: play the second station ---------- */
// The app sends the calling station's overs; you type yours. Each reply is checked for the parts a
// real op would send, and at the end you log the contact from what you copied.
const T = { on: false, i: 0, found: 0, need: 0, step: 0, waiting: false, last: "", paid: null };
const norm = (t) => " " + t.toUpperCase().replace(/<[A-Z]+>/g, " ").replace(/[^A-Z0-9/ ]/g, " ").replace(/\s+/g, " ").trim() + " ";
const has = (word) => (t) => norm(t).includes(" " + word.toUpperCase() + " ");
const RPT = /\s(5NN|[1-5][1-9][1-9N])\s/;
const report = (t) => RPT.test(norm(t));
// what each of your overs needs, by kind and the number of your over; the last entry is the log
function turnNeeds(f) {
  const a = f.a, b = f.b;
  if (f.kind === "contest") return [
    [["your call", has(b.call)]],
    [["a report", report], [`your serial ${f.nrB}`, has(f.nrB)]],
    [["their call", has(a.call)], ["their serial", has(f.nrA)]],
  ];
  if (f.kind === "short") return [
    [["their call", has(a.call)], ["your call", has(b.call)]],
    [["their name", has(a.name)], ["a report", report], ["your name", has(b.name)], ["your QTH", has(b.qth)]],
    [["their call", has(a.call)], ["their QTH", has(a.qth)]],
  ];
  return [
    [["their call", has(a.call)], ["your call", has(b.call)]],
    [["their call", has(a.call)], ["their name", has(a.name)], ["a report", report], ["your name", has(b.name)], ["your QTH", has(b.qth)]],
    [["their name", has(a.name)], ["73", has("73")]],
    [["their call", has(a.call)], ["their QTH", has(a.qth)], ["their rig", has(a.rig)]],
  ];
}
const turnMode = () => S.ui.qsoRole === "turn";
function turnUi() {
  const on = turnMode();
  $$("#qsoRole button").forEach((b) => b.classList.toggle("on", b.dataset.v === (on ? "turn" : "listen")));
  $("#tab-qso").classList.toggle("turn-mode", on);
  $("#turnCard").classList.toggle("hidden", !on);
  if (on) $("#quizCard").classList.add("hidden");
}
function turnReset() {
  turnStop();
  Object.assign(T, { i: 0, found: 0, need: 0, step: 0, waiting: false, last: "" });
  const b = qso.facts.b;
  $("#turnMe").textContent = b.call;
  $("#turnInfo").innerHTML = qso.facts.kind === "contest"
    ? `Your serial number: <b>${qso.facts.nrB}</b>. Answer the CQ with your call, then send 5NN and your serial.`
    : `Name <b>${escapeHtml(b.name)}</b> · QTH <b>${escapeHtml(b.qth)}</b> · rig <b>${escapeHtml(b.rig)}</b> · ant <b>${escapeHtml(b.ant)}</b> · WX <b>${escapeHtml(b.wx)}</b>`;
  $("#turnLog").innerHTML = ""; $("#turnResult").innerHTML = "";
  $("#turnMsg").textContent = "Tap ▶ Start and listen for a CQ.";
  $("#turnInput").value = ""; $("#turnInput").disabled = true;
  $("#turnGo").textContent = "▶ Start";
}
function turnStop(msg) { if (!T.on) return; T.on = false; T.waiting = false; Sound.stop(); $("#turnInput").disabled = true; $("#turnGo").textContent = "▶ Start"; if (msg) $("#turnMsg").textContent = msg; }
const turnLed = (on) => $("#qsoPlayer .led").classList.toggle("on", on);
function turnLog(who, html, cls = "") { $("#turnLog").insertAdjacentHTML("beforeend", `<div class="${cls}"><b>${who}</b> ${html}</div>`); $("#turnLog").scrollTop = 1e6; }
// play their overs until it's your turn
function turnNext() {
  if (!T.on) return;
  const l = qso.lines[T.i];
  if (!l) return turnAsk(true); // the contact is over: log it
  if (l.who === qso.facts.b.call) return turnAsk(false);
  T.waiting = false; $("#turnInput").disabled = true; $("#turnGo").textContent = "⏳ Listening…";
  $("#turnMsg").textContent = `📻 ${l.who} is sending…`;
  T.last = l.text; T.i++;
  turnLog("📻", "<i>(their over)</i>", "them");
  Sound.play(l.text, { band: bandOpts("qso"), onTone: turnLed, onEnd: () => setTimeout(turnNext, 500) });
}
function turnAsk(log) {
  T.waiting = true; T.log = log;
  $("#turnInput").disabled = false; $("#turnInput").value = ""; $("#turnInput").focus();
  $("#turnGo").textContent = log ? "📝 Log it" : "📤 Send";
  $("#turnInput").placeholder = log ? (qso.facts.kind === "contest" ? "Their call and serial" : qso.facts.kind === "short" ? "Their call and QTH" : "Their call, QTH and rig") : "Your reply";
  $("#turnMsg").textContent = log ? "📝 Contact over. Log it: type what you copied." : "✍️ Your turn: answer them.";
}
function turnSend() {
  if (!T.on || !T.waiting) return;
  const txt = $("#turnInput").value.trim();
  if (!txt) { toast("✍️ Type your reply first"); return; }
  T.waiting = false;
  const needs = turnNeeds(qso.facts)[T.log ? turnNeeds(qso.facts).length - 1 : T.step] || [];
  const res = needs.map(([label, test]) => [label, test(txt)]);
  T.found += res.filter((r) => r[1]).length; T.need += res.length;
  const chips = res.map(([label, ok]) => `<span class="${ok ? "ok" : "bad"}">${ok ? "✅" : "❌"} ${escapeHtml(label)}</span>`).join(" ");
  const want = T.log ? "" : qso.lines[T.i].text;
  turnLog(T.log ? "📝" : "🎙️", `${escapeHtml(txt.toUpperCase())}<div class="turn-chips">${chips}</div>${want ? `<small>A real op might send: ${tokenize(want).map(pretty).join("")}</small>` : ""}`, "me");
  fx(res.every((r) => r[1]) ? "good" : "bad");
  $("#turnInput").value = ""; $("#turnInput").disabled = true; $("#turnMsg").textContent = "";
  if (T.log) return turnDone();
  T.step++; T.i++;
  setTimeout(turnNext, 700);
}
function turnDone() {
  T.on = false; $("#turnInput").disabled = true; $("#turnGo").textContent = "🎲 New QSO";
  const pct = T.need ? Math.round((T.found / T.need) * 100) : 0, first = T.paid !== qso;
  T.paid = qso;
  const xp = first ? Math.round(T.found * effWpm() * 0.6 * bandBonus("qso")) : 0;
  if (first) S.stats.turns = (S.stats.turns || 0) + 1;
  $("#turnMsg").textContent = "";
  $("#turnResult").innerHTML = `<div class="result"><div class="score-big">${pct}%</div><div class="quip">${pct >= 90 ? "🎙️ Smooth operator! FB QSO." : pct >= 60 ? "📡 Solid QSO. Check what you missed above." : "🙉 Tap 👀 below to see the whole QSO, then try another."}</div><div class="xp-gain">${first ? `+${xp} XP` : "Again: no extra XP"}</div></div>
    <button class="ghost" id="turnShow">👀 Show the whole QSO</button>`;
  $("#turnShow").onclick = () => { qsoPlayer.out.classList.remove("blurred"); $("#tab-qso").classList.add("turn-show"); };
  if (pct >= 90) Confetti(120, "🎙️");
  addXp(xp);
}
$("#turnGo").addEventListener("click", () => {
  if (T.on) return turnSend();
  if (T.paid === qso || T.i) { newQso(); }
  Sound.prime(); qsoPlayer.stop();
  $("#tab-qso").classList.remove("turn-show");
  T.on = true; turnNext();
});
$("#turnInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); turnSend(); } });
$("#turnAgain").addEventListener("click", () => { if (T.on && T.last && T.waiting) Sound.play(T.last, { band: bandOpts("qso"), onTone: turnLed }); });
seg("#qsoRole", (v) => { S.ui.qsoRole = v; save(); qsoPlayer.stop(); turnReset(); turnUi(); });
