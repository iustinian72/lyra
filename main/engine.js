// Everything that talks to FFmpeg. How processes are tracked, timed out, stopped and measured follows
// LosslessCut (https://github.com/mifi/lossless-cut, (c) Mikael Finstad, GPL-2.0-only), src/main/ffmpeg.ts and progress.ts.
const { spawn } = require('node:child_process'), fs = require('node:fs'), fsp = fs.promises, os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const Model = require('../ui/model.js'), Ear = require('./ear.js');

let bin = path.join(__dirname, '..', 'ffmpeg');
const running = new Set(), SLOW = 180000; // a tired computer may need minutes just to start a program
class LyraError extends Error { constructor(code, detail = '') { super(code); this.code = code; this.detail = String(detail).trim().slice(-900); } }
const setBin = dir => { bin = dir; };
const stopAll = () => { for (const p of running) p.kill(); };

function run(exe, args, { signal, onLine, collect = false, onData, timeout } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new LyraError('cancel'));
    const p = spawn(path.join(bin, exe + '.exe'), args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }), out = []; let err = '', rest = '', timedOut = false;
    running.add(p); try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
    const stop = () => p.kill(); signal?.addEventListener('abort', stop, { once: true });
    const timer = timeout && setTimeout(() => { timedOut = true; p.kill(); }, timeout);
    p.stdout.on('data', d => { if (collect) out.push(d); onData?.(d); if (onLine) { rest += d; const l = rest.split(/\r?\n/); rest = l.pop(); l.forEach(onLine); } });
    p.stderr.on('data', d => { err = (err + d).slice(-6000); });
    const done = fn => { clearTimeout(timer); running.delete(p); signal?.removeEventListener('abort', stop); fn(); };
    p.on('error', e => done(() => reject(new LyraError('unknown', e.message))));
    p.on('close', code => done(() => signal?.aborted ? reject(new LyraError('cancel')) : timedOut ? reject(new LyraError('slow', err)) : code ? reject(Object.assign(new LyraError('unknown', err), { exit: code })) : resolve({ out: Buffer.concat(out), err })));
  });
}
let store = path.join(os.tmpdir(), 'lyra-casete'); const setStore = dir => { store = dir; };
const ffmpeg = (args, o) => run('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], o);

/* ---------- looking at a file ---------- */
const num = x => { const n = parseFloat(x); return Number.isFinite(n) ? n : 0; };
const ratio = s => { const [a, b] = String(s || '').split(/[:/]/).map(Number); return a > 0 && b > 0 ? a / b : 0; };
const { even } = Model;
const PHOTO = /\.(jpe?g|png|webp|bmp|gif|heic|heif|tiff?)$/i;
async function probe(file, signal, { photos = false } = {}) {
  let st; try { st = await fsp.stat(file); } catch { throw new LyraError('missing', file); }
  if (!st.isFile()) throw new LyraError('nomedia'); if (!st.size) throw new LyraError('damaged', 'empty file');
  let d; try { d = JSON.parse((await run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', ...(photos && file.includes('%') && PHOTO.test(file) ? image(file) : [file])], { collect: true, timeout: SLOW, signal })).out); }
  catch (e) { if (e.code === 'cancel' || e.code === 'slow') throw e; let locked = false; try { await (await fsp.open(file, 'r')).close(); } catch { locked = true; } throw new LyraError(locked ? 'busy' : /\.(mp4|mov|m4v|avi|mkv|wmv|webm|mpe?g|3gp|mts|m2ts|ts|mp3|m4a|wav|wma|ogg|flac|aac|opus)$/i.test(file) ? 'damaged' : 'nomedia', e.detail); }
  const streams = d.streams || [], v = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic), a = streams.find(s => s.codec_type === 'audio'), fmt = d.format?.format_name || '';
  if (streams.some(s => /^(encv|enca|drmi|drms)$/.test(s.codec_tag_string))) throw new LyraError('protected');
  if (/_pipe$|^image2|^ico$/.test(fmt)) { if (photos) return probePhoto(file, v); throw new LyraError('photo'); } if (!v && !a) throw new LyraError('nomedia', fmt);
  let dur = num(d.format.duration) || Math.max(num(v?.duration), num(a?.duration));
  if (!dur) { let last = 0; await ffmpeg(['-v', 'error', '-i', file, '-map', '0:V?', '-map', '0:a?', '-c', 'copy', '-progress', 'pipe:1', '-f', 'null', '-'], { signal, onLine: l => { const m = /^out_time_us=(\d+)/.exec(l); if (m) last = m[1] / 1e6; } }).catch(e => { if (e.code === 'cancel') throw e; }); dur = last; }
  if (dur < .3) throw new LyraError(v && !a && dur < .1 ? 'photo' : 'damaged', 'duration ' + dur);
  const info = { id: file, name: path.basename(file, path.extname(file)), ext: path.extname(file).slice(1).toLowerCase(), dur, kind: v ? 'video' : 'audio', hasAudio: !!a, size: st.size, mtime: st.mtimeMs, format: fmt, acodec: a?.codec_name, ch: a?.channels || 2, w: 0, h: 0 };
  if (v) {
    const turn = Math.round(num(v.side_data_list?.find(s => s.rotation != null)?.rotation ?? v.tags?.rotate)), sar = ratio(v.sample_aspect_ratio) || 1; let w = v.width * sar, h = v.height; if (Math.abs(turn) % 180 === 90) [w, h] = [h, w];
    let fps = ratio(v.avg_frame_rate) || ratio(v.r_frame_rate) || 30; if (fps > 60.5) fps = 60; if (fps < 5) fps = 25;
    Object.assign(info, { w: Math.round(w), h: Math.round(h), fps, matrix: matrixOf(v.color_space, v.height), vcodec: v.codec_name, pix: v.pix_fmt, hdr: /^(arib-std-b67|smpte2084)$/.test(v.color_transfer || ''), interlaced: /^(tt|bb|tb|bt)$/.test(v.field_order || '') });
    if (!info.w || !info.h) throw new LyraError('damaged', 'no picture size');
  }
  // One real picture (or half a second of sound) proves that the file can be decoded.
  if (v) { info.poster = await still(info, Math.min(dur * .25, 5), signal).catch(e => { if (e.code === 'cancel' || e.code === 'slow') throw e; return null; }) || await still(info, 0, signal).catch(e => { throw e.code === 'cancel' || e.code === 'slow' ? e : new LyraError('damaged', e.detail); }); if (!info.poster) throw new LyraError('damaged', 'no picture could be read'); }
  else { const r = await ffmpeg(['-v', 'error', '-t', '0.5', '-i', file, '-map', '0:a:0', '-f', 's16le', '-'], { collect: true, timeout: SLOW, signal }).catch(e => { throw e.code === 'cancel' || e.code === 'slow' ? e : new LyraError('damaged', e.detail); }); if (!r.out.length) throw new LyraError('damaged', 'no sound could be read'); }
  info.native = playsDirectly(info); return info;
}
// A photo joined to a video stays on screen for five seconds.
async function probePhoto(file, v) {
  const turn = Math.round(num(v?.side_data_list?.find(s => s.rotation != null)?.rotation)); let w = v?.width, h = v?.height; if (!w || !h) throw new LyraError('damaged'); if (Math.abs(turn) % 180 === 90) [w, h] = [h, w];
  const i = { id: file, name: path.basename(file, path.extname(file)), ext: path.extname(file).slice(1).toLowerCase(), dur: 5, kind: 'photo', size: (await fsp.stat(file)).size, hasAudio: false, w, h, fps: 30, matrix: 'bt601', native: false };
  i.poster = await still(i, 0).catch(e => { throw new LyraError('damaged', e.detail); }); if (!i.poster) throw new LyraError('damaged'); return i;
}
// Files the preview can play as they are. Anything else gets a temporary light copy.
function playsDirectly(i) {
  const sound = !i.hasAudio || /^(aac|mp3|opus|vorbis|flac|pcm_s16le)$/.test(i.acodec);
  if (i.kind === 'audio') return sound && /^(mp3|wav|flac|ogg|aac|mov,mp4)/.test(i.format);
  return sound && !i.hdr && !i.interlaced && /^(mov,mp4|matroska,webm)/.test(i.format) && /^(h264|vp8|vp9|av1)$/.test(i.vcodec) && /^yuvj?420p$/.test(i.pix || '');
}
const TONE = 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p';
// Colours are converted from what the file says to the standard for the finished size. Many players ignore the label in the
// file and go by height alone (below 720 lines: bt601, otherwise bt709), so label and height must always agree.
const standard = h => h < 720 ? 'bt601' : 'bt709', label = h => { const s = h < 720 ? 'smpte170m' : 'bt709'; return ['-colorspace', s, '-color_primaries', s, '-color_trc', s, '-color_range', 'tv']; };
const matrixOf = (space, h) => ({ bt709: 'bt709', smpte170m: 'bt601', bt470bg: 'bt601', bt2020nc: 'bt2020' }[space] || standard(h));
const resize = (i, w, h, to = standard(h), range = 'tv') => i.hdr ? `scale=${w}:${h},setsar=1,${TONE}${range === 'pc' || to !== 'bt709' ? `,scale=out_color_matrix=${to}:out_range=${range}` : ''}` : `scale=${w}:${h}:in_color_matrix=${i.matrix}:out_color_matrix=${to}:out_range=${range},setsar=1`;
const clean = (i, to) => [i.interlaced && 'bwdif=deint=interlaced', resize(i, i.w, i.h, to), i.hdr || 'format=yuv420p'].filter(x => typeof x === 'string');
// A % in a photo's name would otherwise be read as a numbering pattern.
const image = f => f.includes('%') ? ['-f', 'image2', '-pattern_type', 'none', '-i', f] : ['-i', f];
async function still(i, t, signal) { const { out } = await ffmpeg(['-v', 'error', ...(i.kind === 'photo' ? image(i.id) : ['-ss', t.toFixed(3), '-i', i.id]), '-map', '0:V:0', '-frames:v', '1', '-vf', `${resize(i, even(i.w * Math.min(1, 240 / i.h)), even(Math.min(i.h, 240)), 'bt601', 'pc')},format=yuvj420p`, '-c:v', 'mjpeg', '-q:v', '5', '-strict', 'unofficial', '-f', 'image2pipe', '-'], { collect: true, timeout: SLOW, signal }); return out.length ? 'data:image/jpeg;base64,' + out.toString('base64') : null; }
async function thumbs(i, count, onThumb, signal) {
  if (i.dur <= 180) { // one pass over a short file is much lighter than starting FFmpeg once per picture
    let rest = Buffer.alloc(0), k = 0; const EOI = Buffer.from([0xff, 0xd9]);
    await ffmpeg(['-v', 'error', '-i', i.id, '-map', '0:V:0', '-vf', `fps=${(count / i.dur).toFixed(5)},${resize(i, even(i.w * Math.min(1, 160 / i.h)), even(Math.min(i.h, 160)), 'bt601', 'pc')},format=yuvj420p`, '-frames:v', String(count), '-c:v', 'mjpeg', '-q:v', '5', '-strict', 'unofficial', '-f', 'image2pipe', '-'], { signal, onData: d => { rest = Buffer.concat([rest, d]); for (let e; (e = rest.indexOf(EOI)) >= 0; rest = rest.subarray(e + 2)) onThumb(k++, 'data:image/jpeg;base64,' + rest.subarray(0, e + 2).toString('base64')); } }); return;
  }
  let n = 0; const work = async () => { while (n < count && !signal?.aborted) { const k = n++, t = (k + .5) / count * i.dur; try { const s = await still(i, t, signal); if (s) onThumb(k, s); } catch (e) { if (e.code === 'cancel') return; } } }; await Promise.all([work(), work()]); }
async function peaks(i, count, signal) {
  const RATE = 8000, step = Math.max(1, Math.floor(i.dur * RATE / count)), out = new Array(count).fill(0); let at = 0, odd = null;
  await ffmpeg(['-v', 'error', '-i', i.id, '-map', '0:a:0', '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], { signal, onData: d => { if (odd) { d = Buffer.concat([odd, d]); odd = null; } const n = d.length >> 1; for (let k = 0; k < n; k++, at++) { const b = Math.min(count - 1, Math.floor(at / step)), x = Math.abs(d.readInt16LE(k * 2)); if (x > out[b]) out[b] = x; } if (d.length & 1) odd = Buffer.from(d.subarray(d.length - 1)); } });
  const top = Math.max(1, ...out); return Object.assign(out.map(x => +(x / top).toFixed(3)), { top: top / 32768 });
}

/* ---------- what could be better about this film? ---------- */
// Looks at a few moments. Everything is measured on plain grey pixels, so the numbers mean the same for any file.
async function grey(i, t) { const w = Math.min(i.w, 960) & ~7, h = Math.min(i.h, 540) & ~7; const { out } = await ffmpeg(['-v', 'error', '-noautorotate', '-ss', t.toFixed(3), '-i', i.id, '-map', '0:V:0', '-frames:v', '1', '-vf', `crop='min(iw,${w})':'min(ih,${h})':'floor((iw-ow)/16)*8':'floor((ih-oh)/16)*8':exact=1,extractplanes=y,format=gray`, '-f', 'rawvideo', '-'], { collect: true, timeout: SLOW }); return { d: out, w, h: Math.floor(out.length / w) }; }
function judge({ d, w, h }) {
  if (h < 48 || w < 48) return null; const at = (x, y) => d[y * w + x], pick = (l, q) => l.sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] || 0;
  // Grain: how rough the smoothest areas are.   Blocks: are steps on the 8-pixel grid stronger than elsewhere?   Sharpness: how much of a big step happens within one pixel.
  const rough = [], near = []; let grid = 0, gn = 0, rest = 0, rn = 0;
  for (let by = 1; by + 17 < h; by += 16) for (let bx = 1; bx + 17 < w; bx += 16) { let s = 0; for (let y = by; y < by + 16; y++) for (let x = bx; x < bx + 16; x++) s += Math.abs(at(x - 1, y - 1) - 2 * at(x, y - 1) + at(x + 1, y - 1) - 2 * at(x - 1, y) + 4 * at(x, y) - 2 * at(x + 1, y) + at(x - 1, y + 1) - 2 * at(x, y + 1) + at(x + 1, y + 1)); rough.push(s * 1.2533 / (6 * 256)); }
  for (let y = 0; y < h; y += 2) for (let x = 0; x + 5 < w; x++) { const a = Math.abs(at(x + 1, y) - at(x, y)); if (a < 24) { if (x % 8 === 7) { grid += a; gn++; } else { rest += a; rn++; } } if (x % 5 === 0 && x + 13 < w) { const f = Math.abs(at(x + 12, y) - at(x, y)); if (f > 40) { let m = 0; for (let k = 0; k < 12; k++) m = Math.max(m, Math.abs(at(x + k + 1, y) - at(x + k, y))); near.push(Math.min(1, m / f)); } } }
  return { grain: pick(rough, .25), blocks: rest / rn > .15 ? (grid / gn) / (rest / rn) : 1, sharp: near.length > 120 ? pick(near, .5) : null };
}
// Listens to a file in up to five places. The answer is small and can be kept with the work.
async function hear(i, signal) {
  if (!i.hasAudio) return null; const n = i.dur <= 45 ? 1 : 5, len = n === 1 ? i.dur : 8, parts = [];
  for (let k = 0; k < n; k++) { const { out } = await ffmpeg(['-v', 'error', ...(n > 1 ? ['-ss', (i.dur * (k + .5) / n - len / 2).toFixed(2)] : []), '-t', String(len), '-i', i.id, '-map', '0:a:0', '-af', wide(i), '-ar', String(Ear.RATE), '-f', 's16le', '-'], { collect: true, timeout: SLOW, signal }); const c = out.length >> 2, l = new Float32Array(c), r = new Float32Array(c); for (let x = 0; x < c; x++) { l[x] = out.readInt16LE(x * 4) / 32768; r[x] = out.readInt16LE(x * 4 + 2) / 32768; } if (c) parts.push({ l, r }); }
  return Ear.hear(parts);
}
async function check(job) {
  const list = Model.segs(job.file, job.media, job.edits), T = Model.length(list), seen = [], ears = {}, n = Math.min(8, Math.max(3, list.length)), mid = (l, f) => { const v = l.map(f).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
  for (let k = 0; k < n; k++) { const at = Model.locate(list, (k + .5) / n * T), m = job.media[at.id]; if (m.kind === 'video') { const g = judge(await grey(m, Math.max(0, Math.min(at.t, m.dur - .1)))); if (g) seen.push(g); } }
  const grain = mid(seen, x => x.grain), blocks = mid(seen, x => x.blocks), sharp = mid(seen, x => x.sharp); for (const id of [...new Set(list.map(s => s.id))].filter(x => job.media[x].hasAudio).slice(0, 12)) ears[id] = await hear(job.media[id]); const fix = Model.advise(Object.values(ears));
  return { grain, blocks, sharp, ears, fix, advice: { denoise: grain != null && grain > 2.6, blocks: blocks != null && blocks > 1.3, sharp: sharp != null && sharp < .26, sound: !Model.last(job.edits, 'better') && !Model.tape(job.edits) && Object.values(fix).some(Boolean) } };
}
// The same moment twice: as it is, and with the improvements. Both go through the real export.
async function compare(job, dir) { await fsp.mkdir(dir, { recursive: true }); const out = []; for (const improve of [{}, job.improve]) { const f = path.join(dir, crypto.randomUUID() + '.jpg'), script = f + '.txt', c = command({ ...job, kind: 'photo', improve }, f); try { await fsp.writeFile(script, c.graph); await ffmpeg(['-v', 'error', ...c.input, '-/filter_complex', script, ...c.args], { timeout: SLOW }); } finally { await fsp.rm(script, { force: true }); } out.push(f); } return out; }
// Quiet stretches of one file. The limit adapts to the recording: well below its own speaking level.
async function silences(i, min = 1) {
  const RATE = 8000, W = 400, v = []; let s = 0, n = 0, odd = null; await ffmpeg(['-v', 'error', '-i', i.id, '-map', '0:a:0', '-ac', '1', '-ar', String(RATE), '-af', 'aresample=async=1:first_pts=0', '-f', 's16le', '-'], { onData: d => { if (odd) { d = Buffer.concat([odd, d]); odd = null; } for (let k = 0; k + 1 < d.length; k += 2) { const x = d.readInt16LE(k) / 32768; s += x * x; if (++n === W) { v.push(10 * Math.log10(s / W + 1e-9)); s = n = 0; } } if (d.length & 1) odd = Buffer.from(d.subarray(d.length - 1)); } });
  if (!v.length) return []; const top = [...v].sort((a, b) => a - b)[Math.floor(v.length * .9)], limit = Math.max(-62, Math.min(-28, top - 22)), out = []; let from = null; for (let k = 0; k <= v.length; k++) { const quiet = k < v.length && v[k] < limit; if (quiet && from == null) from = k; if (!quiet && from != null) { const a = from * W / RATE, b = k * W / RATE; if (b - a >= min) out.push({ a: a < .06 ? 0 : a + .15, b: b > i.dur - .1 ? i.dur : b - .15 }); from = null; } } return out;
}
// A few seconds of the finished sound, to hear changes the preview cannot play live.
async function listen(job, file) { job = await withTapes(job, { part: job.part }); const script = file + '.txt', c = command({ kind: 'audio', ...job }, file); try { await fsp.mkdir(path.dirname(file), { recursive: true }); await fsp.writeFile(script, c.graph); await ffmpeg(['-v', 'error', ...c.input, '-/filter_complex', script, ...c.args]); return file; } finally { await fsp.rm(script, { force: true }); } }

/* ---------- old tapes ---------- */
const Tape = require('./restore.js')({ exe: x => path.join(bin, x + '.exe'), running, wide: i => wide(i), LyraError }), Recorder = require('./record.js')({ exe: x => path.join(bin, x + '.exe'), running, LyraError });
// What is wrong with this tape, in a few numbers for the screen. where: moments with damage, to listen to.
async function tapeCheck(i, o) { if (!i.hasAudio) return null; const s = await Tape.scan(i, o); return s && T_SAYS(s); }
const T_SAYS = s => ({ hiss: s.hiss > -72 ? s.voice - s.hiss < 22 ? 3 : s.voice - s.hiss < 34 ? 2 : 1 : 0, steady: s.steady < 4, hum: s.hum ? s.hum.f : 0, holes: s.holes, minute: s.holes / Math.max(1, s.sec / 60), clicks: s.clicks, dull: s.dull, ...(s.faults ? { squeaks: s.faults.squeaks, thumps: s.faults.thumps, drops: s.faults.drops, ticks: s.faults.ticks, sec: s.sec } : {}), wobble: Math.round(s.shake * 1e4) / 100, side: s.one != null, crooked: !!s.tilt, mono: s.mono, faint: s.voice < -26, where: s.where, tape: s.tape });
// Every file of the job gets its repaired copy (or only the part that will be heard), and command() reads from it.
async function withTapes(job, { signal, onProgress, part } = {}) {
  const how = Model.deep(job.edits, job.improve?.sound); if (!how) return job; const list = part ? Model.slice(pieces(job), part[0], part[1]) : pieces(job), ids = [...new Set(list.map(s => s.id))].filter(id => job.media[id].hasAudio), media = { ...job.media }, sum = ids.reduce((n, id) => n + media[id].dur, 0) || 1; let done = 0;
  for (const id of ids) { const mine = list.filter(s => s.id === id), cut = part && [Math.min(...mine.map(s => s.a)) - 3.2, Math.max(...mine.map(s => s.b)) + 3.2]; media[id] = { ...media[id], tape: await Tape.tape(media[id], how, store, { signal, part: cut && cut[1] - cut[0] < 120 ? cut : null, onProgress: p => onProgress?.((done + p * media[id].dur) / sum) }) }; done += media[id].dur; } return { ...job, media };
}
// The whole sound of one file, repaired, for the preview: it plays in place of the original.
// how: { fix: from Model.fixFile, clear, even, pitch }
async function earCopy(i, how, dir, signal, onProgress) {
  await fsp.mkdir(dir, { recursive: true }); const key = crypto.createHash('sha1').update(JSON.stringify([i.id, i.size, i.mtime, how, 3])).digest('hex'), out = path.join(dir, key + '.m4a'), tmp = out.replace('.m4a', '.part.m4a'); try { await fsp.access(out); const now = new Date(); await fsp.utimes(out, now, now); return out; } catch {}
  if ((how.fix?.noise && !how.fix.bn) || how.fix?.hum) { const e = await hear(i, signal); if (e) how = { ...how, fix: { ...how.fix, nf: how.fix.nf ?? e.nf, bn: how.fix.bn || e.bn, hum: how.fix.hum && (e.hum || how.fix.hum) } }; }
  const t = how.tape && await Tape.tape(i, how.tape, store, { signal, onProgress }), d = how.fix?.shift || 0, af = [`aresample=${Ear.RATE}:async=1:first_pts=0`, !t && wide(i), ...Ear.first(how.fix), ...Ear.later(how), ...Ear.pitch(how.pitch || 1), d > 0 ? `adelay=${Math.round(d * 1000)}:all=1` : d < 0 && `atrim=start=${-d},asetpts=PTS-STARTPTS`, 'alimiter=limit=0.95:level=false:latency=1'].filter(Boolean).join(',');
  try { await ffmpeg(['-v', 'error', '-i', t?.path || i.id, '-map', '0:a:0', '-af', af, '-c:a', 'aac', '-b:a', '192k', '-map_metadata', '-1', '-movflags', '+faststart', tmp], { signal }); await fsp.rename(tmp, out); return out; } catch (e) { await fsp.rm(tmp, { force: true }); throw e; }
}
// Files whose noise nobody has measured yet (Lyra listens to a few of many) are measured before they are repaired.
async function withEars(job, signal) {
  const list = job.edits.filter(e => e.k === 'better').concat(job.improve?.sound || []), add = {}; for (const e of list) if (e.noise || e.clean || e.hum || e.side) for (const id of new Set(pieces(job).map(s => s.id))) if (job.media[id].hasAudio && !e.ear?.[id] && !add[id]) add[id] = await hear(job.media[id], signal).catch(x => { if (x.code === 'cancel') throw x; return null; }) || {};
  if (!Object.keys(add).length) return job; const full = e => ({ ...e, ear: { ...add, ...e.ear } }); return { ...job, edits: job.edits.map(e => e.k === 'better' ? full(e) : e), improve: job.improve?.sound ? { ...job.improve, sound: full(job.improve.sound) } : job.improve };
}
// A few seconds before and after a change of sound, with the shape of both, so they can be heard and seen side by side.
async function twin(job, dir) {
  const make = async edits => { const f = path.join(dir, crypto.randomUUID() + '.wav'); await listen({ ...job, kind: 'wav', edits }, f); return f; }, files = await Promise.all([job.before, job.edits, ...(job.rest ? [job.rest] : [])].map(make)); if (job.rest) { const f = files[2].replace('.wav', '-r.wav'); await ffmpeg(['-v', 'error', '-i', files[0], '-i', files[2], '-filter_complex', `[1]${HUM},aeval=-val(0)|-val(1):c=same[n];[0]${HUM}[a];[a][n]amix=inputs=2:normalize=0:duration=shortest`, '-c:a', 'pcm_s16le', f]); files[2] = f; } const waves = await Promise.all(files.map(f => shape(f, 150)));
  const top = Math.max(1e-4, ...waves.flat()); return { files, waves: waves.map(w => w.map(x => +Math.sqrt(x / top).toFixed(3))) };
}
async function shape(file, count) { const { out } = await ffmpeg(['-v', 'error', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { collect: true }), n = out.length >> 1, v = new Array(count).fill(0), c = new Array(count).fill(0); for (let k = 0; k < n; k++) { const b = Math.min(count - 1, Math.floor(k / n * count)), x = out.readInt16LE(k * 2) / 32768; v[b] += x * x; c[b]++; } return v.map((x, k) => Math.sqrt(x / Math.max(1, c[k]))); }
// A recorded voice without the noise of the room, at a good level.
async function cleanVoice(i, out) { const ear = await hear(i), af = [`aresample=${Ear.RATE}:async=1:first_pts=0`, wide(i), 'highpass=f=80', ...Ear.first(Model.fixFile({ noise: 2, hum: !!ear?.hum, side: !!ear?.side, ear: { v: ear || {} } }, 'v')), 'acompressor=threshold=-26dB:ratio=3:attack=6:release=180', ear?.loud != null && `volume=${Math.min(20, Math.max(-6, -17 - ear.loud)).toFixed(1)}dB`, 'alimiter=limit=0.9:level=false:latency=1'].filter(Boolean).join(','); await ffmpeg(['-v', 'error', '-i', i.id, '-map', '0:a:0', '-af', af, '-c:a', 'flac', out]); return out; }

/* ---------- progress ---------- */
function follow(total, onProgress) { const t0 = Date.now(); let last = 0; return l => { const m = /^out_time_us=(\d+)/.exec(l); if (!m || !total) return; const p = Math.min(1, m[1] / 1e6 / total); if (p < last) return; last = p; const s = (Date.now() - t0) / 1000; onProgress?.(p, p > .02 && s > 1.5 ? s / p * (1 - p) : null); }; }
async function lightCopy(i, dir, onProgress, signal) {
  await fsp.mkdir(dir, { recursive: true }); if (i.kind === 'photo') return photoCopy(i, dir);
  const key = crypto.createHash('sha1').update(`${i.id}|${i.size}|${i.mtime}|4`).digest('hex'), out = path.join(dir, key + (i.kind === 'video' ? '.mp4' : '.m4a')), tmp = out.replace(/(\.\w+)$/, '.part$1');
  try { await fsp.access(out); const now = new Date(); await fsp.utimes(out, now, now); return out; } catch {}
  const k = Math.min(1, 1280 / Math.max(i.w, i.h), 720 / Math.min(i.w, i.h) || 1), vf = [i.interlaced && 'bwdif=deint=interlaced', resize(i, even(i.w * k), even(i.h * k)), 'format=yuv420p', `fps=${rate(Math.min(i.fps || 30, 30))}:start_time=0`].filter(Boolean).join(',');
  try { await ffmpeg(['-v', 'error', '-i', i.id, ...(i.kind === 'video' ? ['-map', '0:V:0', '-vf', vf, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '25', '-g', '15', ...label(even(i.h * k))] : []), ...(i.hasAudio ? ['-map', '0:a:0', '-af', 'aresample=48000:async=1:first_pts=0', ...(i.ch === 1 ? [] : ['-ac', '2']), '-c:a', 'aac', '-b:a', '160k'] : []), '-map_metadata', '-1', '-sn', '-dn', '-movflags', '+faststart', '-progress', 'pipe:1', tmp], { signal, onLine: follow(i.dur, onProgress) }); await fsp.rename(tmp, out); return out; }
  catch (e) { await fsp.rm(tmp, { force: true }); throw e.code === 'cancel' ? e : new LyraError(/No space left/i.test(e.detail) ? 'space' : 'damaged', e.detail); }
}

async function photoCopy(i, dir) { const out = path.join(dir, crypto.createHash('sha1').update(i.id + '|photo').digest('hex') + '.jpg'), k = Math.min(1, 1600 / Math.max(i.w, i.h)); await ffmpeg(['-v', 'error', ...image(i.id), '-frames:v', '1', '-vf', `scale=${even(i.w * k)}:${even(i.h * k)}`, '-q:v', '3', '-update', '1', out]); return out; }

/* ---------- saving ---------- */
const rate = f => { for (const b of [24000 / 1001, 30000 / 1001, 60000 / 1001]) if (Math.abs(f - b) < .012) return Math.round(b * 1001) + '/1001'; return Math.abs(f - Math.round(f)) < .02 ? String(Math.round(f)) : f.toFixed(3); };
// The graphics chip, when there is one, compresses video several times faster. Each kind is tried once on a tiny clip;
// if a real save with it fails for any reason, save() quietly does it again the dependable way.
const CHIPS = [['h264_nvenc', '-preset', 'p4', '-rc', 'vbr', '-cq', '21', '-b:v', '0'], ['h264_qsv', '-preset', 'medium', '-global_quality', '21'], ['h264_amf', '-quality', 'balanced', '-rc', 'cqp', '-qp_i', '19', '-qp_p', '21', '-qp_b', '23']];
const SAFE = ['libx264', '-preset', 'veryfast', '-crf', '20']; let chip;
const findChip = () => chip ||= (async () => { for (const c of CHIPS) try { await ffmpeg(['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=0.5', '-pix_fmt', 'yuv420p', '-c:v', ...c, '-f', 'null', '-'], { timeout: 20000 }); return c; } catch {} return null; })();
// Averages neighbouring pictures where they are alike. The limit follows the measured grain, so clean films are barely touched and moving things stay crisp.
const quieter = g => { const a = Math.min(.24, Math.max(.03, (g === true ? 4 : g) * .015)).toFixed(3), b = (a * 2.5).toFixed(3); return `atadenoise=0a=${a}:0b=${b}:1a=${a}:1b=${b}:2a=${a}:2b=${b}:s=9,hqdn3d=2:1.5:3:2.5`; };
const HUM = 'aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo', SOUND = ['audio', 'wav'];
// A recording with one channel sounds the same from both loudspeakers. FFmpeg by itself would also make it 3 dB quieter.
const wide = i => (i?.ch === 1 ? 'pan=stereo|c0=c0|c1=c0,' : '') + HUM;
const eval2 = f => { const [a, b] = f.split('/'); return a / b; };
// Films with many pieces. FFmpeg opens every piece of one command at the same time, so memory and time grow with their number.
// Past MANY pieces the film is made in batches of BATCH, each a nearly lossless file, and the last command reads them as one film.
const MANY = 40, BATCH = 12, WHOLE = ['speed', 'hide', 'text', 'logo', 'names', 'card', 'fade', 'music', 'voice', 'sfx', 'tone']; // WHOLE: edits that belong to the film, not to a piece (volume and repairs have both sides)
const MID = ['libx264', '-preset', 'superfast', '-crf', '15'];
// Batches begin at a plain cut. Where every joint is a transition, a piece is divided in its still middle, between its two transitions.
function batches(list, joints, fps) {
  const out = []; let cur = { list: [], joints: [] }; const next = () => { out.push(cur); cur = { list: [], joints: [] }; }, add = (s, j) => { cur.list.push(s); cur.joints.push(j || null); };
  list.forEach((s, i) => {
    const len = s.b - s.a, piece = { ...s, turn: i, from: 0, of: len }, j = joints[i], full = cur.list.length >= BATCH; if (full && !j) next(); if (!full || !j) return add(piece, cur.list.length ? j : null);
    const lo = j.d, hi = len - (joints[i + 1]?.d || 0), at = Math.round((lo + hi) / 2 * fps) / fps; if (at - lo < 1 / fps || hi - at < 1 / fps) return add(piece, j); // too short to divide: it stays whole
    add({ ...piece, b: s.a + at }, j); next(); add({ ...piece, a: Math.floor((s.a + at) * 1e6) / 1e6, from: at }, null);
  });
  if (cur.list.length) next(); return out;
}
// Turns the edit list into FFmpeg arguments. Pure: no disk, no processes, so every combination can be tested.
// improve: { sharp, denoise: true or the measured grain, blocks, sound } gentle repairs of quality. They never touch colours, framing or content.
// overlays: [{ png, from, to }] or [{ list, track: [{ png, from, to }] }], one picture after another from a list, are texts and pictures drawn by the screen at the finished size, so they look exactly like the preview.
// still: a moment (before speed) to save as a photo.   part: [from, to] saves only that stretch, for a quick listen.
function command({ file, media, edits, kind, overlays = [], still: moment, part, improve = {}, codec = SAFE, batch, ready }, out) {
  const photo = kind === 'photo', all = Model.segs(file, media, edits), whole = Model.finished(file, media, edits), sec = n => n.toFixed(batch ? 6 : 4); let list = all; // batches must meet exactly, to the frame
  if (photo) { const at = Model.moment(all, Math.min(moment, whole - .05), Model.joints(all, edits)); list = at ? [{ ...at.seg, a: at.t, b: at.t + .1 }] : []; } if (part) list = Model.slice(all, part[0], part[1]); if (batch) list = batch.list;
  const main = media[file], picture = !SOUND.includes(kind), loudKind = kind !== 'silent' && !photo, own = loudKind && all.some(s => media[s.id].hasAudio), input = [], extra = [], graph = [], x = Model.speed(edits), pace = Model.last(edits, 'tape')?.pace || 1, mend = Model.repair(edits, improve.sound); let joints = batch ? batch.joints : photo || part ? [] : Model.joints(list, edits), total = Model.length(list, joints) / x; if (ready) { list = [{ id: ready, u: 'ready', a: 0, b: total * x }]; joints = []; }
  const over = loudKind && !batch ? Model.layers(part ? edits.filter(e => e.k === 'music') : edits, media, total) : [], sound = own || over.length > 0;
  if (!list.length || (!picture && !sound)) throw new LyraError('nomedia', 'nothing to save');
  const size = picture && (batch?.size || Model.outSize(main, edits, kind, total)), fps = picture && rate(kind === 'small' || kind === 'mail' ? Math.min(main.fps, 30) : main.fps), space = picture && standard(size.h), motion = picture && !photo && Model.last(edits, 'motion'), paint = u => { const L = Model.look(edits, u), color = []; if (!L.plain) { color.push('format=gbrp', `colorchannelmixer=${['rr', 'rg', 'rb', 'gr', 'gg', 'gb', 'br', 'bg', 'bb'].map((k, i) => `${k}=${L.m[i].toFixed(5)}`).join(':')}`); for (const e of [L.b !== 1 && `'clip(val*${L.b.toFixed(4)},0,255)'`, L.c !== 1 && `'clip((val-127.5)*${L.c.toFixed(4)}+127.5,0,255)'`]) if (e) color.push(`lutrgb=r=${e}:g=${e}:b=${e}`); color.push(`scale=out_color_matrix=${space}:out_range=tv`, 'format=yuv420p'); } return color; };
  const calm = list.length > 12 ? ['-threads', '1'] : list.length > 4 ? ['-threads', '2'] : []; // many open files at once must not eat all the memory
  list.forEach((s, n) => {
    const m = ready ? { kind: 'video', hasAudio: own } : media[s.id], len = s.b - s.a; if (ready) input.push('-f', 'concat', '-safe', '0', '-i', ready); else if (m.kind === 'photo') input.push(...image(s.id)); else input.push(...calm, '-ss', sec(s.a), '-t', sec(len + 1), '-i', s.id);
    if (picture) {
      if (ready) { graph.push(`[0:V:0]setsar=1,fps=${fps}:start_time=0,format=yuv420p,tpad=stop_mode=clone:stop=-1,trim=duration=${sec(len)},setpts=PTS-STARTPTS,settb=AVTB[v0]`); } else {
      const f = Model.frame(m, edits), full = f.r.w > .9999 && f.r.h > .9999, W = size.w, H = size.h, end = ['setsar=1', `fps=${fps}:start_time=0`, 'format=yuv420p', 'tpad=stop_mode=clone:stop=-1', `trim=duration=${sec(len)}`, 'setpts=PTS-STARTPTS', motion && m.kind === 'photo' && `scale=${W * 2}:${H * 2}:flags=bicubic,zoompan=z='${(s.turn ?? n) % 2 ? '1.08-0.08' : '1+0.08'}*(on+${Math.round((s.from || 0) * (+fps || eval2(fps)))})/${Math.max(1, Math.round((s.of || len) * (+fps || eval2(fps))))}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=${W}x${H}:fps=${fps}`, 'settb=AVTB'].filter(Boolean).join(',');
      const fix = [improve.blocks && 'deblock=filter=strong:block=8', improve.denoise && quieter(improve.denoise)].filter(Boolean), crisp = improve.sharp ? (improve.denoise ? 'cas=0.15,' : 'cas=0.45,') : ''; // sharpening hard after cleaning would bring the grain back
      const start = `[${n}:V:0]` + [...clean(m, space), ...(m.kind === 'photo' ? [] : fix), ...({ 90: ['transpose=clock'], 180: ['hflip', 'vflip'], 270: ['transpose=cclock'] }[f.rot] || []), f.flip && 'hflip', !full && `crop=${Math.max(2, Math.floor(f.w))}:${Math.max(2, Math.floor(f.h))}:${Math.floor(f.r.x * f.fw)}:${Math.floor(f.r.y * f.fh)}:exact=1`, ...(picture ? paint(s.u) : [])].filter(Boolean).join(',');
      if (Model.fits(f, W, H)) graph.push(`${start},scale=${W}:${H}:flags=bicubic,${crisp}${end}[v${n}]`);
      else { const t = Model.tiny(W, H); graph.push(`${start},split[f${n}][g${n}]`, `[g${n}]scale=${t.w}:${t.h}:force_original_aspect_ratio=increase:flags=area,crop=${t.w}:${t.h}:exact=1,scale=${W}:${H}:flags=bicubic,lutyuv=y='16+(val-16)*0.55':u='128+(val-128)*0.55':v='128+(val-128)*0.55'[b${n}]`, `[f${n}]scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bicubic,${crisp}setsar=1[p${n}]`, `[b${n}]setsar=1[q${n}]`, `[q${n}][p${n}]overlay=(W-w)/2:(H-h)/2,${end}[v${n}]`); }
      }
    }
    if (!own) return; const flat = `atrim=duration=${sec(len)},asetpts=PTS-STARTPTS`; if (ready) return graph.push(`[0:a:0]aresample=48000:async=1:first_pts=0,${HUM},apad,${flat}[a0]`); if (!m.hasAudio) return graph.push(`anullsrc=r=48000:cl=stereo,${HUM},${flat}[a${n}]`);
    // One piece of sound: repaired, then its own volume, then edges so short that nobody hears them, only that the cut no longer clicks.
    const f = Model.fixFile(mend, s.id), d = f?.shift || 0, marks = Model.bitsOf(edits, s), k = s.turn ?? n, line = s.turn == null ? list : all, joined = (p, q) => p && q && p.id === q.id && Math.abs(q.a - p.b) < .002, begins = !s.from && !joined(line[k - 1], line[k]), ends = (s.from || 0) + len > (s.of ?? len) - .002 && !joined(line[k], line[k + 1]), edge = Math.min(.008, len / 4); let from = `[${n}:a:0]`, late = '';
    if (d || m.tape) { const a = s.a - d - (m.tape?.from || 0); extra.push([...calm, '-ss', sec(Math.max(0, a)), '-t', sec(len + 1), '-i', m.tape?.path || s.id]); from = `[${list.length + extra.length - 1}:a:0]`; if (a < 0) late = `adelay=${Math.round(-a * 1000)}:all=1`; } // sound that comes too early or too late is read from another moment of the file
    const beep = Ear.beeps(marks, s.a, len), chain = [`aresample=48000:async=1:first_pts=0`, !m.tape && wide(m), late, ...Ear.first(f), 'apad', flat, ...Ear.bits(Model.ownLevel(edits, s.u), marks, s.a), begins && `afade=t=in:d=${edge.toFixed(4)}`, ends && `afade=t=out:st=${(len - edge).toFixed(4)}:d=${edge.toFixed(4)}`].filter(Boolean).join(',');
    if (beep) graph.push(`${from}${chain}[o${n}]`, `${beep},${HUM}[z${n}]`, `[o${n}][z${n}]amix=inputs=2:duration=first:normalize=0[a${n}]`); else graph.push(`${from}${chain}[a${n}]`);
  });
  input.push(...extra.flat()); let next = list.length + extra.length; const each = k => list.map((_, n) => `[${k}${n}]`).join('');
  if (picture) {
    let from = '[v0]', at = 0, n = 0; const tag = () => `[s${n++}]`, then = (f, more = '') => { const to = tag(); graph.push(`${from}${more}${f}${to}`); from = to; };
    if (joints.some(Boolean)) { const st = Model.starts(list, joints); list.forEach((s, i) => { if (!i) return; const j = joints[i]; then(j ? `xfade=transition=${j.type}:duration=${sec(j.d)}:offset=${sec(st[i])}` : `concat=n=2:v=1:a=0,fps=${fps},settb=AVTB`, `[v${i}]`); }); }
    else if (list.length > 1) { from = ''; then(`${each('v')}concat=n=${list.length}:v=1:a=0`); }
    if (x !== 1) then(`setpts=PTS/${x},fps=${fps}`);
    for (const e of edits) if (e.k === 'hide') { const b = Model.blocks(e, size.w, size.h), i = n++; graph.push(`${from}split[h${i}][k${i}]`, `[k${i}]crop=${b.w}:${b.h}:${b.x}:${b.y},scale=${b.nx}:${b.ny}:flags=area,scale=${b.w}:${b.h}:flags=neighbor[m${i}]`); from = `[h${i}]`; then(`overlay=${b.x}:${b.y}`, `[m${i}]`); }
    for (const o of overlays) { if (o.track) { const at = photo && o.track.find(e => moment / x >= e.from && moment / x < e.to); if (photo && !at) continue; input.push(...(photo ? ['-i', at.png] : ['-f', 'concat', '-safe', '0', '-i', o.list])); then('overlay=0:0', `[${next++}:v]`); continue; } if (photo && !(moment / x >= o.from && moment / x < o.to)) continue; input.push('-i', o.png); then(`overlay=0:0${photo || (o.from <= 0 && o.to >= total) ? '' : `:enable='gte(t,${sec(o.from)})*lt(t,${sec(o.to)})'`}`, `[${next++}:v]`); }
    const fade = photo ? 0 : Model.fadeTime(edits, total); if (fade) then(`fade=t=in:st=0:d=${sec(fade)},fade=t=out:st=${sec(total - fade)}:d=${sec(fade)}`);
    graph.push(`${from}${photo ? 'scale=out_color_matrix=bt601:out_range=pc,format=yuvj420p' : 'format=yuv420p'}[V]`);
  }
  if (sound) {
    const v = batch ? 1 : Model.filmLevel(edits), tracks = [], fade = Model.fadeTime(edits, total), tone = batch ? null : Model.tone(edits), voices = over.filter(l => l.kind === 'voice' && l.e.duck), soft = Ear.under(voices), key = own && over.some(l => l.duck), pipe = l => l.filter(Boolean).join(',');
    if (own) {
      let all = each('a') + `concat=n=${list.length}:v=0:a=1`; if (joints.some(Boolean)) { let from = '[a0]'; list.forEach((s, i) => { if (!i) return; const j = joints[i]; graph.push(`${from}[a${i}]${j ? `acrossfade=d=${sec(j.d)}:c1=qsin:c2=qsin` : 'concat=n=2:v=0:a=1'}[x${i}]`); from = `[x${i}]`; }); all = from + 'anull'; }
      graph.push(pipe([all, ...(batch ? [] : Ear.later(mend)), ...Ear.colour(tone), v !== 1 && `volume=${v.toFixed(2)}`, x !== 1 && [pace !== 1 && `asetrate=${Math.round(48000 * pace)},aresample=48000`, x / pace !== 1 && `atempo=${x / pace}`].filter(Boolean).join(','), 'apad', `atrim=duration=${sec(total)}`, key && 'asplit=2[own0][key]']) + (key ? '' : soft.length ? '[own0]' : '[own]')); if (key || soft.length) graph.push(`[own0]${pipe(soft) || 'anull'}[own]`); tracks.push('[own]');
    }
    const ducks = key ? over.filter(l => l.duck) : []; if (ducks.length > 1) graph.push(`[key]asplit=${ducks.length}${ducks.map((_, i) => `[key${i}]`).join('')}`);
    over.forEach((l, i) => { // songs, extra sounds and voices, each at its own moment
      const long = l.to - l.at, at = Math.round(l.at * 1000); input.push(...(l.loop ? ['-stream_loop', '-1'] : []), ...(l.from ? ['-ss', sec(l.from)] : []), '-t', sec(long + 1), '-i', l.id); const d = ducks.indexOf(l), D = Model.DUCK;
      graph.push(pipe([`[${next++}:a:0]aresample=48000:async=1:first_pts=0`, wide(media[l.id]), `volume=${l.v.toFixed(2)}`, 'apad', `atrim=duration=${sec(long)}`, l.soft && `afade=t=in:d=${l.soft}`, l.end && `afade=t=out:st=${sec(long - l.end)}:d=${sec(l.end)}`, at && `adelay=${at}:all=1`, 'apad', `atrim=duration=${sec(total)}`, l.kind !== 'voice' && pipe(soft)]) + (d < 0 ? `[t${i}]` : `[u${i}]`)); tracks.push(`[t${i}]`);
      if (d >= 0) graph.push(`[u${i}][key${ducks.length > 1 ? d : ''}]sidechaincompress=threshold=${D.floor}:ratio=${D.ratio}:attack=${D.attack}:release=${D.release}[t${i}]`);
    });
    const touched = v > 1 || tracks.length > 1 || over.length || tone || Model.deep(edits) || Object.keys(mend).some(k => Model.FIXES.includes(k) && mend[k]) || Object.values(Model.last(edits, 'vol')?.each || {}).some(n => n > 100) || Model.last(edits, 'bit')?.ranges.some(r => r.m === 'high');
    graph.push(`${tracks.join('')}${tracks.length > 1 ? `amix=inputs=${tracks.length}:duration=first:normalize=0,` : ''}${touched && !batch ? 'alimiter=limit=0.95:level=false:latency=1,' : ''}${fade ? `afade=t=in:d=${sec(fade)},afade=t=out:st=${sec(total - fade)}:d=${sec(fade)},` : ''}aresample=48000[A]`);
  }
  const args = batch ? [...(picture ? ['-map', '[V]', '-c:v', ...MID, '-g', '30', '-pix_fmt', 'yuv420p', ...label(size.h)] : []), ...(sound ? ['-map', '[A]', '-c:a', 'flac'] : []), '-t', sec(total), '-map_metadata', '-1', '-map_chapters', '-1', '-progress', 'pipe:1', '-f', 'matroska', out] : photo ? ['-map', '[V]', '-frames:v', '1', '-c:v', 'mjpeg', '-pix_fmt', 'yuvj420p', '-q:v', '2', '-f', 'image2', '-update', '1', out] : [...(picture ? ['-map', '[V]', '-c:v', ...(kind === 'mail' ? (v => ['libx264', '-preset', 'veryfast', '-crf', '25', '-maxrate', v + 'k', '-bufsize', v + 'k'])(Model.mail(total)?.kbps || 150) : kind === 'small' ? ['libx264', '-preset', 'veryfast', '-crf', '27'] : kind === 'max' && codec === SAFE ? ['libx264', '-preset', 'veryfast', '-crf', '18'] : codec), '-g', String(Math.round(2 * Math.max(10, main.fps || 30))), '-profile:v', 'high', '-pix_fmt', 'yuv420p', ...label(size.h)] : []),
    ...(sound ? ['-map', '[A]', ...(kind === 'wav' ? ['-c:a', 'pcm_s16le'] : picture ? ['-c:a', 'aac', '-b:a', kind === 'mail' ? '96k' : kind === 'small' ? '128k' : '192k'] : ['-c:a', 'libmp3lame', '-b:a', '192k'])] : []), '-t', sec(total), '-map_metadata', '-1', '-map_chapters', '-1', ...(picture ? ['-movflags', '+faststart', '-f', 'mp4'] : kind === 'wav' ? ['-f', 'wav'] : ['-f', 'mp3', '-id3v2_version', '3']), '-progress', 'pipe:1', out];
  return { input, graph: graph.join(';\n'), args, total, size, sound };
}
const guessBytes = (c, kind, fps = 30) => c.total * ((c.size ? c.size.w * c.size.h * Math.min(fps, 60) * (kind === 'small' ? .07 : .16) : 0) + (kind === 'wav' ? 1.6e6 : 2e5)) / 8;
const WHAT = { audio: 'sunet', wav: 'sunet', silent: 'fără sunet', photo: 'poză', mail: 'pentru email' }, EXT = { audio: 'mp3', wav: 'wav', photo: 'jpg' };
// own: the name the user typed. Otherwise the file is called after the original.
function freeName(dir, name, kind, own, more) {
  const tidy = x => x.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/\.(mp4|mp3|wav|jpg|mov|avi)$/i, '').replace(/^[. ]+|[. ]+$/g, '').slice(0, 110), ext = EXT[kind] || 'mp4', mine = own && tidy(own), base = mine || tidy(name) || 'Filmare', safe = /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base) ? base + '_' : base;
  for (let n = 1; ; n++) { const f = mine ? `${safe}${more ? ` (${WHAT[kind]})` : ''}${n > 1 ? ` (${n})` : ''}.${ext}` : `${safe} (${WHAT[kind] || 'modificat'}${n > 1 ? ' ' + n : ''}).${ext}`; if (!fs.existsSync(path.join(dir, f))) return f; }
}
// Gives the finished file its name. The name is reserved first, so an existing file can never be replaced,
// and the move is repeated for a while because antivirus programs like to hold on to new files.
async function place(tmp, dir, name, kind, own, more) {
  for (;;) {
    const final = path.join(dir, freeName(dir, name, kind, own, more)); try { await (await fsp.open(final, 'wx')).close(); } catch (e) { if (e.code === 'EEXIST') continue; throw e; }
    for (let n = 0; ; n++) try { await fsp.rename(tmp, final); return final; } catch (e) { if (n >= 40 || !/^(EPERM|EACCES|EBUSY)$/.test(e.code)) { await fsp.rm(final, { force: true }).catch(() => {}); throw e; } await new Promise(r => setTimeout(r, 250)); }
  }
}
// Makes the batches of one film in a folder of their own and writes the list that joins them. Gives back the list's path.
const pieces = job => Model.segs(job.file, job.media, job.edits), scratch = `lyra-bucati-${process.pid}-`;
async function inBatches(job, home, { signal, onProgress }) {
  const all = pieces(job), main = job.media[job.file], x = Model.speed(job.edits), J = Model.joints(all, job.edits), len = Model.length(all, J), low = job.kind === 'small' || job.kind === 'mail', r = rate(low ? Math.min(main.fps || 30, 30) : main.fps || 30), size = SOUND.includes(job.kind) ? null : Model.outSize(main, job.edits, job.kind, len / x);
  const list = [], own = job.edits.filter(e => !WHOLE.includes(e.k)).map(e => e.k === 'tape' ? { ...e, pace: 1 } : e), improve = job.improve; let done = 0;
  for (const [i, b] of batches(all, J, +r || eval2(r)).entries()) {
    const file = path.join(home, `${job.kind}-${i}.mkv`), script = file + '.txt', c = command({ ...job, edits: own, overlays: [], improve, batch: { ...b, size } }, file); if (c.input.reduce((n, a) => n + a.length + 3, 600) > 32000) throw new LyraError('many'); // Windows' limit for one command
    await fsp.writeFile(script, c.graph); await ffmpeg(['-v', 'error', ...c.input, '-/filter_complex', script, ...c.args], { signal, onLine: follow(c.total, p => onProgress((done + p * c.total) / len)) });
    done += c.total; list.push(`file '${path.basename(file)}'\nduration ${c.total.toFixed(6)}`); onProgress(done / len);
  }
  const l = path.join(home, job.kind + '.ffconcat'); await fsp.writeFile(l, 'ffconcat version 1.0\n' + list.join('\n') + '\n'); return l;
}
// Batches left behind by a program that was closed by force. Those of a program still running are not touched.
async function sweep() { for (const f of await fsp.readdir(os.tmpdir()).catch(() => [])) { const m = /^lyra-bucati-(\d+)-/.exec(f); if (!m) continue; try { process.kill(+m[1], 0); } catch (e) { if (e.code === 'ESRCH') await fsp.rm(path.join(os.tmpdir(), f), { recursive: true, force: true }).catch(() => {}); } } }

async function save(job, dir, { onProgress, signal } = {}) {
  try { await fsp.mkdir(dir, { recursive: true }); } catch (e) { throw new LyraError('write', e.message); }
  for (const id of new Set([...Model.segs(job.file, job.media, job.edits).map(s => s.id), ...job.edits.filter(e => ['music', 'voice', 'sfx'].includes(e.k)).map(e => e.id)])) try { await fsp.access(id, fs.constants.R_OK); } catch { throw new LyraError('missing', id); }
  job = await withEars(job, signal); let slow = 0; if (job.kind !== 'silent' && job.kind !== 'photo' && Model.deep(job.edits, job.improve?.sound)) { slow = SOUND.includes(job.kind) || job.kind === 'both' ? .7 : .35; const say = onProgress, t0 = Date.now(); job = await withTapes(job, { signal, onProgress: p => { const s = (Date.now() - t0) / 1000; say?.(p * slow, p > .05 && s > 2 ? s / (p * slow) * (1 - p * slow) : null); } }); onProgress = (p, left) => say?.(slow + p * (1 - slow), left); }
  const kinds = job.kind === 'both' ? ['audio', 'silent'] : [job.kind], cmds = kinds.map(k => command({ ...job, kind: k }, '')), need = cmds.reduce((n, c, i) => n + guessBytes(c, kinds[i], job.media[job.file].fps), 0) + 1e8;
  const big = job.kind !== 'photo' && pieces(job).length > MANY, mid = big ? cmds.reduce((n, c) => n + c.total * Model.speed(job.edits) * ((c.size ? c.size.w * c.size.h * 30 * .25 : 0) + 8e5) / 8, 0) : 0, same = path.parse(path.resolve(dir)).root.toLowerCase() === path.parse(path.resolve(os.tmpdir())).root.toLowerCase();
  for (const [d, want] of [[dir, need + (same ? mid : 0)], ...(mid && !same ? [[os.tmpdir(), mid + 1e8]] : [])]) try { const s = await fsp.statfs(d), free = s.bavail * s.bsize; if (free < want) throw new LyraError('space', JSON.stringify({ free, need: want })); } catch (e) { if (e.code === 'space') throw e; }
  const made = [], pngs = []; let home = null;
  try {
    const overlays = [], stamp = `lyra-text-${process.pid}-${Date.now()}-`, png = async data => { const f = path.join(os.tmpdir(), stamp + pngs.length + '.png'); pngs.push(f); await fsp.writeFile(f, Buffer.from(data.split(',')[1], 'base64')); return f; };
    for (const o of job.overlays || []) {
      if (!o.track) { overlays.push({ png: await png(o.data), from: o.from, to: o.to }); continue; } const none = await png(o.none), track = []; for (const e of o.track) track.push({ png: await png(e.data), from: e.from, to: e.to });
      const l = ['ffconcat version 1.0'], add = (f, d) => l.push(`file ${path.basename(f)}`, 'option framerate 1000', ...(d ? [`duration ${d.toFixed(3)}`] : [])); let at = 0; for (const e of track) { const a = Math.round(e.from * 1000) / 1000, b = Math.round(e.to * 1000) / 1000; if (a - at > .0005) add(none, a - at); if (b - a > .0005) add(e.png, b - a); at = b; } add(none); const list = path.join(os.tmpdir(), stamp + 'lista.txt'); pngs.push(list); await fsp.writeFile(list, l.join('\n') + '\n'); overlays.push({ list, track });
    }
    for (const [i, kind] of kinds.entries()) {
      const tmp = path.join(dir, `.lyra-${crypto.randomUUID().slice(0, 8)}-${i}.${EXT[kind] || 'mp4'}`), script = path.join(os.tmpdir(), path.basename(tmp) + '.txt'), fast = ['video', 'silent', 'max'].includes(kind) && job.media[job.file].w >= 640 && await findChip(), t0 = Date.now(), tell = p => { const all = (i + p) / kinds.length, s = (Date.now() - t0) / 1000; onProgress?.(all, p > .02 && s > 1.5 ? s / p * (1 - p) + s / p * (kinds.length - 1 - i) : null); }; let ready;
      if (big) { home ||= await fsp.mkdtemp(path.join(os.tmpdir(), scratch)); ready = await inBatches({ ...job, kind }, home, { signal, onProgress: p => tell(p * .7) }); }
      let c = command({ ...job, overlays, kind, codec: fast || SAFE, ready }, tmp);
      try {
        if (c.input.reduce((n, x) => n + x.length + 3, 600) > 32000) throw new LyraError('many'); // Windows' limit for one command
        await fsp.writeFile(script, c.graph);
        const attempt = async () => {
        await ffmpeg(['-v', 'error', ...c.input, '-/filter_complex', script, ...c.args], { signal, onLine: follow(c.total, p => tell(big ? .7 + p * .3 : p)) });
        if (kind !== 'photo') { const back = JSON.parse((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', tmp], { collect: true, timeout: SLOW })).out);
        if (Math.abs(num(back.format?.duration) - c.total) > Math.max(1, c.total * .02)) throw new LyraError('unknown', `saved ${back.format?.duration}s, expected ${c.total}s`); }
        };
        try { await attempt(); } catch (e) { if (!fast || e.code !== 'unknown') throw e; chip = Promise.resolve(null); c = command({ ...job, overlays, kind, ready }, tmp); await attempt(); }
        made.push(await place(tmp, dir, job.media[job.file].name, kind, job.name, kinds.length > 1));
      } finally { await fsp.rm(tmp, { force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {}); await fsp.rm(script, { force: true }).catch(() => {}); }
    }
    onProgress?.(1, 0); return made;
  } catch (e) { for (const f of made) await fsp.rm(f, { force: true }).catch(() => {}); if (e instanceof LyraError && e.code !== 'unknown') throw e; const d = e.detail || e.message; throw new LyraError(/No space left/i.test(d) ? 'space' : /Permission denied|EACCES|EPERM/i.test(d) ? 'write' : 'unknown', d); }
  finally { for (const p of pngs) await fsp.rm(p, { force: true }).catch(() => {}); if (home) await fsp.rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {}); }
}
// What Lyra hears: the usual faults in a few places, and accidents (ticks, knocks, squeaks, cuts) everywhere.
async function hearAll(i, signal) { const [e, f] = await Promise.all([hear(i, signal), i.hasAudio ? Tape.faults(i, { signal }).catch(() => null) : null]); return e ? { ...e, faults: f } : e; }
module.exports = { Recorder, hearAll, findChip, useChip: c => { chip = Promise.resolve(c); }, setBin, setStore, stopAll, tapeCheck, withTapes, probe, still, thumbs, peaks, check, compare, silences, listen, hear, earCopy, twin, cleanVoice, lightCopy, command, batches, sweep, save, freeName, ffmpeg, run, LyraError };
