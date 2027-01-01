// Dit Dah Dojo: Sleep mode. Relaxed Morse from news, Wikipedia or stories, with a
// binaural primer, calming background sounds, a sleep timer that fades out, and a night screen.
"use strict";

const SLEEP_DEFAULTS = {
  source: "ham", easy: true, wpm: 18, fw: 10, pitch: 550, vol: 60, echo: false, drift: true, show: true,
  primer: 5, wave: "theta", beatsUnder: true, beatVol: 35, amb: "ocean", ambVol: 35, timer: 30, custom: "", zoom: 0, bright: false,
  sync: 0.6, // seconds the letter on screen runs ahead of the play position (headphones and the car play late)
  bikeRep: 0, // Bike ride: 0 = always new stories, 5 or 10 = loop the same short sentences
  bikeSet: [], // the sentences being looped, kept until 🎲 New set
  one: false, // night screen shows one giant letter (and the word) instead of the sentence
};
// A settings link (the button went in v1.22: the backup file on Me carries sleep settings too, but
// links saved before still work) is used once: opening the same bookmark again must not undo newer choices
let fromLink = null;
try {
  const m = location.hash.match(/sleep=([^&]+)/);
  if (m) {
    history.replaceState(null, "", location.pathname + location.search);
    if (localStorage.getItem("ddd-sleep-link") !== m[1]) {
      fromLink = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1])))));
      localStorage.setItem("ddd-sleep-link", m[1]);
    }
  }
} catch {}
S.sleep = { ...SLEEP_DEFAULTS, ...(S.sleep || {}), ...(fromLink && typeof fromLink === "object" ? fromLink : {}) };
if (fromLink) { save(); setTimeout(() => toast("💾 Sleep settings restored"), 600); }
try { navigator.storage?.persist?.(); } catch {}
S.stats.sleepMin = S.stats.sleepMin || 0;
BADGES.push(
  { id: "sleep1", i: "😴", n: "Sleepy Wolf", d: "Finish a sleep session", ok: () => S.stats.sleepMin >= 10 },
  { id: "sleep60", i: "🌙", n: "Night Shift", d: "60 min of sleep Morse", ok: () => S.stats.sleepMin >= 60 },
  { id: "sleep600", i: "🛌", n: "Dream Decoder", d: "10 hours of sleep Morse", ok: () => S.stats.sleepMin >= 600 },
);

/* ---------- things to listen to ---------- */
const FABLES = [
  "A fox saw grapes high on a vine. He jumped and jumped but could not reach them. They are sour anyway, he said, and walked away.",
  "A slow turtle raced a fast rabbit. The rabbit took a nap. The turtle kept going step by step and won the race.",
  "A crow was thirsty. The water in the jar was too low. She dropped in stones one by one until the water rose and she could drink.",
  "A boy cried wolf to have some fun. The people ran to help. When a real wolf came, nobody believed him.",
  "A lion let a little mouse go free. Later the lion was caught in a net. The mouse chewed the ropes and set the lion free.",
  "The wind and the sun had a contest. Who can take the coat off the man? The wind blew hard and he held it tight. The sun shone warm and he took it off.",
  "An ant worked all summer to store food. A grasshopper sang and played. When winter came, the ant was ready and the grasshopper was hungry.",
  "A dog with a bone looked into a river. He saw another dog with a bigger bone. He barked and dropped his own bone into the water.",
  "An old ham sat by his radio at night. The bands were quiet. Then a faint call came from far away. He smiled and answered with a steady hand.",
  "A young wolf learned the code under the moon. Dit dah, dit dah, she tapped on a stone. One night the whole forest answered her call.",
  "The night was calm and the stars were bright. A ship far out at sea sent a gentle signal home. All is well, it said. Good night.",
  "A little station on a hill had a wire antenna in a tall pine tree. Every evening it talked to friends in Japan, Brazil and Spain.",
  "The rain fell softly on the roof. Inside the shack the radio glowed. A friend in Ireland sent seventy three and the operator smiled.",
  "A lighthouse keeper sent Morse to passing ships. Every light, every dit, kept the sailors safe until the morning came.",
  "A small bird built a nest in an old mailbox. Every day the mailman left the letters on the step so the eggs could stay warm.",
  "A cat sat in the window and watched the snow. She tried to catch the flakes with her paw. Then she curled up by the fire and slept.",
  "A boy found a lost puppy in the rain. He took it home and dried it with a towel. The next day the owner came and gave him a big hug.",
  "An old man planted a tree he would never see grow tall. Why, asked a child. So you can sit in the shade one day, he said.",
  "A goose laid one golden egg each day. The farmer wanted all the gold at once. He cut the goose open and found nothing at all.",
  "A town mouse visited a country mouse. The food was plain but the night was quiet. I will take beans in peace, said the country mouse.",
  "Two friends met a bear in the woods. One climbed a tree. The other lay still. The bear sniffed him and walked away. Pick your friends well.",
  "A farmer had a stubborn mule. He pushed and pulled. Then his daughter held out a carrot and the mule walked right along.",
  "A tired rider pedaled up a long hill. Halfway up he wanted to stop. He looked at the road and said one more turn. At the top the view was grand.",
  "A boy and his dad rode bikes to the lake. They fished all morning and caught one small fish. They let it go and ate sandwiches in the sun.",
  "A girl rode her bike to the beach at dawn. The waves were calm and the sand was cold. She watched the sun come up and rode home happy.",
  "A wolf pup could not howl. He tried and tried but only a squeak came out. One night under the full moon he took a deep breath and the whole valley heard him.",
  "A sailor was lost in the fog. He could not see the shore. Then he heard a bell from the harbor and followed it home.",
  "A baker got up at four each day. She made bread for the whole village. When she was sick, the village came and baked bread for her.",
  "A little train had a heavy load and a big hill. I think I can, it said. I think I can. Slowly it reached the top.",
  "A kid found an old radio in the attic. He cleaned it and plugged it in. It hummed and glowed, and a voice from far away said hello.",
  "A ham in a cabin sent CQ on a cold night. A friend in Finland answered. They talked about snow and saunas until two in the morning.",
  "Two hams met on the air every Sunday for forty years. They never met in person. When one went silent, the other sent a long slow seventy three.",
  "A camper set up a small radio on a mountain top. The air was thin and the sky was blue. Her tiny signal reached a man in Germany.",
  "A man kept a shop on a quiet street. Each day he swept the step and waved at people. When he retired, the whole street threw him a party.",
  "A frog lived in a well. He thought the sky was a small round circle. One day he jumped out and saw how big the sky really was.",
  "An owl sat in an oak tree. The more he saw, the less he spoke. The less he spoke, the more he heard. He was a wise old owl.",
  "A child asked the moon to come down and play. The moon smiled and sent a silver path across the lake for the child to dream on.",
  "A fisherman sat in his boat all day. He did not catch a thing. But he saw a whale, two dolphins and a red sunset. It was a good day.",
  "A cook made soup from a stone. A villager added a carrot. Another added a potato. Soon there was soup for everyone.",
  "A horse and a donkey carried loads to town. The donkey asked for help. The horse said no. The donkey fell, and the horse had to carry both loads.",
  "A small boat sailed on a big sea. A storm came at night. The captain sent SOS and a ship came through the waves to save them.",
  "A girl learned Morse from her grandpa. He tapped on the table at dinner. Pass the salt, he sent. She laughed and tapped back OK.",
  "A dog waited at the station every evening for his master. Many years went by. The town built a statue to the faithful dog.",
  "A bee and a flower were good friends. The bee got sweet food. The flower got help to make seeds. Both were happy all summer long.",
  "A rabbit was proud of his ears. A deer was proud of his legs. When the fox came, the legs ran fast, and the ears heard him first.",
  "A man rode his bike across the whole country. He met kind people, ate pie in small towns and slept under the stars. He never forgot the trip.",
  "A boy dropped a coin in a fountain and made a wish. He wished for a friend. When he turned around, a girl asked if he wanted to play.",
  "The snow fell all night. In the morning the world was white and still. Children ran out with sleds, and the dog jumped in the deep snow.",
  "A sparrow found a crumb of bread. A big crow took it. The sparrow found another crumb and ate it fast. Then she sang a happy song.",
  "An old radio operator taught a young one. Listen more than you send, he said. A good ear is worth more than a fast hand.",
  "A pilot flew over the ocean at night. The radio crackled. A ship below sent the weather in Morse. Clear skies ahead, it said.",
  "A grandma knitted a scarf for every child in the town. It took her ten years. Every winter the town looked like a rainbow.",
  "A fox asked a stork to dinner and served soup on a flat plate. The stork asked the fox back and served soup in a tall jar. They both learned to share.",
  "A lazy cat and a busy squirrel lived in the same tree. In fall the squirrel hid nuts. In winter she shared them with the cat, who promised to help next year.",
];
const WIKI = "https://en.wikipedia.org/api/rest_v1/page/random/summary";
const NEWS_URL = "https://wolftronixsd.github.io/hobby-hub/news.json";
const NEWS_TOPICS = { ham: ["ham-main", "rf"], world: ["wn-world", "wn-usa"], science: ["wn-science"], tech: ["wn-tech", "ai"], sports: ["wn-sports", "sp-usa"] };

