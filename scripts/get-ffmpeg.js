// Downloads the exact FFmpeg build the app ships with and checks it before use.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const NAME = 'ffmpeg-n9.1-latest-win64-gpl-shared-9.1', URL_ = `https://github.com/mifi/ffmpeg-builds/releases/download/9.1-1/${NAME}.zip`;
const SHA256 = 'c95fa5eb4d241e7b9b771570886d38cb4d3508020b843afd26dbb8c558cb8ef7';
(async () => {
  const root = path.join(__dirname, '..'), out = path.join(root, 'ffmpeg'), tmp = path.join(root, 'ffmpeg-tmp');
  if (fs.existsSync(path.join(out, 'ffmpeg.exe'))) return console.log('FFmpeg is already here.');
  fs.mkdirSync(tmp, { recursive: true });
  const res = await fetch(URL_); if (!res.ok) throw new Error('Download failed: ' + res.status);
  const data = Buffer.from(await res.arrayBuffer()), sum = crypto.createHash('sha256').update(data).digest('hex');
  if (sum !== SHA256) throw new Error('Checksum does not match: ' + sum);
  const zip = path.join(tmp, 'ffmpeg.zip'); fs.writeFileSync(zip, data);
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', zip, '-C', tmp]);
  fs.mkdirSync(out, { recursive: true });
  const bin = path.join(tmp, NAME, 'bin');
  for (const f of fs.readdirSync(bin)) if (/^(ffmpeg|ffprobe)\.exe$|\.dll$/.test(f)) fs.renameSync(path.join(bin, f), path.join(out, f));
  for (const f of ['LICENSE.txt', 'LICENSE']) if (fs.existsSync(path.join(tmp, NAME, f))) fs.copyFileSync(path.join(tmp, NAME, f), path.join(out, 'FFMPEG-LICENSE.txt'));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('FFmpeg ready:', fs.readdirSync(out).join(', '));
})().catch(e => { console.error(e); process.exit(1); });
