// 螢幕、錶頭、標籤的貼圖：全部用程式畫在一張 1024 的畫布上。
// 螢幕內容是示意，不是實際量測數據。
import * as THREE from './vendor/three.module.min.js';

const S = 1024;
const RECT = { // x, y, w, h
  fc: [0, 0, 320, 200], ec: [324, 0, 320, 200], can: [648, 0, 320, 200],
  hio: [0, 204, 320, 240], nyq: [324, 204, 256, 192], cnc: [584, 204, 256, 192], inj: [844, 204, 176, 240],
  hmi: [324, 400, 256, 180], clim: [584, 400, 160, 120], pid: [748, 448, 96, 96], pidb: [848, 448, 96, 96],
  dial: [0, 448, 128, 128], meter: [132, 448, 128, 96], hazG: [0, 580, 96, 120], hazR: [100, 580, 96, 120], hazY: [200, 580, 96, 120],
  sheet: [300, 584, 160, 120], vse: [464, 584, 256, 64], tmv: [464, 652, 300, 64], warn: [724, 584, 64, 64], keys: [792, 584, 200, 130],
  nas: [0, 704, 256, 140], srv: [260, 708, 420, 44], bolt: [768, 652, 20, 20], slat: [688, 720, 200, 260], peg: [260, 756, 300, 200], tools: [564, 756, 120, 90],
};

