// The tool for old tapes: what Lyra heard on the whole tape, which repairs help, and places to compare.
const TAPED = {
  noise: ['Fără fâșâit', 'Zgomotul care ține de la început până la sfârșit.'], gaps: ['Umple golurile', 'Unde banda e roasă și sunetul dispare o clipă.'], treble: ['Sunet mai limpede', 'Aduce înapoi sunetele înalte, tocite de timp.'],
  clicks: ['Fără pocnituri și pârâituri', 'Lovituri scurte, venite din bandă.'], squeak: ['Fără scârțâieli', 'Când banda sau casetofonul scârțâie.'], drop: ['Fără căderi de microfon', 'Microfon lovit, sunet tăiat sau scăzut o clipă.'], hum: ['Fără bâzâit', 'Sunetul gros al casetofonului.'], wobble: ['Fără tremurat', 'Când muzica se leagănă, ca un disc strâmb.'], level: ['Volum potrivit', 'Aduce toată caseta la un volum normal.'],
};
const pacing = h => h && Math.abs(h - 50) > .3 && h > 47 && h < 53 ? Math.round(5000 / h) / 100 : 1; // the hum of the mains is always 50: when it is not, the tape runs at a wrong speed
const TAPE = {
  at: 0,
  async listen() { // the whole tape is heard once, from start to end
    const d0 = S.draft, ids = [...new Set(pieces().map(s => s.id))].filter(i => MEDIA[i].hasAudio), some = ids.slice(0, 4), all = []; let bad = false;
    for (const [n, id] of some.entries()) { const m = MEDIA[id]; this.now = { id, n, of: some.length }; try { if (m.tapeSays === undefined) m.tapeSays = await lyra.call('tapeCheck', id); if (m.tapeSays) all.push({ id, ...m.tapeSays }); } catch { bad = true; } if (S.tool !== 'tape') return; }
    this.now = null; const fix = { noise: 0 }; for (const t of all) for (const [k, v] of Object.entries(Model.tapeAdvice(t))) fix[k] = k === 'noise' ? Math.max(fix.noise, v) : fix[k] || v; const pace = isAudio() && ids.length === 1 && all[0]?.tape && MEDIA[ids[0]].dur > 20 ? pacing(all[0]?.hum) : 1, fresh = !d0.saved && !S.draft.touched; if (all.length && !d0.saved && !this.spot(all)) this.at = 0;
    S.draft = { ...S.draft, says: bad && !all.length ? null : all, found: fix, foundPace: pace, heard: true, ...(fresh ? { ...fix, pace } : {}) }; render(); emit('heard');
  },
  // Places worth comparing: the damaged ones, then a few others along the tape. In film time.
  spots(all = S.draft.says || []) { const l = [], list = pieces(), st = Model.starts(list, []); for (const t of all) for (const w of t.where) { const i = list.findIndex(s => s.id === t.id && w >= s.a && w < s.b); if (i >= 0) l.push(st[i] + w - list[i].a); } const T = total(); return [...l.sort((a, b) => a - b), ...[.2, .5, .8].map(k => k * T)]; },
  spot(all) { const l = this.spots(all), T = total(); if (!l.length) return false; const t = l[this.at++ % l.length]; Twin.at = { f: S.pid, t: clamp(t - 3, 0, Math.max(0, T - 8)) }; Twin.key = ''; return true; },
  words(d) {
    if (!d.heard) return `Ascult caseta de la un capăt la altul…<b id="tapewait"></b>`; if (!d.says) return 'Nu am putut asculta. Poți alege tu ce vrei să repar.'; const l = [], any = f => d.says.some(f), sum = f => d.says.reduce((n, t) => n + t[f], 0), holes = sum('holes');
    if (any(t => t.hiss)) l.push(any(t => t.hiss && t.steady) ? 'fâșâit de la început până la sfârșit' : 'fâșâit'); if (holes) l.push(count(holes, 'un loc unde sunetul dispare', 'locuri unde sunetul dispare')); if (d.found.clicks) l.push('pocnituri'); if (d.found.squeak) l.push('scârțâieli'); if (d.found.hum) l.push('bâzâit de casetofon'); if (d.found.treble) l.push('sunet înfundat'); if (d.found.wobble) l.push('muzică ce tremură'); if (any(t => t.side)) l.push('sunet doar într-o parte'); if (d.found.level) l.push('volum prea mic'); if (d.foundPace !== 1) l.push(d.foundPace < 1 ? 'merge puțin prea repede' : 'merge puțin prea încet');
    return !l.length ? 'Nu aud stricăciuni de casetă aici. Dacă vrei, încearcă totuși ceva de mai jos.' : `Am auzit: ${list(l)}. ${d.saved ? 'Mai jos vezi ce repar.' : 'Am pornit deja ce ajută.'}`;
  },
  button: (k, d) => `<button class="check ${d[k] ? 'on' : ''}" role="checkbox" aria-checked="${!!d[k]}" data-act="mend" data-v="${k}" data-id="tape-${k}"><i>${d[k] ? icon('check') : ''}</i><span><b>${TAPED[k][0]}${d.found?.[k] ? ' <em>recomandat</em>' : ''}</b><small>${TAPED[k][1]}</small></span></button>` + (k === 'noise' && d.noise ? `<div class="under">${seg('noise', [[1, 'Puțin'], [2, 'Potrivit'], [3, 'Mult']])}</div>` : ''),
  body(d) {
    const main = ['noise', 'gaps', 'treble'], rest = Model.TAPE.filter(k => !main.includes(k)), up = rest.filter(k => d.found?.[k]), down = rest.filter(k => !up.includes(k)), some = Model.tape(drafts()), fast = d.foundPace && d.foundPace !== 1, pace = line2('pace');
    return `<div class="heard">${dogSVG(!d.heard ? 'look' : d.says?.some(t => t.tape) ? 'alert' : 'wag')}<p role="status">${this.words(d)}</p></div>${some && d.heard ? Twin.html() + btn('tape-spot', 'plain slim') : ''}<div class="fixes" data-id="tapefixes">${[...main.slice(0, 2), ...up, main[2]].map(k => this.button(k, d)).join('')}</div>${fast ? pace : ''}${more(`<div class="fixes">${down.map(k => this.button(k, d)).join('')}</div>${fast ? '' : pace}`, moreOpen() || down.some(k => d[k]) || (!fast && d.pace !== 1))}`;
  },
};
SOUND_BODY.tape = d => TAPE.body(d);
SOUND_VALUE.pace = () => { const p = Math.round((S.draft.pace - 1) * 100); return p ? (p > 0 ? '+' : '−') + Math.abs(p) + '%' : 'normală'; };
Object.assign(SOUND_ACT, { 'tape-spot': () => { Twin.hush(); TAPE.spot(); refresh(); note('Alt loc de pe casetă. Apasă „Înainte”, apoi „După”.'); }, 'go-tape': () => openTool('tape') });
// How far the slow work on a tape has come: under Lyra's words while she listens, on the film while the repaired sound is made.
lyra.on('tape', ({ file: f, p, what }) => { const n = Math.floor(p * 100), w = $('#tapewait'); if (what === 'listen' && w && TAPE.now?.id === f) w.textContent = ` ${Math.round((TAPE.now.n + p) / TAPE.now.of * 100)}%`; if (what === 'ear' && MEDIA[f]?.mend?.wait) { const e = $('#earwait'); if (e) e.textContent = `Repar caseta… ${n}%`; } if (what === 'twin') { const b = $('.twin'); if (b) b.title = n + '%'; } });
