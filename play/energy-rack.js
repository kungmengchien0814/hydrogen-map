// 儲能量測：定電流充電、定電壓收尾、放電到截止電壓，放出來的電量就是容量。
const OCV = [[0, 2.95], [.02, 3.18], [.05, 3.36], [.1, 3.47], [.2, 3.57], [.3, 3.63], [.4, 3.69], [.5, 3.76], [.6, 3.84], [.7, 3.93], [.8, 4.02], [.9, 4.1], [1, 4.2], [1.1, 4.36], [1.25, 4.7]], ocv = s => { if (s <= 0) return 2.95 + s * 12; let i = 1; while (i < OCV.length - 1 && s > OCV[i][0]) i++; const [a, b] = OCV[i - 1], [d, e] = OCV[i]; return b + (e - b) * (s - a) / (d - a); };
export default {
  how: ['按「開始充電」，電壓到 4.20 V 時切成「定電壓」。', '電流會慢慢變小，掉到 0.14 A 就停。', '接著放電，電壓掉到 3.00 V 時停。放出來的安時數就是容量。'],
  note: '以標稱 2.8 Ah 的三元鋰電池為例，曲線是簡化的，充放電加快好幾百倍。',
  view: { box: [-.31, 1.13, -.04, .31, 1.63, .42], az: -12, el: 12 },
  setup(c) {
    const { T, col } = c, Q = c.rnd(2.35, 3.05), R = .04, IC = 2.8, ID = 1.4, CUT = .14;
    // 螢幕前面的電池：看得到裡面充了多少
    const pack = c.group(.0, 1.2, .27), glass = c.std({ color: '#ffffff', transparent: true, opacity: .24, roughness: .08, depthWrite: false }), metal = c.std({ color: '#c9cdd0', metalness: .8, roughness: .3 }), fillM = c.std({ color: '#4fc26b', roughness: .4, emissive: '#1d7a38', emissiveIntensity: .35 }); const fill = c.mesh(new T.CylinderGeometry(.046, .046, 1, 32).rotateZ(Math.PI / 2).translate(.5, 0, 0), fillM, -.14, 0, 0, pack); const shell = c.mesh(new T.CylinderGeometry(.052, .052, .29, 40, 8, true).rotateZ(Math.PI / 2), glass, 0, 0, 0, pack); shell.renderOrder = 4; [-.15, .15].forEach(x => c.mesh(new T.CylinderGeometry(.053, .053, .014, 36).rotateZ(Math.PI / 2), metal, x, 0, 0, pack)); c.mesh(new T.CylinderGeometry(.02, .02, .016, 24).rotateZ(Math.PI / 2), metal, .165, 0, 0, pack); c.label('+', .06, .115, .004, .054, { c: '#18140a', to: pack, pad: 4 }); c.kit(k => { [-.1, .1].forEach(x => k.box(.03, .02, .12, x, 1.139, .27, '#1c1d20')); k.tube([[.18, 1.2, .27], [.25, 1.21, .27], [.27, 1.16, .2], [.24, 1.14, .1]], .007, '#b3281e'); k.tube([[-.16, 1.2, .27], [-.24, 1.21, .27], [-.27, 1.16, .2], [-.24, 1.14, .1]], .007, '#232427'); }); const smoke = c.dots(50, .09, '#8d8d8a'); let si = 0;
    // 面板
    const r = c.read([['v', '電壓', 'V', 2], ['i', '電流', 'A', 2], ['q', '充進', 'Ah', 2], ['d', '放出', 'Ah', 2]]), ch = c.chart(c.chartH(170, 270), '電池電壓隨時間變化'), row = c.row(), LB = ['開始充電', '切成定電壓', '停止充電', '開始放電', '停止放電'], btn = c.button(row, LB[0], () => press(), { go: true, id: 'er-go' }); let st = 0, s = .03, V = ocv(.03), I = 0, vs = 4.2, qi = 0, qo = 0, t = 0, over = false, top = 0, bp = 0, blow = 0, tr = 0, full = 0; const log = [], hum = c.loop({ type: 'sine', lp: 900 });
    { let x = 1, i = 9; while (i > CUT) { i = (4.2 - ocv(x)) / R; x += 1e-4 * (i > CUT ? 1 : 0); } x = .8; i = 9; while ((i = Math.min(IC, (4.2 - ocv(x)) / R)) > CUT) x += i * .001 / Q; let o = 0; while (ocv(x) - ID * R > 3) { x -= ID * .001 / Q; o += ID * .001; } full = o; } // 標準流程會量到的容量
    c.mirror(ch, .54, .32, 0, 1.46, .0135);
    function press() { st++; if (st === 1) { I = IC; c.say('定電流充電中。電壓快到 <b>4.20 V</b> 就切換。'); } else if (st === 2) { vs = V; c.say(Math.abs(V - 4.2) <= .025 ? '切得很準！電流開始變小，掉到 <b>0.14 A</b> 就停。' : V < 4.2 ? `在 ${V.toFixed(2)} V 就切了，會充不飽。電流掉到 0.14 A 再停。` : `超過 4.20 V 了，傷電池。電流掉到 0.14 A 就停。`); } else if (st === 3) { I = 0; tr = 0; btn.off(true); c.say('休息一下，電壓會自己掉一點。'); c.after(1.1, () => { btn.off(false); c.say('現在<b>開始放電</b>，把電量量出來。'); }); } else if (st === 4) { c.say('放電中。電壓掉到 <b>3.00 V</b> 就停，最後會掉很快。'); } else if (st === 5) return finish(); btn.text(LB[st]); }
    function finish(why) {
      if (over) return; over = true; I = 0; btn.off(true); if (why === 'blow') return c.end({ title: '電池過充，冒煙了', fact: `電壓衝到 ${top.toFixed(2)} V。`, why: '鋰電池充過頭，負極會長出金屬鋰，電解液也會分解發熱，嚴重時會起火。所以充電器都有定電壓階段和過充保護。' }); if (why === 'dead') return c.end({ title: '放到過頭了', fact: '電壓掉到 2.5 V 以下。', why: '過度放電會讓負極的銅箔溶解，下次充電可能內部短路，這顆電池就不能再用了。' });
      const e = Math.abs(qo / full - 1) * 100, hurt = top > 4.27 || V < 2.86, n = Math.max(0, (e <= 2 ? 3 : e <= 5 ? 2 : e <= 12 ? 1 : 0) - (hurt ? 1 : 0)); c.end({ stars: n, title: n === 3 ? '容量量得很準' : n ? '量到了，有點誤差' : '誤差太大', fact: `量到 ${qo.toFixed(2)} Ah，照標準流程是 ${full.toFixed(2)} Ah，差 ${e.toFixed(1)}%。${hurt ? (top > 4.27 ? '充電時電壓過高，扣一顆星。' : '放電放過頭，扣一顆星。') : ''}`, why: '容量不能直接看電壓，要真的充飽再放光，把電流乘上時間加起來。每次的電流、截止電壓和溫度都要一樣，量出來的數字才能比較。' });
    }
    return {
      wait: 1.5,
      start() { c.say('按<b>開始充電</b>。'); },
      tick(dt) {
        if (over) return; let h = 0; // h：這一格代表幾小時
        if (st === 1) { h = dt * (V > 4.08 ? .052 : .115); I = IC; s += I * h / Q; V = ocv(s) + I * R; qi += I * h; } else if (st === 2) { h = dt * .07; I = Math.min(IC, Math.max(0, (vs - ocv(s)) / R)); s += I * h / Q; V = vs; qi += I * h; } else if (st === 3) { V = c.lerp(V, ocv(s), 1 - Math.exp(-dt * 3)); I = 0; } else if (st === 4) { h = dt * (V < 3.3 ? .085 : .2); I = ID; s -= I * h / Q; V = ocv(s) - I * R; qo += I * h; }
        top = Math.max(top, V); if (st) { t += dt * (st === 3 ? .4 : 1); log.push([t, V]); } if (V > 4.45) { blow = 1; c.shake(.05); c.snd.noise(.7, { f: 900, v: .5, to: 200 }); return finish('blow'); } if (st === 4 && V < 2.5) return finish('dead');
        const d = st === 1 ? 4.2 - V : st === 4 ? V - 3 : 9; if (d < .16 && d > -.05) { bp -= dt; if (bp <= 0) { bp = .09 + Math.max(0, d) * 1.6; c.snd.tone(880, .05, { type: 'square', v: .06 }); } } if (st === 1 && V > 4.22) c.say('<b>超過 4.20 V 了！</b>快切成定電壓。'); if (st === 2 && I <= CUT + .015) { c.say(I < .06 ? '早就充飽了，快停。' : '<b>就是現在</b>，停止充電。'); } if (st === 4 && V < 2.97) c.say('<b>低於 3.00 V 了！</b>快停。');
      },
      draw(dt) {
        const f = c.clamp(s, .004, 1.08); fill.scale.x = .28 * Math.min(1, f); const over1 = c.clamp((V - 4.2) / .2); fillM.color.set(s < .12 ? '#e0722a' : '#4fc26b').lerp(new T.Color('#e2321f'), over1); fillM.emissive.set(s < .12 ? '#7a3208' : '#1d7a38').lerp(new T.Color('#a01208'), over1); const b = 1 + over1 * .16 + (blow ? .25 : 0); shell.scale.set(1, b, b); if (blow) for (let q = 0; q < 2; q++) Object.assign(smoke.p[si++ % 50], { x: c.rnd(-.1, .1), y: 1.24, z: .27, vx: c.rnd(-.06, .06), vy: .28, a: .8, t: 0 }); smoke.p.forEach(p => { if (p.a > 0) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a = Math.max(0, .8 - p.t * .55); } }); smoke.up(); hum.set(180 + V * 40, I > .02 ? .012 + I * .006 : 0);
        r.v(V, V > 4.225 || (st === 4 && V < 2.97)); r.i(I, st === 2 && I < .1); r.q(qi); r.d(qo); const X = Math.max(26, t * 1.06); ch.begin({ x0: 0, x1: X, y0: 2.6, y1: 4.5, L: 36 }); const x = ch.x; x.globalAlpha = .16; ch.band(4.225, 4.5, col.red).band(2.6, 2.97, col.red); x.globalAlpha = 1; ch.axes({ yt: [[3, '3.00'], [3.6, '3.60'], [4.2, '4.20']], yl: '電壓 V', xl: '時間' }); [[0, 4.2], [0, 3]].forEach(([, v]) => { x.strokeStyle = col.go; x.lineWidth = 3; x.beginPath(); x.moveTo(ch.L, ch.Y(v)); x.lineTo(ch.w - ch.R, ch.Y(v)); x.stroke(); }); ch.line(log.length > 500 ? log.filter((_, i) => i % Math.ceil(log.length / 500) === 0 || i === log.length - 1) : log, col.ink, 3); if (st) ch.dot(t, V, 6);
      },
    };
  },
};
