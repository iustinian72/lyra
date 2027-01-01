// Looks for films that were moved, renamed or put in another folder since the work was saved.
// A file is believed to be the same only if its size is the same, to the byte. Older work did not remember sizes: then the name must fit, and only one file may have it.
const fsp = require('node:fs/promises'), path = require('node:path');
const SKIP = /^(node_modules|AppData|Windows|Program Files.*|ProgramData|System Volume Information|Recovery|PerfLogs|\$.*|\..*)$/i;
const soon = (p, ms, or) => { let t; return Promise.race([p, new Promise(ok => { t = setTimeout(() => ok(or), ms); })]).finally(() => clearTimeout(t)); }; // a sleeping disk or a lost network folder must not hold everything up
const size = f => soon(fsp.stat(f).then(s => s.isFile() ? s.size : -1, () => -1), 4000, -1);
const gone = async files => (await Promise.all(files.map(async f => [f, await size(f)]))).filter(x => x[1] < 0).map(x => x[0]);
// want: [{ path, size? }]   places: folders, nearest first: [{ dir, depth }]   letters: drives on which the same path is tried, for a stick that got another letter
async function seek(want, places, { letters = [], signal, limit = 25000, most = 200000 } = {}) {
  const found = {}, left = new Map(want.map(w => [w.path, { ...w, name: path.basename(w.path).toLowerCase(), ext: path.extname(w.path).toLowerCase(), maybe: [] }])), end = Date.now() + limit, seen = new Set(); let looked = 0;
  const take = (w, f) => { found[w.path] = f; left.delete(w.path); };
  for (const w of [...left.values()]) for (const d of letters) { const f = d + w.path.slice(1); if (/^[a-z]:\\/i.test(w.path) && d.toLowerCase() !== w.path[0].toLowerCase()) { const s = await size(f); if (s >= 0 && (w.size == null || s === w.size)) { take(w, f); break; } } }
  for (const { dir, depth } of places) {
    let level = [dir]; for (let n = 0; n <= depth && level.length && left.size; n++) { const deeper = [];
      for (const d of level) {
        if (signal?.aborted || Date.now() > end || looked > most) return { found, all: false }; if (!left.size) break; const key = d.toLowerCase(); if (seen.has(key + '|' + (depth - n))) continue; seen.add(key + '|' + (depth - n));
        for (const e of await soon(fsp.readdir(d, { withFileTypes: true }).catch(() => []), 4000, [])) {
          looked++; const f = path.join(d, e.name); if (e.isDirectory()) { if (!SKIP.test(e.name)) deeper.push(f); continue; } const name = e.name.toLowerCase(), ext = path.extname(name); let big = null;
          for (const w of [...left.values()]) { if (f.toLowerCase() === w.path.toLowerCase()) continue; if (w.size != null ? ext === w.ext && (big ??= await size(f)) === w.size : name === w.name) { if (w.size == null) { if (!w.maybe.includes(f)) w.maybe.push(f); } else if (name === w.name) take(w, f); else w.other ||= f; } }
        }
      }
      for (const w of [...left.values()]) if (w.other) take(w, w.other); level = deeper; // the same size under another name counts only if the old name was not on this level
    }
  }
  for (const w of [...left.values()]) if (w.maybe.length === 1) take(w, w.maybe[0]);
  return { found, all: true };
}
module.exports = { seek, gone };
