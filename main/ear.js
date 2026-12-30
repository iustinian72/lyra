// Lyra's ears: listens to a file, says what is wrong with its sound, and writes the FFmpeg filters that repair or change it.
// Pure calculations, no disk and no processes: engine.js brings the samples and runs the filters.
const Model = require('../ui/model.js');
const RATE = 48000;

/* ---------- measuring ---------- */
function fft(re, im) { // in place, length a power of two
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= n; l <<= 1) { const h = l >> 1, a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += l) { let r = 1, m = 0; for (let k = i; k < i + h; k++) { const x = re[k + h] * r - im[k + h] * m, y = re[k + h] * m + im[k + h] * r; re[k + h] = re[k] - x; im[k + h] = im[k] - y; re[k] += x; im[k] += y; const t = r * wr - m * wi; m = r * wi + m * wr; r = t; } } }
}
const db = p => 10 * Math.log10(p + 1e-14), pick = (l, q) => { const s = Float64Array.from(l).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
// Power spectra of one stretch of sound, n samples at a time.
function spectra(x, n) { const w = Float64Array.from({ length: n }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / n)), sum = n / 2, out = []; for (let at = 0; at + n <= x.length; at += n) { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) re[i] = x[at + i] * w[i] / sum; fft(re, im); const p = new Float64Array(n / 2 + 1); for (let k = 0; k <= n / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k]; out.push(p); } return out; }
const span = (p, a, b, n) => { let s = 0; for (let k = Math.max(1, Math.round(a * n / RATE)); k <= Math.min(p.length - 1, Math.round(b * n / RATE)); k++) s += p[k]; return s; };
const mean = l => { const o = new Float64Array(l[0].length); for (const p of l) for (let k = 0; k < o.length; k++) o[k] += p[k] / l.length; return o; };
const BANDS = [80]; while (BANDS.length < 15) BANDS.push(Math.round(1.5 * BANDS.at(-1) + 5)); // the fifteen bands of FFmpeg's noise filter
const edges = BANDS.map((c, i) => [i ? (BANDS[i - 1] + c) / 2 : 40, Math.min(23000, i < 14 ? (c + BANDS[i + 1]) / 2 : 23000)]);
// parts: [{ l, r }] stretches of samples (-1 to 1) from different places in one file.
function hear(parts) {
  const N = 2048, L = 16384, all = [], long = [], level = []; let top = 0, a = 0, b = 0, sl = 0, sr = 0, n = 0;
  for (const { l, r } of parts) for (let i = 0; i < l.length; i++) { top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); sl += l[i] * l[i]; sr += r[i] * r[i]; n++; }
  if (!n || top < 1e-4) return null; const dl = db(sl / n), dr = db(sr / n), side = dl - dr > 25 ? 'l' : dr - dl > 25 ? 'r' : '';
  for (const { l, r } of parts) { // sound cut off at the top: many samples pressed flat against the highest value
    if (top > .5) for (const x of [l, r]) for (let i = 0, run = 0; i <= x.length; i++) { const v = i < x.length ? Math.abs(x[i]) : 0; if (v > top * .96) run++; else { if (run > 3) a += run; run = 0; if (v > top * .88) b++; } }
    const m = Float64Array.from(l, (v, i) => side === 'l' ? v : side === 'r' ? r[i] : (v + r[i]) / 2), s = spectra(m, N); all.push(...s); long.push(...spectra(m, L)); level.push(s.map(p => span(p, 60, 1500, N) + 2 * span(p, 1500, 16000, N)));
  }
  const burst = a / (2 * n) > 4e-4 && a > 4 * b, loudest = f => { const v = f.filter(x => db(x) > -70); if (!v.length) return -80; const m = v.reduce((p, x) => p + x, 0) / v.length, g = v.filter(x => x > m / 10); return db(2 * g.reduce((p, x) => p + x, 0) / g.length); }, loud = loudest(level.flat());
  const power = all.map(p => span(p, 300, 20000, N)), alive = all.filter((_, i) => db(power[i]) > -95), aliveP = power.filter(p => db(p) > -95); if (alive.length < 4) return { loud, side, burst };
  // The quietest moments hold only the noise: its share in every band is the profile that will be taken away.
  const limit = pick(aliveP, .12), quiet = alive.filter((_, i) => aliveP[i] <= limit), q = mean(quiet), strong = pick(aliveP, .9), f = mean(alive.filter((_, i) => aliveP[i] >= strong)), per = (p, [lo, hi]) => { const k0 = Math.max(1, Math.round(lo * N / RATE)), k1 = Math.max(k0 + 1, Math.round(hi * N / RATE)); let s = 0; for (let k = k0; k <= k1; k++) s += p[k]; return db(s / (k1 - k0 + 1) * (N / 2)); };
  const bn = edges.map(e => Math.round(Math.min(per(q, e), per(f, e) - 9) * 10) / 10), nf = pick(bn, .5), floor = db(2 * limit), gap = db(strong) - db(limit); let geo = 0, sum = 0, bins = 0;
  for (let k = 12; k < 230; k++) { let near = 0; for (let j = k - 3; j <= k + 3; j++) near += q[j] / 7; geo += Math.abs(db(q[k]) - db(near)); bins++; } const rough = geo / bins; // noise is smooth from tone to tone, music is not
  // Hiss is judged above 370 Hz and by the usual tone of every band, so hum and wind are not taken for it.
  const hiss = db(2 * edges.slice(4).reduce((s, [lo, hi]) => { const k0 = Math.round(lo * N / RATE), k1 = Math.round(hi * N / RATE); return s + pick(q.subarray(k0, k1 + 1), .5) * (k1 - k0 + 1); }, 0)), noisy = hiss > -61 && gap > 9 && rough < 0.75;
  // The hiss of a tape is as strong in high tones as in the middle ones, and the same everywhere. A fan or a street is not.
  const calmest = parts.length < 2 ? [0] : level.map((_, i) => { const n = all.length / parts.length, l = all.slice(Math.round(i * n), Math.round((i + 1) * n)).map(p => span(p, 4000, 14000, N)).filter(x => db(x) > -95); return db(pick(l, .1)); }), tape = noisy && per(q, [7000, 12000]) > per(q, [1000, 2000]) - 6 && Math.max(...calmest) - Math.min(...calmest) < 5;
  let hum = 0, windy = false; if (long.length) {
    const lp = long.map(p => span(p, 40, 8000, L)), lq = pick(lp, .3), calm = long.filter((_, i) => lp[i] <= lq), s = mean(calm), at = k => k * L / RATE, peak = h => { const c = Math.round(at(h)); let p = 0; for (let k = c - 1; k <= c + 1; k++) p = Math.max(p, s[k]); const near = []; for (let k = 4; k <= 8; k++) near.push(s[c - k] ?? 0, s[c + k]); return db(2.5 * p) > -68 && calm.every(l => db(Math.max(l[c - 1], l[c], l[c + 1])) > db(p) - 6) ? db(p) - db(pick(near, .6)) : 0; }; // hum never stops and never changes; a low note does
    const score = g => { const h = [1, 2, 3, 5].map(k => peak(g * k)); return h.filter(x => x > 13).length > 1 ? h.reduce((x, y) => x + Math.max(0, y), 0) : 0; }, h50 = score(50), h60 = score(60); hum = gap > 9 && (h50 || h60) ? (h50 >= h60 ? 50 : 60) : 0;
    const w = mean(long.filter((_, i) => span(long[i], 12, 110, L) >= pick(long.map(p => span(p, 12, 110, L)), .7))), deep = db(2 * span(w, 12, 50, L)); windy = !hum && deep > -44 && deep > db(2 * span(w, 56, 110, L)) && deep > db(2 * span(w, 200, 4000, L)) - 6;
  }
  const each = level.map(loudest).filter(x => x > -60), dull = loud > -55 && gap > 25 && db(span(f, 2500, 6000, N)) < db(span(f, 200, 1000, N)) - 34;
  return { loud: Math.round(loud * 10) / 10, floor: Math.round(floor), gap: Math.round(gap), rough: Math.round(rough * 10) / 10, side, burst, nf, bn, noisy, tape, hum, windy, dull, faint: loud < -33, uneven: each.length > 1 && Math.max(...each) - Math.min(...each) > 10 };
}

