// 幾何小工具：把方塊、圓柱、管線、貼圖合併成少少幾個網格，手機才跑得順。
// 單位是公尺；y 是底部高度，x、z 是中心；機台正面朝 +z。
import * as THREE from './vendor/three.module.min.js';

const tmp = new THREE.Color(), cache = new Map();
const rgb = h => { let c = cache.get(h); if (!c) { tmp.set(h); cache.set(h, c = [tmp.r, tmp.g, tmp.b]); } return c; };
const S2 = Math.SQRT1_2;

export class Kit {
  constructor(live) { this.buf = {}; this.m = new THREE.Matrix4(); this.stack = []; this.live = !!live; this.parts = []; }

  // 在 (x,y,z) 轉 ry 之後畫 fn 裡的東西
  at(x, y, z, ry, fn, rx = 0, rz = 0) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    fn(this); this.m = this.stack.pop(); return this;
  }

  // 會動的零件。平常直接合併進整台；「動手玩」時（live）拆成自己的群組，軸心在 (x,y,z)
  sub(name, x, y, z, fn) {
    if (!this.live) return this.at(x, y, z, 0, fn);
    const k = new Kit(true); fn(k); this.parts.push({ name, k, m: this.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)) }); return this;
  }

  v(layer, p, n, c, u) {
    const b = this.buf[layer] || (this.buf[layer] = { p: [], n: [], c: [], u: [] }), e = this.m.elements;
    b.p.push(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]);
    b.n.push(e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]);
    b.c.push(c[0], c[1], c[2]); b.u.push(u ? u[0] : 0, u ? u[1] : 0);
  }

  // 凸多邊形；ns 可以是一個法向量或每點一個
  poly(layer, ps, ns, c, us) {
    const each = Array.isArray(ns[0]), n0 = each ? ns[0].map((_, i) => ns.reduce((s, n) => s + n[i], 0)) : ns;
    const [a, b, d] = ps, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const flip = (uy * vz - uz * vy) * n0[0] + (uz * vx - ux * vz) * n0[1] + (ux * vy - uy * vx) * n0[2] < 0;
    for (let i = 1; i < ps.length - 1; i++) for (const k of flip ? [0, i + 1, i] : [0, i, i + 1]) this.v(layer, ps[k], each ? ns[k] : ns, c, us && us[k]);
  }

  // 方塊；c 是倒角（倒角用平滑法線，邊緣會有亮線）
  box(w, h, d, x, y, z, color, o = {}) {
    const L = o.m || 'paint', col = rgb(color), H = [w / 2, h / 2, d / 2], O = [x, y + h / 2, z];
    const c = Math.min(o.c === undefined ? Math.min(.012, w * .12, h * .12, d * .12) : o.c, w * .49, h * .49, d * .49);
    const P = (...q) => { const p = [...O]; for (const [a, v] of q) p[a] += v; return p; }, ax = (a, s) => { const n = [0, 0, 0]; n[a] = s; return n; };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      if (a === 1 && s < 0 && y < .02) continue;
      const u = (a + 1) % 3, v = (a + 2) % 3, U = H[u] - c, V = H[v] - c;
      this.poly(L, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => P([a, s * H[a]], [u, i * U], [v, j * V])), ax(a, s), col);
    }
    if (c < .003) return this;
    for (let e = 0; e < 3; e++) { const a = (e + 1) % 3, b = (e + 2) % 3, E = H[e] - c; for (const s of [-1, 1]) for (const t of [-1, 1])
      this.poly(L, [P([a, s * H[a]], [b, t * (H[b] - c)], [e, -E]), P([a, s * H[a]], [b, t * (H[b] - c)], [e, E]), P([a, s * (H[a] - c)], [b, t * H[b]], [e, E]), P([a, s * (H[a] - c)], [b, t * H[b]], [e, -E])], [ax(a, s), ax(a, s), ax(b, t), ax(b, t)], col); }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1])
      this.poly(L, [P([0, i * H[0]], [1, j * (H[1] - c)], [2, k * (H[2] - c)]), P([0, i * (H[0] - c)], [1, j * H[1]], [2, k * (H[2] - c)]), P([0, i * (H[0] - c)], [1, j * (H[1] - c)], [2, k * H[2]])], [ax(0, i), ax(1, j), ax(2, k)], col);
    return this;
  }

  // 旋轉體：profile 是 [半徑, 沿軸距離]；從 (x,y,z) 沿 axis 正向長出去
  lathe(profile, x, y, z, color, o = {}) {
    const L = o.m || 'paint', col = rgb(color), seg = o.seg || 20, A = o.axis || 'y', k = profile.length - 1;
    const map = (r, t, i) => { const a = i / seg * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; return A === 'y' ? [x + c, y + t, z + s] : A === 'x' ? [x + t, y + c, z + s] : [x + c, y + s, z + t]; };
    const dir = (nr, nt, i) => { const a = i / seg * Math.PI * 2, c = Math.cos(a) * nr, s = Math.sin(a) * nr; return A === 'y' ? [c, nt, s] : A === 'x' ? [nt, c, s] : [c, s, nt]; };
    const N = []; for (let j = 0; j < k; j++) { const dr = profile[j + 1][0] - profile[j][0], dt = profile[j + 1][1] - profile[j][1], l = Math.hypot(dr, dt) || 1; N.push([dt / l, -dr / l]); }
    const at = (j, q) => { if (!o.smooth) return N[j]; const a = N[Math.max(0, j + q - 1)], b = N[Math.min(k - 1, j + q)], s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s) || 1; return [s[0] / l, s[1] / l]; };
    for (let j = 0; j < k; j++) { const [r0, t0] = profile[j], [r1, t1] = profile[j + 1], n0 = at(j, 0), n1 = at(j, 1);
      for (let i = 0; i < seg; i++) {
        const ps = [], ns = []; const add = (r, t, q, n) => { ps.push(map(r, t, q)); ns.push(dir(n[0], n[1], q)); };
        add(r0, t0, i, n0); if (r0 > 1e-5) add(r0, t0, i + 1, n0); add(r1, t1, i + 1, n1); if (r1 > 1e-5) add(r1, t1, i, n1);
        if (ps.length > 2) this.poly(L, ps, ns, col);
      } }
    return this;
  }

  cyl(r, h, x, y, z, color, o = {}) {
    const b = Math.min(o.b === undefined ? Math.min(.008, r * .2, h * .2) : o.b, r * .9, h * .45), r2 = o.r2 === undefined ? r : o.r2;
    const pr = b > .0015 ? [[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]] : [[0, 0], [r, 0], [r2, h], [0, h]];
    return this.lathe(pr, x, y, z, color, { seg: o.seg || (r > .12 ? 28 : r > .04 ? 16 : 10), ...o, smooth: false });
  }

  tube(pts, r, color, o = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!o.closed, 'catmullrom', o.t === undefined ? .5 : o.t);
    const g = new THREE.TubeGeometry(cv, o.n || Math.max(8, pts.length * 7), r, o.seg || 7, !!o.closed), P = g.attributes.position, N = g.attributes.normal, col = rgb(color);
    for (const i of g.index.array) this.v(o.m || 'paint', [P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], col);
    g.dispose(); return this;
  }

  ball(r, x, y, z, color, o = {}) { const p = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * (o.sy || 1)]); } return this.lathe(p, x, y, z, color, { seg: 14, ...o, smooth: true }); }

  // 貼圖面板（中心在 x,y,z，朝 +z；ry、rx 轉向）。m: screen＝自己發光，sign＝受光的標籤
  decal(cell, w, h, x, y, z, o = {}) {
    const a = w / 2, b = h / 2, [u0, v0, u1, v1] = cell.uv;
    return this.at(x, y, z, o.ry || 0, k => k.poly(o.m || 'screen', [[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0]], [0, 0, 1], [1, 1, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), o.rx || 0);
  }

  build(mats, y0 = 0) {
    const g = new THREE.Group(); g.userData.parts = {};
    for (const k in this.buf) {
      const b = this.buf[k], geo = new THREE.BufferGeometry(), c = new Float32Array(b.c);
      if (k === 'paint' || k === 'metal') for (let i = 0; i < c.length / 3; i++) { const t = Math.min(1, Math.max(0, (b.p[i * 3 + 1] + y0) / .55)), f = .68 + .32 * t * (2 - t); c[i * 3] *= f; c[i * 3 + 1] *= f; c[i * 3 + 2] *= f; }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.n), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
      if (k === 'screen' || k === 'sign') geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.u), 2));
      const m = new THREE.Mesh(geo, mats[k]);
      m.castShadow = k === 'paint' || k === 'metal'; m.receiveShadow = m.castShadow || k === 'sign';
      if (k === 'glass') m.renderOrder = 3;
      g.add(m);
    }
    for (const { name, k, m } of this.parts) { const p = new THREE.Group(), q = k.build(mats, y0 + m.elements[13]); m.decompose(p.position, p.quaternion, p.scale); p.add(q); g.add(p); Object.assign(g.userData.parts, q.userData.parts, { [name]: p }); }
    this.buf = {}; this.parts = []; return g;
  }
}
