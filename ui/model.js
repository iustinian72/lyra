// The edit list and what it means. Used by the preview (browser) and by the export (Node), so both always agree.
// media: { [path]: { dur, kind: 'video'|'audio'|'photo', w, h, hasAudio } }   edits: plain data, in the order they were made.
// A piece of film is { id: path, u: which copy of the clip, a, b: seconds inside that file }.
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Model = m; })(this, () => {
  const MIN_PART = 0.05, mod = (a, b) => ((a % b) + b) % b, even = n => Math.max(2, Math.round(n / 2) * 2);
  const itemsOf = e => e.items || [{ id: e.id, u: e.u }];
  function without(list, ranges) { return list.flatMap(s => { let left = [s]; for (const r of ranges) if (r.u === s.u) left = left.flatMap(p => r.b <= p.a || r.a >= p.b ? [p] : [{ ...p, b: r.a }, { ...p, a: r.b }].filter(x => x.b - x.a > MIN_PART)); return left; }); }
  // The film as a list of pieces in playing order, after every edit.
  function segs(file, media, edits) {
    // Photos and titles have no length of their own: it comes from the list (d) or from a later change (len).
    const lens = Object.assign({}, ...edits.filter(e => e.k === 'len').map(e => e.lens)), clip = (id, u, d) => media[id]?.dur ? [{ id, u, a: 0, b: media[id].kind === 'photo' ? lens[u] ?? d ?? media[id].dur : media[id].dur }] : []; let list = clip(file, 0);
    for (const e of edits) {
      if (e.k === 'join') { const add = itemsOf(e).flatMap(x => clip(x.id, x.u, x.d)); list = e.at === 'start' ? [...add, ...list] : [...list, ...add]; }
      else if (e.k === 'trim' || e.k === 'cut') list = without(list, e.ranges);
      else if (e.k === 'keep') list = e.parts.flatMap((p, i) => p.flatMap(r => list.filter(s => s.u === r.u).map(s => ({ id: s.id, u: `${e.key}.${i}/${r.u}`, a: Math.max(s.a, r.a), b: Math.min(s.b, r.b) })).filter(s => s.b - s.a > MIN_PART)));
      else if (e.k === 'order') { const at = u => { const i = e.us.indexOf(u); return i < 0 ? 1e9 : i; }; list = list.map((s, i) => [s, i]).sort((x, y) => at(x[0].u) - at(y[0].u) || x[1] - y[1]).map(x => x[0]); }
    }
    return list;
  }
  // Removes one edit, and from later edits everything that only made sense because of it.
  function drop(edits, i) {
    const e = edits[i], own = e.k === 'join' ? itemsOf(e).map(x => x.u) : [], gone = u => own.includes(u) || (e.k === 'keep' && String(u).startsWith(e.key + '.')) || own.some(o => String(u).endsWith('/' + o));
    return edits.filter((_, j) => j !== i).map((x, j) => j < i ? x : x.ranges ? { ...x, ranges: x.ranges.filter(r => !gone(r.u)) } : x.parts ? { ...x, parts: x.parts.map(p => p.filter(r => !gone(r.u))).filter(p => p.length) } : x.us ? { ...x, us: x.us.filter(u => !gone(u)) } : x).filter(x => !(x.ranges && !x.ranges.length) && !(x.parts && !x.parts.length) && !(x.us && x.us.length < 2));
  }
  // The same work with some files at a new place: map is { old path: new path }. Paths appear as values and, for measured sounds, as names.
  function relink(x, map) { const at = s => Object.hasOwn(map, s) ? map[s] : s; return typeof x === 'string' ? at(x) : Array.isArray(x) ? x.map(v => relink(v, map)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [at(k), relink(v, map)])) : x; }
  // J: the transitions between pieces (see joints). Two neighbours overlap for as long as their transition lasts.
  const length = (list, J) => list.reduce((n, s, i) => n + s.b - s.a - (J?.[i]?.d || 0), 0), starts = (list, J) => { let at = 0; return list.map((s, i) => { at -= J?.[i]?.d || 0; const x = at; at += s.b - s.a; return x; }); };
  function locate(list, t) { let start = 0; for (let i = 0; i < list.length; i++) { const n = list[i].b - list[i].a; if (t < start + n || i === list.length - 1) return { i, seg: list[i], id: list[i].id, start, t: list[i].a + Math.min(Math.max(t - start, 0), n) }; start += n; } return null; }
  // Like locate, for the finished film: also says which piece is still leaving the screen (from).
  function moment(list, t, J) { const st = starts(list, J); let i = st.length - 1; while (i > 0 && t < st[i] - 1e-6) i--; const at = k => { const s = list[k]; return { i: k, seg: s, id: s.id, start: st[k], t: s.a + Math.min(Math.max(t - st[k], 0), s.b - s.a) }; }; if (i < 0) return null; const l = at(i), j = J?.[i]; if (j && t - st[i] < j.d) { l.from = at(i - 1); l.p = 1 - (t - st[i]) / j.d; l.type = j.type; } return l; }
  function slice(list, x, y) { const out = []; let p = 0; for (const s of list) { const n = s.b - s.a, a = Math.max(x - p, 0), b = Math.min(y - p, n); if (b - a > .001) out.push({ id: s.id, u: s.u, a: s.a + a, b: s.a + b }); p += n; } return out; }
  const ranges = (list, x, y) => slice(list, x, y).map(({ u, a, b }) => ({ u, a, b }));
  const last = (edits, k) => edits.filter(e => e.k === k).at(-1), volume = edits => last(edits, 'vol')?.v ?? 100, speed = edits => (last(edits, 'speed')?.v ?? 1) * (last(edits, 'tape')?.pace || 1);
  const fadeTime = (edits, T) => last(edits, 'fade') ? Math.min(1, T / 3) : 0; // T: finished length, in seconds
  // From when until when a text or picture is on screen, in finished seconds.
  const span = (e, T) => e.when === 'start' ? [0, Math.min(5, T)] : e.when === 'end' ? [Math.max(0, T - 5), T] : e.when === 'here' ? [e.t, Math.min(e.t + (e.len || 5), T)] : [0, T + 1];

  // The words under photos and films, in finished seconds: [{ s, from, to }], one after another. During a transition they change in its middle.
  function names(list, edits, J, media) {
    const e = last(edits, 'names'), x = speed(edits), st = starts(list, J), out = []; if (!e) return out; list.forEach((v, i) => { const u = clipOf(v.u), from = st[i] + (J?.[i]?.d || 0) / 2, to = st[i] + v.b - v.a - (J?.[i + 1]?.d || 0) / 2, p = out.at(-1); if (p && p.u === u && Math.abs(p.to - from) < .05) p.to = to; else out.push({ u, id: v.id, from, to }); });
    return out.filter(p => e.by[p.u]?.trim()).map(p => ({ s: e.by[p.u].trim(), from: p.from / x, to: e.long || media[p.id]?.kind === 'photo' ? p.to / x : Math.min(p.to / x, p.from / x + 5), u: p.u, id: p.id, pos: e.pos, size: e.size, color: e.color }));
  }

  /* ---------- colour: one 3x3 matrix, then brightness, then contrast ---------- */
  const R = .2126, G = .7152, B = .0722, times = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
  const sat = s => [R + (1 - R) * s, G - G * s, B - B * s, R - R * s, G + (1 - G) * s, B - B * s, R - R * s, G - G * s, B + (1 - B) * s], warm = w => [1 + w * .035, 0, 0, 0, 1, 0, 0, 0, 1 - w * .05], sepia = n => [.393, .769, .189, .349, .686, .168, .272, .534, .131].map((v, i) => v * n + (i % 4 ? 0 : 1 - n)), SAME = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const FILTERS = { warm: [times(sat(1.1), warm(3)), 1.02, 1], cool: [times(sat(1.05), warm(-3)), 1, 1.03], vivid: [sat(1.5), 1.02, 1.08], soft: [sat(.75), 1.08, .88], gray: [sat(0), 1, 1], noir: [sat(0), .97, 1.4], sepia: [sepia(1), .95, 1], old: [times(sat(.7), sepia(.55)), 1.04, .85] };
  // u: which piece. Lyra can light every film on its own (light.each, by clip); what the user adds with plus and minus comes on top.
  function look(edits, u) { const f = FILTERS[last(edits, 'filter')?.v] || [SAME, 1, 1], g = last(edits, 'light') || {}, own = u != null && g.each?.[String(u).split('/').pop()], l = own ? Object.fromEntries(['b', 'c', 's', 'w'].map(k => [k, Math.min(5, Math.max(-5, (g[k] || 0) + (own[k] || 0)))])) : g, m = times(times(sat(1 + (l.s || 0) * .2), warm(l.w || 0)), f[0]), b = f[1] * (1 + (l.b || 0) * .12), c = f[2] * (1 + (l.c || 0) * .1); return { m, b, c, plain: m.every((v, i) => Math.abs(v - SAME[i]) < 1e-6) && b === 1 && c === 1 }; }

  /* ---------- picture ---------- */
  // After every turn, mirror and crop: turn by rot, mirror if flip, then keep rectangle r (fractions of the turned picture).
  function frame(info, edits) {
    let rot = 0, flip = false, r = { x: 0, y: 0, w: 1, h: 1 };
    for (const e of edits) {
      if (e.k === 'crop') r = { x: r.x + r.w * e.l, y: r.y + r.h * e.t, w: r.w * (1 - e.l - e.r), h: r.h * (1 - e.t - e.b) };
      if (e.k === 'rot') for (let i = 0; i < mod(e.d, 360) / 90; i++) { rot += flip ? -90 : 90; r = { x: 1 - r.y - r.h, y: r.x, w: r.h, h: r.w }; }
      if (e.k === 'flip') { flip = !flip; r = { ...r, x: 1 - r.x - r.w }; }
    }
    rot = mod(rot, 360); const side = rot % 180 !== 0, fw = side ? info.h : info.w, fh = side ? info.w : info.h;
    return { rot, flip, r, fw, fh, w: r.w * fw, h: r.h * fh };
  }
  const SHAPES = { wide: 16 / 9, tall: 9 / 16, square: 1, post: 4 / 5 };
  function shape(info, edits) { const f = frame(info, edits), s = SHAPES[last(edits, 'shape')?.v]; if (!s) return { w: f.w, h: f.h }; const L = Math.max(f.w, f.h); return s >= 1 ? { w: L, h: L / s } : { w: L * s, h: L }; }
  // A file for email must stay under 17 MB: the longer the film (T seconds), the smaller the picture. null: too long to look decent.
  function mail(T) { const v = Math.min(2500, Math.floor(17e6 * 8 / 1000 / Math.max(T, 1) - 110)); return v < 150 ? null : { kbps: v, px: v > 1500 ? 1280 : v > 700 ? 960 : v > 350 ? 640 : 480 }; }
  function outSize(info, edits, kind, T = 0) { const f = shape(info, edits), k = Math.min(1, (kind === 'mail' ? mail(T)?.px || 480 : { small: 1280, max: 3840 }[kind] || 1920) / Math.max(f.w, f.h)); return { w: even(f.w * k), h: even(f.h * k) }; }
  const fits = (f, w, h) => Math.abs(f.w / f.h / (w / h) - 1) < .012; // otherwise the empty sides show a blurred copy
  const tiny = (w, h) => ({ w: Math.max(4, Math.round(w / 40)), h: Math.max(4, Math.round(h / 40)) });
  const blocks = (e, w, h) => { const q = Math.min(w, h) / 22, x = Math.round(e.l * w / 2) * 2, y = Math.round(e.t * h / 2) * 2, W = even((1 - e.l - e.r) * w), H = even((1 - e.t - e.b) * h); return { x: Math.min(x, w - W), y: Math.min(y, h - H), w: W, h: H, nx: Math.max(2, Math.round(W / q)), ny: Math.max(2, Math.round(H / q)) }; };

  /* ---------- transitions: two neighbouring pieces overlap, both moving, and one gives way to the other ---------- */
  const TRANS = ['fade', 'fadeblack', 'fadewhite', 'smoothleft', 'smoothright', 'smoothup', 'smoothdown', 'slideleft', 'slideright', 'slideup', 'slidedown', 'coverleft', 'coverright', 'circleopen', 'circleclose', 'vertopen', 'horzopen', 'radial', 'squeezev', 'pixelize'], MIX = ['fade', 'slideleft', 'circleopen', 'smoothup', 'squeezev', 'coverright', 'radial', 'fadeblack', 'vertopen', 'slideup', 'pixelize', 'smoothright'];
  const jointKey = s => `${s.u}@${s.a.toFixed(1)}`, long = s => s.b - s.a;
  // e.each holds a different choice for single joints ('' means none there).
  function joints(list, edits) { const e = last(edits, 'trans'); return list.map((s, i) => { if (!i || !e) return null; const v = e.each?.[jointKey(s)] ?? e.v; return v ? { type: v === 'mix' ? MIX[(i - 1) % MIX.length] : v, d: Math.min(e.d * speed(edits), long(s) * .45, long(list[i - 1]) * .45) } : null; }); }
  const finished = (file, media, edits) => { const l = segs(file, media, edits); return length(l, joints(l, edits)); };
  const zoomAt = (i, p) => i % 2 ? 1.08 - .08 * p : 1 + .08 * p; // slow movement for photos
  /* ---------- sound ---------- */
  // A repair of sound: what the user switched on. Work saved by older versions knew only clean and even.
  // ear: what Lyra measured in each file (see hear in engine.js): nf, bn: its own noise; hum: 50 or 60; side: the only ear with sound.
  const FIXES = ['noise', 'wind', 'hum', 'clicks', 'squeak', 'drop', 'burst', 'clear', 'even', 'side'];
  const DONE = ['noise', 'hum', 'clicks', 'squeak', 'drop', 'side', 'burst']; // a repaired tape no longer has these
  function repair(edits, extra) { const e = { ...last(edits, 'better') }; if (e.clean) { e.noise ??= 2; e.wind ??= true; } if (extra) for (const k of FIXES) e[k] = Math.max(+e[k] || 0, +extra[k] || 0); if (tape(edits)) for (const k of DONE) delete e[k]; return { ...e, ear: { ...e.ear, ...extra?.ear } }; }
  // What has to be done to the sound of one file. null: nothing. The first group depends on the file, the second on the whole film.
  function fixFile(r, id) { const m = r.ear?.[id] || {}, f = { noise: +r.noise || 0, nf: m.nf, bn: m.bn, wind: !!r.wind, hum: r.hum ? m.hum || 50 : 0, clicks: false, burst: !!r.burst, side: r.side ? m.side || '' : '', shift: r.shift || 0 }; return f.noise || f.wind || f.hum || f.clicks || f.burst || f.side || f.shift ? f : null; }
  // An old tape: what is repaired in every file before anything else. Speed is a tool of its own.
  const TAPE = ['noise', 'gaps', 'clicks', 'hum', 'squeak', 'drop', 'treble', 'wobble', 'level'];
  function tape(edits) { const e = last(edits, 'tape'); return e && (TAPE.some(k => e[k]) || (e.pace && e.pace !== 1)) ? Object.fromEntries(TAPE.map(k => [k, +e[k] || 0])) : null; }
  // Repairs made by Lyra's own calculations, before FFmpeg: everything of an old tape, and the accidents of an ordinary film.
  function deep(edits, extra) { const t = tape(edits), r = repair(edits, extra), own = Object.fromEntries(['clicks', 'squeak', 'drop'].filter(k => r[k]).map(k => [k, 1])); return t || Object.keys(own).length ? { ...Object.fromEntries(TAPE.map(k => [k, 0])), ...own, ...(t || { film: 1 }) } : null; }
  const often = (f, k, n) => !!f && f[k] / Math.max(.5, f.sec / 60) >= n;
  const tapeAdvice = t => !t ? {} : { noise: t.hiss ? 2 : 0, gaps: t.holes > 0, clicks: t.clicks > 3 || t.thumps > 0 || often(t, 'ticks', 4), squeak: t.squeaks > 0, hum: !!t.hum, treble: t.tape && t.dull > 1.8, wobble: t.wobble > .12, level: t.faint };
  // Which repairs would really help, from what was heard in the files. Never anything that could spoil music.
  function advise(ears) { const any = f => ears.some(f), l = ears.filter(Boolean); return { noise: any(m => m?.noisy) ? 2 : 0, wind: any(m => m?.windy), hum: any(m => m?.hum), burst: any(m => m?.burst), side: any(m => m?.side), clear: any(m => m?.dull), even: any(m => m?.faint || m?.uneven) || (l.length > 1 && Math.max(...l.map(m => m.loud)) - Math.min(...l.map(m => m.loud)) > 7), clicks: any(m => often(m?.faults, 'ticks', 4)), squeak: any(m => m?.faults?.squeaks > 0), drop: any(m => m?.faults?.drops > 0 || m?.faults?.thumps > 0) }; }
  // Volume of one piece: the film's own level (vol.each, by clip) and the parts that were made silent, quieter, louder or covered by a beep.
  const BIT = { mute: 0, low: .3, high: 2, beep: 0 }, RAMP = .02, clipOf = u => String(u).split('/').pop(), copyOf = (u, r) => String(u) === String(r) || String(u).endsWith('/' + r);
  const ownLevel = (edits, u) => (last(edits, 'vol')?.each?.[clipOf(u)] ?? 100) / 100;
  const bitsOf = (edits, s) => (last(edits, 'bit')?.ranges || []).filter(r => copyOf(s.u, r.u) && r.b > s.a && r.a < s.b).map(r => ({ a: Math.max(r.a, s.a), b: Math.min(r.b, s.b), m: r.m }));
  const inside = (r, t) => Math.min(1, Math.max(0, (Math.min(t - r.a, r.b - t) + RAMP) / RAMP)); // 1 in the part, 0 outside, quickly but without a click
  const bitLevel = (bits, t) => bits.reduce((g, r) => g * (1 + (BIT[r.m] - 1) * inside(r, t)), 1), beepLevel = (bits, t) => bits.reduce((g, r) => Math.max(g, r.m === 'beep' ? inside(r, t) : 0), 0);
  // Where parts of the material lie in the film now: [{ a, b, m }] on the film's own time (without transitions).
  function placed(list, ranges) { const out = []; let at = 0; for (const s of list) { for (const r of ranges) if (copyOf(s.u, r.u) && r.b > s.a && r.a < s.b) out.push({ a: at + Math.max(r.a, s.a) - s.a, b: at + Math.min(r.b, s.b) - s.a, m: r.m }); at += s.b - s.a; } out.sort((x, y) => x.a - y.a); return out.reduce((o, r) => { const p = o.at(-1); if (p && p.m === r.m && r.a <= p.b + .02) p.b = Math.max(p.b, r.b); else o.push(r); return o; }, []); }
  // Tone: one list of simple filters, understood the same way by the browser and by FFmpeg. g: decibels.
  const TONES = {
    voice: [['highpass', 90], ['peaking', 260, .9, -2.5], ['peaking', 3200, .8, 4], ['highshelf', 9000, 0, 2]], warm: [['lowshelf', 220, 0, 3.5], ['highshelf', 6000, 0, -3.5]], bass: [['lowshelf', 120, 0, 7]], bright: [['lowshelf', 200, 0, -1.5], ['highshelf', 5000, 0, 5]],
    radio: [['highpass', 300], ['lowpass', 5000], ['peaking', 1500, .9, 3]], phone: [['highpass', 500], ['highpass', 500], ['lowpass', 2900], ['lowpass', 2900], ['peaking', 1700, 1, 5]], hall: [], echo: [],
  }, TAPS = { hall: [[31, .3], [47, .26], [73, .22], [109, .18], [157, .14], [223, .1], [307, .07]], echo: [[260, .45], [520, .22], [780, .1]] }, LEVEL = { bass: .8, hall: .75, echo: .8 };
  function tone(edits) { const e = last(edits, 'tone'); if (!e) return null; const bend = [['l', 'lowshelf', 160, 0], ['m', 'peaking', 1300, .6], ['h', 'highshelf', 5200, 0]].flatMap(([k, t, f, q]) => e[k] ? [[t, f, q, e[k] * 2]] : []); return { eq: [...(TONES[e.v] || []), ...bend], taps: TAPS[e.v] || [], level: LEVEL[e.v] || 1, pitch: 2 ** ((e.p || 0) * 1.5 / 12) }; }
  // Everything laid over the film, in finished seconds: songs, extra sounds, recorded voices. from: where in the sound it begins.
  function layers(edits, media, T) {
    return edits.flatMap((e, n) => {
      if (e.k === 'music') { const at = Math.min(e.at || 0, T), to = Math.min(e.until ?? T, T); return to > at ? [{ e, n, id: e.id, kind: 'music', at, to, from: e.from || 0, v: e.v / 100, loop: true, soft: e.soft ? 2 : 0, end: Math.min(2, (to - at) / 2), duck: e.film === 'duck' }] : []; }
      if (e.k !== 'sfx' && e.k !== 'voice') return []; const at = e.t || 0, from = e.from || 0, to = Math.min(T, at + Math.min(e.len || 1e9, (media[e.id]?.dur ?? 1e9) - from)); return to > at ? [{ e, n, id: e.id, kind: e.k, at, to, from, v: e.v / 100, loop: false, soft: 0, end: e.len ? Math.min(.3, (to - at) / 3) : 0, duck: false }] : [];
    });
  }
  const swell = (l, t) => t < l.at || t >= l.to ? 0 : Math.min(1, l.soft ? (t - l.at) / l.soft : 1, l.end ? (l.to - t) / l.end : 1); // a layer's own beginning and end
  // How loud the film stays: 0 when only the music should be heard. Under a recorded voice film and songs become softer.
  const filmLevel = edits => last(edits, 'music')?.film === 'only' ? 0 : volume(edits) / 100, UNDER = .22, SLIDE = .35;
  const hush = (ls, t) => ls.reduce((g, l) => l.kind === 'voice' && l.e.duck ? Math.min(g, 1 - (1 - UNDER) * Math.min(1, Math.max(0, (Math.min(t - l.at, l.to - t) + SLIDE) / SLIDE))) : g, 1);
  const DUCK = { floor: .02, ratio: 8, attack: 30, release: 900 }; // music under speech

  return { segs, drop, relink, itemsOf, length, starts, moment, jointKey, finished, zoomAt, locate, slice, ranges, last, names, volume, speed, fadeTime, span, look, FILTERS, frame, shape, outSize, mail, fits, tiny, blocks, even, mod, TRANS, joints, FIXES, repair, fixFile, advise, TAPE, DONE, deep, tape, tapeAdvice, BIT, RAMP, clipOf, ownLevel, bitsOf, bitLevel, beepLevel, placed, tone, layers, swell, filmLevel, UNDER, SLIDE, hush, DUCK };
});
