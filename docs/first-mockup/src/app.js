const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = 'lyra-macheta', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const S = { screen: 'open', file: null, works: {}, recents: [], saved: [], tool: null, draft: null, draftHist: [], choice: 'video', t: 0, playing: false, job: null, help: null, dialog: null, tut: null, spot: null, seen: false, lesson: 0, uid: 1 };
const KEEP = ['screen', 'file', 'works', 'recents', 'saved', 'seen', 'lesson', 'uid'];
let stash = null; // the user's own work, set aside while the tutorial runs

function persist() { if (S.tut) return; try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(KEEP.map(k => [k, S[k]])))); } catch {} }
function load() { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) KEEP.forEach(k => { if (k in d) S[k] = d[k]; }); } catch {} }

/* ---------- edits are plain data; nothing is ever applied to a file ---------- */
const W = () => S.works[S.file], file = () => SAMPLES[S.file], isAudio = () => file().kind === 'audio';
const asEdit = () => ({ rot: d => d.d && { k: 'rot', d: d.d }, vol: d => ({ k: 'vol', v: d.v }), join: d => d.id && { k: 'join', id: d.id, u: S.uid } }[S.tool]?.(S.draft));
const live = () => { const e = S.tool && asEdit(); return e ? [...W().edits, e] : W().edits; };
function segs(ed = live()) {
  const out = [], gone = ed.filter(e => e.ranges).flatMap(e => e.ranges);
  for (const c of [{ id: S.file, u: 0 }, ...ed.filter(e => e.k === 'join')]) {
    let at = 0;
    for (const r of gone.filter(r => r.u === c.u).sort((x, y) => x.a - y.a)) { if (r.a - at > .05) out.push({ id: c.id, u: c.u, a: at, b: r.a }); at = Math.max(at, r.b); }
    if (SAMPLES[c.id].dur - at > .05) out.push({ id: c.id, u: c.u, a: at, b: SAMPLES[c.id].dur });
  }
  return out;
}
const total = ed => segs(ed).reduce((n, s) => n + s.b - s.a, 0);
function sourceAt(t, ed) { const l = segs(ed); for (const s of l) { if (t < s.b - s.a) return { id: s.id, t: s.a + t }; t -= s.b - s.a; } const z = l[l.length - 1]; return { id: z.id, t: z.b - .01 }; }
function ranges(x, y) { const out = []; let p = 0; for (const s of segs(W().edits)) { const n = s.b - s.a, a = Math.max(x - p, 0), b = Math.min(y - p, n); if (b - a > .01) out.push({ u: s.u, a: s.a + a, b: s.a + b }); p += n; } return out; }
const volume = (ed = live()) => ed.filter(e => e.k === 'vol').reduce((v, e) => e.v, 100);
function frame(id, ed) { // picture size and which part of it is kept, after every crop and turn
  let rot = SAMPLES[id].rot || 0, r = { x: 0, y: 0, w: 1, h: 1 };
  for (const e of ed) {
    if (e.k === 'crop') r = { x: r.x + r.w * e.l, y: r.y + r.h * e.t, w: r.w * (1 - e.l - e.r), h: r.h * (1 - e.t - e.b) };
    if (e.k === 'rot') for (let i = 0; i < mod(e.d, 360) / 90; i++) { rot += 90; r = { x: 1 - r.y - r.h, y: r.x, w: r.h, h: r.w }; }
  }
  const side = mod(rot, 180) !== 0, fw = side ? 720 : 1280, fh = side ? 1280 : 720;
  return { rot, r, fw, fh, w: r.w * fw, h: r.h * fh };
}
function paint(c, w, h, t, ed) {
  const at = sourceAt(t, ed), f = frame(at.id, ed), s = Math.min(w / f.w, h / f.h);
  c.save(); c.fillStyle = '#101820'; c.fillRect(0, 0, w, h); c.translate((w - f.w * s) / 2, (h - f.h * s) / 2); c.scale(s, s);
  c.beginPath(); c.rect(0, 0, f.w, f.h); c.clip(); c.translate(f.fw / 2 - f.r.x * f.fw, f.fh / 2 - f.r.y * f.fh); c.rotate(f.rot * Math.PI / 180); c.translate(-640, -360);
  SCENES[at.id](c, at.t); c.restore();
}
function paintWave(c, w, h, t, ed) {
  const T = total(ed), n = Math.floor(w / 12); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const x = (i + .5) / n, at = sourceAt(x * T, ed), H = wave(at.id, at.t) * h * .8; c.fillStyle = t != null && x * T <= t ? '#1D4F7C' : '#8FB0C9'; c.fillRect(i * 12 + 2, (h - H) / 2, 8, H); }
}

