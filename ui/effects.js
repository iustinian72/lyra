// How the preview draws colour, transitions, texts and pictures. Every formula has a twin in the export (main/engine.js),
// and the tests compare the two picture by picture.
const Effects = (() => {
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, step = x => smooth(0, 1, x), buffers = {}, filters = new Map();
  function buffer(name, w, h) { const b = buffers[name] ||= document.createElement('canvas'); if (b.width !== w || b.height !== h) { b.width = w; b.height = h; } const c = b.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.imageSmoothingEnabled = true; return c; }
  function colour(L) { // a canvas filter for one look
    if (L.plain) return 'none'; const k = L.m.map(v => v.toFixed(5)).join(' '); let id = filters.get(k);
    if (!id) { id = 'look' + filters.size; filters.set(k, id); const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), m = L.m; s.setAttribute('width', 0); s.setAttribute('height', 0); s.style.position = 'absolute'; s.innerHTML = `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${m[0]} ${m[1]} ${m[2]} 0 0 ${m[3]} ${m[4]} ${m[5]} 0 0 ${m[6]} ${m[7]} ${m[8]} 0 0 0 0 0 1 0"/></filter>`; document.body.append(s); }
    return `url(#${id})${L.b !== 1 ? ` brightness(${L.b})` : ''}${L.c !== 1 ? ` contrast(${L.c})` : ''}`;
  }
  function draw(c, x, y, s, m, src, f, L) { c.save(); c.beginPath(); c.rect(x, y, f.w * s, f.h * s); c.clip(); c.translate(x, y); c.scale(s, s); c.filter = colour(L); c.translate(f.fw / 2 - f.r.x * f.fw, f.fh / 2 - f.r.y * f.fh); if (f.flip) c.scale(-1, 1); c.rotate(f.rot * Math.PI / 180); c.drawImage(src, -m.w / 2, -m.h / 2, m.w, m.h); c.restore(); }
  // One piece of film with every turn, crop and colour, fitted into w x h; empty sides show a soft copy of the picture.
  function piece(c, w, h, m, src, ed, u) {
    const f = Model.frame(m, ed), L = Model.look(ed, u); if (Model.fits(f, w, h)) { const s = Math.max(w / f.w, h / f.h); return draw(c, 0, 0, s, m, src, f, L); }
    const t = Model.tiny(w, h), b = buffer('tiny', t.w, t.h), k = Math.max(t.w / f.w, t.h / f.h); b.imageSmoothingQuality = 'high'; draw(b, (t.w - f.w * k) / 2, (t.h - f.h * k) / 2, k, m, src, f, L); c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(b.canvas, 0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, w, h); c.restore(); const s = Math.min(w / f.w, h / f.h); draw(c, (w - f.w * s) / 2, (h - f.h * s) / 2, s, m, src, f, L);
  }
  // A: picture before, B: picture after, p runs from 1 down to 0.
  function transition(c, w, h, type, p, A, B) {
    const over = (img, a = 1, x = 0, y = 0) => { c.globalAlpha = Math.min(1, Math.max(0, a)); c.drawImage(img, x, y, w, h); c.globalAlpha = 1; };
    const mask = (g, f) => { for (let i = 0; i <= 32; i++) g.addColorStop(i / 32, `rgba(0,0,0,${f(i / 32).toFixed(4)})`); const t = buffer('mask', w, h); t.clearRect(0, 0, w, h); t.drawImage(B, 0, 0, w, h); t.globalCompositeOperation = 'destination-in'; t.fillStyle = g; t.fillRect(0, 0, w, h); over(A); over(t.canvas); };
    const lin = (x0, y0, x1, y1) => c.createLinearGradient(x0, y0, x1, y1), rad = () => c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w / 2, h / 2)); c.save();
    ({
      fade: () => { over(A); over(B, 1 - p); }, fadeblack: () => dip('#000'), fadewhite: () => dip('#fff'),
      smoothleft: () => mask(lin(0, 0, w, 0), x => step(1 + x - 2 * p)), smoothright: () => mask(lin(w, 0, 0, 0), x => step(1 + x - 2 * p)), smoothup: () => mask(lin(0, 0, 0, h), x => step(1 + x - 2 * p)), smoothdown: () => mask(lin(0, h, 0, 0), x => step(1 + x - 2 * p)),
      slideleft: () => { over(A, 1, p * w - w, 0); over(B, 1, p * w, 0); }, slideright: () => { over(A, 1, w - p * w, 0); over(B, 1, -p * w, 0); }, slideup: () => { over(A, 1, 0, p * h - h); over(B, 1, 0, p * h); }, slidedown: () => { over(A, 1, 0, h - p * h); over(B, 1, 0, -p * h); },
      coverleft: () => { over(A); over(B, 1, p * w, 0); }, coverright: () => { over(A); over(B, 1, -p * w, 0); },
      circleopen: () => mask(rad(), r => 1 - step(r + (p - .5) * 3)), circleclose: () => mask(rad(), r => step(r + (.5 - p) * 3)),
      vertopen: () => mask(lin(0, 0, w, 0), x => step(2 - Math.abs(x * 2 - 1) - 2 * p)), horzopen: () => mask(lin(0, 0, 0, h), x => step(2 - Math.abs(x * 2 - 1) - 2 * p)),
      radial: () => mask(c.createConicGradient(-Math.PI / 2, w / 2, h / 2), t => step(Math.PI * (1 - 2 * t) - (p - .5) * Math.PI * 2.5)),
      squeezev: () => { over(B); c.drawImage(A, w * (1 - p) / 2, 0, w * p, h); },
      pixelize: () => { const d = Math.ceil(Math.min(p, 1 - p) * 50) / 50, q = 2 * d * Math.min(w, h) / 20; if (q < 1.5) { over(A); return over(B, 1 - p); } const nx = Math.ceil(w / q), ny = Math.ceil(h / q), t = buffer('pix', nx, ny); t.imageSmoothingEnabled = false; t.drawImage(A, 0, 0, w, h, 0, 0, w / q, h / q); t.globalAlpha = 1 - p; t.drawImage(B, 0, 0, w, h, 0, 0, w / q, h / q); c.imageSmoothingEnabled = false; c.drawImage(t.canvas, 0, 0, nx * q, ny * q); },
    })[type](); c.restore();
    function dip(bg) { const a = smooth(.8, 1, p) * p, b = (1 - smooth(.2, 1, p)) * (1 - p); c.fillStyle = bg; c.fillRect(0, 0, w, h); over(A, a / Math.max(.0001, 1 - b)); over(B, b); }
  }
  function hide(c, w, h, e) { const b = Model.blocks(e, w, h), t = buffer('hide', b.nx, b.ny); t.imageSmoothingQuality = 'high'; t.drawImage(c.canvas, b.x, b.y, b.w, b.h, 0, 0, b.nx, b.ny); c.save(); c.imageSmoothingEnabled = false; c.drawImage(t.canvas, b.x, b.y, b.w, b.h); c.restore(); }
  const SIZE = { s: .065, m: .095, l: .14 }, INK = { white: ['#fff', 'rgba(0,0,0,.85)'], yellow: ['#FFE14D', 'rgba(0,0,0,.85)'], box: ['#111', null] };
  // Where a text or picture sits: one of the named places, or anywhere the user dragged it (pos: 'free', xy: its centre).
  const free = (e, W, H, w, h) => [Math.min(Math.max(e.xy[0] * w - W / 2, 0), Math.max(0, w - W)), Math.min(Math.max(e.xy[1] * h - H / 2, 0), Math.max(0, h - H))];
  function text(c, w, h, e, only) { // only: just say where it would be
    if (!e.s.trim()) return null; let size = Math.min(w, h) * SIZE[e.size], lines; const pad = w * .05; c.save();
    for (;;) { c.font = `700 ${size}px Hyper, 'Segoe UI', sans-serif`; lines = []; let line = ''; for (const word of e.s.trim().split(/\s+/)) { const n = line ? line + ' ' + word : word; if (c.measureText(n).width > w - 2 * pad && line) { lines.push(line); line = word; } else line = n; } lines.push(line); if ((lines.length * size * 1.2 < h * .6 && lines.every(x => c.measureText(x).width <= w - 2 * pad)) || size < 8) break; size *= .92; }
    const H = lines.length * size * 1.2, wide = Math.max(...lines.map(l => c.measureText(l).width)) + size * (e.color === 'box' ? 1 : .2), [X, Y] = e.pos === 'free' ? free(e, wide, H + size * .4, w, h) : [(w - wide) / 2, 0], y0 = e.pos === 'free' ? Y + size * .2 : { top: h * .05, mid: (h - H) / 2, bottom: h * .95 - H }[e.pos], cx = X + wide / 2; if (only) { c.restore(); return [X, y0 - size * .2, wide, H + size * .4]; } const [ink, edge] = INK[e.color || 'white']; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * .16;
    if (!edge) { c.fillStyle = '#fff'; c.fillRect(X, y0 - size * .2, wide, H + size * .4); } lines.forEach((l, i) => { const y = y0 + (i + .5) * size * 1.2; if (edge) { c.strokeStyle = edge; c.strokeText(l, cx, y); } c.fillStyle = ink; c.fillText(l, cx, y); }); c.restore(); return null;
  }
  function sticker(c, w, h, e, m, only) { if (!m?.img) return null; const k = { s: .18, m: .3, l: .5 }[e.size] * Math.min(w, h) / Math.min(m.w, m.h), W = Math.min(m.w * k, w * .9), H = W * m.h / m.w, g = Math.min(w, h) * .04, [x, y] = e.pos === 'free' ? free(e, W, H, w, h) : [{ tl: g, bl: g, mid: (w - W) / 2, tr: w - W - g, br: w - W - g }[e.pos], { tl: g, tr: g, mid: (h - H) / 2, bl: h - H - g, br: h - H - g }[e.pos]]; if (!only) c.drawImage(m.img, x, y, W, H); return [x, y, W, H]; }
  const CARD = { black: ['#101316', 'white'], blue: ['#1B4F80', 'white'], cream: ['#F3E9D8', 'dark'], green: ['#1B5E3A', 'white'] };
  function card(c, w, h, e) { const [bg, ink] = CARD[e.bg]; c.fillStyle = bg; c.fillRect(0, 0, w, h); let size = Math.min(w, h) * .14, lines; const words = (e.s.trim() || 'Titlul tău').split(/\s+/); c.save(); for (;;) { c.font = `700 ${size}px Hyper, 'Segoe UI', sans-serif`; lines = []; let line = ''; for (const x of words) { const n = line ? line + ' ' + x : x; if (c.measureText(n).width > w * .84 && line) { lines.push(line); line = x; } else line = n; } lines.push(line); if ((lines.length * size * 1.2 < h * .8 && lines.every(x => c.measureText(x).width <= w * .84)) || size < 8) break; size *= .92; } c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink === 'dark' ? '#22262B' : '#fff'; lines.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.2)); c.restore(); }
  // The slow movement of photos: the finished frame, a little larger, around its centre.
  function zoomed(c, w, h, z, drawIt) { if (z === 1) return drawIt(c); const b = buffer('zoom', w, h); drawIt(b); c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(b.canvas, (w - w * z) / 2, (h - h * z) / 2, w * z, h * z); c.restore(); }
  return { zoomed, buffer, colour, piece, transition, hide, text, sticker, card, CARD };
})();
