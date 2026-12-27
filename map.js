// 3D 地圖：場景、鏡頭、編號牌與部位標示。清單和介紹面板在 ui.js。
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { Kit } from './kit.js?v=20261228a';
import { makeAtlas } from './atlas.js?v=20261228a';
import { BUILD, PROP } from './machines.js?v=20261228a';
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); }; // iOS 15 沒有 roundRect

const { items } = window.HFSDC, UI = window.HFUI, FONT = '"WDXL Lubrifont TC"';
const W = 13, D = 11.4, H = 2.7, X0 = -W / 2, X1 = W / 2, Z0 = -D / 2, Z1 = D / 2; // 房子大小（公尺）
const AISLE = [[X0 + 2.75, -1.55, X1, -.35], [.78, -.35, 1.68, Z1], [1.68, 2.9, X1, 3.72]]; // 綠色走道 [x0,z0,x1,z1]
const root = document.documentElement, map = document.getElementById('map'), canvas = document.getElementById('gl'), pinsEl = document.getElementById('pins'), tagsEl = document.getElementById('tags'), leadEl = document.getElementById('leads');
const calm = matchMedia('(prefers-reduced-motion:reduce)'), darkQ = matchMedia('(prefers-color-scheme:dark)');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, DEG = Math.PI / 180;

