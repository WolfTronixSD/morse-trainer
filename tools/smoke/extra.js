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
};
