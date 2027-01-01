// Short accidents in a recording: ticks and crackle, pops, a knocked microphone, squeaks, and moments when the sound is cut off or sinks.
// Pure calculations on samples. Every repair first asks what is usual in this recording, and touches only what is far from it.
const T = require('./tape.js'), { RATE, clamp, at, plan, fft } = T, db = p => 10 * Math.log10(p + 1e-14), ms = t => Math.round(t * RATE / 1000);

/* ---------- filling a short hole ---------- */
// The missing samples that fit best, all at once, to what comes before and after (least squares, Janssen). Far better than continuing from one side.
function weave(x, a, b, order, ctx, turns = 2) {
  const n = b - a, A = Math.max(0, a - ctx), Z = Math.min(x.length, b + ctx); if (a - A < order * 2 || Z - b < order * 2) return T.bridge(x, a, b, order, ctx); const y = Float64Array.from(x.subarray(A, Z)), o = a - A, first = T.bridge(x, a, b, order, Math.min(ctx, a, x.length - b)); if (!first) return null; y.set(first, o); const p = order, g = new Float64Array(p + 1), R = Array.from({ length: n }, () => new Float64Array(p + 1)), v = new Float64Array(n);
  for (let turn = 0; turn < turns; turn++) {
    const c = T.burg(y, 0, y.length, p); for (let d = 0; d <= p; d++) { let s = 0; for (let k = 0; k + d <= p; k++) s += c[k] * c[k + d]; g[d] = s; } g[0] *= 1 + 1e-7;
    for (let i = 0; i < n; i++) { let s = 0; for (let d = 1; d <= p; d++) { const l = o + i - d, r = o + i + d; if (l < o) s -= g[d] * y[l]; if (r >= o + n) s -= g[d] * y[r]; } v[i] = s; }
    for (let i = 0; i < n; i++) { const Ri = R[i]; for (let j = Math.max(0, i - p); j <= i; j++) { const Rj = R[j]; let s = g[i - j]; for (let k = Math.max(0, i - p, j - p); k < j; k++) s -= Ri[i - k] * Rj[j - k]; if (i === j) Ri[0] = Math.sqrt(Math.max(s, 1e-12)); else Ri[i - j] = s / Rj[0]; } }
    for (let i = 0; i < n; i++) { let s = v[i]; for (let k = Math.max(0, i - p); k < i; k++) s -= R[i][i - k] * v[k]; v[i] = s / R[i][0]; } for (let i = n - 1; i >= 0; i--) { let s = v[i]; for (let k = i + 1; k <= Math.min(n - 1, i + p); k++) s -= R[k][k - i] * v[k]; v[i] = s / R[i][0]; } for (let i = 0; i < n; i++) y[o + i] = clamp(v[i], -1.5, 1.5);
  }
  return Float32Array.from(y.subarray(o, o + n));
}
/* ---------- ticks and crackle ---------- */
// What cannot be foretold from the samples before it. Each stretch is foretold by its own rule.
function surprise(x) {
  const B = 2048, P = 32, n = x.length, e = new Float32Array(n), sig = [], ac = new Float64Array(P + 1), c = new Float64Array(P + 1), t = new Float64Array(P + 1), w = plan(B * 2).hann;
  for (let a = 0; a < n; a += B) { const s = clamp(a - B / 2, 0, Math.max(0, n - 2 * B)); for (let k = 0; k <= P; k++) { let v = 0; for (let i = k; i < 2 * B && s + i < n; i++) v += x[s + i] * w[i] * x[s + i - k] * w[i - k]; ac[k] = v; } let E = ac[0] * 1.00001 + 1e-9; c.fill(0); c[0] = 1; for (let m = 1; m <= P; m++) { let v = ac[m]; for (let i = 1; i < m; i++) v += c[i] * ac[m - i]; const k = -v / E; t.set(c); for (let i = 1; i < m; i++) c[i] = t[i] + k * t[m - i]; c[m] = k; E *= 1 - k * k; } const v = []; for (let i = a; i < Math.min(n, a + B); i++) { let q = x[i]; if (i >= P) for (let k = 1; k <= P; k++) q += c[k] * x[i - k]; e[i] = q; if (i & 1) v.push(Math.abs(q)); } sig.push(1.4826 * at(v, .5) + 1e-6); }
  return { e, sig, B };
}
function ticks(x, o = {}) { // one pass; the loudest are judged first, and those already found no longer hide the others
  const { k = 7, low = .0012, lone = 2.3, among = 1.7, most = 260 } = o, { e, sig, B } = surprise(x), n = x.length, near = ms(1.1), side = ms(6), wide = ms(32), peaks = [], out = Float32Array.from(x), where = [], taken = new Uint8Array(n); let count = 0;
  const top = new Float32Array(Math.ceil(n / near)); for (let i = 0; i < n; i++) { const v = Math.abs(e[i]), q = i / near | 0; if (v > top[q]) top[q] = v; }
  for (let i = near; i < n - near; i++) { const v = Math.abs(e[i]); if (v < low || v < k * sig[i / B | 0]) continue; let p = i; for (let j = i; j < Math.min(n, i + near); j++) if (Math.abs(e[j]) > Math.abs(e[p])) p = j; peaks.push([p, Math.abs(e[p])]); i = p + near; } peaks.sort((a, b) => b[1] - a[1]);
  for (const [p, V] of peaks) {
    if (taken[p]) continue; let m = 0; for (let j = Math.max(0, p - side); j < Math.min(n, p + side); j++) if (Math.abs(j - p) > near && !taken[j]) m = Math.max(m, Math.abs(e[j])); if (V < lone * m) continue; // the voice strikes again and again, a tick is alone
    const l = []; for (let q = Math.max(0, (p - wide) / near | 0); q < Math.min(top.length, (p + wide) / near | 0); q++) if (Math.abs(q * near + near / 2 - p) > near * 1.5 && !taken[q * near + (near >> 1)]) l.push(top[q]); l.sort((a, b) => b - a); if (V < among * (l[3] || 0)) continue;
    const s0 = sig[p / B | 0], s = V < 40 * s0 && V < .03 ? Math.max(s0, V * .2 / 3.5) : s0; let a = p, b = p; for (let j = p, q = 0; j < Math.min(n, p + most) && q < (V < .12 ? 4 : 10); j++) if (Math.abs(e[j]) > 3.5 * s) { b = j; q = 0; } else q++; for (let j = p, q = 0; j > Math.max(0, p - most) && q < 7; j--) if (Math.abs(e[j]) > 3.5 * s) { a = j; q = 0; } else q++; a = Math.max(0, a - 2); b = Math.min(n, b + (V < .12 ? 2 : 4)); if (b - a > most) continue;
    const y = weave(out, a, b, 80, 700); if (!y) continue; let g = 0; for (let j = a; j < b; j++) g += (out[j] - y[j - a]) ** 2; if (g < 10 * s0 * s0 * (b - a)) continue; out.set(y, a); taken.fill(1, a, b); where.push(p); count++;
  }
  return { x: out, count, where: where.sort((a, b) => a - b) };
}

