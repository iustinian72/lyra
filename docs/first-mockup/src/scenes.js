// Drawn stand-ins for real videos, so the mockup needs no media files. Each scene paints a 1280x720 frame at time t.
const SAMPLES = {
  munte: { name: 'Vacanță la munte', ext: 'mp4', dur: 48, kind: 'video', notes: [262, 330, 392, 330, 440, 392, 330, 294] },
  bunica: { name: 'Ziua bunicii', ext: 'mov', dur: 36, kind: 'video', notes: [392, 392, 440, 392, 523, 494, 392, 392] },
  pisica: { name: 'Pisica Miți', ext: 'mp4', dur: 24, kind: 'video', rot: 90, notes: [523, 0, 587, 0, 659, 587, 523, 0] },
  cantec: { name: 'Cântec de leagăn', ext: 'mp3', dur: 72, kind: 'audio', notes: [330, 392, 440, 392, 330, 294, 262, 0] },
  urare: { name: 'Urare de la nepoți', ext: 'm4a', dur: 20, kind: 'audio', notes: [440, 494, 523, 494, 440, 392, 440, 0] },
};
const mod = (a, b) => ((a % b) + b) % b;
function blob(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.fill(); }
const SCENES = {
  munte(c, t) {
    c.fillStyle = '#A9D3EC'; c.fillRect(0, 0, 1280, 720);
    blob(c, 200 + t * 17, 170 - Math.sin(t / 48 * 3.14) * 70, 58, 58, '#FFD976');
    for (let i = 0; i < 4; i++) { const x = mod(i * 390 + t * 14, 1560) - 140, y = 120 + (i % 2) * 90; blob(c, x, y, 90, 26, '#fff'); blob(c, x + 30, y - 20, 48, 30, '#fff'); }
    poly(c, [[-50, 520], [260, 190], [470, 400], [700, 130], [980, 420], [1130, 270], [1400, 560], [1400, 720], [-50, 720]], '#7D94AD');
    poly(c, [[260, 190], [200, 254], [250, 244], [280, 268], [322, 252]], '#fff'); poly(c, [[700, 130], [620, 223], [680, 206], [716, 240], [784, 217]], '#fff');
    c.fillStyle = '#6FA36B'; c.beginPath(); c.moveTo(0, 520); c.bezierCurveTo(300, 430, 520, 560, 800, 490); c.bezierCurveTo(1000, 440, 1150, 480, 1280, 460); c.lineTo(1280, 720); c.lineTo(0, 720); c.fill();
    for (const [x, s] of [[90, 1.2], [190, .9], [1010, 1], [1120, 1.3], [1210, .9]]) { c.fillStyle = '#6B4A32'; c.fillRect(x - 6, 560, 12, 40 * s); for (let k = 0; k < 3; k++) poly(c, [[x, 420 + k * 42 - 40 * s], [x - 38 * s - k * 7, 505 + k * 30], [x + 38 * s + k * 7, 505 + k * 30]], '#2F6B4A'); }
    const x = 180 + t * 19, y = 610 - Math.abs(Math.sin(t * 5)) * 7, l = Math.sin(t * 5) * 17; // walker with a red rucksack
    c.lineCap = 'round'; c.lineWidth = 15; c.strokeStyle = '#33475B'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l, y + 58); c.moveTo(x, y); c.lineTo(x + l, y + 58); c.stroke();
    c.fillStyle = '#C8493F'; c.fillRect(x - 38, y - 66, 24, 52); c.fillStyle = '#E8B93C'; c.fillRect(x - 17, y - 72, 34, 78); blob(c, x, y - 92, 20, 20, '#E9BC97'); c.fillStyle = '#33475B'; c.fillRect(x - 23, y - 113, 46, 12);
  },
  bunica(c, t) {
    c.fillStyle = '#F6D9DC'; c.fillRect(0, 0, 1280, 720); c.fillStyle = '#B98A66'; c.fillRect(0, 560, 1280, 160);
    ['#D9534F', '#3F7FB5', '#E8B93C', '#5BA37A', '#9A6BB0', '#D9534F'].forEach((k, i) => { const x = 90 + i * 220, y = 180 + Math.sin(t * 1.2 + i * 2) * 24; c.strokeStyle = '#8C7A7A'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 60); c.quadraticCurveTo(x + 14, y + 140, x - 6, y + 220); c.stroke(); blob(c, x, y, 48, 60, k); blob(c, x - 15, y - 20, 9, 15, 'rgba(255,255,255,.5)'); });
    blob(c, 640, 612, 300, 32, '#fff'); c.fillStyle = '#FFF3E0'; c.fillRect(430, 470, 420, 135); c.fillStyle = '#E88A8F'; c.fillRect(430, 455, 420, 40);
    for (let i = 0; i < 9; i++) blob(c, 453 + i * 47, 497, 23, 20, '#E88A8F');
    for (let i = 0; i < 5; i++) { const x = 500 + i * 70; c.fillStyle = i % 2 ? '#3F7FB5' : '#5BA37A'; c.fillRect(x - 7, 385, 14, 72); if (t < 26) blob(c, x + Math.sin(t * 9 + i) * 2, 366, 9, 18 + Math.sin(t * 11 + i) * 3, '#FFB52E'); else blob(c, x + Math.sin(t * 3 + i) * 8, 350 - mod(t * 30, 60), 6, 12, 'rgba(120,120,120,.35)'); }
    if (t >= 26) for (let i = 0; i < 40; i++) { c.fillStyle = ['#D9534F', '#3F7FB5', '#E8B93C', '#5BA37A'][i % 4]; c.fillRect(mod(i * 97, 1280), mod(i * 53 + t * 170, 760) - 20, 13, 13); }
  },
  pisica(c, t) {
    c.fillStyle = '#D8E4DA'; c.fillRect(0, 0, 1280, 720); c.fillStyle = '#C49A6C'; c.fillRect(0, 540, 1280, 180);
    c.fillStyle = '#fff'; c.fillRect(120, 90, 260, 260); c.fillStyle = '#A9D3EC'; c.fillRect(135, 105, 230, 230); c.fillStyle = '#fff'; c.fillRect(243, 105, 13, 230);
    const bx = 860 + Math.sin(t * 1.5) * 190, px = 560 + Math.sin(t * 1.5 - .6) * 90; blob(c, bx, 590, 40, 40, '#C8493F'); c.strokeStyle = '#8E2F28'; c.lineWidth = 4; c.beginPath(); c.arc(bx, 590, 24, t * 3, t * 3 + 4); c.stroke();
    c.strokeStyle = '#59616B'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(px - 110, 570); c.quadraticCurveTo(px - 210, 540, px - 180, 430 + Math.sin(t * 3) * 30); c.stroke();
    blob(c, px, 540, 130, 85, '#6B7480'); blob(c, px + 105, 440, 72, 64, '#6B7480'); poly(c, [[px + 48, 410], [px + 52, 340], [px + 98, 385]], '#6B7480'); poly(c, [[px + 118, 384], [px + 160, 340], [px + 166, 412]], '#6B7480');
    blob(c, px + 82, 434, 11, 14, '#E7D36A'); blob(c, px + 134, 434, 11, 14, '#E7D36A'); blob(c, px + 85, 434, 4, 12, '#222'); blob(c, px + 137, 434, 4, 12, '#222'); blob(c, px + 109, 458, 8, 6, '#E88A8F');
    c.strokeStyle = '#6B7480'; c.lineWidth = 32; c.beginPath(); c.moveTo(px + 60, 580); c.lineTo(px + 150 + Math.sin(t * 3) * 25, 606); c.moveTo(px - 60, 590); c.lineTo(px - 50, 612); c.stroke();
  },
};
const wave = (id, t) => { const s = id.length * 7; return .16 + .84 * Math.abs(Math.sin(t * 1.7 + s) * Math.cos(t * .63 + s) * .6 + Math.sin(t * 5.3 + s) * .4); };
