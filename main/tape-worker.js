// One helper that calculates on a stretch of an old tape, so the window never freezes.
const { parentPort } = require('node:worker_threads'), T = require('./tape.js');
parentPort.on('message', ({ n, what, l, r, scan, how, t0, keep }) => {
  try {
    if (what === 'look') return parentPort.postMessage({ n, out: T.look(l, r) });
    if (what === 'gather') return parentPort.postMessage({ n, out: T.gather(scan) });
    const y = T.restore(l, r, scan, how, t0), a = keep[0], b = Math.min(keep[1], y.l.length), out = new Float32Array(Math.max(0, b - a) * 2); for (let i = a; i < b; i++) { out[2 * (i - a)] = y.l[i]; out[2 * (i - a) + 1] = y.r[i]; }
    parentPort.postMessage({ n, out, log: y.log }, [out.buffer]);
  } catch (e) { parentPort.postMessage({ n, error: String(e.stack || e) }); }
});
