// Shows the edit list on real media. Uses the same model.js as the export, so the preview is what gets saved.
// Every file can be loaded twice (slots 0 and 1): neighbouring pieces take turns, so the next one is already waiting at its
// first picture. That makes cuts play without a gap and lets both sides move during a transition. Slots 2 and 3: music, voice.
const MEDIA = {}; // path -> { ...info, url, els: [], img, thumbs, peaks }
const Player = {
  t: 0, on: false, idx: 0, ctx: null, limit: null, skips: [], quiet: false, onTick() {}, onStop() {},
  layout() { const ed = live(), list = Model.segs(S.file, MEDIA, ed), J = Model.joints(list, ed); return { ed, list, J, st: Model.starts(list, J), T: Model.length(list, J), x: Model.speed(ed) }; },
  total() { return this.layout().T; }, x: () => Model.speed(live()),
  slot: (list, i) => { const m = MEDIA[list[i].id]; return m.kind === 'photo' ? null : m.els[i % 2]; },
  load(m, k) { // starts loading a slot; true once it can play
    if (m.kind === 'photo') return !!m.img; const e = m.els[k]; if (e?.ready) { e.used = performance.now(); return true; }
    if (!e) attach(m, k).then(() => { this.trim(); if (!this.on || this.waiting) this.seek(this.t); }, () => { m.els[k] = null; }); return false;
  },
  trim() { const keep = this.busySlots || new Set(), all = Object.values(MEDIA).flatMap(m => m.els.slice(0, 2).filter(e => e?.ready && !keep.has(e)).map(e => [m, e])).sort((a, b) => b[1].used - a[1].used); for (const [m, e] of all.slice(3)) release(m, m.els.indexOf(e)); },
  gain(e, v) { // sound goes through a mixer so it can be louder than the original
    if (!e.gain) { this.ctx ||= new AudioContext(); e.gain = this.ctx.createGain(); this.ctx.createMediaElementSource(e).connect(e.gain); this.limiter ||= (() => { const l = this.ctx.createDynamicsCompressor(); l.threshold.value = -1; l.ratio.value = 20; l.attack.value = .003; l.connect(this.ctx.destination); return l; })(); e.gain.connect(this.limiter); }
    if (this.ctx.state === 'suspended') this.ctx.resume(); e.gain.gain.value = v;
  },
  put(e, t) { t = Math.min(t, (e.duration || 1e9) - .01); if (e.seeking) e.want = t; else if (Math.abs(e.currentTime - t) > .002) e.currentTime = Math.max(0, t); },
  seek(t) {
    const o = this.layout(); if (!o.list.length) return; this.t = clamp(t, 0, o.T); const l = Model.moment(o.list, this.t, o.J), use = new Set(); this.idx = l.i; this.waiting = false;
    for (const p of [l.from, l]) if (p) { const m = MEDIA[p.id]; if (!this.load(m, p.i % 2)) { this.waiting = true; continue; } const e = this.slot(o.list, p.i); if (!e) continue; use.add(e); this.put(e, p.t); if (this.on) this.go(e, o.x); }
    const n = o.list[l.i + 1]; if (n) { const e = this.load(MEDIA[n.id], (l.i + 1) % 2) && this.slot(o.list, l.i + 1); if (e && !use.has(e)) { use.add(e); e.pause(); this.put(e, n.a); } } this.busySlots = use;
    for (const m of Object.values(MEDIA)) m.els.slice(0, 2).forEach(e => { if (e && !e.paused && !(use.has(e) && this.on)) e.pause(); }); if (n && this.on) this.slot(o.list, l.i + 1)?.pause(); this.onTick();
  },
  go(e, x) { e.playbackRate = x; if (e.paused) e.play().catch(() => {}); },
  play() {
    if (this.on) return; const T = this.total(), L = this.limit; let t = this.t; if (L) { if (t < L.a - .01 || t >= L.b - .05) t = L.a; } else if (t >= T - .05) t = 0; for (const s of this.skips) if (t >= s.a - .001 && t < s.b) t = s.b; if (t >= T - .05) t = this.skips.find(s => s.a <= .001)?.b || 0;
    this.on = true; this.seek(t); this.mix(this.layout());
  },
  stop() { if (!this.on) return; this.on = false; for (const m of Object.values(MEDIA)) for (const e of m.els) e?.pause(); this.onStop(); },
  shade(o = this.layout()) { const T = o.T / o.x, f = Model.fadeTime(o.ed, T), t = this.t / o.x; return f ? clamp(Math.min(t / f, (T - t) / f), 0, 1) : 1; },
  mix(o) { // levels of every sound right now
    const k = this.quiet ? 0 : this.shade(o), v = Model.volume(o.ed) / 100 * k, l = Model.moment(o.list, this.t, o.J), t = this.t / o.x, T = o.T / o.x; if (!l) return; const e = this.slot(o.list, l.i); if (e?.ready) this.gain(e, v * (l.from ? Math.sin((1 - l.p) * Math.PI / 2) : 1)); if (l.from) { const f = this.slot(o.list, l.from.i); if (f?.ready) this.gain(f, v * Math.sin(l.p * Math.PI / 2)); }
    const extra = (edit, slot, from, until, where, level) => { const m = edit && MEDIA[edit.id], a = m?.els[slot]; if (!a?.ready) return; const inside = this.on && t >= from && t < until; this.gain(a, inside ? level : 0); if (inside && a.paused) { a.currentTime = where; a.play().catch(() => {}); } else if (!inside && !a.paused) a.pause(); else if (inside && !a.seeking && Math.abs(a.currentTime - where) > .15 && Math.abs(a.currentTime - where) < (a.duration || 1e9) - 1 && performance.now() - (a.fixed || 0) > 1500) { a.fixed = performance.now(); a.currentTime = where; } };
    const s = Model.last(o.ed, 'music'), at = s?.at || 0, w = s && MEDIA[s.id] ? (() => { const d = MEDIA[s.id].dur, p = (s.from || 0) + t - at; return p < d ? p : (p - d) % d; })() : 0; if (s && MEDIA[s.id]?.els[2]) MEDIA[s.id].els[2].loop = true; extra(s, 2, at, T, w, s ? s.v / 100 * k * clamp((T - t) / 2, 0, 1) : 0);
    const r = Model.last(o.ed, 'voice'); extra(r, 3, r?.t || 0, r ? r.t + (MEDIA[r.id]?.dur || 0) : 0, r ? Math.max(0, t - r.t) : 0, r ? r.v / 100 * k : 0);
  },
  frame(dt) {
    if (!this.on || this.waiting) return; const o = this.layout(), { list, J, st, T, x } = o, i = Math.min(this.idx, list.length - 1), s = list[i], e = this.slot(list, i); let done;
    if (e) { if (e.seeking || !e.ready) return; const now = clamp(st[i] + e.currentTime - s.a, st[i], T); if (now > this.t || this.t - now > .3) this.t = now; done = e.currentTime >= s.b - .012 || e.ended; if (e.paused && !done) this.go(e, x); } else { this.t += dt * x; done = this.t >= st[i] + s.b - s.a; }
    const end = this.limit ? this.limit.b : T; if (this.t >= end - .015 || (done && i === list.length - 1)) { this.t = Math.min(end, T); this.onTick(); return this.stop(); }
    for (const k of this.skips) if (this.t >= k.a && this.t < k.b) { if (k.b >= T - .05) { this.t = k.a; this.onTick(); return this.stop(); } return this.seek(k.b + .001); }
    if (i + 1 < list.length && (done || this.t >= st[i + 1])) { // the next piece comes in; with a transition the old one keeps moving underneath
      const n = this.slot(list, i + 1), over = J[i + 1]; if (MEDIA[list[i + 1].id].kind !== 'photo' && !(n?.ready && !n.seeking)) { if (done) this.seek(st[i + 1] + .001); return; } this.idx = i + 1; if (n) { if (Math.abs(n.currentTime - list[i + 1].a) > .08) n.currentTime = list[i + 1].a; this.go(n, x); } if (!over) e?.pause(); this.busySlots = new Set([e, n].filter(Boolean)); this.next = i + 2;
    }
    const l = Model.moment(list, this.t, J); if (!l.from && this.next != null) { const p = this.slot(list, l.i - 1 < 0 ? 0 : l.i - 1); if (l.i > 0 && p && p !== this.slot(list, l.i)) p.pause(); const n = list[this.next]; this.next = null; if (n) { const m = MEDIA[n.id]; if (this.load(m, (l.i + 1) % 2)) { const q = this.slot(list, l.i + 1); if (q) this.put(q, n.a); } } }
    this.mix(o); this.onTick();
  },
  source(list, p) { const m = MEDIA[p.id], e = m.kind === 'photo' ? m.img : m.els[p.i % 2]; return m.kind === 'photo' ? { m, src: e } : { m, src: e?.ready && e.readyState >= 2 && !e.seeking ? e : null }; },
  settled() { const o = this.layout(), l = Model.moment(o.list, this.t, o.J); return !this.waiting && !!l && [l.from, l].every(p => !p || this.source(o.list, p).src); },
};
// The finished picture at this moment: piece or transition, hidden areas, texts, pictures, fade.
function compose(c, w, h) {
  const o = Player.layout(), { ed, list, J } = o, l = Model.moment(list, Player.t, J); if (!l) return false; const s = Player.source(list, l), f = l.from && Player.source(list, l.from); if (!s.src || (f && !f.src)) return false;
  const motion = Model.last(ed, 'motion'), part = (k, p, q) => Effects.zoomed(k, w, h, motion && q.m.kind === 'photo' ? Model.zoomAt(p.i, (p.t - p.seg.a) / (p.seg.b - p.seg.a)) : 1, z => Effects.piece(z, w, h, q.m, q.src, ed, p.seg.u));
  if (f) { const a = Effects.buffer('old', w, h); part(a, l.from, f); const b = Effects.buffer('new', w, h); part(b, l, s); Effects.transition(c, w, h, l.type, l.p, a.canvas, b.canvas); } else part(c, l, s);
  const T = o.T / o.x, t = Player.t / o.x; for (const e of ed) if (e.k === 'hide') Effects.hide(c, w, h, e); for (const e of ed) if (e.k === 'text' || e.k === 'logo') { const [a, b] = Model.span(e, T); if (t >= a && t < b) e.k === 'text' ? Effects.text(c, w, h, e) : Effects.sticker(c, w, h, e, MEDIA[e.id]); } const k = Player.shade(o); if (k < 1) { c.fillStyle = `rgba(0,0,0,${1 - k})`; c.fillRect(0, 0, w, h); } return true;
}
function wait(el, ok, ms = 60000) { return new Promise((res, rej) => { const t = setTimeout(() => end(rej), ms), end = f => { clearTimeout(t); el.removeEventListener(ok, yes); el.removeEventListener('error', no); f(el); }, yes = () => end(res), no = () => end(rej); el.addEventListener(ok, yes); el.addEventListener('error', no); }); }
async function attach(m, k = 0) {
  m.els ||= []; if (m.kind === 'photo') { m.img = new Image(); const w = wait(m.img, 'load'); m.img.src = m.url; await w; return m; }
  const e = m.els[k] = document.createElement('video'); e.preload = 'auto'; e.playsInline = true; e.preservesPitch = true; const w = wait(e, 'loadeddata'); e.src = m.url; await w;
  if (m.kind === 'video' && k < 2 && (!e.videoWidth || Math.abs(e.videoWidth / e.videoHeight / (m.w / m.h) - 1) > .03)) { release(m, k); throw new Error('shape'); }
  e.addEventListener('seeked', () => { if (e.want != null) { const t = e.want; e.want = null; e.currentTime = t; } else if (!Player.on) Player.onTick(); }); e.ready = true; e.used = performance.now(); return m;
}
function release(m, k) { const e = m.els[k]; if (!e) return; e.pause(); e.removeAttribute('src'); e.load(); e.gain?.disconnect(); m.els[k] = null; }
function forget(keep) { for (const [p, m] of Object.entries(MEDIA)) if (!keep.has(p)) { m.els.forEach((_, k) => release(m, k)); delete MEDIA[p]; } }