function cleanForMorse(s, easy) {
  s = s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase()
    .replace(/&/g, " ES ").replace(/%/g, " PERCENT ").replace(/[’']/g, "").replace(/[–—]/g, " ");
  s = easy ? s.replace(/[^A-Z0-9 ]+/g, " ") : s.replace(/[^A-Z0-9 .,?/=]+/g, " ");
  return s.replace(/\s+/g, " ").trim();
}
const toSentences = (txt) => (txt.match(/[^.!?]+[.!?]*/g) || []).map((x) => x.trim()).filter((x) => x.length > 2);

async function fetchNews(topic) {
  let data;
  try {
    const r = await fetch(NEWS_URL, { cache: "no-cache" });
    data = await r.json();
    const slim = { topics: {} };
    for (const ks of Object.values(NEWS_TOPICS)) for (const k of ks) slim.topics[k] = (data?.topics?.[k] || []).map((it) => ({ title: it.title }));
    try { localStorage.setItem("ddd-news", JSON.stringify(slim)); } catch {}
  } catch {
    try { data = JSON.parse(localStorage.getItem("ddd-news")); } catch {}
  }
  const titles = [];
  for (const k of NEWS_TOPICS[topic] || []) for (const it of data?.topics?.[k] || []) titles.push(String(it.title || "").replace(/\s+[-–|]\s+[^-–|]+$/, ""));
  return shuffle([...new Set(titles)]);
}
async function fetchWiki(n = 3) {
  const out = [];
  for (let i = 0; i < n; i++) {
    try {
      const r = await fetch(WIKI, { headers: { Accept: "application/json" } });
      const j = await r.json();
      if (j.extract) out.push(j.title + ". " + j.extract);
    } catch { break; }
  }
  return out.flatMap(toSentences);
}
// v1.21 Bike repeat: a fixed set of short easy sentences, played in order, over and over
function makeBikeSet(n) {
  const short = (x) => x.length <= 70;
  const out = [];
  for (const story of shuffle([...FABLES])) {
    for (const x of toSentences(story)) if (short(x) && out.length < n) out.push(x);
    if (out.length >= n) break;
  }
  return out;
}
function bikeSet(n) {
  const o = S.sleep;
  if (!Array.isArray(o.bikeSet) || o.bikeSet.length !== n) { o.bikeSet = makeBikeSet(n); save(); }
  return o.bikeSet;
}
async function nextBatch(o) {
  let raw = [];
  if (o.bike && o.bikeRep) {
    return bikeSet(o.bikeRep).map((x, i) => ({ text: cleanForMorse(x, true), say: x, rep: i + 1 }));
  }
  if (NEWS_TOPICS[o.source]) raw = await fetchNews(o.source);
  else if (o.source === "wiki") raw = await fetchWiki();
  else if (o.source === "qso") raw = Array.from({ length: 4 }, () => makeQso("rag").lines.map((l) => l.text.replace(/<[A-Z]+>/g, " "))).flat();
  else if (o.source === "custom") raw = toSentences(o.custom || "");
  else raw = shuffle(FABLES).flatMap(toSentences);
  const prep = (list) => list.map((x) => ({ text: cleanForMorse(x, o.easy), say: x })).filter((x) => x.text.length > 1);
  let out = prep(raw);
  if (!out.length) { toast(o.source === "custom" ? "✍️ Nothing Morse-able in your text, telling a story instead" : "📡 No connection, telling a story instead"); out = prep(shuffle(FABLES).flatMap(toSentences)); }
  return out;
}

/* ---------- the sound ---------- */
// CarPlay (v1.13.1): like the rest of the app, Sleep and Bike ride no longer run Web Audio, whose
// live context made wireless CarPlay stutter. The background (ambience and binaural beats) is a
// 20 s stereo loop, played as 64 s clips that crossfade on two <audio> elements (v1.21.1), and each sentence of Morse is a clip on a
// second one. Every sound in the background repeats a whole number of times in 20 s, so the loop
// has no seam. iPhone ignores the volume of <audio>, so fades are made into the clips themselves.
const BED_SECS = 20;
const BED_SEG = 60, BED_XF = 4; // v1.21.1: each background clip is 60 s plus a 4 s crossfade into the next

// biquad (RBJ cookbook) run twice around a repeating buffer, so the result repeats seamlessly too
function bedFilter(x, type, f, q) {
  const R = WAV_RATE, w0 = (2 * Math.PI * f) / R, al = Math.sin(w0) / (2 * q), c = Math.cos(w0), a0 = 1 + al;
  const B = type === "lowpass" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === "highpass" ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [al, 0, -al];
  const b0 = B[0] / a0, b1 = B[1] / a0, b2 = B[2] / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0, n = x.length, y = new Float32Array(n);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let k = 0; k < 2 * n; k++) {
    const v = x[k % n], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = o;
    if (k >= n) y[k - n] = o;
  }
  return y;
}
function bedNoise(kind, n) {
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) w[i] = Math.random() * 2 - 1;
  const d = new Float32Array(n);
  let b = 0, p = [0, 0, 0];
  for (let k = 0; k < 2 * n; k++) { // twice around, so brown and pink noise also loop seamlessly
    const i = k % n, v = w[i];
    let o;
    if (kind === "brown") { b = (b + 0.02 * v) / 1.02; o = b * 3.5; }
    else if (kind === "pink") { p[0] = 0.997 * p[0] + 0.029 * v; p[1] = 0.985 * p[1] + 0.032 * v; p[2] = 0.95 * p[2] + 0.048 * v; o = (p[0] + p[1] + p[2] + v * 0.05) * 1.8; }
    else if (kind === "crackle") o = Math.random() < 0.0004 ? v * 0.9 : 0;
    else o = v * 0.5;
    if (k >= n) d[i] = o;
  }
  return d;
}

