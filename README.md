# Dit Dah Dojo · Morse Trainer

A fun Morse code trainer for iPhone (works in any browser). Live at https://wolftronixsd.github.io/morse-trainer/

Open it in Safari, tap **Share → Add to Home Screen**, and it runs full screen and offline.

- 🎧 Copy: groups of 5 (letters, numbers, mixed, punctuation, Koch), words, callsigns, your own text, scored with a diff
- 📻 QSO simulator (rag chew, quick 5NN, contest) with a pop quiz
- ⚡ Games: Reflex and Callsign Sprint, each with letters, numbers or letters + numbers mixed, plus 🔑 straight key, iambic paddles and the mic decoder
- 👁️ Signal display: oscilloscope, flashing signal lamp, paper tape, waterfall or ripples in any color, plus a full-screen flash and a light-only mode for reading Morse by eye
- 🎙️ Mic decoder: hold the phone near a rig or speaker and it decodes the Morse it hears
- 🐺 Wolf mascot (tap it) and haptic feedback on iPhone (iOS 18+) and Android
- 🚗 Bike ride in the car: one giant letter on the night screen, 🔁 Repeat, and ⏮ / ⏭ on the steering wheel or CarPlay repeat or skip a sentence
- 🌙 Sleep mode (Start up top, everything else folded under Customise): easy news, Wikipedia or bedtime fables in slow Morse with a sleep timer and fade out, an optional binaural relax primer (alpha, theta, delta), ocean, rain, fire or space sounds, and a dark night screen
- 📖 Chart and refresher guide (on the Me tab): letters, numbers, prosigns (VVV, BT, BK, KN, AR, SK…), ham lingo, Q codes and annotated sample QSOs
- 🔦 Phone flashlight blinks along with the Morse (Android Chrome; iPhone browsers do not allow it)
- 🎯 Weak-letter drills: every miss in Copy, Reflex and Call Sprint is tracked, and 🎯 modes bring your weakest characters up more often
- 🎯 Speed goal: set a target WPM, every 90%+ copy steps the Farnsworth spacing (then the letters) up by 1 WPM, charted on Me
- 📡 Real-band practice in Call Sprint and QSOs: QRM from nearby stations, deep QSB fading and a pileup of other callers
- ☀️ Two-minute warm-up: one tap on Copy plays a short mix of your weak letters, mix-ups, a few common words and a callsign (bonus XP once a day)
- 🔀 Mix-up drill: the app notes what you typed instead (B heard as 6) and drills each pair side by side
- 📻 My station: save your callsign, name and QTH once and hear your own call in Copy, Call Sprint, the key and every QSO
- 🗣️ Common words at speed (Games): the 100 most used ham words and abbreviations, ten lessons, heard as whole sounds
- 📞 Calls and Siri in the car: Sleep and Bike ride pause when iOS takes the sound and replay the same sentence when it comes back
- 💾 Backup and restore: save your progress to a file (Files or iCloud Drive) so a Safari data wipe can't take it
- 🏆 XP, ranks, badges, daily streak, themes, Farnsworth, QRN and QSB

Plain static files: `index.html`, `style.css`, `morse.js` (Morse table, sound, generators), `dsp.js` (tone filter, runs in an AudioWorklet), `decoder.js` (adaptive mic decoder), `lingo.js` (guide), `app.js` (shared state, XP, player, weak letters, speed goal), `copy.js`, `qso.js`, `games.js` (Reflex, Call Sprint, key, mic), `me.js` (Me, settings, tabs, start-up), `viz.js` (signal display), `sleep.js`, `sw.js` (offline).
Release: `node tools/release.js 1.23.0` sets the version in `index.html` and `sw.js`. Test: `node tools/smoke/smoke.js` (iPhone 13 in headless Chrome, needs Playwright) and `node tools/decoder-bench/bench.js`.
