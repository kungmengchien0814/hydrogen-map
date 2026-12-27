// 功率分析儀：馬達讓電流落後電壓，用電容把落後的部分補回來。
const PKW = 10, STEPS = [1, 2, 4, 8], ROUND = [6, 5.4, 5, 4.6, 4.3, 4, 3.8, 3.6];
export default {
  how: ['馬達會吃「無效功率」，讓電流跟電壓錯開，功率因數就變低。', '點桌上的電容或下面的按鈕投入（1、2、4、8 kvar），加起來要跟馬達的無效功率一樣大。', '馬達的負載會變 8 次，看到數字變了就趕快重新搭配。'],
  note: '有效功率固定 10 kW，只看基本波。實際的電力系統會用自動切換的電容箱做同樣的事。',
  view: { box: [-.4, .74, -.24, .64, 1.1, .32], az: -6, el: 19 },
  setup(c) {
    const { T, col } = c, on = [0, 0, 0, 0]; let q = 0, qs = 0, cs = 0, i = -1, left = 0, t = 0, sum = 0, over = false, rot = 0, was = 0;
    // 右邊的馬達和四顆電容
    c.kit(k => k.box(.37, .1, .16, .455, .74, -.13, '#8a9096', { c: .008 })); const mot = c.kit(k => { k.box(.24, .014, .13, 0, 0, 0, '#3a3d42'); k.cyl(.07, .2, -.105, .084, 0, '#2f6fae', { axis: 'x', seg: 28 }); for (let a = 0; a < 14; a++) { const g = a / 14 * 6.283; k.box(.17, .008, .005, -.005, .08 + .072 * Math.sin(g), .072 * Math.cos(g), '#275d92', { c: 0 }); } k.cyl(.073, .014, .095, .084, 0, '#d5d9db', { axis: 'x', m: 'metal', seg: 28 }); k.box(.07, .04, .055, -.02, .15, 0, '#d5d9db'); k.cyl(.011, .06, .105, .084, 0, '#d5d9db', { axis: 'x', m: 'metal' }); k.sub('fan', .16, .084, 0, k => { k.cyl(.02, .018, -.009, 0, 0, '#f2bf1d', { axis: 'x' }); [0, 1, 2, 3].forEach(a => k.at(0, 0, 0, 0, k => k.box(.005, .062, .03, 0, .015, 0, '#f2bf1d', { c: .001 }), a * Math.PI / 2)); }); }, .43, .84, -.12);
    const caps = STEPS.map((v, n) => { const h = .06 + n * .022, r = .03 + n * .004, x = [.318, .397, .485, .582][n], g = c.kit(k => { k.cyl(r, h, 0, 0, 0, '#c9cfd3', { m: 'metal', seg: 24 }); k.cyl(r * 1.015, h * .62, 0, h * .14, 0, '#22316f', { seg: 24 }); k.cyl(r * .55, .01, 0, h, 0, '#26272a'); }, x, .74, .275), led = c.glow('#4a4d52'); c.mesh(new T.SphereGeometry(.011, 14, 10), led, 0, h + .018, 0, g); c.label(String(v), .046, 0, h * .45, r * 1.03, { c: '#ffffff', to: g, pad: 4 }); return { g, led, y: .74 }; });
    // 面板
    const bar = c.timebar(), r = c.read([['ql', '馬達', 'kvar', 1], ['qc', '電容', 'kvar'], ['pf', '功率因數', '', 3], ['avg', '平均', '', 3]]), ch = c.chart(c.chartH(150, 250), '電壓和電流波形，紅色是電力倒流的時候'), row = c.row(), B = STEPS.map((v, n) => { const b = c.button(row, v + '<small style="font-size:.6em"> kvar</small>', () => { on[n] ^= 1; b.el.setAttribute('aria-pressed', !!on[n]); c.snd.noise(.06, { f: 1600, v: .25 }); c.snd.tone(on[n] ? 520 : 330, .08); }, { id: 'pa-' + v }); b.el.setAttribute('aria-pressed', false); b.el.setAttribute('aria-label', `電容 ${v} kvar`); return b; });
    caps.forEach((e, n) => c.tap(e.g, () => B[n].el.click())); const hum = c.loop({ type: 'sawtooth', lp: 340 }), QC = () => on.reduce((s, v, n) => s + v * STEPS[n], 0), PF = (a, b) => PKW / Math.hypot(PKW, a - b), next = () => { i++; let n; do n = Math.floor(c.rnd(2, 16)); while (Math.abs(n - q) < 3 || n === QC()); q = n; left = ROUND[i]; c.snd.tone(200, .2, { type: 'square', v: .06, to: 260 }); }; c.mirror(ch, .345, .245, -.175, .928, .287);
    return {
      wait: .9,
      start() { next(); c.say('馬達啟動。<b>電容加起來要等於馬達的 kvar</b>。'); },
      tick(dt) {
        if (over) return; t += dt; left -= dt; const Qc = QC(), k = PF(q, Qc); sum += k * dt; bar(t / ROUND.reduce((a, b) => a + b)); const ok = Qc === q; if (ok && !was) { c.snd.good(); } was = ok;
        if (t > .8) c.say(ok ? '對齊了！電流和電壓同步，功率因數 1。' : Qc < q ? `還差 <b>${q - Qc} kvar</b>，電流落後電壓。` : `多了 <b>${Qc - q} kvar</b>，電流跑到電壓前面。`);
        if (left <= 0) { if (i >= ROUND.length - 1) { over = true; const m = sum / t, st = m >= .955 ? 3 : m >= .925 ? 2 : m >= .88 ? 1 : 0; return c.end({ stars: st, title: st === 3 ? '電流和電壓幾乎沒錯開' : st ? '補得不錯' : '還是錯開太多', fact: `平均功率因數 ${m.toFixed(3)}。${st < 3 ? '三顆星要 0.955 以上。' : ''}`, why: '功率因數 0.7 的時候，做同樣的事要多流四成的電流，電線更熱、損失更大，所以工廠常會裝電容來補償。功率分析儀就是用來把電壓、電流和相位差一次量準。' }); } next(); }
      },
      draw(dt) {
        qs = c.lerp(qs, q, 1 - Math.exp(-dt * 9)); cs = c.lerp(cs, QC(), 1 - Math.exp(-dt * 12)); const d = qs - cs, phi = Math.atan2(d, PKW), I = Math.hypot(PKW, d) / 18; rot += dt * (c.playing ? 9 + q : 0); mot.userData.parts.fan.rotation.x = rot; if (c.playing) c.shade(); mot.position.z = -.12 + (c.playing && !c.calm ? Math.sin(c.time * 60) * .0006 * Math.abs(d) / 5 : 0);
        caps.forEach((e, n) => { e.led.color.set(on[n] ? '#4fe08a' : '#4a4d52'); e.g.position.y = c.lerp(e.g.position.y, e.y + (on[n] ? .022 : 0), 1 - Math.exp(-dt * 14)); }); hum.set(58 + q * 1.5, c.playing ? .03 + Math.abs(d) * .004 : 0);
        const k = PF(q, QC()); r.ql(qs); r.qc(QC()); r.pf(k, k < .93); r.avg(t ? sum / t : 0);
        ch.begin({ x0: 0, x1: 4 * Math.PI, y0: -1.14, y1: 1.14, L: 4, R: 4, T: 26, B: 4 }); const x = ch.x, sh = c.calm ? 0 : c.time * .9, n = 200, u = [], a = []; for (let j = 0; j <= n; j++) { const w = j / n * 4 * Math.PI; u.push([w, Math.sin(w + sh)]); a.push([w, I * Math.sin(w + sh - phi)]); } x.fillStyle = col.red; x.globalAlpha = .26; for (let j = 0, k0 = -1; j <= n; j++) { const neg = j < n && u[j][1] * a[j][1] < -.003; if (neg && k0 < 0) k0 = j; if (!neg && k0 >= 0) { x.fillRect(ch.X(u[k0][0]), ch.T, ch.X(u[j][0]) - ch.X(u[k0][0]), ch.h - ch.T - ch.B); k0 = -1; } } x.globalAlpha = 1; x.strokeStyle = col.line; x.lineWidth = 1; x.beginPath(); x.moveTo(ch.L, ch.Y(0)); x.lineTo(ch.w - ch.R, ch.Y(0)); x.stroke(); ch.line(u, col.blue, 3).line(a, col.orange, 3); [['電壓', col.blue, 4], ['電流', col.orange, 74], ['電力倒流', col.red, 144]].forEach(([w, q, px], i) => { x.globalAlpha = i === 2 ? .4 : 1; x.fillStyle = q; x.fillRect(px, i === 2 ? 7 : 11, 18, i === 2 ? 12 : 4); x.globalAlpha = 1; ch.text(w, px + 23, 13, { c: col.ink, size: 13.5 }); });
      },
    };
  },
};
