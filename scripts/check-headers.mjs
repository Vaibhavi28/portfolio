// Fails CI if vercel.json and public/_headers disagree on any security header.
import { readFileSync } from 'node:fs';

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
const fromVercel = Object.fromEntries(
  vercel.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key.toLowerCase(), h.value]),
);
const block = readFileSync('public/_headers', 'utf8')
  .split(/\n\s*\n/)
  .find((b) => /^\s*\/\*\s*$/m.test(b));
const fromFile = Object.fromEntries(
  block
    .split('\n')
    .filter((l) => /^\s+[\w-]+:/.test(l))
    .map((l) => {
      const i = l.indexOf(':');
      return [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()];
    }),
);
const keys = new Set([...Object.keys(fromVercel), ...Object.keys(fromFile)]);
let ok = true;
for (const k of keys) {
  if (fromVercel[k] !== fromFile[k]) {
    console.error(`Header mismatch: ${k}\n  vercel.json: ${fromVercel[k]}\n  _headers:    ${fromFile[k]}`);
    ok = false;
  }
}
if (!fromVercel['content-security-policy']?.includes("script-src 'self'")) {
  console.error('CSP must restrict scripts to self.');
  ok = false;
}
if (!ok) process.exit(1);
console.log(`Security headers in sync (${keys.size}).`);