/* ---------- words ---------- */
const mmss = t => { t = Math.round(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const secunde = n => { n = Math.round(n); return n === 1 ? 'o secundă' : n + (n % 100 >= 20 || (n && n % 100 === 0) ? ' de secunde' : ' secunde'); };
const say = e => ({ trim: 'Scurtată', cut: 'Bucată scoasă', crop: 'Margini tăiate', rot: 'Rotită', vol: e.v === 0 ? 'Fără sunet' : e.v > 100 ? 'Sunet mai tare' : e.v < 100 ? 'Sunet mai încet' : 'Sunet normal', join: 'Lipită: ' + (SAMPLES[e.id]?.name || '') }[e.k]);
const ICON = { play: '<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>', pause: '<path d="M7 5h3.500v14H7zM13.5 5H17v14h-3.500z" fill="currentColor"/>', folder: '<path d="M3 6h6l2 2.500h10V19H3z"/>', undo: '<path d="M8 5L3.5 9.5 8 14M4 9.500h10a5.5 5.5 0 010 11h-3"/>', back: '<path d="M11 5l-7 7 7 7M4 12h16"/>', save: '<path d="M12 3v12M7 10.500l5 5 5-5M4 20h16"/>', check: '<path d="M4 12.500l5.5 5.500L20 6.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', trim: '<path d="M6 4v16M18 4v16M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3"/>', cut: '<path d="M3 7h5v10H3zM16 7h5v10h-5M10.5 9.500l3 5M13.5 9.500l-3 5"/>', crop: '<path d="M7 2v15h15M2 7h15v15"/>', rot: '<path d="M19 12a7 7 0 11-2.5-5.400M17 2.500v4.500h-4.5"/>', rotl: '<path d="M5 12a7 7 0 102.5-5.400M7 2.500v4.500h4.5"/>', vol: '<path d="M4 9.500v5h3.500L12 19V5L7.5 9.500zM15.5 9a4.5 4.5 0 010 6M18 6.500a8 8 0 010 11"/>', mute: '<path d="M4 9.500v5h3.500L12 19V5L7.5 9.500zM16 9.500l5 5M21 9.500l-5 5"/>', note: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', join: '<path d="M3 7h7v10H3zM14 7h7v10h-7zM12 4v16"/>', plus: '<path d="M12 5v14M5 12h14"/>', cap: '<path d="M2 9l10-4.500L22 9l-10 4.500zM6 11v5c3 2.5 9 2.5 12 0v-5"/>', film: '<path d="M4 5h16v14H4zM8 5v14M16 5v14M4 12h16"/>' };
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
function btn(id, cls = '', o = {}) {
  const c = CONTROLS[id];
  return `<button class="btn ${cls}" data-id="${id}" data-act="${id}" ${o.attr || ''}>${c.icon || o.icon ? icon(o.icon || c.icon) : ''}<span><b>${o.label || c.label}</b><small>${o.desc || c.desc}</small></span></button>`;
}
const thumb = (id, extra = '') => `<canvas class="thumb" width="320" height="180" data-thumb="${id}" ${extra}></canvas>`;

/* ---------- screens ---------- */
const stepNo = () => ({ open: 1, edit: 2 }[S.screen] || 3);
function topBar() {
  const at = stepNo(), can = [true, !!S.file && S.screen !== 'saving', !!S.file && S.screen !== 'saving'];
  return `<header><ol class="steps">${['open', 'edit', 'save'].map((k, i) => { const c = CONTROLS['step-' + k]; return `<li><button data-id="step-${k}" data-act="step-${k}" class="step ${at === i + 1 ? 'now' : ''}" ${at === i + 1 ? 'aria-current="step"' : ''} ${S.screen === 'saving' || !can[i] ? 'disabled' : ''}><i>${i + 1}</i><span><b>${c.label}</b><small>${c.desc}</small></span></button></li>`; }).join('')}</ol>${btn('tutorial', 'help-tone')}</header>`;
}
function bottomBar() {
  const edit = S.screen === 'edit', can = S.tool ? true : S.file && W().hist.length;
  return `<footer><div>${edit ? btn('undo', 'plain', { attr: can ? '' : 'disabled', desc: S.tool ? 'Repară ultima apăsare.' : can ? '' : 'Nu ai schimbat nimic încă.' }) : ''}</div>
    <button class="lyra-btn" data-id="lyra" data-act="lyra" aria-expanded="${!!S.help}"><span class="lyra ${Lyra.mood}">${lyraSVG()}</span><span class="t"><b>${CONTROLS.lyra.label}</b><small>${CONTROLS.lyra.desc}</small></span></button>
    <div>${edit && !S.tool ? btn('save', 'go') : ''}</div></footer>`;
}
const mock = '<p class="mock">Aceasta este o machetă: filmările sunt de probă și nu se salvează nimic pe calculator.</p>';
const SCREENS = {
  open: () => `<main class="open"><h1>Ce filmare vrei să modifici?</h1>${btn('choose', 'huge act')}
    <p class="note">Poți și să tragi un fișier aici, cu mouse-ul. Filmarea ta originală nu se schimbă niciodată.</p>
    ${S.recents.length ? `<h2>Ai lucrat de curând la</h2><div class="cards">${S.recents.slice(0, 3).map(id => card(id, 'Continuă de unde ai rămas')).join('')}</div>` : ''}${mock}</main>`,
  edit: () => `<main class="edit"><section class="left">${stage()}<div class="playrow">${btn('play', 'act', { attr: 'aria-pressed="false"' })}
      <div class="tl"><div class="track" data-id="timeline" role="slider" tabindex="0" aria-label="${CONTROLS.timeline.label}" aria-valuemin="0"><canvas id="strip"></canvas><i class="shade a"></i><i class="shade b"></i><i class="handle" data-h="a"></i><i class="handle" data-h="b"></i><i class="head"></i></div>
      <p><b id="clock"></b> <span>${CONTROLS.timeline.desc}</span></p></div></div></section>
    <section class="right">${S.tool ? toolPanel() : `<div class="tools ${isAudio() ? 'few' : ''}" data-id="tools">${tools().map(k => btn('tool-' + k, 'tool')).join('')}</div>`}</section>
    <div class="strip" id="changes">${changes()}</div></main>`,
  save: () => `<main class="save"><section class="left">${stage()}<p class="note">Ține ${secunde(total())}.</p></section><section class="right"><h1>Cum vrei să o salvezi?</h1>
    <div role="radiogroup" class="choices">${choices().map(([k, n, d]) => radio('choice', k, n, d, S.choice === k, 'c-' + k)).join('')}</div>
    <p class="note">Se salvează în <b>Videoclipuri › Lyra</b>, cu numele <b>${freeName(S.choice)}</b></p>
    <div class="row">${btn('back-edit', 'plain')}${btn('save-now', 'go')}</div>${mock}</section></main>`,
  saving: () => `<main class="center"><h1>Se salvează filmarea</h1><div data-id="progress" class="progress" role="progressbar"><i></i></div><p class="big" id="left"></p><p class="note">Poți să folosești calculatorul între timp.</p>${btn('stop', 'plain')}</main>`,
  done: () => `<main class="save"><section class="left">${stage()}</section><section class="right"><h1>Gata! E salvată.</h1><p class="note"><b>${S.job.names.join('<br>')}</b><br>în folderul Videoclipuri › Lyra. Originalul e neatins.</p>
    <div class="stack">${btn('watch', 'act')}${btn('folder', 'plain')}${btn('another', 'plain')}${btn('back-edit', 'plain')}</div>${mock}</section></main>`,
};
const tools = () => isAudio() ? ['trim', 'cut', 'vol', 'join'] : ['trim', 'cut', 'crop', 'rot', 'vol', 'sep', 'join'];
const stage = () => `<div class="stage"><div class="pic"><canvas id="cv"></canvas><div class="cropbox" hidden>${['l', 'r', 't', 'b', 'tl', 'tr', 'bl', 'br'].map(h => `<i data-crop="${h}"></i>`).join('')}</div></div><span class="tag" id="tag" hidden></span></div>`;
const card = (id, sub, act = 'pick') => `<button class="card" data-act="${act}" data-v="${id}" data-id="pick-${id}">${thumb(id)}<span><b>${SAMPLES[id].name}</b><small>${sub}</small></span></button>`;
const radio = (act, v, name, desc, on, id) => `<button role="radio" aria-checked="${on}" class="radio ${on ? 'on' : ''}" data-act="${act}" data-v="${v}" ${id ? `data-id="${id}"` : ''}><i></i><span><b>${name}</b><small>${desc}</small></span></button>`;
const choices = () => [...(isAudio() ? [] : [['video', 'Video obișnuit', 'Merge aproape peste tot (MP4).'], ['small', 'Video mai mic', 'Ușor de trimis pe WhatsApp sau email (MP4).']]), ['audio', 'Doar sunetul', 'Ca o melodie (MP3).']];
const changes = () => { const l = W().edits; return l.length ? `<b>Ce ai schimbat:</b>${l.map((e, i) => `<span class="chip">${say(e)}<button data-act="drop" data-v="${i}" aria-label="Anulează: ${say(e)}">Anulează</button></span>`).join('')}` : '<b>Ce ai schimbat:</b><span>nimic încă. Alege un buton din dreapta și încearcă, nu poți strica nimic.</span>'; };

const pm = (k, side = '') => `<button class="pm" data-act="step" data-k="${k}" data-d="-1" aria-label="${side} minus">−</button><button class="pm" data-act="step" data-k="${k}" data-d="1" aria-label="${side} plus">+</button>`;
function toolPanel() {
  const c = CONTROLS['tool-' + S.tool], point = k => `<div class="group" data-id="${k}"><p><b>${CONTROLS[k].label}</b> <span class="val" data-val="${k}"></span></p><div class="row">${pm(k, CONTROLS[k].label)}${btn(k + '-here', 'plain slim')}</div><small>${CONTROLS[k].desc}</small></div>`;
  const body = {
    trim: () => point('start') + point('end'), cut: () => point('start') + point('end'),
    crop: () => `<div class="group sides" data-id="crop">${[['t', 'Sus'], ['b', 'Jos'], ['l', 'Stânga'], ['r', 'Dreapta']].map(([k, n]) => `<div><b>${n}</b>${pm(k, n)}</div>`).join('')}<small>${CONTROLS.crop.desc} Poți trage și de colțuri.</small></div>`,
    rot: () => `<div class="stack">${btn('rot-l', 'plain')}${btn('rot-r', 'plain')}</div>`,
    vol: () => `<div class="group" data-id="vol"><p><b>${CONTROLS.vol.label}</b> <span class="val" data-val="vol"></span></p><div class="bars" aria-hidden="true">${'<i></i>'.repeat(10)}</div><div class="row">${pm('vol', 'Sunet')}${btn('mute', 'plain slim')}</div><small>${CONTROLS.vol.desc}</small></div>`,
    sep: () => `<div role="radiogroup" class="choices">${[['audio', 'Doar sunetul', 'Un fișier MP3, ca o melodie.'], ['silent', 'Doar filmarea, fără sunet', 'Un video mut.'], ['both', 'Amândouă', 'Două fișiere separate.']].map(([k, n, d]) => radio('sep', k, n, d, S.draft.what === k)).join('')}</div>`,
    join: () => `<div role="radiogroup" class="choices">${Object.keys(SAMPLES).filter(k => SAMPLES[k].kind === file().kind).map(k => radio('join', k, SAMPLES[k].name, 'Ține ' + secunde(SAMPLES[k].dur) + '.', S.draft.id === k)).join('')}</div>`,
  }[S.tool]();
  const how = { trim: 'Alege unde să înceapă și unde să se termine.', cut: 'Alege de unde până unde să se șteargă.', crop: 'Rămâne doar partea luminoasă.', rot: 'Apasă până când stă drept.', vol: 'Pornește filmarea ca să auzi diferența.', sep: 'Ce vrei să salvezi?', join: 'Ce să vină după filmarea ta?' }[S.tool];
  return `<div class="panel"><h2>${icon(c.icon)}${c.label}</h2><p class="how">${how}</p><div class="body">${body}</div><div class="row foot">${btn('cancel', 'plain')}${S.tool === 'sep' ? btn('ok', 'go', { label: 'Salvează acum', desc: 'Se face un fișier nou.', icon: 'save' }) : btn('ok', 'act')}</div></div>`;
}

function render() {
  const f = document.activeElement?.dataset, focus = f && (f.id ? `[data-id="${f.id}"]` : f.act ? `[data-act="${f.act}"]${f.v ? `[data-v="${f.v}"]` : ''}` : null);
  $('#app').innerHTML = topBar() + SCREENS[S.screen]() + bottomBar();
  if (focus) $('#app ' + focus)?.focus({ preventScroll: true });
  drawThumbs(); refresh();
}
function drawThumbs() { $$('canvas[data-thumb]').forEach(cv => { const id = cv.dataset.thumb, c = cv.getContext('2d'), s = SAMPLES[id]; if (!s) { c.fillStyle = '#5B6B78'; c.fillRect(0, 0, 320, 180); return; } if (s.kind === 'audio') { c.fillStyle = '#fff'; c.fillRect(0, 0, 320, 180); for (let i = 0; i < 26; i++) { const h = wave(id, i * s.dur / 26) * 140; c.fillStyle = '#1D4F7C'; c.fillRect(i * 12 + 6, 90 - h / 2, 8, h); } } else { const f = frame(id, []), k = Math.min(320 / f.w, 180 / f.h); c.fillStyle = '#101820'; c.fillRect(0, 0, 320, 180); c.translate(160, 90); c.scale(k, k); c.rotate(f.rot * Math.PI / 180); c.translate(-640, -360); c.beginPath(); c.rect(0, 0, 1280, 720); c.clip(); SCENES[id](c, s.dur * .4); } }); }

/* ---------- the parts that change while you work, without rebuilding the page ---------- */
function refresh() {
  const cv = $('#cv'); if (cv && S.file) {
    const ed = live(), T = total(ed), box = $('.stage').getBoundingClientRect(); S.t = clamp(S.t, 0, T);
    const f = isAudio() ? { w: 1280, h: 460 } : frame(S.file, ed), k = Math.min(box.width / f.w, box.height / f.h), w = Math.round(f.w * k), h = Math.round(f.h * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    $('.pic').style.cssText = `width:${w}px;height:${h}px`;
    const v = volume(ed), tag = $('#tag'); tag.hidden = v === 100; tag.textContent = v === 0 ? 'Fără sunet' : v > 100 ? 'Sunet mai tare' : 'Sunet mai încet';
    drawPic();
    const st = $('#strip'); if (st) {
      const r = $('.track').getBoundingClientRect(), c = st.getContext('2d'); st.width = r.width; st.height = r.height;
      if (isAudio()) paintWave(c, r.width, r.height, null, ed);
      else { const n = Math.max(3, Math.round(r.width / (r.height * f.w / f.h))), tw = r.width / n; for (let i = 0; i < n; i++) { c.save(); c.beginPath(); c.rect(i * tw, 0, tw - 1, r.height); c.clip(); c.translate(i * tw, 0); paint(c, tw, r.height, (i + .5) / n * T, ed); c.restore(); } }
      const d = S.draft, has = S.tool === 'trim' || S.tool === 'cut', pc = x => x / T * 100 + '%'; $('.track').className = 'track ' + (has ? S.tool : '');
      if (has) { const [a, b] = $$('.shade'), [ha, hb] = $$('.handle'); ha.style.left = pc(d.a); hb.style.left = pc(d.b); if (S.tool === 'trim') { a.style.cssText = `left:0;width:${pc(d.a)}`; b.style.cssText = `left:${pc(d.b)};width:${pc(T - d.b)}`; } else { a.style.cssText = `left:${pc(d.a)};width:${pc(d.b - d.a)}`; b.style.cssText = 'width:0'; } $('[data-val=start]').textContent = mmss(d.a); $('[data-val=end]').textContent = mmss(d.b); }
    }
    const cb = $('.cropbox'); cb.hidden = S.tool !== 'crop'; if (S.tool === 'crop') { const d = S.draft; cb.style.cssText = `left:${d.l * 100}%;right:${d.r * 100}%;top:${d.t * 100}%;bottom:${d.b * 100}%`; }
    if (S.tool === 'vol') { const n = S.draft.v; $('[data-val=vol]').textContent = n === 0 ? 'oprit' : n === 100 ? 'normal' : n > 100 ? 'mai tare' : 'mai încet'; $$('.bars i').forEach((b, i) => b.classList.toggle('on', i < n / 20)); }
    if ($('#changes')) $('#changes').innerHTML = changes();
  }
  head();
}
function drawPic() { const cv = $('#cv'); if (!cv || !S.file) return; const c = cv.getContext('2d'); isAudio() ? paintWave(c, cv.width, cv.height, S.t, live()) : paint(c, cv.width, cv.height, S.t, live()); }
function head() {
  if (!S.file || !$('#cv')) return; const T = total();
  if ($('.head')) { $('.head').style.left = S.t / T * 100 + '%'; $('#clock').textContent = `${mmss(S.t)} din ${mmss(T)}.`; const tr = $('.track'); tr.setAttribute('aria-valuemax', Math.round(T)); tr.setAttribute('aria-valuenow', Math.round(S.t)); tr.setAttribute('aria-valuetext', secunde(S.t)); }
  const p = $('[data-id=play],[data-id=watch]'); if (p && p.dataset.on !== String(S.playing)) { p.dataset.on = S.playing; p.setAttribute('aria-pressed', S.playing); $('.ic', p).innerHTML = ICON[S.playing ? 'pause' : 'play']; $('b', p).textContent = S.playing ? 'Oprește' : CONTROLS[p.dataset.id].label; }
}

/* ---------- playing, with a soft tune so the sound tool can be tried ---------- */
let ac, lastNote, lastTime = 0;
function setPlay(on) { if (on === S.playing) return; if (on && S.t >= total() - .05) S.t = 0; S.playing = on; if (on) try { ac ||= new AudioContext(); ac.resume(); } catch {} head(); emit(on ? 'play' : 'pause'); }
function tune() { const at = sourceAt(S.t), n = Math.floor(at.t * 2), key = at.id + n; if (key === lastNote || !ac) return; lastNote = key; const hz = SAMPLES[at.id].notes[n % 8], v = volume() / 100; if (!hz || !v) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(.05 * v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0005, ac.currentTime + .46); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .48); }
function loop(now) {
  const dt = Math.min(.1, (now - lastTime) / 1000); lastTime = now;
  if (S.playing && S.file) {
    S.t += dt; const d = S.draft, T = total(); let end = T;
    if (S.tool === 'trim') { if (S.t < d.a) S.t = d.a; end = d.b; } if (S.tool === 'cut' && S.t >= d.a && S.t < d.b) S.t = d.b;
    if (S.t >= end) { S.t = end; setPlay(false); } else tune(); drawPic(); head();
  }
  placeSpot(); requestAnimationFrame(loop);
}

/* ---------- actions ---------- */
const go = s => { setPlay(false); S.screen = s; S.tool = S.draft = null; if (s !== 'saving') Lyra.set('idle'); persist(); render(); };
function openFile(id) { S.file = id; S.works[id] ||= { edits: [], hist: [] }; S.recents = [id, ...S.recents.filter(x => x !== id)]; S.t = 0; closeDialog(); go('edit'); emit('opened'); }
function commit(edits) { const w = W(); w.hist.push(w.edits); w.edits = edits; S.tool = S.draft = null; setPlay(false); persist(); render(); emit('commit'); }
function openTool(k) { const T = total(); setPlay(false); S.draftHist = []; S.draft = { trim: { a: 0, b: T }, cut: { a: T / 3, b: Math.min(T / 3 + Math.max(2, T / 6), T) }, crop: { l: 0, r: 0, t: 0, b: 0 }, rot: { d: 0 }, vol: { v: volume() }, sep: { what: 'audio' }, join: { id: null } }[k]; S.tool = k; if (k === 'crop') S.draft = { l: .06, r: .06, t: .06, b: .06 }; render(); emit('tool'); }
function closeTool() { S.tool = S.draft = null; setPlay(false); render(); }
function change(fn, mark = true) { const before = JSON.stringify(S.draft), d = { ...S.draft }; fn(d); if (JSON.stringify(d) === before) return; if (mark) S.draftHist.push(JSON.parse(before)); S.draft = d; refresh(); emit('draft'); }
function moveTo(k, v) { const T = total(); change(d => { if (k === 'start') d.a = clamp(v, 0, d.b - 1); else d.b = clamp(v, d.a + 1, T); if (S.tool === 'cut' && d.b - d.a > T - 1) k === 'start' ? d.a = d.b - T + 1 : d.b = d.a + T - 1; S.t = k === 'start' ? d.a : d.b; }); }
function step(k, by) {
  if (k === 'start' || k === 'end') return moveTo(k, Math.round(S.draft[k === 'start' ? 'a' : 'b']) + by);
  if (k === 'vol') return change(d => { d.v = clamp(d.v + by * 20, 0, 200); });
  change(d => { const other = { l: 'r', r: 'l', t: 'b', b: 't' }[k]; d[k] = clamp(+(d[k] + by * .04).toFixed(3), 0, .7 - d[other]); });
}
function finishTool() {
  const d = S.draft, T = total(W().edits);
  if (S.tool === 'sep') { const w = d.what; S.tool = S.draft = null; return startSave(w); }
  const e = { trim: () => (d.a > .05 || d.b < T - .05) && { k: 'trim', ranges: [...ranges(0, d.a), ...ranges(d.b, T)] }, cut: () => ({ k: 'cut', ranges: ranges(d.a, d.b) }), crop: () => (d.l + d.r + d.t + d.b > 0) && { k: 'crop', ...d }, rot: () => mod(d.d, 360) && asEdit(), vol: () => d.v !== volume(W().edits) && asEdit(), join: () => { const x = asEdit(); if (x) S.uid++; return x; } }[S.tool]();
  if (!e) return closeTool(); if (S.tool === 'trim' || S.tool === 'cut') S.t = 0;
  commit([...(e.k === 'vol' ? W().edits.filter(x => x.k !== 'vol') : W().edits), e]);
}
function undo() { if (S.tool) { if (S.draftHist.length) { S.draft = S.draftHist.pop(); return ['sep', 'join'].includes(S.tool) ? render() : refresh(); } return closeTool(); } const w = W(); if (!w.hist.length) return; w.edits = w.hist.pop(); persist(); render(); emit('undo'); }
function dropEdit(i) { let l = W().edits.filter((_, j) => j !== i); if (total(l) < 1) l = W().edits.slice(0, i); commit(l); if (S.tool) closeTool(); }
function freeName(kind) { const f = file(), ext = kind === 'audio' ? 'mp3' : 'mp4', what = { audio: 'sunet', silent: 'fără sunet' }[kind] || 'modificat'; for (let n = 1; ; n++) { const s = `${f.name} (${what}${n > 1 ? ' ' + n : ''}).${ext}`; if (!S.saved.includes(s)) return s; } }
function startSave(kind) {
  const names = kind === 'both' ? [freeName('audio'), freeName('silent')] : [freeName(kind)]; S.job = { names, p: 0, from: S.screen }; go('saving'); Lyra.set('fetch'); emit('saving');
  const t0 = Date.now(), dur = 5000; S.job.timer = setInterval(() => { const p = S.job.p = Math.min(1, (Date.now() - t0) / dur); $('.progress i').style.width = p * 100 + '%'; $('.progress').setAttribute('aria-valuenow', Math.round(p * 100)); $('#left').textContent = p < .9 ? 'Mai durează cam ' + secunde(Math.max(2, (1 - p) * dur / 1000)) + '.' : 'Aproape gata.'; if (p >= 1) { clearInterval(S.job.timer); S.saved.push(...names); S.t = 0; go('done'); Lyra.set('happy'); setTimeout(() => S.screen === 'done' && Lyra.base === 'happy' && Lyra.set('idle'), 5000); emit('saved'); } }, 100);
}
const ACT = {
  'step-open': () => go('open'), 'step-edit': () => go('edit'), 'step-save': () => ACT.save(), another: () => go('open'), 'back-edit': () => go('edit'),
  choose: () => { dialog(`<h2 id="dt">Alege o filmare sau o melodie</h2><div class="cards">${Object.keys(SAMPLES).map(k => card(k, 'Ține ' + secunde(SAMPLES[k].dur))).join('')}<button class="card" data-act="broken">${thumb('x')}<span><b>Filmare veche</b><small>Fișier stricat, ca probă</small></span></button></div><div class="row end"><button class="btn plain" data-act="close"><span><b>Închide</b><small>Nu deschide nimic.</small></span></button></div>`, 'wide'); emit('picker'); },
  pick: v => openFile(v),
  broken: () => dialog(`<div class="talk"><span class="lyra worried" data-fixed="1">${lyraSVG()}</span><div><h2 id="dt">Filmarea asta nu se poate deschide</h2><p>Fișierul pare stricat sau copiat doar pe jumătate. Încearcă să-l copiezi din nou de pe telefon sau de pe cameră, apoi deschide-l iar.</p><details><summary>Detalii tehnice</summary><p>Filmare veche.avi: lipsește indexul fișierului.</p></details></div></div><div class="row end"><button class="btn act" data-act="choose"><span><b>Alege altă filmare</b><small>Te întorci la listă.</small></span></button></div>`),
  play: () => setPlay(!S.playing), watch: () => setPlay(!S.playing), undo, ok: finishTool, cancel: closeTool, drop: v => dropEdit(+v),
  save: () => { S.choice = isAudio() ? 'audio' : 'video'; go('save'); emit('save-screen'); },
  'start-here': () => moveTo('start', S.t), 'end-here': () => moveTo('end', S.t),
  step: (v, el) => step(el.dataset.k, +el.dataset.d), 'rot-l': () => change(d => { d.d -= 90; }), 'rot-r': () => change(d => { d.d += 90; }),
  mute: () => change(d => { d.v = 0; }), sep: v => { change(d => { d.what = v; }); render(); }, join: v => { change(d => { d.id = v; }); render(); }, choice: v => { S.choice = v; render(); },
  'save-now': () => startSave(S.choice), stop: () => { clearInterval(S.job.timer); go(S.job.from === 'edit' ? 'edit' : 'save'); },
  folder: () => dialog(`<h2 id="dt">Videoclipuri › Lyra</h2><ul class="files">${[...S.saved].reverse().slice(0, 5).map(n => `<li class="${S.job.names.includes(n) ? 'new' : ''}">${icon(n.endsWith('mp3') ? 'note' : 'film')}<span>${n}${S.job.names.includes(n) ? '<small>Acum salvat</small>' : ''}</span></li>`).join('')}</ul><p class="note">În aplicația adevărată se deschide folderul din Windows.</p><div class="row end"><button class="btn act" data-act="close"><span><b>Închide</b><small>Înapoi la aplicație.</small></span></button></div>`),
  close: () => closeDialog(), lyra: () => S.help ? closeHelp() : openHelp(), 'help-close': () => closeHelp(), topic: v => openHelp(v), 'help-back': () => openHelp(),
  show: v => { const t = TOPICS[v]; closeHelp(); S.spot = { t: t.show, txt: t.a, tip: true }; drawCoach(); }, 'spot-ok': () => { S.spot = null; drawCoach(); },
  tutorial: () => tutorialMenu(), lesson: v => startTutorial(+v), 'tut-exit': () => endTutorial(false), 'tut-done': () => closeDialog(),
  skip: () => { S.seen = true; persist(); closeDialog(); S.spot = { t: 'lyra', txt: 'Bine! Dacă te încurci vreodată, apasă pe mine.', tip: true }; drawCoach(); },
  resume: () => { closeDialog(); go('edit'); }, fresh: () => { closeDialog(); go('open'); },
};

/* ---------- dialogs and Lyra's help ---------- */
function dialog(html, cls = '') { closeHelp(true); S.dialog = true; $('#layer').innerHTML = `<div class="veil"><div class="dialog ${cls}" role="dialog" aria-modal="true" aria-labelledby="dt" tabindex="-1">${html}</div></div>`; $('#app').inert = true; drawThumbs(); $('.dialog').focus(); }
function closeDialog() { if (!S.dialog) return; S.dialog = null; $('#layer').innerHTML = ''; $('#app').inert = false; }
const plainText = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const topicBtn = k => `<button class="ask" data-act="topic" data-v="${k}">${TOPICS[k].q}</button>`;
function openHelp(topic) {
  const first = !S.help; S.help = { topic }; setPlay(false); S.spot = null; if (!S.tut) drawCoach(); Lyra.set('alert');
  const here = S.tool || (S.screen === 'saving' ? 'save' : S.screen), t = TOPICS[topic], el = t?.show && $(`#app [data-id="${t.show}"]`);
  const far = k => k === 'choose' ? 'la pasul 1, Deschide' : k === 'save-now' || k === 'c-small' ? 'la pasul 3, Salvează' : k === 'folder' ? 'după ce salvezi' : 'la pasul 2, Modifică' + (S.tool ? ', după ce apeși „Gata”' : '');
  $('#layer').innerHTML = `<aside class="help" role="dialog" aria-labelledby="ht" tabindex="-1"><div class="hh"><h2 id="ht">${t ? t.q : 'Cu ce te ajut?'}</h2><button class="shut" data-id="help-close" data-act="help-close">${icon('x')}Închide</button></div>${t
    ? `<p class="answer">${t.a}</p>${el && !el.disabled ? `<button class="btn help-solid" data-act="show" data-v="${topic}"><span><b>Arată-mi</b><small>Îți arăt unde să apeși.</small></span></button>` : t.show && !el ? `<p class="note">Butonul acesta apare ${far(t.show)}.</p>` : ''}<button class="ask back" data-act="help-back">${icon('back')}Alte întrebări</button>`
    : `<div id="asks">${Object.keys(TOPICS).filter(k => TOPICS[k].where.includes(here)).slice(0, 4).map(topicBtn).join('')}</div><label for="hs">Caută cu un cuvânt</label><input id="hs" type="search" placeholder="de exemplu: sunet" autocomplete="off"><button class="ask" data-act="tutorial">${icon('cap')}Ia-o de la capăt cu tutorialul</button>`}</aside>`;
  $('.lyra-btn')?.setAttribute('aria-expanded', 'true'); $('.help').focus(); if (first) emit('help-open');
}
function closeHelp(quiet) { if (!S.help) return; S.help = null; $('#layer').innerHTML = ''; $('.lyra-btn')?.setAttribute('aria-expanded', 'false'); if (Lyra.base === 'alert') Lyra.set(S.screen === 'saving' ? 'fetch' : 'idle'); if (!quiet) { $('.lyra-btn')?.focus(); emit('help-close'); } }
function search(q) {
  const w = plainText(q).split(/\s+/).filter(x => x.length > 2), box = $('#asks'), here = S.tool || S.screen; if (!w.length) { box.innerHTML = Object.keys(TOPICS).filter(k => TOPICS[k].where.includes(here)).slice(0, 4).map(topicBtn).join(''); return; }
  const hit = Object.keys(TOPICS).map(k => { const t = TOPICS[k], q0 = plainText(t.q), a = plainText(t.words), b = plainText(t.a); return [k, w.reduce((n, x) => { const r = x.slice(0, 5); return n + (q0.includes(r) ? 4 : a.includes(r) ? 3 : b.includes(r) ? 1 : 0); }, 0)]; }).filter(x => x[1]).sort((x, y) => y[1] - x[1]).slice(0, 4);
  box.innerHTML = hit.length ? hit.map(x => topicBtn(x[0])).join('') : '<p class="note">Nu am găsit nimic. Încearcă un singur cuvânt, de exemplu „sunet” sau „salvez”.</p>';
}

/* ---------- tutorial ---------- */
function tutorialMenu() { if (S.tut) return; const at = S.lesson; dialog(`<h2 id="dt">Tutorial</h2><p>Înveți pe o filmare de probă. Lucrul tău rămâne neatins.</p><button class="btn help-solid" data-act="lesson" data-v="0"><span><b>De la început</b><small>Toate cele ${CHAPTERS.length} lecții, pe rând.</small></span></button><h3>Sau alege o lecție</h3><div class="lessons">${CHAPTERS.map((c, i) => `<button class="ask" data-act="lesson" data-v="${i}">${i + 1}. ${c.name}${at && at === i ? '<small>Aici ai rămas</small>' : ''}</button>`).join('')}</div><div class="row end"><button class="btn plain" data-act="close"><span><b>Închide</b><small>Înapoi la aplicație.</small></span></button></div>`); }
function startTutorial(ch) {
  setPlay(false); S.seen = true; persist(); stash = JSON.stringify(Object.fromEntries(KEEP.map(k => [k, S[k]]))); closeDialog();
  S.works = {}; S.recents = []; S.saved = []; S.file = null; S.tool = S.draft = null; S.t = 0; S.tut = { ch, st: 0, n: 0 };
  const at = CHAPTERS[ch].at; if (at !== 'open') { S.file = 'munte'; S.works.munte = { edits: [], hist: [] }; if (at === 'edited') { S.works.munte.edits = [{ k: 'trim', ranges: [{ u: 0, a: 0, b: 6 }] }]; S.works.munte.hist = [[]]; } }
  S.screen = at === 'open' ? 'open' : 'edit'; Lyra.set('idle'); render(); drawCoach();
}
function endTutorial(done) {
  const lesson = done ? 0 : S.tut.ch; if (S.job?.timer) clearInterval(S.job.timer); closeHelp(true); closeDialog(); setPlay(false); S.tut = null; S.tool = S.draft = null; S.t = 0;
  Object.assign(S, JSON.parse(stash), { seen: true, lesson }); if (S.screen === 'saving' || S.screen === 'done') S.screen = S.file ? 'edit' : 'open'; persist(); Lyra.set('idle'); render(); drawCoach();
  if (done) dialog(`<div class="talk"><span class="lyra happy" data-fixed="1">${lyraSVG()}</span><div><h2 id="dt">Gata, te descurci de minune!</h2><p>Știi să deschizi, să scurtezi, să repari și să salvezi. Restul butoanelor merg la fel. Dacă te încurci, apasă pe mine.</p></div></div><div class="row end"><button class="btn act" data-act="tut-done"><span><b>Începe</b><small>Lucrează cu filmarea ta.</small></span></button></div>`);
}
function emit(ev) {
  const T = S.tut; if (!T) return; const s = CHAPTERS[T.ch].steps[T.st]; if (s.ev !== ev) return;
  if (++T.n < (s.times || 1)) return drawCoach(); T.n = 0; T.st++;
  if (T.st >= CHAPTERS[T.ch].steps.length) { T.st = 0; T.ch++; } if (T.ch >= CHAPTERS.length) return setTimeout(() => S.tut && endTutorial(true), 900); drawCoach();
}
const spotNow = () => { if (S.tut) { const c = CHAPTERS[S.tut.ch]; return c && { ...c.steps[S.tut.st], n: S.tut.n }; } return S.spot; };
function drawCoach() {
  const s = spotNow(), box = $('#coach'); if (!s) { box.innerHTML = ''; return; } const left = s.times && s.n ? ` Încă ${s.times - s.n === 1 ? 'o dată' : 'de ' + (s.times - s.n) + ' ori'}.` : '';
  box.innerHTML = `<div class="spot"></div><div class="bubble" role="status"><p>${S.tut ? `<b>Lecția ${S.tut.ch + 1} din ${CHAPTERS.length}: ${CHAPTERS[S.tut.ch].name}</b>` : ''}${s.txt}${left}</p>${S.tut ? '<button class="ask" data-act="tut-exit">Ies din tutorial</button>' : '<button class="btn help-solid" data-act="spot-ok"><span><b>Am înțeles</b><small>Înapoi la aplicație.</small></span></button>'}</div>`; placeSpot();
}
function placeSpot() {
  const s = spotNow(), ring = $('.spot'), b = $('.bubble'); if (!s || !ring) return; const el = $(`[data-id="${s.t}"]`); if (!el) { ring.style.cssText = 'left:50%;top:50%;width:0;height:0'; return; }
  const r = el.getBoundingClientRect(), g = 8; ring.style.cssText = `left:${r.left - g}px;top:${r.top - g}px;width:${r.width + 2 * g}px;height:${r.height + 2 * g}px`;
  const w = b.offsetWidth, h = b.offsetHeight, m = 22, fits = [[r.top - g - m - h > 8, clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12), r.top - g - m - h], [r.bottom + g + m + h < innerHeight - 8, clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12), r.bottom + g + m], [r.left - g - m - w > 8, r.left - g - m - w, clamp(r.top, 12, innerHeight - h - 12)], [true, Math.min(r.right + g + m, innerWidth - w - 12), clamp(r.top, 12, innerHeight - h - 12)]].find(x => x[0]);
  b.style.left = fits[1] + 'px'; b.style.top = fits[2] + 'px';
}
const allowed = e => { const s = S.tut && spotNow(); return !s || e.target.closest('#coach') || e.target.closest(`[data-id="${s.t}"]`); };

/* ---------- input ---------- */
let hold;
for (const type of ['click', 'pointerdown']) document.addEventListener(type, e => { if (!allowed(e)) { e.preventDefault(); e.stopImmediatePropagation(); if (type === 'click') { const b = $('.bubble'); b?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], 260); } } }, true);
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !el.disabled) { if (S.spot && el.dataset.act !== 'spot-ok') { S.spot = null; drawCoach(); } const a = el.dataset.act; a.startsWith('tool-') ? openTool(a.slice(5)) : ACT[a](el.dataset.v, el); } else if (S.help && !e.target.closest('.help')) closeHelp(); });
document.addEventListener('input', e => { if (e.target.id === 'hs') search(e.target.value); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !S.tut) { if (S.help) closeHelp(); else if (S.spot) ACT['spot-ok'](); else if (S.dialog && S.seen) closeDialog(); }
  if (e.target.classList?.contains('track') && allowed(e)) { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); S.t = clamp(Math.round(S.t) + d, 0, total()); drawPic(); head(); } }
});
document.addEventListener('pointerdown', e => {
  const st = e.target.closest('[data-act=step]'); if (st) { const n = setTimeout(() => { hold = setInterval(() => step(st.dataset.k, +st.dataset.d), 130); }, 550); const up = () => { clearTimeout(n); clearInterval(hold); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); return; }
  const tr = e.target.closest('.track'), cr = e.target.closest('[data-crop]'); if (!tr && !cr) return; e.preventDefault(); const first = JSON.parse(JSON.stringify(S.draft)); let moved = false, drag;
  if (cr) { const r = $('.pic').getBoundingClientRect(), k = cr.dataset.crop; drag = ev => { const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height; moved = true; change(d => { if (k.includes('l')) d.l = clamp(x, 0, .7 - d.r); if (k.includes('r')) d.r = clamp(1 - x, 0, .7 - d.l); if (k.includes('t')) d.t = clamp(y, 0, .7 - d.b); if (k.includes('b')) d.b = clamp(1 - y, 0, .7 - d.t); }, false); }; }
  else { setPlay(false); const r = tr.getBoundingClientRect(), h = e.target.dataset.h, at = ev => clamp((ev.clientX - r.left) / r.width, 0, 1) * total(); drag = ev => { if (h) { moved = true; const n = S.draftHist.length; moveTo(h === 'a' ? 'start' : 'end', at(ev)); S.draftHist.length = n; } else { S.t = at(ev); drawPic(); head(); } }; if (!h) drag(e); }
  const up = () => { removeEventListener('pointermove', drag); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (moved) S.draftHist.push(first); }; addEventListener('pointermove', drag); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (!S.tut) dialog('<h2 id="dt">În machetă merg doar filmările de probă</h2><p>În aplicația adevărată, fișierul tău s-ar deschide acum.</p><div class="row end"><button class="btn act" data-act="choose"><span><b>Alege o filmare de probă</b><small>Se deschide lista.</small></span></button></div>'); });
