// 電解電池測試台：電流決定產氫速度（法拉第定律），電壓決定用電量。60 秒收 100 mL。
const F1 = 6.96, // 1 安培每分鐘產生的氫氣（mL，0 °C、1 atm）
  volt = (I, C) => { const j = I / 25, K = C + 273; return 1.19 + .045 * Math.log(1 + j / (2e-4 * Math.exp(4000 * (1 / 333 - 1 / K)))) + j * .25 * Math.exp(1600 * (1 / K - 1 / 333)); }; // 25 cm² 單電池
export default {
  how: ['拉大電流，電解槽就開始冒泡。電流越大，氫氣越多。', '電流大、溫度低，電壓就會升高，每公斤氫氣要花更多電。', '60 秒內收到 100 mL 就按「停止通電」，越準越好。'],
  note: '電壓用一片 25 cm² 電解電池的簡化模型估計，產氣量照法拉第定律算。量筒是為了好懂加上去的。',
  view: { box: [.0, .76, .0, .9, 1.34, .5], az: 12, el: 12 },
  setup(c) {
    const { T, col } = c, CAP = 120, H = .42, R = .047, Y = .775, glass = c.std({ color: '#ffffff', transparent: true, opacity: .2, roughness: .05, depthWrite: false }), base = c.std({ color: '#2a2c30' }), bub = c.dots(150, .012, '#ffffff'), S = [[.57, 'H₂', '#2b6fd6', 1], [.74, 'O₂', '#d8452f', .5]].map(([x, name, color, k], i) => {
      const water = c.mesh(new T.CylinderGeometry(R - .004, R - .004, 1, 28).translate(0, .5, 0), c.std({ color: '#6fb6e8', transparent: true, opacity: .62, roughness: .1 }), x, Y + .02, .27); c.mesh(new T.CylinderGeometry(R, R, H + .02, 32, 1, true), glass, x, Y + .02 + (H + .02) / 2, .27).renderOrder = 5; c.mesh(new T.CylinderGeometry(R + .014, R + .02, .02, 28), base, x, Y + .01, .27); c.mesh(new T.CylinderGeometry(R + .003, R + .003, .012, 28), base, x, Y + H + .046, .27);
      for (let m = 20; m <= 100; m += 20) { const b = c.mesh(new T.BoxGeometry(m === 100 ? .05 : .026, m === 100 ? .005 : .003, .002), c.glow(m === 100 ? '#e2321f' : '#33373b'), x, Y + .02 + H * (1 - m / CAP), .27 + R + .001); b.castShadow = false; } c.label(name, .06, x, Y + H + .1, .27, { bg: color, c: '#ffffff' });
      return { x, k, water, v: 0 };
    });
    c.kit(k => { k.tube([[.08, .9, .37], [.0, .98, .44], [.3, .84, .47], [.52, .8, .4], [.57, .8, .33]], .008, '#dfe9ee'); k.tube([[.32, .9, .37], [.42, .94, .45], [.62, .83, .47], [.74, .81, .4], [.74, .8, .33]], .008, '#dfe9ee'); });
    const cellM = c.glow('#7fd0ff', { transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); c.mesh(new T.BoxGeometry(.18, .18, .14), cellM, .2, .85, .32);
    const bar = c.timebar(), r = c.read([['v', '電壓', 'V', 2], ['ml', '氫氣', 'mL', 1], ['e', '每公斤用電', 'kWh', 1]]), ch = c.chart(c.chartH(92), '氫氣體積隨時間變化'), amp = c.slider({ label: '電流', max: 25, step: .1, unit: 'A', digits: 1, id: 'el-amp' }), tmp = c.slider({ label: '電解液溫度', min: 40, max: 80, step: 1, value: 40, unit: '°C', id: 'el-temp' }), row = c.row(); c.button(row, '停止通電', () => stop(), { go: true, id: 'el-stop' });
    const fizz = c.loop({ noise: true, q: 1.1 }); let t = 0, C = 40, wh = 0, over = false, bi = 0, said = {}; const log = [[0, 0]], once = (k, s) => { if (!said[k]) { said[k] = 1; c.say(s); } }, perKg = () => S[0].v > .5 ? wh / (S[0].v / 22414 * 2.016 / 1000) / 1000 : 0; // 22,414 mL = 1 mol = 2.016 g
    function stop() {
      if (over) return; over = true; const v = S[0].v, e = Math.abs(v - 100), k = perKg(), st = e <= 2 && k <= 45.5 ? 3 : e <= 5 && k <= 48 ? 2 : e <= 10 ? 1 : 0;
      c.end({ stars: st, title: st === 3 ? '又準又省電' : v < 90 ? '氫氣還不夠' : v > 110 ? '收過頭了' : k > 45.5 && e <= 2 ? '收得很準，但耗電' : '收到了', fact: `收到 ${v.toFixed(1)} mL 氫氣和 ${S[1].v.toFixed(1)} mL 氧氣，每公斤氫氣用電 ${k.toFixed(1)} 度。${st < 3 ? '三顆星要誤差 2 mL 以內、45.5 度以下。' : ''}`, why: '水分解出來的氫氣體積一定是氧氣的兩倍。產氫量只看電流和時間，用電量還要看電壓：電流越大電壓越高，所以同樣一筒氫氣，慢慢收比較省電。提高溫度可以降低電壓，但膜會老化得比較快。' });
    }
    return {
      start() { c.say('把<b>電流</b>拉起來，看氣泡和右邊兩支量筒。'); },
      tick(dt) {
        if (over) return; t += dt; C += (tmp.v - C) * (1 - Math.exp(-dt / 7)); const V = amp.v > .05 ? volt(amp.v, C) : 0, q = F1 / 60 * amp.v * dt; wh += V * amp.v * dt / 3600; S[0].v += q; S[1].v += q / 2; log.push([t, S[0].v]); bar(t / 60);
        if (amp.v > 1) once('go', `左邊<b>氫氣</b>、右邊<b>氧氣</b>，體積是 2 比 1。`); if (t > 9 && tmp.v < 55) once('warm', '把<b>溫度</b>調高一點，電壓會降下來。'); if (S[0].v > 82) once('near', '快到 100 mL 了，把電流調小比較好停準。'); if (t > 45 && S[0].v < 70) once('slow', '剩 15 秒，電流要再大一點。'); if (S[0].v > 118 || t >= 60) stop();
      },
      draw(dt) {
        const I = over ? 0 : amp.v; S.forEach((s, i) => { const lv = H * (1 - Math.min(s.v, CAP) / CAP) + .002; s.water.scale.y = lv; s.top = Y + .02 + lv; const n = I * s.k * dt * 2.1; for (let q = 0; q < n || Math.random() < n - Math.floor(n) && q < 1; q++) { const p = bub.p[bi++ % 150]; Object.assign(p, { s, x: s.x + (Math.random() - .5) * .06, y: Y + .03, z: .27 + (Math.random() - .5) * .06, a: .95, vy: .16 + Math.random() * .1, t: Math.random() * 6 }); if (q > 6) break; } });
        bub.p.forEach(p => { if (p.a <= 0) return; p.t += dt * 9; p.y += p.vy * dt; p.x += Math.sin(p.t) * .012 * dt; if (p.y > p.s.top) p.a = 0; }); bub.up(); cellM.opacity = I / 25 * (.3 + .06 * Math.sin(c.time * 9)); fizz.set(1500 + I * 60, I > .2 ? .008 + I * .0011 : 0);
        const V = I > .05 ? volt(I, C) : 0; r.v(V, V > 1.8); r.ml(S[0].v, S[0].v > 103); r.e(perKg() || '–', perKg() > 48);
        ch.begin({ x0: 0, x1: 60, y0: 0, y1: 120, L: 34 }).band(98, 102, col.go).axes({ xt: [[0, '0'], [15, '15'], [30, '30'], [45, '45'], [60, '60 秒']], yt: [[0, '0'], [50, '50'], [100, '100']], yl: '氫氣 mL' }).line(log.filter((_, i) => i % 6 === 0 || i === log.length - 1), col.blue, 3).dot(t, S[0].v, 5, col.blue);
      },
    };
  },
};