/* ---------- repairing ---------- */
const POWER = { 1: [12, 3], 2: [24, 7.5], 3: [34, 10] }, cap = (v, a, b) => Math.min(b, Math.max(a, v)); // how much noise is taken away, and how far above the measured noise
// FFmpeg's noise filter gives the sound back 25 ms late: a little silence is added at the end and the same amount removed at the start.
const quieter = f => { const [nr, up] = POWER[f.noise] || POWER[2]; let how; if (f.bn) { const nf = cap(f.nf + up, -80, -20); how = `nf=${nf.toFixed(1)}:nt=c:bn=${f.bn.map(v => cap(v + up - nf, -24, 24).toFixed(1)).join('|')}`; } else how = 'nf=-38:tn=1'; return [`apad=pad_dur=0.025`, `afftdn=nr=${nr}:${how}`, 'atrim=start=0.025', 'asetpts=PTS-STARTPTS']; };
// Repairs that depend on the file: they come first, before cuts are joined.
function first(f) {
  if (!f) return []; return [f.side && `pan=stereo|c0=c${f.side === 'l' ? 0 : 1}|c1=c${f.side === 'l' ? 0 : 1}`, f.burst && 'adeclip=t=5:n=500:w=20:o=50:a=4', f.burst && 'volume=0.5', f.clicks && 'adeclick=t=4:w=40', ...(f.wind ? ['highpass=f=90', 'highpass=f=90'] : []), ...(f.hum ? [1, 2, 3, 4, 5, 6, 8, 10].map(k => `bandreject=f=${f.hum * k}:t=h:w=3`) : []), ...(f.noise ? quieter(f) : [])].filter(Boolean);
}
// Repairs that need the whole film: clearer voices and even volume.
const later = r => [...(r.clear ? ['equalizer=f=280:t=q:w=0.9:g=-2', 'equalizer=f=3200:t=q:w=0.8:g=4.5', 'deesser=i=0.25'] : []), ...(r.even ? ['dynaudnorm=f=300:g=13:p=0.85:m=10:t=0.004', `aresample=${RATE}`] : [])];
const NAME = { highpass: f => `highpass=f=${f}:t=q:w=0.707`, lowpass: f => `lowpass=f=${f}:t=q:w=0.707`, peaking: (f, q, g) => `equalizer=f=${f}:t=q:w=${q}:g=${g}`, lowshelf: (f, _q, g) => `lowshelf=f=${f}:t=s:w=1:g=${g}`, highshelf: (f, _q, g) => `highshelf=f=${f}:t=s:w=1:g=${g}` };
const pitch = p => p === 1 ? [] : [`rubberband=pitch=${p.toFixed(4)}:pitchq=quality`];
function colour(t) { return t ? [...t.eq.map(([k, f, q, g]) => NAME[k](f, q, g)), t.taps.length && `aecho=1:1:${t.taps.map(x => x[0]).join('|')}:${t.taps.map(x => x[1]).join('|')}`, t.level !== 1 && `volume=${t.level}`, ...pitch(t.pitch)].filter(Boolean) : []; }
// The volume of one piece while it plays: parts made silent, quieter or louder. t: seconds since the piece began.
const part = (r, from) => `clip((min(t-${(r.a - from).toFixed(4)},${(r.b - from).toFixed(4)}-t)+${Model.RAMP})/${Model.RAMP},0,1)`;
const moving = e => `volume='${e}':eval=frame`, FINE = 'asetnsamples=n=240:p=0'; // short steps, so the edges fall where they were put
function bits(level, list, from) { return [...(level !== 1 ? [`volume=${level.toFixed(3)}`] : []), ...(list.length ? [FINE, moving(list.map(r => `(1+(${Model.BIT[r.m]}-1)*${part(r, from)})`).join('*'))] : [])]; }
const beeps = (list, from, len) => { const l = list.filter(r => r.m === 'beep'); return l.length ? `sine=f=1000:r=${RATE}:d=${len.toFixed(4)},${FINE},${moving(`1.8*min(1,${l.map(r => part(r, from)).join('+')})`)}` : null; }; // the generator is quiet by itself (an eighth of full), so it is raised
// Film and songs under recorded voices.
function under(voices) { return voices.length ? [FINE, moving(voices.map(l => `(1-${(1 - Model.UNDER).toFixed(2)}*clip((min(t-${l.at.toFixed(4)},${l.to.toFixed(4)}-t)+${Model.SLIDE})/${Model.SLIDE},0,1))`).reduce((a, b) => `min(${a},${b})`))] : []; }
module.exports = { hear, first, later, colour, pitch, bits, beeps, under, RATE };
