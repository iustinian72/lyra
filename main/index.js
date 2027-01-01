const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, powerSaveBlocker, protocol, session, shell } = require('electron');
const fs = require('node:fs'), fsp = fs.promises, path = require('node:path'), crypto = require('node:crypto'), { Readable } = require('node:stream');
const E = require('./engine.js'), Find = require('./find.js');

// Tests run against their own empty folders, never the user's.
const TEST = process.env.LYRA_TEST_DIR;
if (TEST) { app.setPath('userData', path.join(TEST, 'date')); for (const k of ['videos', 'music', 'downloads', 'desktop', 'pictures', 'documents']) app.setPath(k, path.join(TEST, 'fisiere')); }
if (!app.requestSingleInstanceLock()) app.quit();
if (app.isPackaged) E.setBin(path.join(process.resourcesPath, 'ffmpeg'));
app.setAppUserModelId('ro.lyra.editorvideo'); Menu.setApplicationMenu(null);
protocol.registerSchemesAsPrivileged([{ scheme: 'lyra', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

const ROOT = path.join(__dirname, '..'), home = (...p) => path.join(app.getPath('userData'), ...p), SAMPLE = () => app.isPackaged ? home('Vacanță la munte.mp4') : path.join(ROOT, 'assets', 'Vacanță la munte.mp4');
const MORE = ['Seara pe lac.mp4', 'Dimineața.mp4', 'Melodie liniștită.mp3']; // more practice files for the tutorial
const KIND = { video: /\.(mp4|mov|m4v|avi|mkv|wmv|webm|mpe?g|3gp|3g2|mts|m2ts|ts|flv|vob|ogv|asf|divx|dv)$/i, audio: /\.(mp3|m4a|m4b|wav|wma|ogg|oga|opus|flac|aac|aiff?|amr|ac3|mka)$/i, photo: /\.(jpe?g|png|webp|bmp|heic|heif)$/i };
const kindOf = f => Object.keys(KIND).find(k => KIND[k].test(f));
let awake = null, win, saving = null, seeking = null, preparing = new Map(), mending = new Map(), pending = null;
const infos = new Map(), tokens = new Map(), names = new Map(), made = new Set();
const tell = (file, what) => { let was = 0; return p => { if (p - was < .01 && p < 1) return; was = p; send('tape', { file, what, p }); }; };
const send = (name, data) => { if (win && !win.isDestroyed()) win.webContents.send('lyra:' + name, data); };
const log = e => fsp.appendFile(home('jurnal.txt'), `${new Date().toISOString()} ${e?.code || ''} ${e?.detail || e?.stack || e}\n`).catch(() => {});
process.on('uncaughtException', log); process.on('unhandledRejection', log);

/* ---------- serving the screens and the media the user opened ---------- */
function link(file) { if (!names.has(file)) { const t = crypto.randomUUID(); names.set(file, t); tokens.set(t, file); } return 'lyra://app/media/' + names.get(file); }
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', aac: 'audio/aac' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'";
async function serve(req) {
  const u = new URL(req.url), p = decodeURIComponent(u.pathname); let file, media = false;
  if (u.host !== 'app') return new Response(null, { status: 404 });
  if (p.startsWith('/media/')) { file = tokens.get(p.slice(7)); media = true; } else { file = path.join(ROOT, 'ui', path.normalize(p)); if (!file.startsWith(path.join(ROOT, 'ui') + path.sep)) file = null; }
  if (!file) return new Response(null, { status: 404 });
  const type = TYPE[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream';
  try {
    if (!media) return new Response(await fsp.readFile(file), { headers: { 'content-type': type, 'content-security-policy': CSP } });
    const { size } = await fsp.stat(file), m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''); let a = 0, b = size - 1;
    if (m) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, size - +m[2]); if (a > b) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } }); }
    const s = fs.createReadStream(file, { start: a, end: b }); s.on('error', () => {});
    return new Response(Readable.toWeb(s), { status: m ? 206 : 200, headers: { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': String(b - a + 1), ...(m && { 'content-range': `bytes ${a}-${b}/${size}` }) } });
  } catch { return new Response(null, { status: 404 }); }
}

/* ---------- finding files ---------- */
async function library(kinds) {
  const seen = new Set(), found = []; let looked = 0;
  const walk = async (dir, depth, label) => { let l; try { l = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; } for (const d of l) { if (++looked > 15000) return; if (d.name.startsWith('.') || d.name.startsWith('$')) continue; const f = path.join(dir, d.name); if (d.isDirectory()) { if (depth && !/^(node_modules|AppData)$/i.test(d.name)) await walk(f, depth - 1, d.name); } else { const k = kindOf(d.name); if (!k || !kinds.includes(k) || seen.has(f.toLowerCase())) continue; seen.add(f.toLowerCase()); found.push({ path: f, name: path.basename(f, path.extname(f)), kind: k, folder: label }); } } };
  for (const [k, label] of [['videos', 'Videoclipuri'], ['desktop', 'Desktop'], ['downloads', 'Descărcări'], ['pictures', 'Imagini'], ['music', 'Muzică']]) { let d; try { d = app.getPath(k); } catch { continue; } await walk(d, 3, label); }
  const dated = (await Promise.all(found.map(async f => { try { const s = await fsp.stat(f.path); return s.size ? { ...f, mtime: s.mtimeMs } : null; } catch { return null; } }))).filter(Boolean);
  return dated.sort((a, b) => b.mtime - a.mtime).slice(0, 200);
}
// Where a moved film may be: near its old place, in the usual folders, then on every disk and stick, a few folders deep.
function places(want) {
  const l = [], add = (dir, depth) => { if (dir && !l.some(x => x.dir.toLowerCase() === dir.toLowerCase() && x.depth >= depth)) l.push({ dir, depth }); };
  for (const w of want.slice(0, 20)) { const d = path.dirname(w.path), up = path.dirname(d); add(d, 2); if (path.dirname(up) !== up) add(up, 2); } for (const k of ['videos', 'desktop', 'downloads', 'pictures', 'music', 'documents']) try { add(app.getPath(k), 5); } catch {}
  if (!TEST) { add(app.getPath('home'), 5); for (const d of 'DEFGHIJKLMNOPQRSTUVWXYZ') add(d + ':\\', 5); add('C:\\', 3); } return l;
}
let slots = 2; const queue = [];
const limited = fn => new Promise((res, rej) => { const go = async () => { slots--; try { res(await fn()); } catch (e) { rej(e); } finally { slots++; queue.shift()?.(); } }; slots > 0 ? go() : queue.push(go); });
async function cover(file) { // small picture for a card, remembered on disk
  if (kindOf(file) === 'audio') return null; const s = await fsp.stat(file), f = home('imagini', crypto.createHash('sha1').update(file + s.mtimeMs).digest('hex') + '.txt');
  try { return await fsp.readFile(f, 'utf8'); } catch {}
  return limited(async () => { const i = await E.probe(file, null, { photos: true }); await fsp.mkdir(path.dirname(f), { recursive: true }); if (i.poster) await fsp.writeFile(f, i.poster); return i.poster || null; });
}
async function tidy() { const used = await fsp.readFile(home('lucru.json'), 'utf8').catch(() => ''); for (const [d, days] of [['copii', 14], ['imagini', 60], ['tutorial', 0], ['ecrane', 365], ['voci', 365]]) try { for (const f of await fsp.readdir(home(d))) { const p = home(d, f), s = await fsp.stat(p); if ((Date.now() - s.mtimeMs > days * 864e5 && !(days > 300 && used.includes(f))) || f.includes('.part.')) await fsp.rm(p, { force: true }); } } catch {} }

/* ---------- requests from the screens ---------- */
const info = f => { const i = infos.get(f); if (!i) throw new E.LyraError('missing', f); return i; };
async function writeState(text) { const f = home('lucru.json'); await fsp.writeFile(f + '.nou', text); await fsp.copyFile(f, f + '.vechi').catch(() => {}); await fsp.rename(f + '.nou', f); }
let writing = Promise.resolve();
const mediaOf = job => Object.fromEntries([job.file, ...job.edits.filter(e => ['join', 'music', 'voice', 'sfx'].includes(e.k)).flatMap(e => e.items ? e.items.map(x => x.id) : [e.id])].map(f => [f, info(f)]));
const API = {
  load: async () => { for (const f of ['lucru.json', 'lucru.json.vechi']) try { return JSON.parse(await fsp.readFile(home(f), 'utf8')); } catch {} return null; },
  store: d => (writing = writing.then(() => writeState(JSON.stringify(d))).catch(log)),
  start: async () => { const s = SAMPLE(); if (app.isPackaged) for (const n of [path.basename(s), ...MORE]) await fsp.copyFile(path.join(ROOT, 'assets', n), home(n)).catch(() => {}); if (dropped.length) await new Promise(r => setTimeout(r, 800)); const f = pending; pending = null; screenReady = true; return { sample: s, more: MORE.map(n => app.isPackaged ? home(n) : path.join(ROOT, 'assets', n)), open: f, version: app.getVersion() }; },
  library, cover,
  browse: async (kinds, many, title) => { const all = kinds.flatMap(k => ({ video: 'mp4 mov m4v avi mkv wmv webm mpg mpeg 3gp mts m2ts ts flv vob', audio: 'mp3 m4a wav wma ogg opus flac aac', photo: 'jpg jpeg png webp bmp heic' })[k].split(' ')), r = await dialog.showOpenDialog(win, { title: title || 'Alege un fișier', buttonLabel: 'Alege', defaultPath: app.getPath('videos'), properties: many ? ['openFile', 'multiSelections'] : ['openFile'], filters: [{ name: 'Fișiere potrivite', extensions: all }, { name: 'Toate fișierele', extensions: ['*'] }] }); return r.canceled ? [] : r.filePaths; },
  open: async (file, photos) => { const i = await E.probe(file, null, { photos }); infos.set(file, i); return { ...i, url: i.native ? link(file) : null }; },
  prepare: async file => { const c = new AbortController(); preparing.set(file, c); try { return link(await E.lightCopy(info(file), home('copii'), (p, left) => send('prepare', { file, p, left }), c.signal)); } finally { preparing.delete(file); } },
  gone: files => Find.gone(files),
  seek: async want => { const c = seeking = new AbortController(); try { return await Find.seek(want, places(want), { letters: TEST ? [] : 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), signal: c.signal }); } finally { if (seeking === c) seeking = null; } },
  // The user showed one file: is it the same one, and are the others next to it?
  beside: async (file, size, rest) => ({ same: size == null || (await fsp.stat(file)).size === size, found: rest.length ? (await Find.seek(rest, [{ dir: path.dirname(file), depth: 2 }], { limit: 10000 })).found : {} }),
  stopPrepare: () => { seeking?.abort(); for (const c of preparing.values()) c.abort(); },
  thumbs: (file, n) => limited(() => E.thumbs(info(file), n, (k, data) => send('thumb', { file, k, data }))),
  frame: (file, t) => limited(() => E.still(info(file), Math.min(t, Math.max(0, info(file).dur - .1)))),
  silences: file => limited(() => E.silences(info(file))),
  check: job => E.check({ ...job, media: mediaOf(job) }),
  compare: async job => (await E.compare({ ...job, media: mediaOf(job) }, home('tutorial'))).map(link),
  places: () => ({ desktop: app.getPath('desktop'), videos: path.join(app.getPath('videos'), 'Lyra') }),
  pickFolder: async () => { const r = await dialog.showOpenDialog(win, { title: 'Unde salvez?', buttonLabel: 'Aici', defaultPath: app.getPath('desktop'), properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; },
  zoom: f => win.webContents.setZoomFactor(f),
  card: async data => { const f = home('ecrane', crypto.randomUUID() + '.png'); await fsp.mkdir(path.dirname(f), { recursive: true }); await fsp.writeFile(f, Buffer.from(data.split(',')[1], 'base64')); return f; },
  voice: async bytes => { const f = home('voci', `Vocea mea ${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.webm`); await fsp.mkdir(path.dirname(f), { recursive: true }); await fsp.writeFile(f, Buffer.from(bytes)); return f; },
  listen: async job => { const f = home('tutorial', crypto.randomUUID() + '.mp3'); await E.listen({ ...job, media: mediaOf(job) }, f); return link(f); },
  tapeStart: async name => { const r = await E.Recorder.start(path.join(app.getPath('music'), 'Lyra'), name); awake ??= powerSaveBlocker.start('prevent-app-suspension'); return r; },
  tapeData: (id, buf) => E.Recorder.data(id, buf),
  tapeStop: async id => { try { return await E.Recorder.stop(id); } finally { if (awake != null && !E.Recorder.busy()) { powerSaveBlocker.stop(awake); awake = null; } if (!win.isFocused()) win.flashFrame(true); } },
  hear: file => limited(() => E.hearAll(info(file))),
  tapeCheck: file => E.tapeCheck(info(file), { onProgress: tell(file, 'listen') }),
  // The repaired sound of a whole file. A new wish for the same file stops the old one.
  ear: async (file, how) => { mending.get(file)?.abort(); const c = new AbortController(); mending.set(file, c); try { return link(await limited(() => E.earCopy(info(file), how, home('copii'), c.signal, tell(file, 'ear')))); } finally { if (mending.get(file) === c) mending.delete(file); } },
  twin: async job => { const t = await E.twin({ ...job, media: mediaOf(job) }, home('tutorial')); return { waves: t.waves, urls: t.files.map(link) }; },
  cleanVoice: async file => { const f = file.replace(/\.\w+$/, ' (curat).flac'); return E.cleanVoice(info(file), f); },
  theme: dark => { nativeTheme.themeSource = dark ? 'dark' : 'light'; win.setBackgroundColor(dark ? '#16191D' : '#ECEEF0'); },
  peaks: async (file, n) => { const v = await limited(() => E.peaks(info(file), n)); return { v: [...v], top: v.top }; },
  freeNames: (file, kind, dir, own) => (kind === 'both' ? ['audio', 'silent'] : [kind]).map(k => E.freeName(dir, info(file).name, k, own, kind === 'both')),
  save: async job => {
    if (saving) throw new E.LyraError('busy'); const c = saving = new AbortController(), awake = powerSaveBlocker.start('prevent-app-suspension'); win.setProgressBar(0);
    try { const files = await E.save({ ...job, media: mediaOf(job) }, job.tutorial ? home('tutorial') : job.dir || app.getPath('desktop'), { signal: c.signal, onProgress: (p, left) => { send('progress', { p, left }); win.setProgressBar(p); } }); files.forEach(f => made.add(f)); if (!win.isFocused()) win.flashFrame(true); return files.map(f => ({ path: f, name: path.basename(f), url: link(f) })); }
    finally { saving = null; powerSaveBlocker.stop(awake); win.setProgressBar(-1); }
  },
  stopSave: () => saving?.abort(),
  reveal: f => { if (made.has(f)) shell.showItemInFolder(f); },
  quit: async () => { saving?.abort(); await E.Recorder.stopAll(); await new Promise(r => setTimeout(r, 400)); saving = null; app.quit(); },
};
ipcMain.handle('lyra', async (e, name, args) => {
  if (!e.senderFrame?.url.startsWith('lyra://app/') || !Object.hasOwn(API, name)) return { error: { code: 'unknown' } };
  try { return { value: await API[name](...args) }; } catch (err) { if (err.code !== 'cancel') log(err); return { error: { code: err instanceof E.LyraError ? err.code : 'unknown', detail: err.detail || String(err.message) } }; }
});

/* ---------- window ---------- */
const fromArgs = argv => argv.slice(1).filter(a => !a.startsWith('-') && kindOf(a) && fs.existsSync(a));
let dropped = [], gather; // Windows starts the app once per file when several are opened together, so wait a moment and take them all
const arrive = l => { if (!l.length) return; dropped.push(...l); clearTimeout(gather); gather = setTimeout(() => { const all = [...new Set(dropped)].sort((a, b) => a.localeCompare(b, 'ro', { numeric: true })); dropped = []; if (screenReady) send('open', all); else pending = all; }, 700); }; let screenReady = false;
function createWindow() {
  win = new BrowserWindow({ width: 1366, height: 768, minWidth: 1000, minHeight: 620, show: false, title: 'Lyra', backgroundColor: '#ECEEF0', icon: path.join(ROOT, 'assets', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: false, devTools: !app.isPackaged } });
  win.once('ready-to-show', () => { if (!TEST) win.maximize(); win.show(); });
  win.on('close', e => { if (saving || E.Recorder.busy()) { e.preventDefault(); send('ask-close', saving ? 'save' : 'tape'); } }); win.on('focus', () => win.flashFrame(false));
  win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('render-process-gone', (_e, d) => { log('screen stopped: ' + d.reason); E.Recorder.stopAll(); if (d.reason !== 'clean-exit') win.reload(); });
  win.loadURL('lyra://app/index.html');
}
app.on('second-instance', (_e, argv) => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); arrive(fromArgs(argv)); });
app.on('window-all-closed', () => app.quit()); app.on('will-quit', E.stopAll);
app.whenReady().then(() => {
  protocol.handle('lyra', serve);
  // Lyra never uses the internet: everything that is not part of the app is refused.
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(lyra|devtools|data|blob):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((_w, p, cb, d) => cb(p === 'media' && !d.mediaTypes?.includes('video'))); session.defaultSession.setPermissionCheckHandler((_w, p) => p === 'media'); // the microphone, only for recording a voice
  E.setStore(home('copii')); arrive(fromArgs(process.argv)); tidy(); E.sweep(); createWindow(); setTimeout(() => E.findChip().catch(() => {}), 8000);
});
