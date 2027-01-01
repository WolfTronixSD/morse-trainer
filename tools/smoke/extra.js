// Feature checks, run by smoke.js after the base walk-through. Add checks for new features here.
"use strict";
module.exports = async ({ page, tab, S, ok }) => {
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const toastHas = async (t) => (await page.textContent("#toast")).includes(t);

  // ---- v1.22 band noise in one place
  ok(!(await page.$("#qrn")) && !(await page.$("#qsb")), "Band: the QRN slider and QSB box are gone from Settings");
  await tab("copy");
  await page.click('#copyBand button[data-v="noise"]');
  ok((await S()).games.band.noise === true, "Band: 🌫️ Noise on Copy turns band noise on");
  ok(await ev(() => $('#qsoBand button[data-v="noise"]').classList.contains("on")), "Band: the same toggle shows on QSO");
  await page.click('#copyBand button[data-v="noise"]');

  // ---- Koch needs 50 characters in a row, and a new letter holds the speed step
  await ev(() => { Object.assign(S.copy, { mode: "groups", chars: "koch", koch: 2 }); S.ui.kochRun = 0; Object.assign(S.set, { wpm: 20, fw: 12, goal: 25, autoStep: true }); syncSettings(); syncCopyUi(); });
  const copy = async (text) => { await ev((t) => { copyText = t; copyScored = ""; }, text); await page.fill("#copyInput", text); await page.click("#copyCheck"); };
  await copy("KMK");
  let s = await S();
  ok(s.copy.koch === 2 && s.ui.kochRun === 3, "Koch: a 3-character check no longer unlocks a letter");
  ok(s.set.fw === 13, "Speed goal: a 90%+ copy still steps up when no letter unlocks");
  await copy("KMKMK MKMKM KMKMK MKMKM KMKMK MKMKM KMKMK MKMKM KMKMK MKMKM");
  s = await S();
  ok(s.copy.koch === 3 && s.ui.kochRun === 0, "Koch: 50 characters at 90%+ unlocks the next letter");
  ok(s.set.fw === 13, "Koch + speed goal: no speed step on the copy that unlocked a letter");

  // ---- speed credit uses the effective speed
  await ev(() => { Object.assign(S.copy, { chars: "letters" }); Object.assign(S.set, { wpm: 20, fw: 6, goal: 0 }); S.stats.maxWpm = 0; syncSettings(); syncCopyUi(); });
  await copy("ABCDE FGHIJ");
  ok((await S()).stats.maxWpm === 6, "Speed credit: Top WPM counts the effective speed (20/6 → 6)");
  await ev(() => { Object.assign(S.set, { wpm: 20, fw: 20 }); syncSettings(); });

  // ---- head copy
  await page.click('#copyHow button[data-v="head"]');
  ok(await page.isVisible("#headCard") && !(await page.isVisible("#writeCard")), "Head copy: its card replaces the typing box");
  await ev(() => { copyText = "AB CD"; headReset(); });
  await page.click("#headPlay"); await page.click("#headGot");
  await page.waitForFunction(() => H.judging, null, { timeout: 5000 });
  await page.click("#headMiss");
  ok((await page.textContent("#headResult")).includes("1/2"), "Head copy: got one, missed one scores 1/2");
  await page.click('#copyHow button[data-v="write"]');

  // ---- QSO: your turn (contest, fast so the test is quick)
  await ev(() => { Object.assign(S.set, { wpm: 45, fw: 45 }); syncSettings(); });
  await tab("qso");
  await page.click('#qsoType button[data-v="contest"]');
  await page.click('#qsoRole button[data-v="turn"]');
  ok(await page.isVisible("#turnCard") && !(await page.isVisible('#qsoPlayer [data-act="quiz"]')), "Your turn: its card shows, the quiz button hides");
  await page.click("#turnGo");
  const f = await ev(() => qso.facts);
  for (const reply of [f.b.call, `TU 5NN ${f.nrB}`, `${f.a.call} ${f.nrA}`]) {
    await page.waitForFunction(() => T.waiting, null, { timeout: 20000 });
    await page.fill("#turnInput", reply); await page.click("#turnGo");
  }
  ok((await page.textContent("#turnResult")).includes("100%"), "Your turn: a full contest QSO and log scores 100%");
  ok((await S()).badges.turn, "Your turn: the On the Air badge unlocks");
  await page.click('#qsoRole button[data-v="listen"]');
  await ev(() => { Object.assign(S.set, { wpm: 20, fw: 20 }); syncSettings(); });

  // ---- your fist on the straight key
  await tab("games");
  await page.click('#gameMode button[data-v="key"]');
  await page.waitForTimeout(700); await (await page.$("#skBtn")).scrollIntoViewIfNeeded();
  const box = await (await page.$("#skBtn")).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (const [d, g] of [[60, 60], [180, 200], [60, 60], [180, 60], [60, 200], [180, 60]]) { await page.mouse.down(); await page.waitForTimeout(d); await page.mouse.up(); await page.waitForTimeout(g); }
  const fist = await page.textContent("#keyFist");
  ok(fist.includes("Dahs"), `Fist: the straight key shows dah and gap timing`);

  // ---- daily goal and streak freeze
  await ev(() => { S.set.daily = 10; S.stats.days = {}; renderHeader(); addPractice(600); });
  ok(await ev(() => !!$("#streak .day-ring.done")), "Daily goal: the ring fills at 10 minutes");
  await ev(() => { S.lastDay = daysAgo(2); S.streak = 5; S.stats.freezeDay = ""; touchStreak(); });
  s = await S();
  ok(s.streak === 6 && s.stats.freezeDay, "Streak freeze: one missed day keeps the streak");
  await ev(() => { S.lastDay = daysAgo(2); S.streak = 6; touchStreak(); });
  ok((await S()).streak === 1, "Streak freeze: only one a week");

  // ---- Sleep: timer waits while paused, Repeat during the primer, XP doesn't touch the streak
  await tab("sleep");
  await ev(() => Sleep.start({ ...S.sleep, primer: 5, timer: 30, amb: "ocean", beatsUnder: false }));
  await page.waitForTimeout(300);
  const before = await ev(() => [Sleep.endAt, Sleep.morseAt]);
  await ev(() => { Sleep.pause(true); Sleep.pausedAt -= 60000; Sleep.pause(false); });
  const after = await ev(() => [Sleep.endAt, Sleep.morseAt]);
  ok(Math.abs(after[0] - before[0] - 60000) < 1500 && Math.abs(after[1] - before[1] - 60000) < 1500, "Sleep: a 1 min pause moves the timer and the primer by 1 min");
  await ev(() => { $("#night").classList.remove("hidden"); $("#nRepeat").click(); });
  ok(await toastHas("Morse starts"), "Sleep: Repeat during the primer says when the Morse starts");
  await ev(() => { S.lastDay = daysAgo(3); S.streak = 4; addXp(2, { streak: false }); });
  ok((await S()).streak === 4, "Sleep XP doesn't move the streak");
  await ev(() => Sleep.stop(false));
  ok(!(await page.$("#slLink")), "Sleep: the settings link button is gone");

  // ---- old settings migrate
  await ev(() => { const st = JSON.parse(localStorage.getItem(KEY)); st.set.qrn = 40; st.set.qsb = true; st.games.band = {}; localStorage.setItem(KEY, JSON.stringify(st)); staleCopy = true; });
  await page.reload(); await page.waitForTimeout(400);
  s = await S();
  ok(s.games.band.noise && s.games.band.qsb && !("qrn" in s.set) && !("qsb" in s.set), "Upgrade: the old QRN and QSB settings move to the Band row");

  // ---- v1.23 mix-ups
  await ev(() => { S.stats.mix = {}; noteAlign(align("B", "6").ops); noteAlign(align("AB", "A6").ops); noteMix("V", "4"); });
  let mp = await ev(() => mixPairs());
  ok(mp.length === 1 && mp[0].txt === "B heard as 6" && mp[0].n === 2, "Mix-ups: B typed as 6 twice is a pair");
  await ev(() => { noteMix("V", "4"); });
  const mt = await ev(() => mixText(5, 6));
  ok(mt.split(" ").every((g) => /^[B6]+$|^[V4]+$/.test(g) && (g.includes("B") ? g.includes("6") : g.includes("V") && g.includes("4"))), `Mix-ups: drill groups put each pair side by side (${mt})`);
  await tab("copy");
  await page.click('#charSet button[data-v="mix"]');
  ok(/^[B6V4 ]+$/.test(await ev(() => copyText)), "Mix-ups: 🔀 My mix-ups in Copy drills the pairs");
  ok((await page.textContent("#weakInfo")).includes("Side by side"), "Mix-ups: Copy says which pairs");
  await page.click('#charSet button[data-v="letters"]');
  await ev(() => { for (let i = 0; i < 8; i++) noteChar("B", true); });
  ok(await ev(() => !mixPairs().some((p) => p.a === "B" || p.b === "B")), "Mix-ups: getting B right wears the pair away");
  await tab("me"); await page.click('#meView button[data-v="progress"]');
  ok((await page.$$("#mixList [data-pair]")).length === 1, "Mix-ups: Me lists the pairs");

  // ---- v1.23 my station
  await page.fill("#me_call", "w6 wlf!"); await page.fill("#me_name", "wolf"); await page.fill("#me_qth", "san diego");
  await page.dispatchEvent("#me_qth", "change");
  s = await S();
  ok(s.me.call === "W6WLF" && s.me.name === "WOLF" && s.me.qth === "SAN DIEGO", "My station: saved clean and in capitals");
  ok((await page.textContent("#stationSum")).includes("W6WLF"), "My station: Me shows it");
  const qf = await ev(() => { qsoKind = "rag"; newQso(); return qso.facts; });
  ok(qf.b.call === "W6WLF" && qf.b.name === "WOLF" && qf.b.qth === "SAN DIEGO" && qf.a.call !== "W6WLF", "My station: the QSO calls you");
  ok(await ev(() => qso.text.includes("W6WLF") && qso.text.includes("WOLF")), "My station: your call and name are in the QSO Morse");
  ok(await ev(() => { S.copy.mode = "calls"; newCopyText(); const t = copyText; S.copy.mode = "groups"; newCopyText(); return t.split(" ").includes("W6WLF"); }), "My station: Copy › Callsigns has your call");
  ok(await ev(() => { S.games.spSet = "calls"; SP.meAt = [4]; SP.n = 3; return spTarget() === "W6WLF"; }), "My station: Call Sprint sends your call");
  await ev(() => { S.me = { call: "", name: "", qth: "" }; });

  // ---- v1.23 common words at speed
  await tab("games");
  await page.click('#gameMode button[data-v="words"]');
  ok(await page.isVisible("#wordGame") && !(await page.isVisible("#reflexGame")), "Words: its game shows");
  await ev(() => { S.games.wordLesson = 1; S.games.wordWpm = 35; wdUi(); });
  await page.click("#wdStart");
  const cur = await ev(() => WD.cur), lesson1 = await ev(() => TOP_WORDS.slice(0, 10));
  ok((await page.$$("#wdPad button")).length === 4 && lesson1.includes(cur), "Words: a lesson 1 word with four choices");
  await page.click(`#wdPad button[data-w="${cur}"]`);
  ok(await ev(() => WD.right === 1 && S.stats.words[WD.cur][0] === 1), "Words: the right word counts");
  await ev(() => { WD.n = 20; WD.right = 19; wdEnd(); });
  ok((await S()).games.wordLesson === 2 && (await page.textContent("#wdMsg")).includes("Lesson 2"), "Words: 19 of 20 opens lesson 2");
  await page.click('#gameMode button[data-v="reflex"]');

  // ---- v1.23 two-minute warm-up
  await tab("copy");
  await ev(() => { S.stats.warmDay = ""; Object.assign(S.copy, { mode: "groups", chars: "koch", koch: 5, how: "write" }); S.ui.kochRun = 45; syncCopyUi(); warmUi(); });
  await page.click("#warmGo");
  const wt = await ev(() => copyText);
  ok(await ev(() => copyWarm) && wt.split(" ").length >= 8, `Warm-up: one tap builds groups, words and a call (${wt})`);
  await ev(() => copyPlayer.stop());
  await page.fill("#copyInput", wt); await page.click("#copyCheck");
  s = await S();
  ok((await page.textContent("#copyResult")).includes("warm-up bonus") && s.stats.warmDay === (await ev(() => today())), "Warm-up: checking it pays the daily bonus");
  ok(s.copy.koch === 5, "Warm-up: it doesn't count toward a Koch letter");
  ok((await page.textContent("#warmGo")).includes("done today"), "Warm-up: the button says it's done today");
  await ev(() => { S.copy.chars = "letters"; syncCopyUi(); newCopyText(); });

  // ---- v1.23 Sleep: iOS cutting the sound (a call or Siri) pauses and replays the same sentence
  await tab("sleep");
  await ev(() => { S.sleep.bikeRep = 0; });
  await page.click("#slBike");
  await page.waitForFunction(() => Sleep.clip && !Sound.slEl.paused && Sound.slEl.currentTime > 0.5, null, { timeout: 10000 });
  const was = await ev(() => [Sleep.count, Sleep.cur.text]);
  await ev(() => Sound.slEl.pause()); // what iOS does when a call comes in
  await page.waitForTimeout(600);
  ok(await ev(() => Sleep.paused && Sleep.interrupted), "Sleep: iOS pausing the Morse pauses Sleep");
  ok((await page.textContent("#nPhase")).includes("call"), "Sleep: the night screen says it's paused for a call");
  await page.waitForFunction(() => !Sleep.paused, null, { timeout: 12000 });
  await page.waitForTimeout(300);
  const now = await ev(() => [Sleep.count, Sleep.cur.text, Sound.slEl.currentTime, Sound.slEl.paused]);
  ok(now[0] === was[0] && now[1] === was[1] && now[2] < 1.5 && !now[3], "Sleep: when the sound comes back, the same sentence plays again from its start");
  await ev(() => Sleep.pause(true));
  await page.waitForTimeout(600);
  ok(await ev(() => Sleep.paused && !Sleep.interrupted), "Sleep: your own ⏸ is not taken for a call");
  await page.waitForTimeout(3500);
  ok(await ev(() => Sleep.paused), "Sleep: and it stays paused");
  await ev(() => Sleep.stop(false));
};
