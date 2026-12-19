// Sets the app version everywhere it appears, in one go:
//   node tools/release.js 1.22.0
// index.html: every ?v= and the footer. sw.js: the cache name and every ?v= in FILES.
// It also checks that every script and style index.html loads is in the offline list.
"use strict";
const fs = require("fs"), path = require("path");
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || "")) { console.error("Usage: node tools/release.js 1.22.0"); process.exit(1); }
const root = path.join(__dirname, "..");
const edit = (f, fn) => { const p = path.join(root, f), a = fs.readFileSync(p, "utf8"), b = fn(a); fs.writeFileSync(p, b); return b; };
const ver = /\d+\.\d+\.\d+/.source;

const html = edit("index.html", (s) => s
  .replace(new RegExp(`\\?v=${ver}`, "g"), `?v=${v}`)
  .replace(new RegExp(`· v${ver} ·`), `· v${v} ·`));
const sw = edit("sw.js", (s) => s
  .replace(new RegExp(`ditdahdojo-${ver}`), `ditdahdojo-${v}`)
  .replace(new RegExp(`\\?v=${ver}`, "g"), `?v=${v}`));

const loaded = [...html.matchAll(/(?:src|href)="([^"]+\?v=[^"]+)"/g)].map((m) => m[1]);
const missing = loaded.filter((f) => !sw.includes(`"${f}"`));
if (!html.includes(`· v${v} ·`)) missing.push("(footer version in index.html)");
if (missing.length) { console.error("Not in sw.js FILES:", missing.join(", ")); process.exit(1); }
console.log(`Version ${v}: ${loaded.length} files in index.html and sw.js`);