// One 20 s loop of the background: { amb: [left, right] | null, beats: [left, right] | null }
function makeBed(o) {
  const R = WAV_RATE, n = BED_SECS * R, bed = { amb: null, beats: null };
  if (o.amb !== "none") {
    const g = (o.ambVol / 100) * 0.6;
    bed.amb = [0, 1].map(() => {
      const out = new Float32Array(n), add = (y, k = 1) => { for (let i = 0; i < n; i++) out[i] += y[i] * k * g; };
      const loop = (kind, filt, f, q = 0.7) => bedFilter(bedNoise(kind, n), filt, f, q);
      if (o.amb === "ocean") {
        const lo = loop("brown", "lowpass", 700), hi = loop("pink", "highpass", 2500);
        for (let i = 0; i < n; i++) out[i] = (lo[i] + hi[i]) * (0.55 + 0.45 * Math.sin((2 * Math.PI * 0.1 * i) / R)) * g; // waves every 10 s
      } else if (o.amb === "rain") { add(loop("pink", "bandpass", 1800, 0.4)); add(loop("brown", "lowpass", 300)); }
      else if (o.amb === "fire") { add(loop("brown", "lowpass", 400)); add(loop("crackle", "highpass", 1500), 1.5); }
      else if (o.amb === "space") {
        add(loop("brown", "lowpass", 160));
        for (const f of [55, 82.4, 110.1]) for (let i = 0; i < n; i++) out[i] += Math.sin((2 * Math.PI * f * i) / R) * 0.05 * g;
      }
      return out;
    });
  }
  if (o.primer > 0 || o.beatsUnder) { // binaural beats: a slightly different pitch in each ear
    const beat = { theta: 6, alpha: 10, delta: 2.5 }[o.wave] || 6, g = (o.beatVol / 100) * 0.25;
    bed.beats = [180, 180 + beat].map((f) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = Math.sin((2 * Math.PI * f * i) / R) * g; return y; });
  }
  return bed;
}

// Stereo clip of `secs` seconds from the bed loop. gain(t) for everything, beatGain(t) for the beats.
function bedMix(bed, secs, { beats = true, gain = () => 1, beatGain = () => 1 } = {}) {
  const R = WAV_RATE, n = BED_SECS * R, frames = Math.round(secs * R), x = new Float32Array(frames * 2);
  let g = 1, bg = 1;
  for (let i = 0; i < frames; i++) {
    if (!(i & 63)) { g = gain(i / R); bg = beatGain(i / R); }
    const j = i % n;
    for (let ch = 0; ch < 2; ch++) {
      let v = bed.amb ? bed.amb[ch][j] : 0;
      if (beats && bed.beats) v += bed.beats[ch][j] * bg;
      x[i * 2 + ch] = v * g;
    }
  }
  return x;
}

