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
