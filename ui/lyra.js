// Lyra, drawn from her photo: long wavy ears, long muzzle, slim body, feathered tail. One flat colour on a pixel grid;
// eye, mouth and the edge of the ear are gaps, not a second colour. Sprites: X fills, . clears, a space leaves what is under it.
const DOG = (() => {
  const W = 38, H = 24, L = s => s.replace(/^\n/, '').split('\n').map(r => r.replace(/\|$/, ''));
  const EYES = { open: ['.', '.'], shut: [' ', '...'], wide: ['..', '..'], sad: ['..', ' .'] };
  const HEAD = L(`
     XXXXXX
   XXXXXXXXXX
  XXXXXXXXXXXX
 XXXXX.XXXXXXX
 XXXXXX.XXXXXXXX
.XXXXXX.XXXXXXX.XX
.XXXXXX.XXXXXXX.XXX
.XXXXXX.XXXXXXXXXXX
.XXXXXX.XXXXXXXXXX
.XXXXXX.XXXXX....
.XXX.XX.XXXXXXXX
.XX.XXX.XXXX
.XXXX.X.
 .XX.XX.
  .X.X.`);
  const EARUP = L(`
     XXXXXX
   XXXXXXXXXX
.XXXXXXXXXXXXX
XXXXXX.XXXXXXX
XXXXXXX.XXXXXXXX
XXXXXXX.XXXXXXX.XX
.XXXXXX.XXXXXXX.XXX
 .XXX.X.XXXXXXXXXXX
  .XXX.XXXXXXXXXXX
   ...XXXXXXX....
    XXXXXXXXXXXX
    XXXXXXXX
    XXXXXX`);
  const NECK = L(`
   XXXXXXX
  XXXXXXXX
 XXXXXXXXX
XXXXXXXXXX
XXXXXXXXXX`);
  const STAND = L(`
  XXXXX   XXXXXXXX
 XXXXXXXXXXXXXXXXXX
XXXXXXXXXXXXXXXXXXX
XXXXXXXXXXXXXXXXXXX
XXXXXXXXXXXXXXXXXXX
XXXXXXXXXXXXXXXXXXX
XXXXXXXXXXXXXXXXXX
XXXXXXX X XXXXXXXX
XXXXXX     XXXXXX`);
  const LEGS = {
    still: L(`
XXXX.XX    XXXX.XX
XXX .XX    XXX .XX
XXX .XX    XXX .XX
XXX .XX    XXX .XX
XXXX.XXX   XXXX.XXX`),
    walk1: L(`
XXXX.XX    XXXX.XX
XXX   XX   XXX   XX
XX     XX  XX     XX
XX     XX XX      XX
XXX    XXXXXX     XXX`),
    walk2: L(`
 XXXXX      XXXXX
  XXXX       XXXX
  XX.XX      XX.XX
  XX XX      XX XX
  XXXXXX     XXXXXX`),
    walk3: L(`
XXXX.XX    XXXX.XX
XX   XXX   XX   XXX
XX    XX  XX     XX
 XX   XX   XX    XX
 XXX  XXX  XXX   XXX`),
    point: L(`
XXXX.XX    XXXX.XXX
XXX .XX    XXX  .XXX
XXX .XX    XXX  XXX
XXX .XX    XXX  XX
XXXX.XXX   XXXX`),
    run1: L(`
XXXXX       XXXXXXX
XXXX          XXXXXX
XXX              XXXX
X                  XX`),
    run2: L(`
 XXXXXX   XXXXXXX
   XXXXX XXXXX
    XXXX XXX
     XXX  XX`),
  };
  const TAIL = { down: L(`
   XX
 XXXX
XXXX
XXX
X.X`), mid: L(`
XX  X
XXXXXX
XXXXX
.X.X`), up: L(`
XX
XXX
XXXX
X.XXX
  XXXX`), low: L(`
    X
   XX
  XXX
  XX
 XX`) };
  const SIT = L(`
          XXXXXXXX
         XXXXXXXXXX
        XXXXXXXXXXX
       XXXXXXXXXXXX
      XXXXXXXXXXXXX
     XXXXXXXXXXXXXX
    XXXXXXXXXXXXXX
    XXXXXXXX.XXXXX
   XXXXXXXXXX.XXXX
   XXXXXXXXXX.XX.XX
   XXXXXXXXXX.XX.XX
   XXXXXXXXX.XXX.XX
   XXXXXXXXXXX.XXX.XX`);
  const SITTAIL = { a: L(`
XX
XXXX
 XXX`), b: L(`
X
XX
XXXX`) };
  const LIE = L(`
     XXXXXX   XXXXXX
   XXXXXXXXXXXXXXXXXX
  XXXXXXXXXXXXXXXXXXX
 XXXXXXXXXXXXXXXXXXXX
 XXXXXXXXXXXXXXXXXXXX
XXXXXXXXX.XXXXXXXXXXX
XXXXXXXXXX.XXXXXXXXXXXXX
XXXXXXXXXXXX.XXXXXXXXXXXX`);
  const PROP = {
    film: L(`
XXXXXXXXX
X.X.X.X.X
XXXXXXXXX
X.X.X.X.X
XXXXXXXXX`), bone: L(`
XX    XX
XXXXXXXX
XX    XX`), scissors: L(`
XXX......XX
X.X....XXX
XXXXXXXXX
....XXX
XXXXXXXXX
X.X....XXX
XXX......XX`), shut: L(`
XXX
X.XXXXXXXX
XXXXXXXXXX
X.XXXXXXXX
XXX`), flash: L(`
X X X
 X X`), pencil: L(`
........
XXXXXX.X.
XXXXXX.XX
XXXXXX.X.
........`), camera: L(`
...XX...
XXXXXXXX
XX....XX
XX.XX.XX
XX....XX
XXXXXXXX`), note: L(`
XXXX
X  X
X  X
XX XX
XX XX`), z: L(`
XXXX
  X
 X
XXXX`), Z: L(`
XXXXX
   X
  X
 X
XXXXX`), heart: L(`
XX XX
XXXXX
 XXX
  X`), book: L(`
XXXXX.XXXXX
X...X.X...X
XXXXX.XXXXX
X...X.X...X
XXXXX.XXXXX`) };
  const make = (...layers) => { const g = Array.from({ length: H }, () => Array(W).fill('.')); for (const [s, x, y] of layers) s.forEach((r, j) => [...r].forEach((c, i) => { if (c !== ' ' && g[y + j]?.[x + i] != null) g[y + j][x + i] = c; })); return g.map(r => r.join('')); };
  const face = (x, y, eye = 'open', ears = HEAD) => [[ears, x, y], [EYES[eye], x + 10 - (eye === 'shut' ? 1 : 0), y + 4]];
  const stand = (o = {}) => { const { tail = 'down', legs = 'still', eye, hx = 0, hy = 0, up = 0, ears, more = [] } = o, y = 9 - up; return make([TAIL[tail], tail === 'up' ? 1 : 0, y + { down: 1, mid: -1, up: -3, low: 3 }[tail]], [STAND, 4, y], [LEGS[legs], 4, y + 9], [NECK, 14 + hx, y - 1 + Math.round(hy / 2)], ...face(14 + hx, 0 - up + hy, eye, ears), ...more); };
  const sit = (o = {}) => { const { tail = 'a', eye, hx = 0, hy = 0, ears, more = [] } = o; return make([SITTAIL[tail], tail === 'a' ? 1 : 1, 20], [SIT, 1, 10], ...face(10 + hx, hy, eye, ears), ...more); };
  const lie = (o = {}) => { const { eye, hx = 0, hy = 0, more = [] } = o; return make([LIE, 1, 15], ...face(14 + hx, 5 + hy, eye), ...more); };
  // Every mood is a short loop of [picture, milliseconds] that switches in steps, the way pixel characters move.
  const p = PROP, up = EARUP, both = (a, b, ms) => [[a, ms], [b, ms]];
  const moods = {
    idle: [[sit(), 2600], [sit({ eye: 'shut' }), 150], [sit(), 1700], [sit({ tail: 'b' }), 240], [sit(), 240], [sit({ tail: 'b' }), 240]],
    wag: both(stand({ tail: 'up' }), stand({ tail: 'mid' }), 200),
    walk: ['walk1', 'walk2', 'walk3', 'walk2'].map((l, i) => [stand({ legs: l, tail: i % 2 ? 'mid' : 'up' }), 170]),
    look: [[stand({ hy: 8, hx: 2, tail: 'up' }), 420], [stand({ hy: 8, hx: 3, tail: 'mid' }), 260], [stand({ hy: 7, hx: 2, tail: 'up' }), 260], [stand({ hy: 8, hx: 4, tail: 'mid' }), 420]],
    alert: both(sit({ ears: up }), sit({ ears: up, tail: 'b' }), 260),
    fetch: both(stand({ legs: 'run1', tail: 'mid', up: 2, more: [[p.film, 29, 7]] }), stand({ legs: 'run2', tail: 'up', up: 1, more: [[p.film, 29, 8]] }), 150),
    carry: both(sit({ more: [[p.film, 26, 8]] }), sit({ tail: 'b', more: [[p.film, 26, 8]] }), 420),
    happy: [[stand({ tail: 'up' }), 240], [stand({ legs: 'run2', tail: 'up', ears: up, more: [[p.heart, 33, 0]] }), 260], [stand({ tail: 'mid' }), 200], [stand({ legs: 'run2', tail: 'mid', ears: up, more: [[p.heart, 33, 0]] }), 260]],
    worried: [[sit({ eye: 'sad', hy: 2 }), 2600], [sit({ eye: 'shut', hy: 2 }), 170]],
    sleep: [[lie({ hy: 4, hx: 1, eye: 'shut' }), 700], [lie({ hy: 4, hx: 1, eye: 'shut', more: [[p.z, 31, 7]] }), 700], [lie({ hy: 4, hx: 1, eye: 'shut', more: [[p.z, 31, 7], [p.Z, 33, 0]] }), 1100]],
    rest: [[lie({ more: [[p.bone, 29, 20]] }), 2800], [lie({ eye: 'shut', more: [[p.bone, 29, 20]] }), 160]],
    point: both(stand({ legs: 'point', tail: 'mid' }), stand({ legs: 'point', tail: 'up' }), 420),
    cut: both(sit({ more: [[p.scissors, 28, 5]] }), sit({ tail: 'b', more: [[p.shut, 28, 6]] }), 380),
    write: both(sit({ more: [[p.pencil, 28, 7]] }), sit({ hy: 1, tail: 'b', more: [[p.pencil, 28, 8]] }), 320),
    photo: [[sit({ more: [[p.camera, 29, 7]] }), 1500], [sit({ eye: 'shut', tail: 'b', more: [[p.camera, 29, 7], [p.flash, 31, 1]] }), 180]],
    sing: both(sit({ ears: up, eye: 'shut', more: [[p.note, 31, 4], [p.note, 33, 13]] }), sit({ ears: up, eye: 'shut', tail: 'b', more: [[p.note, 32, 2], [p.note, 31, 11]] }), 380),
    read: [[lie({ hx: -2, hy: 1, more: [[p.book, 27, 19]] }), 2400], [lie({ hx: -2, hy: 1, eye: 'shut', more: [[p.book, 27, 19]] }), 160], [lie({ hx: -1, hy: 2, more: [[p.book, 27, 19]] }), 1400]],
    face: [[make([HEAD, 0, 0], [EYES.open, 10, 4]).slice(0, 15).map(r => r.slice(0, 19)), 1000]],
  };
  return Object.defineProperty(moods, 'pose', { value: { stand, sit, lie } }); // for scripts/make-photos.js
})();
const dogPath = rows => rows.map((r, y) => [...r.matchAll(/X+/g)].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`).join('')).join('');
const dogSVG = (mood = 'idle') => `<svg class="dog" data-mood="${mood}" viewBox="0 0 38 24" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path fill="currentColor" d="${dogPath(DOG[mood][0][0])}"/></svg>`;

// Her album: pictures painted by scripts/make-photos.js, 120 x 75 pixels, always shown at a whole multiple of that.
const ALBUM = { portret: ['Portret', 'Lyra, văzută de aproape.'], plaja: ['La mare', 'Așteaptă să apună soarele.'], parc: ['Toamna în parc', 'Frunzele au aceeași culoare ca ea.'], pajiste: ['Pe pajiște', 'Mingea e a ei.'], munte: ['La munte', 'S-a oprit să se odihnească.'], iarna: ['Prima zăpadă', 'Nu stă locului deloc.'], lucru: ['La lucru', 'Se uită la un film pe care tocmai l-a tăiat.'], somn: ['Seara', 'Gata pe ziua de azi.'] };
const photo = (k, cls = '') => `<img class="photo ${cls}" src="poze/lyra/${k}.png" width="120" height="75" alt="${ALBUM[k][0]}. ${ALBUM[k][1]}">`;
const todays = () => Object.keys(ALBUM)[Math.floor(Date.now() / 864e5) % Object.keys(ALBUM).length]; // another picture every day

const Lyra = {
  base: 'idle', mood: 'idle', last: Date.now(), clock: {},
  set(m) { this.base = this.mood = m; this.last = Date.now(); this.draw(); },
  draw() { document.querySelectorAll('.dog[data-live]').forEach(d => { if (d.dataset.mood !== this.mood) { d.dataset.mood = this.mood; d.dataset.frame = ''; } }); },
  start() {
    const still = matchMedia('(prefers-reduced-motion: reduce)'), wake = () => { this.last = Date.now(); if (this.mood === 'sleep') { this.mood = this.base; this.draw(); } };
    addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); const t0 = performance.now();
    setInterval(() => { const t = performance.now() - t0; document.querySelectorAll('.dog').forEach(d => { const f = DOG[d.dataset.mood], all = f.reduce((n, x) => n + x[1], 0); let k = 0, r = t % all; while (r > f[k][1]) r -= f[k++][1]; if (still.matches) k = 0; if (d.dataset.frame !== String(k)) { d.dataset.frame = k; d.firstChild.setAttribute('d', dogPath(f[k][0])); } }); }, 80);
    setInterval(() => { if (this.base !== 'idle' || still.matches) return; if (Date.now() - this.last > 45000) { this.mood = 'sleep'; return this.draw(); } this.mood = ['wag', 'look', 'walk', 'rest', 'alert'][Math.floor(Math.random() * 5)]; this.draw(); setTimeout(() => { if (this.base === 'idle' && this.mood !== 'sleep') { this.mood = 'idle'; this.draw(); } }, 2800); }, 9000);
  },
};