export function makeAtlas(display) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), cell = {};
  const on = (k, fn) => { const [x, y, w, h] = RECT[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const L = (c, w, pts, dash) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.setLineDash(dash || []); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); g.setLineDash([]); };
  const T = (s, x, y, px, c, f = 'sans-serif', al = 'left') => { g.fillStyle = c; g.font = px + 'px ' + f; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const O = (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const fn = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const grid = (x, y, w, h, nx, ny, c) => { for (let i = 0; i <= nx; i++) L(c, 1, [[x + w * i / nx, y], [x + w * i / nx, y + h]]); for (let i = 0; i <= ny; i++) L(c, 1, [[x, y + h * i / ny], [x + w, y + h * i / ny]]); };

  // 燃料電池：極化曲線與功率曲線
  on('fc', (w, h) => { R('#0c1b33', 0, 0, w, h); R('#16407c', 0, 0, w, 20); T('V – I  /  P – I', 10, 11, 12, '#dfeaff'); grid(16, 34, 200, 150, 8, 6, '#21406b');
    L('#ffd23f', 4, fn(40, t => [18 + 190 * t, 48 + 18 * Math.pow(t, .3) + 50 * t + 46 * Math.pow(t, 9)])); L('#5fe0ff', 4, fn(40, t => [18 + 190 * t, 182 - 132 * (t * (1.55 - .55 * t) - .35 * Math.pow(t, 9))]));
    for (let i = 0; i < 6; i++) { R('#17325c', 230, 34 + i * 26, 76, 20); R(['#ffd23f', '#5fe0ff', '#7be38a', '#ff8d6b', '#c9d8f2', '#c9d8f2'][i], 236, 41 + i * 26, 22 + (i * 17) % 40, 6); } });
  // 電解：管路圖＋電壓時間
  on('ec', (w, h) => { R('#e9eef2', 0, 0, w, h); R('#24507f', 0, 0, w, 18); R('#cfd9e2', 0, 18, 46, h); for (let i = 0; i < 7; i++) R(i === 1 ? '#3bb36b' : '#8ea6bc', 6, 26 + i * 24, 34, 16);
    L('#d23c2e', 4, [[70, 50], [110, 50], [110, 80], [160, 80]]); L('#2d6fd0', 4, [[70, 90], [90, 90], [90, 108], [210, 108], [210, 80], [190, 80]]); R('#5f7387', 158, 60, 34, 56); R('#c9d6e0', 58, 40, 18, 62); O('#f2a71b', 134, 80, 9);
    for (let i = 0; i < 4; i++) { R('#fff', 236, 30 + i * 20, 70, 14); R('#2b8a57', 240, 34 + i * 20, 20 + i * 9 % 34, 6); } R('#fff', 56, 128, 254, 64); grid(56, 128, 254, 64, 10, 4, '#dbe3ea'); L('#d23c2e', 3, fn(5, t => [60 + 246 * t, 180 - 38 * t]).flatMap(([x, y]) => [[x, y], [x + 40, y]])); });
  // LabVIEW／CAN 面板
  on('can', (w, h) => { R('#d8d8d4', 0, 0, w, h); R('#3c4a5a', 0, 0, w, 18); R('#0d1512', 12, 30, 190, 100); grid(12, 30, 190, 100, 10, 5, '#1c3a2c'); L('#46e07b', 3, fn(60, t => [12 + 190 * t, 80 - 34 * Math.sin(t * 20) * (1 - .3 * t)])); L('#ffcf3a', 3, fn(8, t => [12 + 190 * t, 110 - 60 * t]).flatMap(([x, y]) => [[x, y], [x + 20, y]]));
    O('#fff', 256, 74, 38); L('#444', 2, fn(20, t => [256 + 32 * Math.cos(2.4 + t * 4.6), 74 + 32 * Math.sin(2.4 + t * 4.6)])); L('#d22', 4, [[256, 74], [276, 52]]); for (let i = 0; i < 6; i++) { R('#fff', 12 + i * 50, 146, 42, 16); O(i % 3 ? '#38c25d' : '#d8432f', 32 + i * 50, 180, 8); } });
  // 功率分析儀：PWM 階梯波、正弦波、數值列
  on('hio', (w, h) => { R('#07090c', 0, 0, w, h); R('#1c232b', 0, 0, w, 16); [['#e0417f', 0], ['#f2d13a', 14], ['#3aa7ee', 28]].forEach(([c, o], k) => { const s = [0, 1, 2, 1, 0, 1, 2, 1, 0]; L(c, 4, s.flatMap((v, i) => [[10 + i * 32 + k * 9, 58 + o - v * 9], [10 + (i + 1) * 32 + k * 9, 58 + o - v * 9]])); });
    ['#e0417f', '#f2d13a', '#3aa7ee'].forEach((c, k) => L(c, 2, fn(60, t => [10 + 290 * t, 114 + 15 * Math.sin(t * 15 + k * 2.1)]))); L('#33404c', 1, [[8, 138], [w - 8, 138]]);
    ['η', 'Loss', 'f', 'U', 'I', 'P'].forEach((s, i) => { const x = 10 + (i % 2) * 154, y = 156 + (i / 2 | 0) * 26; R('#2a333d', x, y - 9, 44, 18); T(s, x + 22, y, 13, '#cfd8e0', 'sans-serif', 'center'); R('#eef3f6', x + 56, y - 5, 46 + (i * 23) % 34, 10); }); });
  // EIS：Nyquist 半圓
  on('nyq', (w, h) => { R('#fbfcfd', 0, 0, w, h); R('#3a5a86', 0, 0, w, 16); grid(30, 30, 212, 134, 8, 5, '#dfe5ec'); L('#333', 2, [[30, 26], [30, 164], [244, 164]]); T('Z′', 236, 178, 13, '#333', 'sans-serif', 'center'); T('−Z″', 32, 24, 12, '#333');
    [['#1f63c9', 40, 78], ['#d8432f', 40, 118]].forEach(([c, x, d]) => { const p = fn(24, t => [x + d / 2 - d / 2 * Math.cos(Math.PI * t), 162 - d * .46 * Math.sin(Math.PI * t)]); L(c, 2, p); p.forEach(q => O(c, q[0], q[1], 3)); }); L('#1f63c9', 2, [[118, 162], [142, 138]]); });
  // CNC 控制器
  on('cnc', (w, h) => { R('#0b1a2c', 0, 0, w, h); R('#1f4d86', 0, 0, w, 18); ['X', 'Y', 'Z', 'A', 'C'].forEach((s, i) => { T(s, 14, 40 + i * 26, 20, '#8ff0a4', 'monospace'); R('#8ff0a4', 40, 35 + i * 26, 62 - (i * 13) % 30, 9); }); R('#10263f', 124, 28, 122, 112); L('#ffd23f', 2, fn(120, t => { const a = t * 36, r = 48 * (1 - t * .85); return [185 + r * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .4), 84 + r * Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), .4)]; })); for (let i = 0; i < 5; i++) R('#2a5b95', 6 + i * 50, 168, 44, 18); });
  on('inj', (w, h) => { R('#e8edf1', 0, 0, w, h); R('#d9592b', 0, 0, w, 18); R('#8b99a5', 14, 60, 44, 60); R('#5f6f7c', 62, 52, 16, 76); R('#c3cbd2', 80, 80, 74, 20); O('#d9592b', 160, 90, 8); for (let i = 0; i < 5; i++) { R('#fff', 14, 146 + i * 17, 148, 12); R(['#3aa36a', '#3aa36a', '#d9592b', '#3a78c2', '#3a78c2'][i], 14, 146 + i * 17, 50 + (i * 37) % 84, 12); } });
  on('hmi', (w, h) => { R('#c9d0d4', 0, 0, w, h); R('#2f4858', 0, 0, w, 20); R('#8fa3ad', 40, 40, 90, 92); R('#e9f1f4', 46, 46, 78, 80); O('#f07f2e', 85, 116, 8); L('#f07f2e', 2, [[85, 108], [70, 66]]); L('#f07f2e', 2, [[85, 108], [100, 66]]); R('#4c6472', 62, 56, 46, 6); L('#4c6472', 6, [[85, 132], [85, 156], [140, 156]]); for (let i = 0; i < 4; i++) { R(i === 1 ? '#3bb36b' : '#fff', 160, 34 + i * 34, 80, 24); } });
  on('clim', (w, h) => { R('#0d2a3c', 0, 0, w, h); grid(12, 14, 136, 80, 8, 4, '#1d4a66'); L('#ff8d4a', 4, [[12, 74], [40, 26], [76, 26], [100, 82], [128, 82], [148, 40]]); L('#5fd0ff', 4, [[12, 60], [46, 60], [70, 36], [112, 36], [148, 58]]); T('°C', 14, 107, 13, '#ff8d4a'); T('%RH', 60, 107, 13, '#5fd0ff'); });
  // 溫控器：上紅下綠
  const pid = (k, c) => on(k, (w, h) => { R('#17181a', 0, 0, w, h); R('#050505', 10, 12, 76, 44); for (let i = 0; i < 3; i++) { R(c, 18 + i * 22, 17, 13, 16); R('#050505', 21 + i * 22, 20, 7, 4); R('#050505', 21 + i * 22, 26, 7, 4); R('#4fd67a', 26 + i * 18, 40, 9, 11); } for (let i = 0; i < 4; i++) R('#4a4d50', 12 + i * 19, 68, 14, 10); });
  pid('pid', '#ff4a36'); pid('pidb', '#ffd23f');
  on('dial', (w, h) => { R('#b9bdc0', 0, 0, w, h); O('#fbfbf8', 64, 64, 58); for (let i = 0; i <= 20; i++) { const a = 2.36 + i / 20 * 4.71, r = i % 5 ? 46 : 41; L('#222', i % 5 ? 2 : 4, [[64 + r * Math.cos(a), 64 + r * Math.sin(a)], [64 + 52 * Math.cos(a), 64 + 52 * Math.sin(a)]]); } L('#c4281c', 5, [[64, 64], [36, 40]]); O('#222', 64, 64, 7); });
  on('meter', (w, h) => { R('#f4f1e6', 0, 0, w, h); L('#222', 3, fn(20, t => [64 + 50 * Math.cos(-2.5 + t * 1.9), 88 + 56 * Math.sin(-2.5 + t * 1.9)])); L('#c4281c', 4, [[64, 90], [38, 44]]); R('#2a2b2d', 0, 78, w, 18); });
  const haz = (k, c) => on(k, (w, h) => { R('#f5f4ee', 0, 0, w, h); g.save(); g.translate(48, 48); g.rotate(Math.PI / 4); R(c, -28, -28, 56, 56); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(-24, -24, 48, 48); g.restore(); for (let i = 0; i < 2; i++) R('#7b7a72', 18, 98 + i * 9, 60 - i * 18, 4); });
  haz('hazG', '#1d7a47'); haz('hazR', '#c5281c'); haz('hazY', '#e6b400');
  on('sheet', (w, h) => { R('#fafaf6', 0, 0, w, h); R('#2b2b2b', 14, 12, 70, 7); for (let i = 0; i < 7; i++) R('#a7a69e', 14, 30 + i * 12, 130 - (i * 29) % 52, 4); });
  on('vse', (w, h) => T('VsE-100', 4, 34, 58, '#26282b', display)); on('tmv', (w, h) => T('TMV-1050W', 4, 34, 56, '#26282b', display));
  on('warn', (w, h) => { R('#f2c21a', 0, 0, w, h); L('#1a1a1a', 5, [[32, 10], [56, 52], [8, 52], [32, 10]]); L('#1a1a1a', 5, [[34, 22], [27, 36], [36, 36], [30, 47]]); });
  on('keys', (w, h) => { R('#4a4d52', 0, 0, w, h); for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) R(j === 4 && i > 5 ? '#d84a33' : j === 4 && i < 2 ? '#3aa36a' : (i + j) % 5 ? '#d5d7d8' : '#8f959b', 8 + i * 24, 8 + j * 24, 18, 17); });
  on('nas', (w, h) => { R('#141416', 0, 0, w, h); for (let i = 0; i < 8; i++) { R('#222327', 6 + i * 25, 38, 22, 94); R('#0b0b0c', 6 + i * 25, 38, 2, 94); O('#46d07a', 17 + i * 25, 46, 2.4); } R('#c02a2f', 212, 12, 38, 12); O('#3aa7ee', 230, 100, 7); });
  on('srv', (w, h) => { R('#1a1b1d', 0, 0, w, h); for (let i = 0; i < 46; i++) R('#0a0a0b', 34 + i * 7.6, 8, 5, 28); R('#0f7f68', 184, 12, 52, 20); R('#c9ccce', 24, 6, 6, 32); R('#c9ccce', 390, 6, 6, 32); O('#46d07a', 404, 14, 4); O('#3aa7ee', 404, 30, 4); });
  R('#8d9297', 768, 652, 20, 20);
  on('slat', (w, h) => { R('#17191b', 0, 0, w, h); for (let i = 0; i < 26; i++) { R('#c6cacc', 6, 4 + i * 10, 188, 5); R('#7d8386', 6, 9 + i * 10, 188, 1.5); } });
  on('peg', (w, h) => { R('#edefef', 0, 0, w, h); });
  on('tools', (w, h) => { R('#9aa0a3', 0, 0, w, h); [['#c9cdd0', 12], ['#c9cdd0', 24], ['#c9cdd0', 35], ['#8b3a26', 52], ['#d23c2e', 63], ['#d23c2e', 73], ['#274f9b', 90], ['#274f9b', 101]].forEach(([c, x], i) => { R('#dfe2e4', x + 1, 12, 3, 34); R(c, x, i < 3 ? 12 : 40, 6, i < 3 ? 40 : 26); }); });

  for (const k in RECT) { const [x, y, w, h] = RECT[k], e = .6; cell[k] = { uv: [(x + e) / S, 1 - (y + h - e) / S, (x + w - e) / S, 1 - (y + e) / S] }; }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, cell, canvas: cv };
}