/* ---------- low sound: pops and knocks ---------- */
// A low copy of the sound, kept at a small rate. up() brings it back in full.
function lower(x, D) { const n = x.length, half = 4 * D, h = new Float64Array(2 * half + 1); let s = 0; for (let i = -half; i <= half; i++) { const z = i / (D * 1.6), v = (Math.abs(z) < 1e-9 ? 1 : Math.sin(Math.PI * z) / (Math.PI * z)) * (.5 + .5 * Math.cos(Math.PI * i / (half + 1))); h[i + half] = v; s += v; } const m = Math.ceil(n / D) + 1, o = new Float32Array(m); for (let k = 0; k < m; k++) { let v = 0; const c = k * D; for (let i = Math.max(-half, -c); i <= half && c + i < n; i++) v += x[c + i] * h[i + half]; o[k] = v / s; } const up = (y, a = 0, b = n) => { const r = new Float32Array(b - a); for (let i = a; i < b; i++) { let v = 0; for (let k = Math.max(0, Math.ceil((i - half) / D)); k <= Math.min(m - 1, Math.floor((i + half) / D)); k++) v += y[k] * h[i - k * D + half]; r[i - a] = v * D / s; } return r; }; return { o, up, D }; }

/* ---------- events: where something loud and low begins at once ---------- */
// Low sound below every voice. Speech and most music leave it nearly empty; a pop or a knock fills it at once.
function thumps(x) {
  const lo = lower(x, 16), y = lo.o, fr = RATE / 16, H = 12, F = Math.floor(y.length / H); const e = new Float32Array(F), v = new Float32Array(F); let a = 0, b = 0; const k = Math.exp(-2 * Math.PI * 70 / fr);
  for (let f = 0; f < F; f++) { let s = 0, q = 0; for (let i = f * H; i < f * H + H; i++) { a = a * k + y[i] * (1 - k); b = b * k + a * (1 - k); s += b * b; q += y[i] * y[i]; } e[f] = db(s / H); v[f] = db(q / H); }
  const sec = H / fr, usual = at(e, .8), W = Math.round(2 / sec), out = []; // steps of four milliseconds
  for (let f = 4; f < F - 2; f++) {
    if (e[f] < -50 || e[f] < usual + 7) continue; let before = Infinity; for (let j = Math.max(0, f - 5); j < f - 1; j++) before = Math.min(before, e[j]); if (e[f] - before < 9) continue; // begins at once
    let p = f; while (p < F - 1 && p < f + 12 && e[p + 1] > e[p]) p++; const near = []; for (let j = Math.max(0, f - W); j < Math.min(F, p + W); j += 2) if (j < f - 2 || j > p + 60) near.push(e[j]); const own = at(near, .9); let fall = e[p]; for (let j = p; j < Math.min(F, p + 45); j++) fall = Math.min(fall, e[j]); if (e[p] < own + (usual > -48 ? 9.5 : 7) || fall > e[p] - 12) { f = p; continue; } // a note rings on, a knock does not
    let z = p, low = 0; while (z < F - 1 && z < p + 400 && low < 4) { z++; if (e[z] < Math.max(own + 5, e[p] - 20)) low++; else low = 0; } out.push({ a: (f - 3) * sec, b: z * sec, top: e[p], over: e[p] - own }); f = z;
  }
  return out.reduce((l, q) => { const p = l.at(-1); if (p && q.a - p.b < .05) { p.b = q.b; p.top = Math.max(p.top, q.top); } else l.push(q); return l; }, []);
}
// What the pop or knock covered is made up again: low sound from both sides of it, higher sound kept down to what is usual around it.
function thump(x) {
  const ev = thumps(x), out = Float32Array.from(x), n = x.length; if (!ev.length) return { x: out, count: 0, ev }; const D = 32, lo = lower(x, D), y = Float32Array.from(lo.o), fr = RATE / D;
  for (const q of ev) { if (q.b - q.a > .35) { q.long = true; continue; } const a = Math.max(0, Math.round(q.a * fr) - 1), b = Math.min(y.length, Math.round(q.b * fr) + 2), z = weave(y, a, b, 60, 400, 2); if (!z) continue; y.set(z, a); q.done = true; }
  const diff = y.map((v, i) => v - lo.o[i]); for (const q of ev) if (q.done) { const a = Math.max(0, ms(q.a * 1000 - 20)), b = Math.min(n, ms(q.b * 1000 + 30)), z = lo.up(diff, a, b); for (let i = a; i < b; i++) if (!q.seen) out[i] += z[i - a]; }
  return { x: clampTo(out, ev), count: ev.length, ev };
}
// Above the low band: in the moment of a knock no tone may be louder than it usually is just before and after.
function clampTo(out, ev) {
  const N = 1024, H = 128, K = N / 2 + 1, n = out.length, p = plan(N), g = 1 / (N * N / H / 2), at0 = (i, re, im, src) => { for (let k = 0; k < N; k++) { const j = i + k; re[k] = j >= 0 && j < n ? src[j] * p.root[k] : 0; im[k] = 0; } fft(p, re, im); }, re = new Float64Array(N), im = new Float64Array(N);
  for (const q of ev) {
    const a = ms(q.a * 1000), b = Math.min(ms(q.b * 1000), a + ms(q.long ? 3000 : 160)), side = [[], []]; for (const [s, from, to] of [[0, a - N - 24 * H, a - N], [1, b, b + 24 * H]]) for (let i = from; i <= to; i += H * 2) { if (i < 0 || i + N > n) continue; at0(i, re, im, out); side[s].push(Float64Array.from({ length: K }, (_, k) => re[k] * re[k] + im[k] * im[k])); } if (!side[0].length || !side[1].length) continue;
    const top = [0, 1].map(s => { const m = new Float64Array(K); for (let k = 0; k < K; k++) m[k] = at(side[s].map(f => f[k]), .7); return m; }), add = new Float32Array(b - a + 2 * N);
    for (let i = a - N + H; i < b; i += H) { at0(i, re, im, out); const u = clamp((i + N / 2 - a) / Math.max(1, b - a), 0, 1); for (let k = 1; k < K - 1; k++) { let m = 0; for (let j = Math.max(1, k - 1); j <= Math.min(K - 2, k + 1); j++) m = Math.max(m, top[0][j] * (1 - u) + top[1][j] * u, Math.min(top[0][j], top[1][j])); const P = re[k] * re[k] + im[k] * im[k], G = P > m * 1.5 ? Math.sqrt(m * 1.5 / P) : 1; re[k] *= G - 1; im[k] *= G - 1; re[N - k] = re[k]; im[N - k] = -im[k]; } re[0] = im[0] = re[N / 2] = im[N / 2] = 0; fft(p, im, re); for (let k = 0; k < N; k++) { const j = i + k - a + N; if (j >= 0 && j < add.length) add[j] += re[k] * p.root[k] * g; } }
    for (let j = 0; j < add.length; j++) { const i = a - N + j; if (i >= 0 && i < n) out[i] += add[j]; }
  } return out;
}