addEventListener('resize', () => refresh());

/* ---------- self-check: every control must have a label, a line under it and a help topic ---------- */
window.selfCheck = () => { const bad = []; for (const [k, c] of Object.entries(CONTROLS)) { if (!c.label || !c.desc) bad.push(k + ': no text'); if (!TOPICS[c.help]) bad.push(k + ': no help topic'); } $$('#app [data-act]').forEach(b => { const id = b.dataset.id; if (id && !CONTROLS[id] && !/^(pick-|c-)/.test(id)) bad.push(id + ': not in CONTROLS'); if (b.matches('.btn,.step,.card,.radio,.lyra-btn') && !$('small', b)?.textContent.trim()) bad.push((id || b.dataset.act) + ': no line shown'); }); return bad; };

/* ---------- start ---------- */
load(); const wasEditing = S.file && W()?.edits.length && S.screen !== 'open'; S.screen = 'open'; render(); Lyra.start(); requestAnimationFrame(loop); document.fonts?.ready.then(refresh);
if (!S.seen) dialog(`<div class="talk"><span class="lyra wag" data-fixed="1">${lyraSVG()}</span><div><h1 id="dt">Bună! Eu sunt Lyra.</h1><p>Te ajut să modifici filmări și melodii. E ușor și nu poți strica nimic: filmarea ta originală rămâne mereu neatinsă.</p></div></div><div class="stack"><button class="btn help-solid" data-act="lesson" data-v="0"><span><b>Hai să încercăm împreună</b><small>Îți arăt pas cu pas, pe o filmare de probă.</small></span></button><button class="btn plain" data-act="skip"><span><b>Sar peste</b><small>Găsești tutorialul oricând, sus în dreapta.</small></span></button></div>`);
else if (wasEditing) dialog(`<h2 id="dt">Continui de unde ai rămas?</h2><div class="talk">${thumb(S.file)}<p>Lucrai la „${file().name}”. Modificările tale s-au păstrat.</p></div><div class="stack"><button class="btn act" data-act="resume"><span><b>Da, continuă</b><small>Deschide filmarea cu tot ce ai schimbat.</small></span></button><button class="btn plain" data-act="fresh"><span><b>Nu, vreau altceva</b><small>O găsești mai târziu pe prima pagină.</small></span></button></div>`);
