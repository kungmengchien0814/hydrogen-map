// 交流阻抗：從高頻掃到低頻，看 Nyquist 圖哪一段變大，就知道電池哪裡有問題。
const KIND = { ok: ['健康', 2.0, 4.0, 1.2, '跟參考曲線差不多。'], dry: ['膜太乾', 4.7, 4.5, 1.2, '整條往右移：左邊起點是膜的電阻。'], wet: ['水淹', 2.05, 4.5, 6.4, '低頻多出一大段：水擋住氣體，送不進去。'], old: ['觸媒老化', 2.1, 8.6, 1.5, '中間的半圓變大：反應變慢了。'] };
const Zf = (k, f, q = 1) => { // 膜電阻 + 觸媒反應 + 氣體傳輸，單位 mΩ
  const [, R0, Rc, Rm] = KIND[k], w = 2 * Math.PI * f, arc = (R, fc) => { const u = Math.pow(w / (2 * Math.PI * fc), .86), a = 1 + u * Math.cos(.86 * Math.PI / 2), b = u * Math.sin(.86 * Math.PI / 2), d = a * a + b * b; return [R * a / d, R * b / d]; }, A = arc(Rc * q, 85), B = arc(Rm * q, 1.3); return [R0 * q + A[0] + B[0], A[1] + B[1]];
};
export default {
  how: ['點一顆電池，把頻率從 10 kHz 拉到 0.1 Hz，量出它的曲線。', '跟灰色的健康曲線比：起點右移、半圓變大、尾巴變長，原因都不一樣。', '三顆都選好診斷，就交報告。'],
  note: '用膜電阻、觸媒反應、氣體傳輸三段的等效電路模擬，數值是示意。',
  view: { box: [-.27, 1.2, .2, .27, 1.7, .52], az: 9, el: 8 },
  setup(c) {
    const { T, col } = c, ids = c.shuffle(['ok', 'dry', 'wet', 'old']).slice(0, 3), N = 50, cells = ids.map((k, i) => ({ k, name: 'ABC'[i], q: c.rnd(.96, 1.05), pts: [], got: -1, ans: null, x: (i - 1) * .172 })), F = v => Math.pow(10, 4 - v / 10); let cur = 0, over = false, moved = false;
    // 機櫃前面的托盤和三顆單電池；正面的蓋子交報告後才打開
    c.kit(k => { k.box(.54, .016, .16, 0, 1.232, .4, '#e9e8e2'); [-.24, .24].forEach(x => k.box(.016, .05, .13, x, 1.185, .385, '#8f9498', { m: 'metal' })); });
    cells.forEach(e => {
      const g = e.g = c.kit(k => { [-.036, .036].forEach(z => k.box(.13, .13, .012, 0, 0, z, '#d9ad45', { m: 'metal' })); k.box(.118, .118, .058, 0, .006, 0, '#1b1c1f'); [-.05, .05].forEach(x => [.014, .116].forEach(y => k.cyl(.007, .012, x, y, .042, '#d5d9db', { axis: 'z', m: 'metal' }))); [['#b3281e', -.075], ['#232427', .065]].forEach(([q, x]) => k.cyl(.007, .012, x, .1, 0, q, { axis: 'x' })); }, e.x, 1.248, .4);
      const a = e.pic = c.canvas(128, 128), x = a.x; x.fillStyle = { ok: '#dfeaf0', dry: '#d7a765', wet: '#7db7e8', old: '#d5d3cc' }[e.k]; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(20,24,30,.55)'; x.fillRect(8 + i * 20, 8, 8, 112); } const R = (n, f) => { for (let i = 0; i < n; i++) f(Math.random() * 118 + 5, Math.random() * 118 + 5, Math.random()); };
      if (e.k === 'ok') R(9, (u, v, r) => { x.fillStyle = '#4aa3e6'; x.beginPath(); x.arc(u, v, 2 + r * 2, 0, 7); x.fill(); }); if (e.k === 'wet') R(46, (u, v, r) => { x.fillStyle = r > .5 ? '#2f86d8' : '#bfe0fa'; x.beginPath(); x.arc(u, v, 4 + r * 9, 0, 7); x.fill(); }); if (e.k === 'dry') { x.strokeStyle = '#5b3a14'; x.lineWidth = 2.5; R(12, (u, v) => { x.beginPath(); x.moveTo(u, v); for (let i = 0; i < 4; i++) x.lineTo(u += (Math.random() - .5) * 40, v += (Math.random() - .5) * 40); x.stroke(); }); } if (e.k === 'old') R(34, (u, v, r) => { x.fillStyle = r > .4 ? '#8c8a84' : '#f6f4ee'; x.beginPath(); x.ellipse(u, v, 4 + r * 9, 3 + r * 5, r * 3, 0, 7); x.fill(); }); a.t.needsUpdate = true;
      c.screen(a.t, .086, .086, 0, .065, .0428, 0, 0, g); e.lid = c.mesh(new T.BoxGeometry(.09, .09, .005), c.std({ color: '#3a4048', roughness: .5 }), 0, .065, .0455, g); e.tag = c.label(e.name, .062, 0, 0, .0032, { c: '#f2bf1d', to: e.lid }); e.led = c.glow('#5a5f66'); c.mesh(new T.SphereGeometry(.0085, 12, 8), e.led, .047, .014 + .05, .044, g).visible = false; e.ring = c.mesh(new T.BoxGeometry(.142, .142, .07), c.glow('#f2bf1d', { transparent: true, opacity: 0 }), 0, .065, 0, g); e.ring.renderOrder = 1;
    });
    const wire = [['#b3281e', -1], ['#232427', 1]].map(([q, s]) => { const m = c.mesh(new T.BufferGeometry(), c.std({ color: q, roughness: .5 })); return { m, s }; }), hook = () => { const x = cells[cur].x; wire.forEach(({ m, s }) => { const p = new T.CatmullRomCurve3([[s * .05, 1.2, .33], [x + s * .1, 1.17, .5], [x + s * .1, 1.29, .5], [x + s * .074, 1.348, .4]].map(v => new T.Vector3(...v))); m.geometry.dispose(); m.geometry = new T.TubeGeometry(p, 24, .005, 7); }); c.shade(); };
    // 面板
    const ch = c.chart(c.chartH(150, 250), 'Nyquist 圖'), pick = c.choose(cells.map((e, i) => [i, '電池 ' + e.name]), i => { cur = i; hook(); fq.set(cells[i].got < 0 ? 0 : cells[i].got, true); fq.v = Math.max(0, cells[i].got); sync(); c.say(cells[i].got < N ? '把<b>頻率</b>往右拉，從高頻掃到低頻。' : '跟灰色的健康曲線比比看。'); }, 0), fq = c.slider({ label: '頻率', min: 0, max: N, step: 1, value: 0, id: 'eis-f', on: () => { moved = true; }, fmt: v => { const f = F(v); return f >= 1000 ? (f / 1000).toFixed(f < 9950 ? 1 : 0) + '<small>kHz</small>' : f >= 10 ? f.toFixed(0) + '<small>Hz</small>' : f.toFixed(1) + '<small>Hz</small>'; } }), dx = c.choose(['ok', 'dry', 'wet', 'old'].map(k => [k, KIND[k][0]]), k => { cells[cur].ans = k; sync(); if (cells.every(e => e.ans)) c.say('三顆都有診斷了，可以<b>交報告</b>。'); else { const n = cells.findIndex(e => !e.ans); c.say(`電池 ${cells[cur].name} 記下「${KIND[k][0]}」，換電池 ${cells[n].name}。`); } }, null), row = c.row(), send = c.button(row, '交報告', () => finish(), { id: 'eis-send' }); pick.bs.forEach((b, i) => { b.el.id = 'eis-' + 'abc'[i]; }); dx.bs.forEach((b, i) => { b.el.id = 'eis-' + ['ok', 'dry', 'wet', 'old'][i]; b.el.style.cssText = 'padding:4px 2px;font-size:19px'; });
    const hum = c.loop({ type: 'sine', lp: 3000 }); let hv = 0;
    function sync() { const e = cells[cur]; dx.set(e.ans); dx.off(e.got < 34); pick.bs.forEach((b, i) => b.text('電池 ' + cells[i].name + (cells[i].ans ? ' ✓' : ''))); const all = cells.every(q => q.ans); send.off(!all); send.go(all); }
    function finish() {
      if (over) return; over = true; const n = cells.filter(e => e.ans === e.k).length, miss = cells.find(e => e.ans !== e.k); cells.forEach((e, i) => { c.after(.25 + i * .45, () => { c.snd[e.ans === e.k ? 'good' : 'bad'](); c.tween(.4, p => { e.lid.position.y = .065 - .1 * c.ease(p); e.lid.position.z = .0455 + .05 * Math.sin(p * 3.14); e.lid.rotation.x = p * .5; }, () => { e.lid.visible = false; }); c.label((e.ans === e.k ? '○ ' : '× ') + KIND[e.k][0], .034, e.x, 1.402, .45, { bg: e.ans === e.k ? '#1c8a49' : '#cf2a1d', c: '#ffffff' }); }); });
      c.end({ stars: n, title: n === 3 ? '三顆都診斷對了' : n ? `答對 ${n} 顆` : '這次都沒猜中', fact: miss ? `電池 ${miss.name} 其實是「${KIND[miss.k][0]}」。${KIND[miss.k][4]}` : cells.map(e => `${e.name} ${KIND[e.k][0]}`).join('、') + '。', why: '交流阻抗不用拆電池就能找出原因。離子通過膜很快，高頻就看得到；觸媒反應慢一點，在中頻；氣體傳輸最慢，要到低頻才出現。' });
    }
    cells.forEach((e, i) => c.tap(e.g, () => pick.bs[i].el.click())); hook(); sync(); c.mirror(ch, .4, .3, 0, 1.53, .3152);
    return {
      wait: 2.4, cells,
      start() { c.say('先量電池 A。把<b>頻率</b>往右拉。'); },
      tick(dt) { const e = cells[cur]; hv = Math.max(0, hv - dt * 3); e.acc = Math.min(1.99, (e.acc || 0) + dt * 34); while (moved && e.got < fq.v && e.acc >= 1) { e.acc--; e.got++; const [a, b] = Zf(e.k, F(e.got), e.q); e.pts.push([a + c.rnd(-.035, .035), b + c.rnd(-.035, .035)]); hv = 1; if (e.got === 34) sync(); if (e.got === N) c.say('量完了。跟灰色的健康曲線比，選一個診斷。'); } },
      draw() {
        cells.forEach((e, i) => { const on = i === cur && !over, f = F(fq.v), sp = c.clamp(Math.log10(f) + 1.5, .6, 5) * 2.2; e.ring.material.opacity = on ? .3 + .25 * Math.sin(c.time * sp * 2) : 0; e.ring.visible = on; }); hum.set(110 * Math.pow(2, (N - fq.v) / 12), hv * .07);
        const e = cells[cur], ref = Array.from({ length: N + 1 }, (_, i) => Zf('ok', F(i))); const wd = Math.max(200, (ch.cv.clientWidth || 340) - 40), y1 = Math.max(4.6, 14 * (ch.h - 32) / wd); ch.begin({ x0: 0, x1: y1 * wd / (ch.h - 32), y0: 0, y1, L: 30, T: 10, B: 22 }); ch.axes({ xt: Array.from({ length: Math.floor((ch.x1 - 2.6) / 2) + 1 }, (_, i) => [i * 2, String(i * 2)]), yt: [[0, '0'], [2, '2'], [4, '4']].filter(q => q[0] < ch.y1), yl: '−虛部 mΩ' }).line(ref, col.dark ? '#8b8f96' : '#a7a294', 3, [5, 6]); ch.text('實部 mΩ', ch.w - ch.R, ch.h - 11, { al: 'right' }); ch.text('健康的樣子', ch.X(3.2), ch.Y(2.35), { size: 12 });
        ch.line(e.pts, col.red, 2.5); const [zx, zy] = Zf(e.k, F(Math.max(0, e.got)), e.q); if (e.pts.length) ch.dot(zx, zy, 6); ch.text('電池 ' + e.name, ch.w - ch.R, 15, { al: 'right', size: 15, c: col.red, w: 600 });
      },
    };
  },
};