// Morse sentence clip, 8 ms edges
function sleepMorseClip(p, pitch, gain, lead) {
  const R = WAV_RATE, n = Math.ceil((lead + p.total + 0.15) * R), x = new Float32Array(n), w = (2 * Math.PI * pitch) / R, r = 0.008 * R;
  for (const s of p.tones) {
    const a = Math.round((lead + s.t) * R), b = Math.round((lead + s.t + s.d) * R);
    for (let i = a; i < b && i < n; i++) x[i] = Math.sin(w * i) * Math.min(1, (i - a) / r, (b - i) / r) * gain;
  }
  return x;
}

const SLEEP_XP_MIN = 60;
const Sleep = {
  on: false,
  start(o) {
    Sound.prime();
    Sound.idleClose();
    this.o = o; this.on = true; this.paused = false; this.sid = (this.sid || 0) + 1;
    this.bed = makeBed(o);
    const R = WAV_RATE, quiet = !this.bed.amb && !this.bed.beats;
    this.endAt = o.timer ? Date.now() + o.timer * 60000 : 0;
    this.startedAt = Date.now();
    this.morseAt = Date.now() + o.primer * 60000;
    this.bedQuiet = quiet; this.bedK = 0; this.bedReady = false; this.bedPrev = null;
    if (quiet) {
      // nothing in the background (Bike ride): a silent loop keeps the app playing between sentences
      const el = Sound.bgEl, old = el.dataset.url, url = wavUrl(new Float32Array(R));
      el.onended = null; el.loop = true; el.src = url; el.dataset.url = url;
      if (old) URL.revokeObjectURL(old);
      el.play().catch(() => {});
    } else {
      this.bedLoad(Sound.bgEl, this.bedSeg(0, Date.now()));
      Sound.bgEl.play().catch(() => {});
      this.bedCue();
    }
    if (o.timer) this.endTimer = setTimeout(() => this.stop(true), o.timer * 60000 + 500);
    this.queue = []; this.cur = null; this.count = 0;
    this.primerTimer = setTimeout(() => this.beginMorse(), o.primer * 60000 + 300);
    // v1.22: 2 XP a minute for the first SLEEP_XP_MIN minutes of a session (minutes still count for
    // the sleep badges), and sleep alone doesn't keep the daily streak going
    this.mins = 0;
    this.minuteTimer = setInterval(() => { if (!this.paused) { S.stats.sleepMin++; addXp(++this.mins <= SLEEP_XP_MIN ? 2 : 0, { streak: false }); } }, 60000);
    this.prev = null;
    this.interrupted = false;
    this.watchCuts();
    this.remote(true);
  },

  // v1.23: a phone call, Siri or another app taking the sound. iOS pauses the <audio> players
  // by itself and nothing told Sleep, so the sentence's backup timer moved on and the story
  // skipped ahead. Now Sleep notices, pauses right there (the sleep timer waits too), and when
  // the sound comes back it plays the cut-off sentence again from its start.
  watchCuts() {
    if (this.watching) return;
    this.watching = true;
    for (const el of [Sound.bgEl, Sound.bg2El, Sound.slEl]) {
      // the state is checked a moment later: a clip ending or a new one loading also fires "pause"
      el.addEventListener("pause", () => setTimeout(() => this.checkCut(), 300));
      // iOS (or a retry below) got a player going again: carry on once it has kept playing for 1 s
      el.addEventListener("play", () => setTimeout(() => { if (this.interrupted && !el.paused) this.comeBack(); }, 1000));
    }
    const as = navigator.audioSession; // Safari 17+: says outright when a call or Siri takes the sound
    if (as && "state" in as) {
      try {
        as.addEventListener("statechange", () => {
          if (as.state === "interrupted") this.cut();
          else if (this.interrupted) this.comeBack();
        });
      } catch {}
    }
  },
  // which players should be playing right now
  liveEls() {
    const out = [this.bedQuiet ? Sound.bgEl : this.bedEls()[this.bedK % 2]];
    const c = this.clip, el = Sound.slEl;
    if (c && el.dataset.url === c.url && !el.ended && el.currentTime < c.total - 0.1) out.push(el);
    return out;
  },
  checkCut() {
    if (!this.on || this.paused) return;
    if (this.liveEls().some((el) => el.paused && !el.ended)) this.cut();
  },
  cut() {
    if (!this.on || this.paused) return;
    this.pause(true);
    this.interrupted = true; // after pause(true), which clears it for a ⏸ you pressed yourself
    this.onPause && this.onPause();
    this.retryN = 0; this.retry();
  },
  // Not every iPhone says when the call is over, so now and then try to start the background
  // player again. During a call iOS refuses; once it plays for a second, comeBack() runs.
  retry() {
    clearTimeout(this.retryT);
    if (!this.on || !this.interrupted) return;
    this.retryT = setTimeout(() => {
      if (!this.on || !this.interrupted) return;
      if (navigator.audioSession?.state !== "interrupted") {
        const el = this.bedQuiet ? Sound.bgEl : this.bedEls()[this.bedK % 2];
        el.play().catch(() => {});
      }
      this.retry();
    }, Math.min(15000, 3000 + 1000 * this.retryN++));
  },
  comeBack() {
    if (!this.on || !this.interrupted) return;
    this.pause(false);
    this.onPause && this.onPause();
    this.onBack && this.onBack();
  },

  // v1.21.1: background player. A looping <audio> restarts with a short gap on iPhone (it seeks
  // back to the start), which was a hiccup every 20 s. Now two players take turns: each plays a
  // 64 s clip of the seamless bed, and the next one starts 4 s before the end and crossfades in.
  // Every fade (gentle start, beats fading once the Morse starts, sleep timer) is worked out from
  // the clock and made into each clip, since iPhone ignores the volume of <audio>.
  bedEls() { return [Sound.bgEl, Sound.bg2El]; },
  bedGain(w) { // w: wall clock ms
    const intro = Math.min(1, Math.max(0, (w - this.startedAt) / 4000));
    return intro * (this.endAt ? Math.max(0, Math.min(1, (this.endAt - w) / 180000)) : 1);
  },
  beatGain(w) { return this.o.beatsUnder ? 1 : Math.max(0, Math.min(1, 1 - (w - this.morseAt) / 60000)); },
  bedSeg(k, t0) { // samples of clip k, which starts playing at wall clock t0 (BED_SEG is a whole number of bed loops)
    const env = (t) => (k && t < BED_XF ? Math.sin((Math.PI / 2) * (t / BED_XF)) : 1) * (t > BED_SEG ? Math.cos((Math.PI / 2) * Math.min(1, (t - BED_SEG) / BED_XF)) : 1);
    return bedMix(this.bed, BED_SEG + BED_XF, { gain: (t) => env(t) * this.bedGain(t0 + t * 1000), beatGain: (t) => this.beatGain(t0 + t * 1000) });
  },
  bedLoad(el, x) {
    const url = wavUrl(x, WAV_RATE, 2), old = el.dataset.url;
    el.loop = false; el.src = url; el.dataset.url = url;
    if (old) URL.revokeObjectURL(old);
    el.onended = () => { if (this.on && !this.bedQuiet) this.bedCue(); }; // backup if a timer runs late
  },
  // a moment before the playing clip reaches its crossfade, get the next one ready, then start it on time
  bedCue() {
    clearTimeout(this.bedT);
    if (!this.on || this.paused || this.bedQuiet) return;
    const els = this.bedEls(), a = els[this.bedK % 2], b = els[(this.bedK + 1) % 2];
    const left = () => BED_SEG - (a.ended ? BED_SEG + BED_XF : a.currentTime || 0);
    if (!this.bedReady) {
      if (left() > 2.5) { this.bedT = setTimeout(() => this.bedCue(), (left() - 2) * 1000); return; }
      this.bedLoad(b, this.bedSeg(this.bedK + 1, Date.now() + Math.max(0, left()) * 1000));
      this.bedReady = true;
    }
    if (left() > 0.03) { this.bedT = setTimeout(() => this.bedCue(), left() * 1000); return; }
    this.bedK++; this.bedReady = false; this.bedPrev = a.dataset.url;
    b.play().catch(() => {});
    this.bedCue();
  },
  bedPause() { clearTimeout(this.bedT); for (const el of this.bedEls()) { try { el.pause(); } catch {} } },
  bedResume() {
    if (this.bedQuiet) { Sound.bgEl.play().catch(() => {}); return; }
    const els = this.bedEls(), a = els[this.bedK % 2], b = els[(this.bedK + 1) % 2];
    a.play().catch(() => {});
    // the clip that was fading out when ⏸ was pressed finishes its crossfade
    if (!this.bedReady && b.dataset.url === this.bedPrev && !b.ended && b.currentTime > BED_SEG) b.play().catch(() => {});
    this.bedCue();
  },

  beginMorse() {
    if (!this.on) return;
    this.next();
  },

  // v1.13.2: the letter being sent, read from the Morse player's own play position every frame
  // (timing it from the "playing" event ran a letter or two behind on iPhone)
  markNow() {
    const c = this.clip, el = Sound.slEl;
    if (!c || !el || el.dataset.url !== c.url) return -1;
    // sync: Bluetooth and CarPlay play the sound later than the phone reports, so the letter is
    // shown that much earlier (set with − and + on the night screen)
    const t = el.ended ? Infinity : el.currentTime - c.lead + (+S.sleep.sync || 0);
    let k = -1;
    for (let i = 0; i < c.marks.length; i++) if (c.marks[i].t <= t) k = i; else break;
    return k;
  },

  fade() { return this.endAt ? Math.max(0, Math.min(1, (this.endAt - Date.now()) / 180000)) : 1; },

  wpmNow() {
    const o = this.o, mins = (Date.now() - this.morseAt) / 60000;
    if (!o.drift) return [o.wpm, Math.min(o.fw, o.wpm)];
    // drift: spacing slowly widens as the session goes on
    return [o.wpm, Math.max(5, Math.min(o.fw, o.wpm) - mins * 0.12)];
  },

  async next() {
    if (!this.on) return;
    if (this.paused) { this.waitT = setTimeout(() => this.next(), 1000); return; }
    const sid = this.sid;
    try {
      if (!this.queue.length) this.queue = await nextBatch(this.o);
    } catch { this.queue = []; }
    if (!this.on || sid !== this.sid) return;
    if (!this.queue.length) { this.waitT = setTimeout(() => this.next(), 3000); return; }
    if (this.cur) this.prev = this.cur;
    const item = (this.cur = this.queue.shift());
    this.count++;
    const [wpm, fw] = this.wpmNow(), lead = 0.2;
    const p = Sound.plan(item.text, wpm, fw);
    const x = sleepMorseClip(p, this.o.pitch, (this.o.vol / 100) * (this.o.bike ? 1 : 0.5) * this.fade(), lead);
    const el = Sound.slEl, url = wavUrl(x), old = el.dataset.url;
    el.src = url; el.dataset.url = url;
    if (old) URL.revokeObjectURL(old);
    this.clip = { url, lead, marks: p.marks, total: lead + p.total };
    this.onItem && this.onItem(item);
    try { if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: item.text.length > 48 ? item.text.slice(0, 48) + "…" : item.text, artist: this.o.bike ? "🚲 Dit Dah Dojo" : "🌙 Dit Dah Dojo" }); } catch {}
    let done = false;
    const after = () => { if (done || sid !== this.sid) return; done = true; clearTimeout(this.waitT); this.afterMorse(item); };
    el.onended = after;
    el.play().catch(() => {});
    this.waitT = setTimeout(after, (lead + p.total + 4) * 1000); // backup if the clip never plays
  },

  afterMorse(item) {
    if (!this.on) return;
    // v1.20.1: a whisper that ends late (cut off by Repeat, Pause or Stop, or its 20 s backup)
    // belongs to the old sentence and must not start a second chain of sentences
    const sid = this.sid;
    const gap = () => { if (!this.on || sid !== this.sid) return; this.waitT = setTimeout(() => this.next(), 2500); };
    if (this.o.echo && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(item.say.toLowerCase());
      u.rate = 0.85; u.pitch = 0.9; u.volume = Math.max(0.05, this.fade()) * (this.o.vol / 100);
      let done = false; const fin = () => { if (!done) { done = true; gap(); } };
      u.onend = fin; u.onerror = fin; setTimeout(fin, 20000);
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } else gap();
  },

  // v1.20 (car): replay a sentence. Pressed during the first 1.5 s of a sentence it goes back one
  // more, like ⏮ on a music player; otherwise it starts this one again (or the one that just ended).
  repeat(skip = false) {
    if (!this.on || !this.cur || Date.now() < this.morseAt) return false;
    const el = Sound.slEl, c = this.clip;
    const playing = c && el.dataset.url === c.url && !el.ended && !el.paused;
    const item = skip ? null : playing && el.currentTime - c.lead < 1.5 && this.prev ? this.prev : this.cur;
    this.sid++; // the old sentence's "ended" and backup timers no longer count
    clearTimeout(this.waitT);
    try { el.onended = null; el.pause(); } catch {}
    window.speechSynthesis?.cancel();
    if (item) { this.queue.unshift(item); this.cur = null; } // a replay doesn't push the real previous sentence out of reach
    if (this.paused) { this.paused = false; this.unpauseClock(); this.bedResume(); this.onPause && this.onPause(); }
    this.next();
    return true;
  },

  // steering wheel, CarPlay, lock screen and headphone buttons
  remote(on) {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession, h = on ? {
      previoustrack: () => this.repeat(), seekbackward: () => this.repeat(), nexttrack: () => this.repeat(true), seekforward: () => this.repeat(true),
      play: () => { this.pause(false); this.onPause && this.onPause(); }, pause: () => { this.pause(true); this.onPause && this.onPause(); },
      stop: () => this.stop(false),
    } : {};
    for (const a of ["previoustrack", "seekbackward", "nexttrack", "seekforward", "play", "pause", "stop"]) { try { ms.setActionHandler(a, h[a] || null); } catch {} }
  },

  pause(p) {
    if (!this.on || !!this.paused === p) return;
    this.paused = p;
    const wasCut = this.interrupted;
    this.interrupted = false; clearTimeout(this.retryT);
    try { navigator.mediaSession.playbackState = p ? "paused" : "playing"; } catch {}
    if (p) {
      this.pausedAt = Date.now();
      // v1.20.1: everything the cut-off sentence still had waiting (its end, the backup timer,
      // the whisper) is called off; resume() picks it up again from the same spot
      this.sid++; clearTimeout(this.waitT);
      this.bedPause(); try { Sound.slEl.pause(); } catch {}
      window.speechSynthesis?.cancel();
    } else { this.unpauseClock(); this.bedResume(); this.resume(wasCut); }
  },
  // v1.22: the sleep timer (and the primer) wait while paused, so a 30 min timer gives 30 min of
  // listening. Moving endAt and morseAt by the pause also keeps the fades baked into the playing
  // background clip in step, since they were worked out from the same clock.
  unpauseClock() {
    const now = Date.now(), d = now - (this.pausedAt || now);
    if (d <= 0) return;
    if (this.pausedAt < this.morseAt) {
      this.morseAt += d; clearTimeout(this.primerTimer);
      this.primerTimer = setTimeout(() => this.beginMorse(), this.morseAt - now + 300);
    }
    if (this.endAt) {
      this.endAt += d; clearTimeout(this.endTimer);
      this.endTimer = setTimeout(() => this.stop(true), this.endAt - now + 500);
    }
    this.pausedAt = 0;
  },
  // after ⏸ / ▶ (night screen, car or lock screen): finish the sentence that was cut off, or go on.
  // fromStart (v1.23): after a call or Siri, play that whole sentence again instead.
  resume(fromStart = false) {
    clearTimeout(this.waitT);
    if (Date.now() < this.morseAt) return; // still in the primer: its own timer starts the Morse
    const sid = this.sid, el = Sound.slEl, c = this.clip, item = this.cur;
    if (item && c && el.dataset.url === c.url && !el.ended && el.currentTime > 0 && el.currentTime < c.total) {
      if (fromStart) { try { el.currentTime = 0; } catch {} }
      let done = false;
      const after = () => { if (done || sid !== this.sid) return; done = true; clearTimeout(this.waitT); this.afterMorse(item); };
      el.onended = after;
      el.play().catch(() => {});
      this.waitT = setTimeout(after, (c.total - el.currentTime + 4) * 1000);
    } else this.next();
  },

  stop(timerEnded) {
    if (!this.on) return;
    this.on = false; this.sid++; this.interrupted = false;
    [this.endTimer, this.primerTimer, this.waitT, this.bedT, this.retryT].forEach(clearTimeout); clearInterval(this.minuteTimer);
    for (const el of [Sound.bgEl, Sound.bg2El, Sound.slEl]) { try { el.onended = null; el.pause(); } catch {} }
    window.speechSynthesis?.cancel();
    this.remote(false);
    this.bed = null;
    this.onStop && this.onStop(timerEnded);
    save();
  },
};

