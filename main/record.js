// A cassette being recorded: sound arrives in small pieces and goes straight into a file, so nothing is lost if the computer stops.
const { spawn } = require('node:child_process'), fsp = require('node:fs/promises'), path = require('node:path');
module.exports = ({ exe, running, LyraError }) => {
  const open = new Map(); let count = 0;
  async function start(dir, name) {
    await fsp.mkdir(dir, { recursive: true }); try { const s = await fsp.statfs(dir); if (s.bavail * s.bsize < 12e8) throw new LyraError('space'); } catch (e) { if (e.code === 'space') throw e; } // ninety minutes need about 600 MB
    let file = path.join(dir, name + '.flac'); for (let n = 2; await fsp.access(file).then(() => true, () => false); n++) file = path.join(dir, `${name} (${n}).flac`);
    const p = spawn(exe('ffmpeg'), ['-hide_banner', '-y', '-v', 'error', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-', '-c:a', 'flac', '-compression_level', '3', '-sample_fmt', 's16', '-flush_packets', '1', file], { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] }), me = { id: ++count, file, p, err: '', bytes: 0 };
    running.add(p); p.stderr.on('data', d => { me.err = (me.err + d).slice(-3000); }); p.stdin.on('error', () => {}); me.end = new Promise(ok => { p.on('error', e => { me.err += e.message; running.delete(p); ok(-1); }); p.on('close', c => { running.delete(p); me.closed = true; ok(c); }); }); open.set(me.id, me); return { id: me.id, file };
  }
  async function data(id, buf) { const me = open.get(id); if (!me || me.closed) throw new LyraError(/No space left/i.test(me?.err) ? 'space' : 'unknown', me?.err || 'not recording'); me.bytes += buf.byteLength; if (!me.p.stdin.write(Buffer.from(buf))) await Promise.race([new Promise(ok => me.p.stdin.once('drain', ok)), me.end]); }
  async function stop(id, drop) { const me = open.get(id); if (!me) return null; open.delete(id); me.p.stdin.end(); const c = await me.end; if (drop || !me.bytes) { await fsp.rm(me.file, { force: true, maxRetries: 5, retryDelay: 100 }); return null; } if (c) throw new LyraError(/No space left/i.test(me.err) ? 'space' : 'unknown', me.err); return me.file; }
  return { start, data, stop, busy: () => open.size > 0, stopAll: () => Promise.all([...open.keys()].map(id => stop(id).catch(() => {}))) };
};
