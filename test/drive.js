// Starts the real app (from source, or the packaged one if LYRA_EXE is set) in its own empty folders and gives back a page to click on.
const { chromium } = require('playwright-core'), { spawn } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), net = require('node:net');
const root = path.join(__dirname, '..'), port = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const open = [];
async function launch({ dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lyra-app-')), size = [1366, 700], args = [] } = {}) {
  fs.mkdirSync(path.join(dir, 'fisiere'), { recursive: true }); const p = await port(), exe = process.env.LYRA_EXE, dev = path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe'), all = [`--remote-debugging-port=${p}`, '--autoplay-policy=no-user-gesture-required', ...args];
  const proc = spawn(exe || dev, exe ? all : [root, ...all], { env: { ...process.env, LYRA_TEST_DIR: dir }, stdio: ['ignore', 'pipe', 'pipe'] }), exited = new Promise(r => proc.on('close', r)); open.push(proc); let log = ''; proc.stderr.on('data', d => { log += d; });
  let b; for (let i = 0; i < 60 && !b; i++) { await new Promise(r => setTimeout(r, 250)); b = await chromium.connectOverCDP(`http://127.0.0.1:${p}`).catch(() => null); } if (!b) throw new Error('app did not start ' + log);
  let page; for (let i = 0; i < 60 && !page; i++) { page = b.contexts()[0]?.pages().find(x => x.url().startsWith('lyra://')); if (!page) await new Promise(r => setTimeout(r, 200)); } const errors = []; page.on('pageerror', e => errors.push(e.stack || String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.waitForFunction(() => window.ready, null, { timeout: 20000 }); if (size) { const c = await page.context().newCDPSession(page); await c.send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: false }); await page.waitForTimeout(200); }
  const id = i => page.click(`[data-id="${i}"]`), act = (a, v) => page.click(`[data-act="${a}"]${v != null ? `[data-v="${v}"]` : ''}`), $ = (f, x) => page.evaluate(f, x);
  return { page, id, act, $, dir, files: path.join(dir, 'fisiere'), out: path.join(dir, 'fisiere', 'Lyra'), errors, proc, close: async () => { await page.evaluate(() => persist()).catch(() => {}); await page.waitForTimeout(200); await b.close().catch(() => {}); proc.kill(); await exited; } };
}
module.exports = { launch, stopAll: () => open.forEach(p => p.kill()) };