/* ---------- screen ---------- */
(() => {
  const o = S.sleep;
  const pills = (id, key, conv = (v) => v) => {
    const el = $(id);
    const sync = () => $$("button", el).forEach((b) => b.classList.toggle("on", String(conv(b.dataset.v)) === String(o[key])));
    el.addEventListener("click", (e) => { const b = e.target.closest("button[data-v]"); if (!b) return; o[key] = conv(b.dataset.v); save(); sync(); fx("tick"); after(); });
    sync();
  };
  const after = () => {
    $("#slCustomRow").classList.toggle("hidden", o.source !== "custom");
    $("#slWaveRow").classList.toggle("hidden", !(o.primer > 0 || o.beatsUnder));
  };
  pills("#slSource", "source"); pills("#slPrimer", "primer", Number); pills("#slWave", "wave"); pills("#slAmb", "amb"); pills("#slTimer", "timer", Number);
  pills("#slLevel", "easy", (v) => v === "true");
  pills("#slBikeRep", "bikeRep", Number);
  $("#slBikeNew").addEventListener("click", () => {
    S.sleep.bikeSet = makeBikeSet(S.sleep.bikeRep || 5); save(); fx("tick");
    toast("🎲 New sentences: " + S.sleep.bikeSet[0], 2500);
  });
  for (const [id, key] of [["slWpm", "wpm"], ["slFw", "fw"], ["slPitch", "pitch"], ["slVol", "vol"], ["slBeatVol", "beatVol"], ["slAmbVol", "ambVol"]]) {
    const el = $("#" + id), lab = $("#" + id + "Val");
    el.value = o[key]; lab.textContent = o[key];
    el.addEventListener("input", () => { o[key] = +el.value; lab.textContent = el.value; if (key === "fw" && o.fw > o.wpm) { o.wpm = o.fw; $("#slWpm").value = o.wpm; $("#slWpmVal").textContent = o.wpm; } if (key === "wpm" && o.fw > o.wpm) { o.fw = o.wpm; $("#slFw").value = o.fw; $("#slFwVal").textContent = o.fw; } save(); });
  }
  for (const [id, key] of [["slEcho", "echo"], ["slDrift", "drift"], ["slBeatsUnder", "beatsUnder"], ["slShow", "show"]]) {
    const el = $("#" + id); el.checked = o[key];
    el.addEventListener("change", () => { o[key] = el.checked; save(); after(); });
  }
  $("#slCustom").value = o.custom;
  $("#slCustom").addEventListener("input", (e) => { o.custom = e.target.value; save(); });
  after();

  // preview: one sentence from the chosen source at the chosen speed
  $("#slPreview").addEventListener("click", async () => {
    const b = await nextBatch(o);
    const it = b[0]; if (!it) return;
    $("#slPreviewText").textContent = it.text;
    Sound.play(it.text, { wpm: o.wpm, fw: Math.min(o.fw, o.wpm) });
  });

  navigator.storage?.persisted?.().then((p) => { if (p) $("#slSaved").textContent = "✅ Saved on this phone (kept permanently)"; }).catch(() => {});

  /* night screen */
  const night = $("#night");
  let tick, lock, dim = false;
  let warned = false;
  const wake = async () => {
    try { lock = await navigator.wakeLock.request("screen"); }
    catch { if (!warned) { warned = true; setTimeout(() => toast("🔆 To keep it playing, set Settings › Display › Auto-Lock to Never while you listen", 5000), 3500); } }
  };
  const fmt = (ms) => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`; };
  // text size: steps of the Morse letters, remembered between sessions
  const ZOOM = [1, 1.35, 1.8, 2.4, 3.1, 4, 5.2];
  const applyLook = () => {
    S.sleep.zoom = Math.max(0, Math.min(ZOOM.length - 1, S.sleep.zoom | 0));
    night.style.setProperty("--nz", ZOOM[S.sleep.zoom]);
    night.classList.toggle("big", S.sleep.zoom >= 2);
    night.classList.toggle("bright", !!S.sleep.bright);
    $("#nBright").classList.toggle("on", !!S.sleep.bright);
    $("#nSizeVal").textContent = `${S.sleep.zoom + 1}/${ZOOM.length}`;
    night.classList.toggle("one", !!S.sleep.one);
    $("#nOne").classList.toggle("on", !!S.sleep.one);
    $("#nText").classList.toggle("hidden", !!S.sleep.one); $("#nBig").classList.toggle("hidden", !S.sleep.one);
    $("#nSmaller").disabled = S.sleep.zoom === 0;
    $("#nBigger").disabled = S.sleep.zoom === ZOOM.length - 1;
  };
  const sizeBtn = (id, d) => $(id).addEventListener("click", (e) => {
    e.stopPropagation(); S.sleep.zoom += d; applyLook(); save(); fx("tick"); render();
  });
  sizeBtn("#nSmaller", -1); sizeBtn("#nBigger", 1);
  $("#nBright").addEventListener("click", (e) => { e.stopPropagation(); S.sleep.bright = !S.sleep.bright; applyLook(); save(); fx("tick"); });
  $("#nOne").addEventListener("click", (e) => { e.stopPropagation(); S.sleep.one = !S.sleep.one; applyLook(); save(); fx("tick"); render(); });
  applyLook();
  // text sync: letters earlier or later, in 0.1 s steps, remembered
  const showSync = () => { $("#nSyncVal").textContent = S.sleep.sync >= 0 ? `letters ${S.sleep.sync.toFixed(1)} s ahead` : `letters ${(-S.sleep.sync).toFixed(1)} s behind`; };
  const syncBtn = (id, d) => $(id).addEventListener("click", (e) => {
    e.stopPropagation(); S.sleep.sync = Math.round(Math.max(-1, Math.min(3, (+S.sleep.sync || 0) + d)) * 10) / 10;
    showSync(); save(); fx("tick"); render();
  });
  syncBtn("#nLater", -0.1); syncBtn("#nEarlier", 0.1);
  showSync();
  let lastK = -2, shown = "";
  const render = (force = true) => {
    if (force) shown = "";
    renderText();
    const now = new Date();
    $("#nClock").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    $("#nLeft").textContent = Sleep.endAt ? `🌙 ${fmt(Sleep.endAt - Date.now())} left` : "🌙 no timer";
    const primer = Date.now() < Sleep.morseAt;
    night.classList.toggle("primer", primer);
    $("#nPhase").textContent = Sleep.interrupted ? "📞 Paused for a call or Siri · carries on by itself" : Sleep.paused ? "⏸ Paused" : primer ? `🫁 Breathe and relax · Morse starts in ${fmt(Sleep.morseAt - Date.now())}` : `${Sleep.o?.bike ? "🚲" : "📡"} ${Sleep.wpmNow()[0]} WPM · ${Sleep.cur?.rep ? `🔁 ${Sleep.cur.rep}/${Sleep.o.bikeRep} · round ${Math.ceil(Sleep.count / Sleep.o.bikeRep)}` : `sentence ${Sleep.count}`}`;
  };
  // the Morse text, checked every frame and redrawn only when the letter changes
  const renderText = () => {
    if (Sleep.clip && S.sleep.show) {
      const k = Sleep.markNow(), key = `${Sleep.count}:${k}`;
      if (key === shown) return;
      shown = key;
      const toks = tokenize(Sleep.cur?.text || "");
      if (S.sleep.one) { renderBig(toks, k); return; }
      const box = $("#nText");
      box.innerHTML = toks.map((x, i) => `<span class="${i < k ? "d" : i === k ? "c" : ""}">${x === " " ? " " : escapeHtml(x)}</span>`).join("");
      // big text overflows: keep the letter being sent in view
      if (k !== lastK) {
        lastK = k;
        const c = $(".c", box);
        if (c && box.scrollHeight > box.clientHeight) box.scrollTop = c.offsetTop - box.offsetTop - box.clientHeight / 3;
        else if (k < 0) box.scrollTop = 0;
      }
    } else { shown = ""; $("#nText").textContent = ""; $("#nBigChar").textContent = ""; $("#nBigWord").textContent = ""; }
  };
  // v1.20 (car): the letter being sent, as big as the screen allows, and its word underneath.
  // Same play-position sync as the sentence view (markNow), so it doesn't lag.
  const renderBig = (toks, k) => {
    const t = k >= 0 ? toks[k] : "";
    $("#nBigChar").textContent = t && t !== " " ? (t.startsWith("<") ? t.slice(1, -1) : t) : "";
    let a = k, b = k;
    if (k < 0 || toks[k] === " ") { $("#nBigWord").textContent = ""; return; }
    while (a > 0 && toks[a - 1] !== " ") a--;
    while (b < toks.length - 1 && toks[b + 1] !== " ") b++;
    $("#nBigWord").innerHTML = toks.slice(a, b + 1).map((x, i) => `<span class="${a + i < k ? "d" : a + i === k ? "c" : ""}">${escapeHtml(x)}</span>`).join("");
  };
  const textLoop = () => { if (!Sleep.on) return; if (!document.hidden) renderText(); requestAnimationFrame(textLoop); };
  Sleep.onItem = () => render();
  Sleep.onStop = (timerEnded) => {
    clearInterval(tick); night.classList.add("hidden"); document.body.classList.remove("sleeping"); behind(false);
    try { lock && lock.release(); } catch {}
    const mins = Math.round((Date.now() - Sleep.startedAt) / 60000);
    toast(timerEnded ? `😴 Sleep timer done. ${mins} min of dreamy Morse. 73!` : `🌙 Session ended after ${mins} min`, 3500);
    checkBadges(); renderHeader(); flushCelebrations();
  };
  Sleep.onBack = () => toast("▶ Back to the same sentence", 1800);
  Sleep.onPause = () => { $("#nPause").textContent = Sleep.paused ? "▶" : "⏸"; render(); };
  $("#nRepeat").addEventListener("click", (e) => {
    e.stopPropagation(); buzz();
    if (Sleep.repeat()) toast("🔁 Again", 900);
    else if (Sleep.on && Date.now() < Sleep.morseAt) toast(`🫁 Nothing to repeat yet: Morse starts in ${fmt(Sleep.morseAt - Date.now())}`, 2200);
  });
  // v1.20.1: while the night screen shows, VoiceOver and the keyboard can't wander into the app behind it
  const behind = (off) => { for (const el of $$("body > header, body > main, body > nav, #installHint")) el.inert = off; };
  const go = (opts) => {
    Sound.stop(); buzz();
    Sleep.start(opts);
    dim = false; night.classList.remove("dim", "hidden"); document.body.classList.add("sleeping"); behind(true);
    $("#nPause").textContent = "⏸";
    wake(); render(); tick = setInterval(() => render(false), 250); requestAnimationFrame(textLoop);
  };
  $("#slStart").addEventListener("click", () => go({ ...o }));
  $("#slStart2").addEventListener("click", () => go({ ...o }));
  // v1.14: the settings fold under "Customise"; it stays open or closed the way you left it
  const cz = $("#slCustomise");
  cz.open = !!S.ui.slOpen;
  cz.addEventListener("toggle", () => { if (S.ui.slOpen !== cz.open) { S.ui.slOpen = cz.open; save(); } });
  // bike: easy bedtime stories, loud, nothing else; your own sleep settings stay as they are
  $("#slBike").addEventListener("click", () => {
    go({ ...o, bike: true, source: "fables", easy: true, amb: "none", primer: 0, beatsUnder: false, vol: 100, drift: false, echo: false, timer: 0 });
    toast("🚲 Ride safe! Keep one ear free for traffic.", 3000);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Sleep.on) wake(); });
  $("#nStop").addEventListener("click", (e) => { e.stopPropagation(); Sleep.stop(false); });
  $("#nPause").addEventListener("click", (e) => { e.stopPropagation(); Sleep.pause(!Sleep.paused); e.target.textContent = Sleep.paused ? "▶" : "⏸"; render(); });
  $("#nEye").addEventListener("click", (e) => { e.stopPropagation(); S.sleep.show = !S.sleep.show; $("#slShow").checked = S.sleep.show; save(); render(); });
  night.addEventListener("click", () => { dim = !dim; night.classList.toggle("dim", dim); });
})();
