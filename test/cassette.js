// A worn cassette, made from a clean recording: hiss from start to end, moments where the tape leaves the head, lost treble, hum of the player,
// clicks, a crooked head, unsteady speed. Always the same for the same seed, so results can be compared with the clean original.
const T = require('../main/tape.js'), R = T.RATE, SPEED = .0476; // metres of tape in a second
function dice(seed) { let s = seed; const u = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; return { u, n: () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()) }; }
// Filters sound by a curve: gain(frequency, seconds, channel).
const curve = (l, r, gain) => T.frames(l, r, 512, 64, (_f, re, im, t) => { for (let k = 1; k < 256; k++) { const m = 512 - k, f = k * R / 512, a = gain(f, t, 0), b = gain(f, t, 1), lr = (re[k] + re[m]) / 2, li = (im[k] - im[m]) / 2, rr = (im[k] + im[m]) / 2, ri = (re[m] - re[k]) / 2; re[k] = a * lr - b * ri; im[k] = a * li + b * rr; re[m] = a * lr + b * ri; im[m] = -a * li + b * rr; } });
function read(x, p) { const i = Math.floor(p), f = p - i; if (i < 8 || i > x.length - 9) return x[i] || 0; let s = 0, w = 0; for (let j = -7; j <= 8; j++) { const d = j - f, v = Math.abs(d) < 1e-9 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d) * (.5 + .5 * Math.cos(Math.PI * d / 8.5)); s += x[i + j] * v; w += v; } return s / w; }
// o: { hiss: dB, gaps: how many in a minute, dull: Hz, hum: dB, clicks: in a minute, tilt: samples between channels, wow: %, speed, mono, floor }
function cassette(l, r, o = {}, seed = 11) {
  const d = dice(seed), n = l.length, gaps = [], sec = n / R; l = Float32Array.from(l); r = Float32Array.from(r);
  if (o.dull) ({ l, r } = curve(l, r, f => 1 / Math.sqrt(1 + (f / o.dull) ** 4)));
  const hiss = o.hiss == null ? 0 : 10 ** (o.hiss / 20); if (hiss) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const p = d.n(), q = d.n(); l[i] += hiss * (p + .35 * (a = .97 * a + .25 * d.n())); r[i] += hiss * (q + .35 * (b = .97 * b + .25 * d.n())); } }
  if (o.gaps) { const m = Math.round(o.gaps * sec / 60); for (let i = 0; i < m; i++) { const deep = d.u() < .35; gaps.push({ t: 1.5 + (i + .15 + .7 * d.u()) * (sec - 3) / m, len: .012 + .16 * d.u() ** 1.6, h: (deep ? 22 : 7) + 9 * d.u(), c: o.both ? 2 : d.u() < .4 ? 2 : d.u() < .5 ? 0 : 1 }); }
    // The further the tape is from the head (h: thousandths of a millimetre), the more is lost, and high sounds go first.
    ({ l, r } = curve(l, r, (f, t, c) => { let g = 1; for (const q of gaps) { if (q.c !== 2 && q.c !== c) continue; const x = Math.min(t - q.t, q.t + q.len - t) / .006 + .5; if (x <= 0) continue; const h = q.h * 1e-6 * Math.min(1, x); g *= 10 ** (-(54.6 * h * f / SPEED + h * 4e5) / 20); } return Math.max(g, 1e-4); })); }
  if (o.tilt) { const x = r; r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = read(x, i - o.tilt); }
  if (o.wow) { const a = o.wow / 100, shift = t => R * a * (Math.cos(2 * Math.PI * .8 * t) / (2 * Math.PI * .8) + .35 * Math.cos(2 * Math.PI * 5.1 * t) / (2 * Math.PI * 5.1)), x = l, y = r; l = new Float32Array(n); r = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i + shift(i / R) - shift(0); l[i] = read(x, p); r[i] = read(y, p); } }
  const hum = o.hum == null ? 0 : 10 ** (o.hum / 20), f0 = o.hz || 50, H = [1, .5, .6, .2, .3, 0, .15]; const floor = 10 ** ((o.floor ?? -78) / 20);
  for (let i = 0; i < n; i++) { let h = 0; if (hum) for (let k = 0; k < 7; k++) h += H[k] * Math.sin(2 * Math.PI * f0 * (k + 1) * i / R + k); l[i] += hum * h + floor * d.n(); r[i] += hum * h * .8 + floor * d.n(); }
  if (o.clicks) for (let i = 0, m = Math.round(o.clicks * sec / 60); i < m; i++) { const p = Math.floor(R * (1 + d.u() * (sec - 2))), a = (.12 + .3 * d.u()) * (d.u() < .5 ? -1 : 1), w = 4 + Math.floor(30 * d.u()); for (let j = 0; j < w; j++) { const v = a * Math.cos(j * 1.1) * Math.exp(-3 * j / w); l[p + j] += v; r[p + j] += v * .8; } }
  for (let i = 0; i < n; i++) { l[i] = Math.max(-1, Math.min(1, l[i])); r[i] = Math.max(-1, Math.min(1, r[i])); } return { l, r, gaps };
}
module.exports = { cassette, curve, dice, read };