/* ---------- 畫布工具 ---------- */
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texOf = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function brickTex() { // 2 m × 1.5 m
  const [c, g] = cnv(1024, 768); g.fillStyle = '#ddd6cb'; g.fillRect(0, 0, 1024, 768);
  const tone = ['#a08d7e', '#af9d8d', '#917f71', '#bbaa9b', '#9d897a', '#a99585', '#857465'], bh = 48, bw = 128;
  for (let r = 0; r < 16; r++) for (let i = -1; i < 9; i++) { const x = i * bw + (r % 2 ? bw / 2 : 0), y = r * bh, k = (((i + 8) % 8) * 7 + r * 13 + (r % 2) * 3) % tone.length; for (const ox of [0]) { g.fillStyle = tone[k]; g.beginPath(); g.roundRect(x + 4 + ox, y + 4, bw - 8, bh - 8, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + 8, y + 5, bw - 18, 4); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x + 6, y + bh - 9, bw - 12, 4); } }
  return texOf(c, true);
}
function woodTex() { // 1.6 m × 0.9 m：三道橫木＋鏤空窗花
  const [c, g] = cnv(1024, 576); g.fillStyle = '#7b4526'; g.fillRect(0, 0, 1024, 576);
  for (let i = 0; i < 3; i++) { const y = 8 + i * 58, l = g.createLinearGradient(0, y, 0, y + 50); l.addColorStop(0, '#d08a4c'); l.addColorStop(.45, '#a9622f'); l.addColorStop(1, '#5d2f17'); g.fillStyle = l; g.fillRect(0, y, 1024, 50); g.fillStyle = 'rgba(60,25,10,.35)'; for (let k = 0; k < 4; k++) g.fillRect(120 + k * 256 + i * 40, y, 5, 50); }
  for (let k = 0; k < 2; k++) { const x = 18 + k * 512; g.fillStyle = '#8f5430'; g.fillRect(x - 10, 186, 496, 386); g.fillStyle = '#2c170d'; g.fillRect(x + 16, 208, 444, 342); g.strokeStyle = '#b26d3a'; g.lineWidth = 9; const n = 6, m = 4.6; for (let a = 0; a < n; a++) for (let b = 0; b < 4; b++) { const s = 74, px = x + 16 + a * s, py = 208 + b * 86, q = (a + b) % 2; g.beginPath(); if (q) { g.moveTo(px + 10, py + 70); g.lineTo(px + 10, py + 14); g.lineTo(px + 62, py + 14); g.lineTo(px + 62, py + 58); g.lineTo(px + 34, py + 58); g.lineTo(px + 34, py + 36); } else { g.moveTo(px + 62, py + 14); g.lineTo(px + 62, py + 70); g.lineTo(px + 10, py + 70); g.lineTo(px + 10, py + 28); g.lineTo(px + 38, py + 28); g.lineTo(px + 38, py + 48); } g.stroke(); } g.strokeStyle = '#a86434'; g.lineWidth = 7; g.strokeRect(x + 16, 208, 444, 342); }
  return texOf(c, true);
}
function floorTex(nodes) {
  const s = 2048 / W, [c, g] = cnv(2048, Math.round(D * s)), X = x => (x - X0) * s, Z = z => (z - Z0) * s, Y = '#f0b80f';
  g.fillStyle = '#9b9ea0'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 260; i++) { const x = rnd() * c.width, y = rnd() * c.height, r = 30 + rnd() * 170, a = g.createRadialGradient(x, y, 0, x, y, r), v = rnd() < .5 ? '255,255,255' : '40,44,50'; a.addColorStop(0, `rgba(${v},.045)`); a.addColorStop(1, `rgba(${v},0)`); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.fillStyle = '#2f7a4c'; AISLE.forEach(([a, b, d, e]) => g.fillRect(X(a), Z(b), X(d) - X(a), Z(e) - Z(b)));
  // 走道黃線：只畫外框，交會處不畫
  const inA = (x, z, k) => AISLE.some((q, i) => i !== k && x > q[0] + .001 && x < q[2] - .001 && z > q[1] + .001 && z < q[3] - .001); g.fillStyle = Y; const lw = .075, st = .02;
  AISLE.forEach((q, k) => { const [a, b, d, e] = q; for (const z of [b, e]) if (z > Z0 + .1 && z < Z1 - .01) for (let x = a; x < d - st / 2; x += st) if (!inA(x + st / 2, z + (z === b ? -.01 : .01), k)) g.fillRect(X(x), Z(z - lw / 2), st * s + 1, lw * s); for (const x of [a, d]) if (x < X1 - .01) for (let z = b; z < e - st / 2; z += st) if (!inA(x + (x === a ? -.01 : .01), z + st / 2, k)) g.fillRect(X(x - lw / 2), Z(z), lw * s, st * s + 1); });
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${rnd() < .5 ? '255,255,255' : '30,30,30'},${.03 + rnd() * .05})`; g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); const x = rnd() * c.width, y = rnd() * c.height; g.moveTo(x, y); g.quadraticCurveTo(x + rnd() * 120 - 60, y + rnd() * 120 - 60, x + rnd() * 260 - 130, y + rnd() * 200 - 100); g.stroke(); }
  // 接觸陰影（用 shadowBlur，Safari 也支援）
  const soft = (x0, z0, x1, z1, b, a) => { g.save(); g.shadowColor = `rgba(18,16,12,${a})`; g.shadowBlur = b * s; g.shadowOffsetX = 6000; g.fillStyle = '#000'; g.fillRect(X(x0) - 6000, Z(z0), X(x1) - X(x0), Z(z1) - Z(z0)); g.restore(); };
  soft(X0 - .3, Z0 - .3, X1 + .3, Z0 + .04, .55, .55); soft(X0 - .3, Z0 - .3, X0 + .04, Z1 + .3, .55, .5);
  // 機台標線與編號
  nodes.forEach(n => { if (!n.it) return; const [a, b, d, e] = n.zone, l = .055; g.fillStyle = Y; g.fillRect(X(a), Z(b), (d - a) * s, l * s); g.fillRect(X(a), Z(e - l), (d - a) * s, l * s); g.fillRect(X(a), Z(b), l * s, (e - b) * s); g.fillRect(X(d - l), Z(b), l * s, (e - b) * s);
    g.font = `${.62 * s}px ${FONT}, sans-serif`; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText(n.it.n, X(n.num[0]), Z(n.num[1])); });
  return texOf(c);
}
function aoTex() { const [c, g] = cnv(64, 64), d = g.createImageData(64, 64), f = t => { t = Math.min(1, 2 * Math.min(t, 1 - t)); return t * t * (3 - 2 * t); }; for (let i = 0; i < 4096; i++) d.data[i * 4 + 3] = 255 * f((i % 64 + .5) / 64) * f(((i >> 6) + .5) / 64); g.putImageData(d, 0, 0); return texOf(c); }
function aoGeo(w, d, m) { const kx = [-w / 2 - m, -Math.max(0, w / 2 - m), Math.max(0, w / 2 - m), w / 2 + m], kz = [-d / 2 - m, -Math.max(0, d / 2 - m), Math.max(0, d / 2 - m), d / 2 + m], u = [0, .5, .5, 1], g = new THREE.PlaneGeometry(1, 1, 3, 3), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < 16; i++) { P.setXY(i, kx[i % 4], -kz[i >> 2]); U.setXY(i, u[i % 4], u[i >> 2]); } return g; }
function shadowTex() { const [c, g] = cnv(512, 512); g.shadowColor = '#000'; g.shadowBlur = 58; g.shadowOffsetX = 2000; g.fillRect(-2000 + 96, 96, 320, 320); return texOf(c); }
function wordTex(s) { const [c, g] = cnv(1024, 256); g.fillStyle = '#fff'; g.font = `250px ${FONT}, sans-serif`; g.textBaseline = 'middle'; g.fillText(s, 6, 136); const w = g.measureText(s).width; const t = texOf(c); t.userData = { w: w / 1024 }; return t; }

/* ---------- 建場景 ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { UI.fail(); throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .1, 120);
await Promise.race([document.fonts.load(`40px ${FONT}`, '0123456789HFSDCVsETMVW-').catch(() => 0), new Promise(r => setTimeout(r, 2500))]);

const env = (() => { const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(new RoomEnvironment(renderer), .04).texture; g.dispose(); return t; })();
const atlas = makeAtlas(FONT + ', sans-serif');
const std = o => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: .4, roughness: .6, ...o });
const mats = { paint: std({ vertexColors: true, roughness: .55 }), metal: std({ vertexColors: true, roughness: .3, metalness: .85, envMapIntensity: .8 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), glass: std({ vertexColors: true, transparent: true, opacity: .2, roughness: .05, depthWrite: false }), glass2: std({ vertexColors: true, transparent: true, opacity: .5, roughness: .05, depthWrite: false }), lamp: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }), screen: new THREE.MeshBasicMaterial({ map: atlas.tex }), sign: std({ map: atlas.tex, transparent: true, roughness: .7 }) };

const nodes = [];
function place(build, at, face, it, scale = 1) {
  const k = new Kit(); build(k, atlas.cell); const g = k.build(mats), n = { it, g, up: 1, goal: 1, delay: 0 };
  g.position.set(at[0], 0, at[1]); g.rotation.y = face * DEG; g.scale.setScalar(scale); g.updateMatrixWorld(true); scene.add(g);
  n.box = new THREE.Box3().setFromObject(g, true); n.scale = scale; const b = n.box, m = .17;
  if (it) { n.zone = [b.min.x - m, Math.max(Z0 + .06, b.min.z - m), b.max.x + m, Math.min(Z1 - .08, b.max.z + m)]; n.zone[0] = Math.max(X0 + .06, n.zone[0]); n.zone[2] = Math.min(X1 - .08, n.zone[2]); n.num = face === 90 ? [n.zone[2] + .12, n.zone[3] - .58] : [n.zone[0], n.zone[3] + .1]; if (n.num[1] > Z1 - .6) n.num = [n.zone[2] + .1, n.zone[3] - .62]; n.top = V3((b.min.x + b.max.x) / 2, b.max.y + .08, (b.min.z + b.max.z) / 2); }
  g.traverse(o => o.userData.node = n); nodes.push(n); return n;
}
items.forEach(it => place(BUILD[it.id], it.at, it.face, it));
place(PROP.tank, [-5.95, 5.2], 0); place(PROP.locker, [5.75, -5.4], 0);
const byId = Object.fromEntries(nodes.filter(n => n.it).map(n => [n.it.id, n]));

// 地板與底座
const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), std({ map: floorTex(nodes), roughness: .5 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const slab = new THREE.Mesh(new THREE.BoxGeometry(W + .44, .3, D + .44), std({ color: '#37332b', roughness: .8 })); slab.position.y = -.155; scene.add(slab);
const gShadow = new THREE.Mesh(new THREE.PlaneGeometry((W + .44) * 1.6, (D + .44) * 1.6), new THREE.MeshBasicMaterial({ map: shadowTex(), color: 0, transparent: true, opacity: .5, depthWrite: false })); gShadow.rotation.x = -Math.PI / 2; gShadow.position.set(.5, -.31, .35); scene.add(gShadow);
const wt = wordTex('HFSDC'), word = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.9), new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false })); word.rotation.x = -Math.PI / 2; word.position.set(X0 + 4.55, -.3, Z1 + 1.3); scene.add(word);
// 每台機台自己的接觸陰影（機台沉下去時一起消失）
const aoT = aoTex(); nodes.forEach(n => { const b = n.box, m = new THREE.Mesh(aoGeo(b.max.x - b.min.x, b.max.z - b.min.z, .3), new THREE.MeshBasicMaterial({ map: aoT, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.x = -Math.PI / 2; m.position.set((b.min.x + b.max.x) / 2, .006, (b.min.z + b.max.z) / 2); m.renderOrder = 2; scene.add(m); n.ao = m; });
// 選取時的地面色塊
nodes.forEach(n => { if (!n.it) return; const [a, b, d, e] = n.zone, m = new THREE.Mesh(new THREE.PlaneGeometry(d - a, e - b), std({ color: '#f2bf1d', transparent: true, opacity: 0, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set((a + d) / 2, .004, (b + e) / 2); m.receiveShadow = true; m.visible = false; m.renderOrder = 1; scene.add(m); n.pad = m; n.lit = 0; n.litGoal = 0; });

// 牆：背對鏡頭的那幾面會自動降下來
const brick = std({ map: brickTex(), vertexColors: true, roughness: .92, envMapIntensity: .25 }), wood = std({ map: woodTex(), vertexColors: true, roughness: .6 }), walls = [];
function face(mat, w, y0, y1, z, tu, tv, sh) { const g = new THREE.PlaneGeometry(w, y1 - y0, 1, 6), u = g.attributes.uv, p = g.attributes.position, c = []; for (let i = 0; i < u.count; i++) { u.setXY(i, u.getX(i) * w / tu, u.getY(i) * (y1 - y0) / tv); const y = p.getY(i) + (y0 + y1) / 2, f = sh(y); c.push(f, f, f); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, mat); m.position.set(0, (y0 + y1) / 2, z); m.receiveShadow = true; return m; }
function wall(ax, az, bx, bz, kind, extra) { // 從 a 到 b，室內在左手邊（局部 +z）
  const w = Math.hypot(bx - ax, bz - az), g = new THREE.Group(), k = new Kit(), t = .13, cap = kind === 'brick' ? '#5b5047' : '#d9d7ce';
  k.box(w + (extra && extra.cap || 0), H, t, 0, 0, -t / 2 - .002, cap, { c: 0 });
  if (kind === 'brick') { g.add(face(brick, w, .92, H, .001, 2, 1.5, y => .74 + .26 * Math.min(1, (y - .7) / 1.2))); g.add(face(wood, w, 0, .9, .045, 1.6, .9, y => .62 + .38 * y)); k.box(w, .03, .06, 0, .9, .022, '#8f5430', { c: 0 }); }
  else { k.box(w, H - .34, .012, 0, .34, .004, '#efeee8', { c: 0 }); k.box(w, .34, .016, 0, 0, .006, '#3c7a70', { c: 0 }); k.box(w, .02, .02, 0, .34, .008, '#2c5d55', { c: 0 }); }
  if (extra && extra.fn) extra.fn(k, w);
  g.add(k.build(mats)); g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.rotation.y = Math.atan2(-(bz - az), bx - ax); g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  scene.add(g); walls.push({ g, n: [-Math.sin(g.rotation.y), -Math.cos(g.rotation.y)], up: 1, goal: 1 });
}
const box = (k, x, y, w = .5, h = .7) => { k.box(w, h, .13, x, y, .07, '#e4dfcf'); k.box(.012, h * .9, .004, x + w * .32, y + h * .05, .137, '#a9a493'); k.box(.03, .07, .02, x + w * .4, y + h * .45, .14, '#5a5a56'); k.box(.05, H - y - h, .04, x, y + h, .03, '#c9c6ba'); };
wall(X0, Z0, X1, Z0, 'brick', { cap: .26, fn: (k, w) => { box(k, -1.72 + .1, 1.5, .42, .6); box(k, 2.95, 1.42, .5, .72); k.box(w, .1, .1, 0, 2.5, .06, '#c9c6ba'); } });
wall(X0, -.95, X0, Z0, 'brick'); wall(X0, Z1, X0, -.95, 'white', { fn: (k, w) => { k.tube([[-w / 2 + .1, 2.32, .14], [w / 2 - .2, 2.32, .14]], .085, '#f7f7f3', { seg: 12, n: 2 }); k.tube([[-w / 2 + .1, 2.08, .12], [w / 2 - .5, 2.08, .12]], .055, '#f7f7f3', { seg: 10, n: 2 }); for (let i = 0; i < 5; i++) k.box(.05, .36, .05, -w / 2 + .5 + i * 1.35, 2.04, .1, '#a9adb0', { m: 'metal' }); k.cyl(.085, 2.3, w / 2 - .2, 0, .14, '#f7f7f3', { seg: 12 }); box(k, w / 2 - .95, 1.05, .5, .74); } });
wall(X1, Z0, X1, -1.55, 'brick'); wall(X1, -.35, X1, Z1, 'white'); wall(X1, Z1, 1.68, Z1, 'white'); wall(.78, Z1, X0, Z1, 'white');

// 燈光
const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); sun.position.set(-6.5, 12, 7.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 8.5, bottom: -8.5, near: 2, far: 30 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0004; sun.shadow.radius = 3; const fill = new THREE.DirectionalLight(); fill.position.set(10, 5, 1); scene.add(hemi, sun, fill);
const lamps = [[-3.6, 2.5, 2.4], [3.6, 2.5, 2.2], [-3.2, 2.5, -3.2], [2.6, 2.5, -3.2]].map(p => { const l = new THREE.PointLight(0xffd9a0, 0, 9, 1.6); l.position.set(...p); scene.add(l); return l; });
let night = null; const Ca = new THREE.Color(), Cb = new THREE.Color(), mix = (c, a, b, k) => c.copy(Ca.set(a)).lerp(Cb.set(b), k); // night：動手玩可以指定 0（白天）到 1（晚上），平常跟著深色模式
function light() {
  const t = root.dataset.theme, k = night === null ? +(t ? t === 'dark' : darkQ.matches) : night, L = (a, b) => lerp(a, b, k);
  mix(hemi.color, '#ffffff', '#6d7fae', k); mix(hemi.groundColor, '#d8b866', '#3b2f17', k); hemi.intensity = L(.58, .42); mix(fill.color, '#fff6e6', '#7f93c9', k); fill.intensity = L(.55, .16); mix(sun.color, '#fff2db', '#a9bdf0', k); sun.intensity = L(1.62, .55);
  lamps.forEach(l => l.intensity = 7.5 * k); mats.lamp.opacity = .55 * k; const e = L(.3, .12); for (const m of [mats.paint, mats.sign, floor.material, slab.material]) m.envMapIntensity = e; mats.metal.envMapIntensity = L(.8, .4); mats.glass.envMapIntensity = mats.glass2.envMapIntensity = e; brick.envMapIntensity = wood.envMapIntensity = e * .6;
  mix(word.material.color, '#d79f06', '#4a3d12', k); gShadow.material.opacity = L(.42, .6); mix(slab.material.color, '#37332b', '#17130a', k); map.style.background = night === null ? '' : '#' + mix(new THREE.Color(), '#f2bf1d', '#141c36', k).getHexString();
}
function theme() { light(); renderer.shadowMap.needsUpdate = true; invalidate(); }

/* ---------- 鏡頭 ---------- */
const FOV = 28, FLAT = 7, cam = { t: V3(0, 1, 0), az: .7, el: .62, d: 30, fov: FOV, cx: 0, cy: 0 }, goal = { ...cam, t: cam.t.clone() }; let fly = null, sel = null, cat = null, plan = false, vw = 1, vh = 1, home = null, touched = false;
const HOUSE = new THREE.Box3(V3(X0 - .25, -.3, Z0 - .25), V3(X1 + .25, 2.3, Z1 + .25));
const half = f => Math.tan(f * DEG / 2), px = (f = cam.fov) => vh / 2 / half(f);
function frameBox(b, az, el, padX, padY, fov = FOV, f = UI.free()) { // 讓 b 剛好放進沒被面板遮住的範圍
  const k = px(fov), tx = Math.max(40, f.w / 2 - padX) / k, ty = Math.max(40, f.h / 2 - padY) / k, dir = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), r = V3(Math.cos(az), 0, -Math.sin(az)), u = dir.clone().cross(r), c = b.getCenter(V3()), P = []; let d = 10;
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) P.push(V3(x, y, z));
  for (let i = 0; i < 6; i++) { d = 0; const q = P.map(p => { const v = p.clone().sub(c); return [v.dot(r), v.dot(u), v.dot(dir)]; }); q.forEach(([a, b, e]) => d = Math.max(d, Math.abs(a) / tx + e, Math.abs(b) / ty + e)); let a0 = 9, a1 = -9, b0 = 9, b1 = -9; q.forEach(([a, b, e]) => { const w = d - e; a0 = Math.min(a0, a / w); a1 = Math.max(a1, a / w); b0 = Math.min(b0, b / w); b1 = Math.max(b1, b / w); }); c.addScaledVector(r, (a0 + a1) / 2 * d).addScaledVector(u, (b0 + b1) / 2 * d); }
  return { t: c, az, el, d, fov, cx: f.x + f.w / 2, cy: f.y + f.h / 2 };
}
const overview = () => { const f = UI.free(), tall = f.w < f.h * 1.15; if (plan) { if (UI.isWide()) { f.y = 30; f.h = vh - 114; } else { f.y += 16; f.h -= 16; } return frameBox(new THREE.Box3(V3(X0 - .2, 0, Z0 - .2), V3(X1 + .2, 0, Z1 + .2)), 0, 1.5697, 12, 10, FLAT, f); } return frameBox(HOUSE, (tall ? 43 : 38) * DEG, (tall ? 40 : 36) * DEG, tall ? 8 : 26, tall ? 14 : 30); };
const closeup = n => { if (live) return live.frame(); const b = n.box.clone(); if (n.it.low) b.min.y = n.it.low; const small = UI.free().w < 560; return frameBox(b, (n.it.face + n.it.view[0]) * DEG, n.it.view[1] * DEG, small ? 40 : 105, small ? 50 : 88); };
function go(to, ms = 1000) {
  const dz = Math.round((to.az - cam.az) / (2 * Math.PI)) * 2 * Math.PI; to.az -= dz; Object.assign(goal, to, { t: to.t.clone() });
  if (calm.matches || ms === 0) { Object.assign(cam, to, { t: to.t.clone() }); fly = null; } else { const hop = clamp(cam.t.distanceTo(to.t) / 14, 0, .5) * (cam.d < 14 && to.d < 14 ? 1 : 0); fly = { a: { ...cam, t: cam.t.clone() }, b: { ...to, t: to.t.clone() }, p: 0, ms, hop }; } hideTags(); invalidate();
}
function camPos(c) { return V3(c.t.x + c.d * Math.sin(c.az) * Math.cos(c.el), c.t.y + c.d * Math.sin(c.el), c.t.z + c.d * Math.cos(c.az) * Math.cos(c.el)); }

// 擋在鏡頭和選取機台之間的東西先沉下去
function clearView() {
  const P = camPos(goal), eye = V3(Math.sin(goal.az), 0, Math.cos(goal.az)), n = sel && byId[sel], hit = V3();
  walls.forEach(w => w.goal = goal.el > 1.25 || w.n[0] * eye.x + w.n[1] * eye.z > -.08 ? .045 : 1);
  if (!n) { nodes.forEach(m => m.goal = 1); return; }
  const c = camera.clone(); c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(goal.t); c.updateMatrixWorld(); const view = c.matrixWorldInverse, k = px();
  const rect = (b, grow) => { const r = [1e9, 1e9, -1e9, -1e9, 1e9, -1e9]; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { hit.set(x, y, z).applyMatrix4(view); const d = Math.max(.05, -hit.z), sx = hit.x / d * k, sy = hit.y / d * k; r[0] = Math.min(r[0], sx); r[1] = Math.min(r[1], sy); r[2] = Math.max(r[2], sx); r[3] = Math.max(r[3], sy); r[4] = Math.min(r[4], -hit.z); r[5] = Math.max(r[5], -hit.z); } const gx = (r[2] - r[0]) * grow, gy = (r[3] - r[1]) * grow; return [r[0] - gx, r[1] - gy, r[2] + gx, r[3] + gy, r[4], r[5]]; };
  const R = rect(n.box, .14), mid = -hit.copy(n.box.getCenter(V3())).applyMatrix4(view).z;
  nodes.forEach(m => { if (m === n || (live && m.it && live.keep.includes(m.it.id))) { m.goal = 1; return; } const q = rect(m.box, 0); m.goal = q[4] < mid && q[5] < R[5] + .3 && q[4] < R[4] + .4 && (q[4] < .2 || (q[0] < R[2] && q[2] > R[0] && q[1] < R[3] && q[3] > R[1])) || q[5] < mid * .62 ? .001 : 1; });
}

/* ---------- 手勢：拖曳旋轉、兩指縮放與平移、滾輪縮放 ---------- */
const ptr = new Map(); let pinch = null, moved = 0, downAt = 0, vel = [0, 0], lastMove = 0, hover = null;
const limitD = () => plan ? [goalPlan * .2, goalPlan * 1.3] : [live ? .7 : 1.6, (home ? home.d : 40) * 1.5]; let goalPlan = 1;
function user() { touched = true; document.body.classList.add('used'); if (fly) { Object.assign(goal, cam, { t: cam.t.clone() }); fly = null; intro = null; nodes.forEach(n => n.delay = 0); } hideTags(); }
function pan(dx, dy) { const s = cam.d / px(cam.fov), r = V3(Math.cos(goal.az), 0, -Math.sin(goal.az)), f = V3(-Math.sin(goal.az), 0, -Math.cos(goal.az)); goal.t.addScaledVector(r, -dx * s).addScaledVector(f, dy * s / Math.max(.45, Math.sin(goal.el))); goal.t.x = clamp(goal.t.x, X0, X1); goal.t.z = clamp(goal.t.z, Z0, Z1); }
function ground(x, y) { const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x - r.left) / vw * 2 - 1, 1 - (y - r.top) / vh * 2), camera); return ray.ray.intersectPlane(new THREE.Plane(V3(0, 1, 0), -goal.t.y), V3()); }
function zoom(k, x, y) { const [a, b] = limitD(), d = clamp(goal.d * k, a, b), q = d / goal.d, p = x === undefined ? null : ground(x, y); if (p && p.length() < 16) { goal.t.x = clamp(p.x + (goal.t.x - p.x) * q, X0, X1); goal.t.z = clamp(p.z + (goal.t.z - p.z) * q, Z0, Z1); } goal.d = d; }
function turn(dx, dy) { goal.az -= dx * .0058; goal.el = clamp(goal.el + dy * .0048, .1, 1.45); }
// 從編號牌上開始拖也要能轉，所以事件掛在整塊地圖上
let downPin = null; const nodeOf = e => { const b = e.target.closest && e.target.closest('.pin'); return b ? nodes.find(n => n.pin === b) : null; };
map.addEventListener('pointerdown', e => { if (e.target.closest('#tools') || (e.pointerType === 'mouse' && e.button === 1)) return; if (!ptr.size) downPin = nodeOf(e); try { canvas.setPointerCapture(e.pointerId); } catch (x) {} ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) { moved = 0; downAt = e.timeStamp; vel = [0, 0]; } else { moved = 99; pinch = null; } });
map.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && live) { const r = canvas.getBoundingClientRect(); canvas.style.cursor = live.tap(e.clientX - r.left, e.clientY - r.top, true) ? 'pointer' : ''; } else if (e.pointerType === 'mouse') { const n = e.target.closest('#tools') ? null : nodeOf(e) || pick(e.clientX, e.clientY); if (n !== hover) { hover = n; canvas.style.cursor = n ? 'pointer' : ''; lights(); } } return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (moved < 7) return; user();
  if (ptr.size === 1) { const flat = plan || e.shiftKey || e.buttons & 2; flat ? pan(dx, dy) : turn(dx, dy); const dt = Math.max(8, e.timeStamp - lastMove); vel = flat ? [0, 0] : [lerp(vel[0], dx / dt * 16, .5), lerp(vel[1], dy / dt * 16, .5)]; lastMove = e.timeStamp; }
  else { const [a, b] = [...ptr.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { zoom(clamp(pinch.l / l, .8, 1.25), ...m); pan(m[0] - pinch.m[0], m[1] - pinch.m[1]); } pinch = { l, m }; }
  clearView(); invalidate();
});
// 等 click 才換頁，免得畫面一換，同一下又點到剛出現的按鈕
let tapped = null; const open3d = () => { const n = tapped; tapped = null; if (n && !live) UI.select(n.it.id); }; map.addEventListener('click', open3d);
const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = null; if (ptr.size) return; if (e.type === 'pointerup' && moved < 7 && e.timeStamp - downAt < 600) { if (live) { const r = canvas.getBoundingClientRect(); live.tap(e.clientX - r.left, e.clientY - r.top); return; } const n = downPin || pick(e.clientX, e.clientY); if (n) { tapped = n; setTimeout(open3d, 350); } return; } if (e.timeStamp - lastMove < 60 && !calm.matches) { goal.az -= vel[0] * .0058 * 7; goal.el = clamp(goal.el + vel[1] * .0048 * 5, .1, 1.45); clearView(); invalidate(); } };
map.addEventListener('pointerup', up); map.addEventListener('pointercancel', up); map.addEventListener('contextmenu', e => e.preventDefault());
map.addEventListener('pointerleave', () => { if (hover) { hover = null; lights(); } });
map.addEventListener('wheel', e => { e.preventDefault(); user(); zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -160, 160) * (e.ctrlKey ? .009 : .0016)), e.clientX, e.clientY); clearView(); invalidate(); }, { passive: false });
canvas.addEventListener('keydown', e => { const k = e.key, s = 26; if (k === 'ArrowLeft') { user(); turn(s, 0); } else if (k === 'ArrowRight') { user(); turn(-s, 0); } else if (k === 'ArrowUp') { user(); turn(0, s); } else if (k === 'ArrowDown') { user(); turn(0, -s); } else if (k === '+' || k === '=') { user(); zoom(.82); } else if (k === '-') { user(); zoom(1.22); } else return; e.preventDefault(); clearView(); invalidate(); });
function pick(x, y) { const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x - r.left) / vw * 2 - 1, 1 - (y - r.top) / vh * 2), camera); let best = null, bd = 1e9; const h = V3(); for (const n of nodes) if (n.it && n.up > .5) { const b = n.box.clone().expandByScalar(vw < 700 && !sel ? .16 : .04); if (ray.ray.intersectBox(b, h)) { const d = h.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = n; } } } return best; }

/* ---------- 編號牌 ---------- */
nodes.forEach(n => { if (!n.it) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'pin'; b.innerHTML = `<b>${n.it.n}</b><em>${n.it.short}</em><i></i>`; b.setAttribute('aria-label', `${n.it.n} ${n.it.name}`); b.addEventListener('click', () => UI.select(n.it.id)); pinsEl.append(b); n.pin = b; n.stem = 14; n.stemGoal = 14; });
const v = V3(), proj = p => { v.copy(p).project(camera); return [(v.x + 1) / 2 * vw, (1 - v.y) / 2 * vh, v.z]; };
let pinSize = false, pinFew = null;
function pins(dt) {
  const show = !sel, list = nodes.filter(n => n.it), few = px(cam.fov) / cam.d < 31; pinsEl.classList.toggle('off', !show); if (!show) return false; if (few !== pinFew) { pinFew = few; pinsEl.classList.toggle('few', few); pinSize = false; }
  if (!pinSize) { list.forEach(n => { n.pw = n.pin.offsetWidth; n.ph = n.pin.offsetHeight; }); pinSize = list[0].pw > 0; }
  list.forEach(n => { [n.x, n.y] = proj(v.set(n.top.x, n.top.y * n.up, n.top.z)); }); const done = [], f = UI.free();
  // 從前面排到後面，會重疊的就往上長高
  list.sort((a, b) => b.y - a.y).forEach(n => { let s = 12, bad = true; const w = n.pw + 6, h = n.ph + 5; const x = clamp(n.x, w / 2 + 4, vw - w / 2 - 4); n.dx = x - n.x; const fit = () => { const y1 = n.y - s, y0 = y1 - h; if (y0 < 6 || done.some(q => x - w / 2 < q[2] && x + w / 2 > q[0] && y0 < q[3] && y1 > q[1])) return; bad = false; done.push([x - w / 2, y0, x + w / 2, y1]); n.stemGoal = s; };
    for (; s < 120 && bad; s += 6) fit(); if (bad) for (s = 6; s > -60 && bad; s -= 6) fit(); if (bad) n.stemGoal = 12; });
  let act = false; list.forEach(n => { const k = 1 - Math.exp(-dt * 12); n.stem += (n.stemGoal - n.stem) * k; if (Math.abs(n.stemGoal - n.stem) > .4) act = true; else n.stem = n.stemGoal; n.pin.style.transform = `translate(${(n.x + (n.dx || 0) - n.pw / 2).toFixed(1)}px,${(n.y - n.stem - n.ph).toFixed(1)}px)`; n.pin.style.setProperty('--s', Math.max(0, n.stem).toFixed(1) + 'px'); n.pin.style.setProperty('--dx', (n.dx || 0).toFixed(1) + 'px'); n.pin.style.zIndex = Math.round(n.y); n.pin.classList.toggle('dim', !!cat && n.it.cat !== cat); });
  return act;
}
function lights() { nodes.forEach(n => { if (n.it) { n.litGoal = n.it.id === sel || (!sel && (n === hover || (cat && n.it.cat === cat))) ? 1 : 0; n.pin.classList.toggle('hot', n === hover); } }); invalidate(); }

/* ---------- 部位標示 ---------- */
let tagT = 0;
function hideTags() { clearTimeout(tagT); tagsEl.classList.remove('on'); leadEl.classList.remove('on'); }
function showTags() {
  const n = sel && byId[sel]; tagsEl.textContent = ''; leadEl.textContent = ''; if (!n || live) return; const f = UI.free(), ray = new THREE.Raycaster(), solid = n.g.children.filter(m => m.material !== mats.glass && m.material !== mats.glass2 && m.material !== mats.lamp), O = camera.position;
  leadEl.setAttribute('viewBox', `0 0 ${vw} ${vh}`); const A = n.it.parts.map(([s, x, y, z]) => { const p = V3(x, y, z).applyMatrix4(n.g.matrixWorld), [px, py] = proj(p), L = p.distanceTo(O); ray.set(O, p.clone().sub(O).normalize()); ray.far = L; const h = ray.intersectObjects(solid, false)[0]; return { s, x: px, y: py, hid: h && h.distance < L - .1 }; }).filter(a => !a.hid && a.x > f.x && a.x < f.x + f.w && a.y > f.y && a.y < f.y + f.h);
  if (!A.length) return; A.forEach(a => { a.el = document.createElement('span'); a.el.textContent = a.s; tagsEl.append(a.el); }); A.forEach(a => { a.w = a.el.offsetWidth; a.h = a.el.offsetHeight; });
  const keep = UI.blocks(), near = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = clamp(((p.x - a[0]) * x + (p.y - a[1]) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(p.x - a[0] - x * t, p.y - a[1] - y * t); };
  const mx = A.reduce((s, a) => s + a.x, 0) / A.length, my = A.reduce((s, a) => s + a.y, 0) / A.length, [c0, c1] = [proj(n.box.getCenter(V3()))].map(p => [p[0], p[1]])[0], cx = (mx + c0) / 2, cy = (my + c1) / 2, B = [], S = [];
  const cross = (p, q, r, s) => { const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0; }, inBox = (b, x, y, m) => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m;
  A.sort((a, b) => Math.hypot(b.x - cx, b.y - cy) - Math.hypot(a.x - cx, a.y - cy)).forEach(a => {
    const base = Math.atan2(a.y - cy, a.x - cx); let best = null;
    for (const l of [26, 40, 56, 74, 94, 118, 146, 178]) for (let k = 0; k < 16; k++) { const da = k * Math.PI / 8, ang = base + da, ex = a.x + Math.cos(ang) * l, ey = a.y + Math.sin(ang) * l, co = Math.cos(ang), si = Math.sin(ang), bx = ex + (Math.abs(co) < .38 ? -a.w / 2 : co < 0 ? -a.w : 0), by = ey + (Math.abs(si) < .5 ? -a.h / 2 : si < 0 ? -a.h : 0), b = [bx, by, bx + a.w, by + a.h];
      if (b[0] < f.x + 6 || b[2] > f.x + f.w - 6 || b[1] < f.y + 4 || b[3] > f.y + f.h - 4) continue; let c = l + 34 * (1 - Math.cos(da)); for (const q of keep) if (b[0] < q[2] + 6 && b[2] > q[0] - 6 && b[1] < q[3] + 6 && b[3] > q[1] - 6) c += 900; for (const o of A) if (o !== a && near(o, [a.x, a.y], [ex, ey]) < 7) c += 110;
      for (const q of B) if (b[0] < q[2] + 5 && b[2] > q[0] - 5 && b[1] < q[3] + 4 && b[3] > q[1] - 4) c += 900; for (const o of A) if (o !== a && inBox(b, o.x, o.y, 5)) c += 120; for (const [p, q] of S) if (cross([a.x, a.y], [ex, ey], p, q)) c += 160; for (const q of B) for (let t = .1; t < 1; t += .15) if (inBox(q, lerp(a.x, ex, t), lerp(a.y, ey, t), 1)) { c += 200; break; } for (const [p, q] of S) for (let t = 0; t <= 1; t += .12) if (inBox(b, lerp(p[0], q[0], t), lerp(p[1], q[1], t), 2)) { c += 150; break; }
      if (!best || c < best.c) best = { c, b, e: [ex, ey] }; }
    if (!best || best.c >= 900) { a.el.remove(); return; } B.push(best.b); S.push([[a.x, a.y], best.e]); a.el.style.transform = `translate(${best.b[0].toFixed(1)}px,${best.b[1].toFixed(1)}px)`;
    leadEl.insertAdjacentHTML('beforeend', `<path d="M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${best.e[0].toFixed(1)} ${best.e[1].toFixed(1)}"/><circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="3.4"/>`); });
  tagsEl.classList.add('on'); leadEl.classList.add('on');
}

/* ---------- 迴圈：有動才畫 ---------- */
let raf = 0, last = 0, dirty = true, busy = false, dpr = 1, maxDpr = 1, slow = 0, intro = null, pinAct = false;
function invalidate() { dirty = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function step(dt) {
  let act = false;
  if (fly) { fly.p = Math.min(1, fly.p + dt * 1000 / fly.ms); const e = ease(fly.p), { a, b, hop } = fly; cam.t.lerpVectors(a.t, b.t, e); cam.az = lerp(a.az, b.az, e); cam.el = lerp(a.el, b.el, e) + hop * .35 * Math.sin(Math.PI * e); cam.fov = 1 / lerp(1 / a.fov, 1 / b.fov, e); cam.d = Math.exp(lerp(Math.log(a.d * half(a.fov)), Math.log(b.d * half(b.fov)), e)) / half(cam.fov) * (1 + hop * 1.6 * Math.sin(Math.PI * e)); cam.cx = lerp(a.cx, b.cx, e); cam.cy = lerp(a.cy, b.cy, e); if (fly.p >= 1) fly = null; act = true; }
  else { const k = calm.matches ? 1 : 1 - Math.exp(-dt * 13); let r = 0; const s = (o, p, q, w) => { const d = q - o[p]; r = Math.max(r, Math.abs(d) * w); o[p] += d * k; }; s(cam, 'az', goal.az, 1); s(cam, 'el', goal.el, 1); s(cam, 'd', goal.d, 1 / goal.d); s(cam, 'cx', goal.cx, .003); s(cam, 'cy', goal.cy, .003); s(cam.t, 'x', goal.t.x, .2); s(cam.t, 'y', goal.t.y, .2); s(cam.t, 'z', goal.t.z, .2); if (r > .0006) act = true; else { Object.assign(cam, goal, { t: cam.t.copy(goal.t) }); } }
  let sh = false; const move = (o, sp, set) => { if (o.delay > 0) { o.delay -= dt; act = true; return; } if (o.up !== o.goal) { o.up += (o.goal - o.up) * (calm.matches ? 1 : 1 - Math.exp(-dt * sp)); if (Math.abs(o.up - o.goal) < .004) o.up = o.goal; set(o); act = true; } };
  walls.forEach(w => move(w, 9, w => w.g.scale.y = w.up)); nodes.forEach(n => move(n, 9, n => { n.g.scale.y = Math.max(.001, n.up) * n.scale; n.g.visible = n.up > .012; n.ao.material.opacity = .55 * n.up; sh = true; }));
  nodes.forEach(n => { if (n.pad && n.lit !== n.litGoal) { n.lit += (n.litGoal - n.lit) * (calm.matches ? 1 : 1 - Math.exp(-dt * 12)); if (Math.abs(n.lit - n.litGoal) < .01) n.lit = n.litGoal; n.pad.visible = n.lit > 0; n.pad.material.opacity = n.lit; act = true; } });
  if (live) { if (live.tick(dt)) sh = true; act = act || !(live.hold || live.rest); }
  if (sh) renderer.shadowMap.needsUpdate = true; return act;
}
function draw(dt) { camera.position.copy(camPos(cam)); camera.up.set(0, 1, 0); if (cam.el > 1.5) camera.up.set(-Math.sin(cam.az), 0, -Math.cos(cam.az)); camera.lookAt(cam.t); camera.fov = cam.fov; camera.near = Math.max(.08, cam.fov < 20 ? cam.d - 20 : cam.d * .02); camera.far = cam.d + 60; camera.setViewOffset(vw, vh, vw / 2 - cam.cx, vh / 2 - cam.cy, vw, vh); camera.updateMatrixWorld(); if (live) live.after(); word.material.opacity = clamp((1.5 - cam.el) * 5, 0, 1); word.visible = word.material.opacity > 0; renderer.render(scene, camera); return pins(dt); }
function setDpr(r) { if (r !== dpr) { dpr = r; renderer.setPixelRatio(r); } }
function frame(t) {
  raf = 0; const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); if (busy && t - last > 0) { slow = lerp(slow, t - last, .12); if (slow > 26 && dpr > 1) { setDpr(Math.max(1, dpr - .25)); slow = 16; } } last = t;
  const a = step(dt), was = dirty; dirty = false; if (!a && !was && !pinAct) { rest(); return; } pinAct = draw(dt); if (a || pinAct || dirty) { if (!busy) { busy = true; hideTags(); slow = 16; } raf = requestAnimationFrame(frame); } else rest();
}
function rest() { busy = false; if (dpr !== maxDpr) { setDpr(maxDpr); draw(0); } if (sel && !tagsEl.classList.contains('on')) { clearTimeout(tagT); tagT = setTimeout(showTags, calm.matches ? 0 : 60); } }

function resize() { const r = map.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; vw = Math.round(r.width); vh = Math.round(r.height); maxDpr = Math.min(devicePixelRatio || 1, vw * vh > 9e5 ? 1.5 : 2); dpr = 0; setDpr(maxDpr); renderer.setSize(vw, vh, false); camera.aspect = vw / vh; pinSize = false; const p = plan; plan = false; home = overview(); plan = p; }
function view(ms) { const n = sel && byId[sel], to = n ? closeup(n) : overview(); if (plan) goalPlan = to.d; go(to, ms); clearView(); lights(); }

/* ---------- 動手玩：換上零件會動的模型。共用介面在 play.js，每台的規則在 play/ ---------- */
const Q = new URL(import.meta.url).search; let live = null, turnNo = 0; // Q：公開版的 ?v= 版本號
function swap(n, on) {
  if (n.still) { scene.remove(n.g); n.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); n.g = n.still; n.still = null; scene.add(n.g); }
  if (on) { const k = new Kit(true); BUILD[n.it.id](k, atlas.cell); const g = k.build(mats); g.position.copy(n.g.position); g.rotation.copy(n.g.rotation); scene.remove(n.g); scene.add(g); g.updateMatrixWorld(true); n.still = n.g; n.g = g; }
  n.up = n.goal = 1; n.g.visible = true; n.g.scale.setScalar(n.scale); renderer.shadowMap.needsUpdate = true; return n.g;
}
async function play(id) {
  quit(); const my = turnNo, n = byId[id];
  try {
    const [P, G] = await Promise.all([import('./play.js' + Q), import(`./play/${id}.js${Q}`)]); if (my !== turnNo) return;
    P.start(G.default, { id, n, byId, THREE, Kit, cell: atlas.cell, mats, std, scene, renderer, map, FONT, FACE: n.it.face, DEG, proj, frameBox, calm, use: l => { live = l; }, fresh: () => swap(n, true), look: ms => { view(ms); }, night: k => { night = k; light(); }, shake: a => { if (!calm.matches) goal.az += a; }, wake: invalidate });
    view(800);
  } catch (e) { console.error(e); live = null; swap(n, false); UI.playFail(); }
}
function quit() { turnNo++; if (!live) return; const { n } = live; live.stop(); live = null; night = null; light(); swap(n, false); }

/* ---------- 接到介面 ---------- */
UI.on('play', play); UI.on('quit', () => { quit(); if (sel) view(700); });
UI.on('select', id => { quit(); sel = id; if (id) { plan = false; UI.setPlan(false); } hover = null; view(id ? 1050 : 1000); });
UI.on('filter', c => { cat = c; lights(); });
UI.on('home', () => { sel = null; view(900); });
UI.on('plan', p => { plan = p; sel = null; view(900); });
UI.on('zoom', k => { user(); zoom(k); clearView(); invalidate(); });
UI.on('layout', () => { resize(); if (live) { view(calm.matches ? 0 : 420); return; } if (!touched || sel || plan) { const g = sel ? closeup(byId[sel]) : overview(); go(g, 0); clearView(); } else { const f = UI.free(); goal.cx = cam.cx = f.x + f.w / 2; goal.cy = cam.cy = f.y + f.h / 2; } invalidate(); });
new ResizeObserver(() => { const r = map.getBoundingClientRect(); if (Math.round(r.width) !== vw || Math.round(r.height) !== vh) UI.emit('layout'); }).observe(map);
darkQ.addEventListener('change', theme); new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
canvas.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; invalidate(); });

resize(); sel = UI.selected(); theme();
if (sel || calm.matches) { view(0); walls.forEach(w => { w.up = w.goal; w.g.scale.y = w.up; }); nodes.forEach(n => { n.up = n.goal; n.g.scale.y = Math.max(.001, n.up); n.g.visible = n.up > .012; n.ao.material.opacity = .55 * n.up; }); }
else { // 開場：先是平面圖，機台再從地面升起
  const h = overview(); clearView(); Object.assign(cam, h, { t: h.t.clone(), az: h.az - .62, el: 1.42, d: h.d * 1.12 }); walls.forEach(w => { w.up = .03; w.g.scale.y = .03; w.delay = .35; }); nodes.forEach(n => { n.up = .001; n.g.scale.y = .001; n.g.visible = false; n.ao.material.opacity = 0; n.delay = .3 + (n.box.min.x + n.box.min.z + 12) * .035; }); go(h, 1900); intro = true;
}
UI.ready(); invalidate(); if (UI.playing()) play(sel);
Object.assign(window, { __map: { get live() { return live; }, THREE, scene, renderer, camera, cam, goal, nodes, walls, invalidate, get idle() { return !raf && !busy; }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, dpr }) } });