/* ---------- squeaks ---------- */
// A thin tone that stands far above everything around it, and slides. Voices and instruments come with a whole ladder of tones; where such ladders are usual, nothing is touched.
function squeaks(x) {
  const N = 2048, H = 512, K = N / 2 + 1, n = x.length, p = plan(N), F = Math.ceil((n + N) / H), re = new Float64Array(N), im = new Float64Array(N), L = new Float64Array(K), from = Math.round(950 * N / RATE), to = Math.round(9000 * N / RATE), open = [], done = []; let busy = 0, alive = 0;
  const S = new Float64Array(K + 1); for (let f = 0; f < F; f++) { const a = f * H - N + H; for (let i = 0; i < N; i++) { const j = a + i; re[i] = j >= 0 && j < n ? x[j] * p.hann[i] : 0; im[i] = 0; } fft(p, re, im); for (let k = 0; k < K; k++) { const P = re[k] * re[k] + im[k] * im[k]; L[k] = db(P / (N * N / 8)); S[k + 1] = S[k] + L[k]; } let e = -99; for (let k = 8; k < 340; k += 1) e = Math.max(e, L[k]); if (e > -66) alive++;
    const hit = []; for (let k = from; k < to; k++) { if (L[k] < -66 || L[k] < L[k - 1] || L[k] < L[k + 1]) continue; const mean = (S[k + 31] - S[k - 30]) / 61; if (L[k] - mean < 20) continue; let side = -99; for (let j = 5; j <= 22; j++) side = Math.max(side, L[k - j], L[k + j]); if (L[k] - side < 11) continue; hit.push({ k, v: L[k] }); } if (hit.length) busy++;
    for (const t of open) { let b = null; for (const h of hit) if (!h.used && Math.abs(h.k - t.k) <= 5 && (!b || h.v > b.v)) b = h; if (b) { b.used = true; for (let g = t.last + 1; g < f; g++) t.at.push([g, Math.round((t.k + b.k) / 2)]); t.at.push([f, b.k]); t.k = b.k; t.last = f; } } for (let i = open.length - 1; i >= 0; i--) if (f - open[i].last > 3) done.push(...open.splice(i, 1)); for (const h of hit) if (!h.used) open.push({ k: h.k, last: f, at: [[f, h.k]] });
  } done.push(...open); const l = done.filter(t => t.at.length >= 5), glide = l0 => l0.filter(t => { const k = t.at.map(v => v[1]); return Math.max(...k) - Math.min(...k) >= 2; }), share = l.reduce((s, t) => s + t.at.length, 0) / Math.max(1, alive); return { list: glide(l), share, N, H }; // a string rings at one height; a squeak slides
}
function squeak(x) {
  const q = squeaks(x), out = Float32Array.from(x); if (!q.list.length || q.share > .7) return { x: out, count: 0, share: q.share }; const { N, H } = q, K = N / 2 + 1, n = x.length, p = plan(N), by = new Map(), g = 1 / (N * N / H / 2), re = new Float64Array(N), im = new Float64Array(N);
  for (const t of q.list) for (const [f, k] of [...t.at, [t.at[0][0] - 1, t.at[0][1]], [t.at[0][0] - 2, t.at[0][1]], [t.at.at(-1)[0] + 1, t.at.at(-1)[1]], [t.at.at(-1)[0] + 2, t.at.at(-1)[1]]]) { if (!by.has(f)) by.set(f, []); by.get(f).push(k); }
  for (const [f, ks] of by) { const a = f * H - N + H; for (let i = 0; i < N; i++) { const j = a + i; re[i] = j >= 0 && j < n ? x[j] * p.root[i] : 0; im[i] = 0; } fft(p, re, im); const P = k => re[k] * re[k] + im[k] * im[k], G = new Map(), soft = (k, w) => { if (k + 24 >= K) return; const l = []; for (let j = w + 1; j <= w + 14; j++) l.push(P(Math.max(1, k - j)), P(k + j)); const m = at(l, .5) * 1.2; for (let j = -w; j <= w; j++) { const v = P(k + j); if (v > m) G.set(k + j, Math.min(G.get(k + j) ?? 1, Math.sqrt(m / v))); } }; for (const k of ks) { soft(k, 5); for (const h of [2, 3]) { let b = k * h; if (b + 30 >= K) continue; for (let j = -h * 2; j <= h * 2; j++) if (P(k * h + j) > P(b)) b = k * h + j; let s = 0; for (let j = 8; j < 24; j++) s = Math.max(s, P(b - j), P(b + j)); if (P(b) > s * 4) soft(b, 5 + 1); } }
    const er = new Float64Array(N), ei = new Float64Array(N); for (const [k, v] of G) { er[k] = re[k] * (v - 1); ei[k] = im[k] * (v - 1); er[N - k] = er[k]; ei[N - k] = -ei[k]; } fft(p, ei, er); for (let i = 0; i < N; i++) { const j = a + i; if (j >= 0 && j < n) out[j] += er[i] * p.root[i] * g; } }
  return { x: out, count: q.list.length, share: q.share };
}
/* ---------- the sound cut off, or sunk ---------- */
// Cut: from one sample to the next nothing is left, and soon everything is back. A voice never ends or begins like that.
function cuts(x) {
  const n = x.length, h = 24, F = Math.floor(n / h), e = new Float32Array(F), out = []; for (let f = 0; f < F; f++) { let s = 0; for (let i = f * h; i < f * h + h; i++) s += x[i] * x[i]; e[f] = db(s / h); } // half a millisecond
  for (let f = 12; f < F - 12; f++) { const loud = Math.max(e[f - 2], e[f - 3], e[f - 4], e[f - 5], e[f - 6]); if (e[f] > -72 || e[f] > loud - 22) continue; let z = f; while (z < F - 6 && e[z + 1] < Math.min(-66, loud - 20)) z++; const len = z - f + 1, back = Math.max(...e.subarray(z + 2, z + 8)), mean = (a, b) => { let s = 0; for (let j = a; j < b; j++) s += 10 ** (e[j] / 10); return db(s / (b - a)); }; if (len >= 4 && len <= 2000 / 5 && mean(f - 20 < 0 ? 0 : f - 20, f - 1) > -58 && back > -60) { let a = f * h - 2 * h, b = (z + 1) * h + 2 * h; while (a < f * h && Math.abs(x[a]) > 3e-4) a++; while (b > z * h && Math.abs(x[b]) > 3e-4) b--; out.push({ a: Math.max(0, a - 56), b: Math.min(n, b + 56) }); } f = z + 1; } return out.length > n / RATE * .5 + 8 ? [] : out; // sound that stops all the time was made that way
}
function cut(x) { const l = cuts(x), out = Float32Array.from(x); let count = 0; for (const { a, b } of l) { if (b - a > ms(130)) continue; const len = b - a, y = weave(out, a, b, len < ms(25) ? 120 : 240, Math.max(2400, len), len < ms(40) ? 2 : 1); if (!y) continue; out.set(y, a); count++; } return { x: out, count, list: l }; }
// Under a very deep fall the noise of the recorder hides the truth: then the steps of the voice itself tell.
// Sunk: the quiet noise behind the voice falls together with the voice, by the same amount, and comes back. How far it falls says how much to give back.
function sags(x) {
  const N = 512, H = 240, n = x.length, p = plan(N), F = Math.max(0, Math.floor((n - N) / H)), B = [[2, 4], [4, 7], [7, 11], [11, 18], [18, 30], [30, 46], [46, 66], [66, 90], [90, 120], [120, 160]], E = B.map(() => new Float32Array(F)), re = new Float64Array(N), im = new Float64Array(N), hi = new Float32Array(F); for (let f = 0; f < F; f++) { for (let i = 0; i < N; i++) { re[i] = x[f * H + i] * p.hann[i]; im[i] = 0; } fft(p, re, im); B.forEach(([a, b], i) => { let s = 0; for (let k = a; k < b; k++) s += re[k] * re[k] + im[k] * im[k]; E[i][f] = db(s / (b - a) / (N * N / 8)); }); hi[f] = (Math.min(E[7][f], E[8][f] + 3) + E[8][f] + E[9][f]) / 3; }
  const sm = hi.map((_, f) => (hi[Math.max(0, f - 1)] + hi[f] + hi[Math.min(F - 1, f + 1)]) / 3), W = 1600, floor = new Float32Array(F), often = l => { const h = new Float64Array(140); for (const v of l) { const i = clamp(Math.round(v) + 130, 1, 138); h[i] += 2; h[i - 1]++; h[i + 1]++; } let b = 0; for (let i = 0; i < 110; i++) if (h[i] > h[b]) b = i; let s = 0, c = 0; for (const v of l) if (Math.abs(v - b + 130) < 2) { s += v; c++; } return c ? s / c : -130; }; for (let f = 0; f < F; f += 40) floor.fill(often(sm.subarray(Math.max(0, f - W), Math.min(F, f + W))), f, f + 40); // the level the quiet noise comes back to most often
   const hist = new Map(); let most = 0; for (const v of sm) { const k = Math.round(v); hist.set(k, (hist.get(k) || 0) + 1); } for (const k of hist.keys()) most = Math.max(most, (hist.get(k - 1) || 0) + hist.get(k) + (hist.get(k + 1) || 0)); const noisy = at(floor, .5) > -92 && most > .25 * F, out = []; if (!noisy) return { list: out, H, N };
  for (let f = 4; f < F - 4; f++) { if (sm[f] > floor[f] - 4.5) continue; let a = f, b = f; const lim = j => sm[j] > floor[f] - 1.5; let miss = 0; for (let j = f; j < F - 2 && j < f + 560; j++) { if (lim(j)) { if (++miss > 60) break; } else { miss = 0; b = j; } } while (a > 2 && !lim(a - 1)) a--; const len = b - a; const inn = []; for (let j = a + 2; j < b - 1; j++) inn.push(sm[j] - floor[j]); f = b + 1; if (len < 6 || len > 520 || inn.length < 4) continue;
    const g = at(inn, .25) + .4, step = (c, dir) => { let best = -1e9, w = c; for (let j = Math.max(5, c - 24); j <= Math.min(F - 6, c + 24); j++) { let s = 0; for (let i = 0; i < 10; i++) { const u = (E[i][j - 3] + E[i][j - 4] + E[i][j - 2]) / 3, v = (E[i][j + 3] + E[i][j + 2] + E[i][j + 4]) / 3; s += clamp(dir * (v - u), -4, Math.abs(g) + 3); } s -= Math.abs(j - c) * .25; if (s > best) { best = s; w = j; } } return [w, best / 10]; }, [p0, s0] = step(a, -1), [p1, s1] = step(b, 1); if (p1 - p0 < 5 || s0 < -g * .5 || s1 < -g * .5) continue; const seen = []; for (const [e, d] of [[p0, -1], [p1, 1]]) for (let i = 0; i < 10; i++) { const u = (E[i][e - 3] + E[i][e - 2] + E[i][e - 4]) / 3, v = (E[i][e + 3] + E[i][e + 2] + E[i][e + 4]) / 3; if (Math.max(u, v) > floor[e] + 22) seen.push(d * (v - u)); } const more = seen.length > 3 ? at(seen, .5) : 0; out.push({ a: p0, b: p1, g: Math.min(26, more > -g && more < -g + 9 ? (more * .7 - g * .3) : -g) }); f = Math.max(f, p1); }
  return { list: out.length > n / RATE * .35 + 2 ? [] : out, H, N }; // when it happens all the time it is the music
}
function sag(x) {
  const holes = cuts(x), { list: all, H, N } = sags(x), list = all.filter(q => !holes.some(c => c.b + ms(40) > q.a * H && c.a - ms(40) < q.b * H + N)), out = Float32Array.from(x), n = x.length; for (const q of list) { const edge = c => { const m = c * H + N / 2, w = H * 2 + 120; let best = -1, at = m; const r = (i, k) => { let s = 1e-10; for (let j = i; j < i + k; j += 2) s += ((x[j + 1] || 0) - (x[j] || 0)) ** 2; return s; }; for (let i = Math.max(360, m - w); i < Math.min(n - 361, m + w); i += 12) { const v = Math.abs(Math.log(r(i - 360, 360) / r(i, 360))); if (v > best) { best = v; at = i; } } return at; }, a = edge(q.a), b = edge(q.b), G = q.g, e = ms(6); for (let i = Math.max(0, a - e); i < Math.min(n, b + e); i++) { const u = clamp(Math.min(i - a + e, b + e - i) / (2 * e), 0, 1); out[i] *= 10 ** (G * u / 20); } q.from = a / RATE; q.to = b / RATE; } return { x: out, count: list.length, list };
}
/* ---------- creaks ---------- */
// A chair, a stand or a dry wheel: many small blows close together, each with its own short ring. where: the blows that ticks() found.
function creak(x, where) {
  const n = x.length, out = Float32Array.from(x); if (where.length > n / RATE * 6) return { x: out, count: 0, list: [] }; const l = []; let g = []; for (const p of [...where, Infinity]) { if (g.length && p - g.at(-1) > ms(75)) { if (g.length >= 9 && g.at(-1) - g[0] > ms(140) && g.at(-1) - g[0] < ms(2500)) l.push({ a: g[0] / RATE, b: g.at(-1) / RATE, rings: g.filter(p => { const w = (i, k) => { let v = 1e-9; for (let j = Math.max(0, i); j < Math.min(n, i + k); j++) v += x[j] * x[j]; return v / k; }; return w(p + 48, 190) > 2.2 * w(p - 240, 190); }).length / g.length }); g = []; } g.push(p); } for (let i = l.length - 1; i >= 0; i--) if (l[i].rings < .6) l.splice(i, 1); if (!l.length) return { x: out, count: 0, list: l }; // a burst of ticks does not ring, a creak does
  const { e, sig, B } = surprise(x), R = ms(4); for (const q of l) { const from = Math.max(0, ms(q.a * 1000 - 30)), to = Math.min(n, ms(q.b * 1000 + 40)), blow = []; for (let i = from; i < to; i++) { if (Math.abs(e[i]) < 4 * sig[i / B | 0]) continue; let p = i; for (let j = i; j < Math.min(to, i + R); j++) if (Math.abs(e[j]) > Math.abs(e[p])) p = j; blow.push(p); i = p + R; }
    blow.forEach((p, i) => { const a = Math.max(0, p - 14), b = Math.min(n, p + ms(6), (blow[i + 1] ?? n) - 14); if (b - a < 60) return; const y = weave(out, a, b, 90, 900, 1); if (!y) return; let s0 = 0, s1 = 0; for (let k = a; k < b; k++) { s0 += out[k] ** 2; s1 += y[k - a] ** 2; } if (s1 > s0 * .4) return; out.set(y, a); }); }
  return { x: out, count: l.length, list: l };
}
/* ---------- everything together ---------- */
// how: clicks (ticks, crackle, pops), squeak (squeaks and creaks), drop (a knocked microphone, sound cut off or sunk), gaps (an old tape: only what is cut off completely)
function mend(x, how, log = {}) {
  if (how.drop && !how.gaps) { const r = sag(x); x = r.x; } if (how.drop || how.gaps) { const r = cut(x); x = r.x; } if (how.clicks || how.squeak) { const r = ticks(x); if (how.clicks) { x = r.x; log.clicks = (log.clicks || 0) + r.count; } if (how.squeak) x = creak(x, r.where).x; } if (how.clicks || how.drop) x = thump(x).x; if (how.squeak) x = squeak(x).x; return x;
}
// What happened in one stretch: how many accidents of each kind, and where, in seconds. Only the sure ones count.
function faults(x) {
  const t = ticks(x, { lone: 3.2, low: .003 }), h = thumps(x), c = cuts(x), s = sags(x), q = squeaks(x), k = creak(x, ticks(x).where), squeal = q.share > .7 ? [] : q.list.filter(v => v.at.length > 6), where = [...t.where.filter((_, i) => i % 5 === 0).map(p => [p / RATE, 1]), ...h.map(v => [v.a, 3]), ...c.filter(v => v.b - v.a < ms(130)).map(v => [v.a / RATE, 3]), ...s.list.map(v => [v.a * s.H / RATE, 2]), ...squeal.map(v => [v.at[0][0] * q.H / RATE, 3]), ...k.list.map(v => [v.a, 2])];
  return { ticks: t.count, thumps: h.length, squeaks: squeal.length + k.list.length, drops: c.length + s.list.length, tonal: q.share, where: where.sort((a, b) => b[1] - a[1]).slice(0, 6).map(v => Math.round(v[0] * 10) / 10), sec: x.length / RATE };
}
module.exports = { weave, surprise, ticks, lower, thumps, thump, squeaks, squeak, cuts, cut, sags, sag, creak, mend, faults };
