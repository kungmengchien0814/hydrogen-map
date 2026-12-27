// 熱蒸鍍機：抽真空、加熱鎢舟把鋁蒸發、開擋板鍍到 100 奈米就關。
const hot = [[400, 0x201a18], [600, 0x4a0f05], [800, 0xb02a08], [1000, 0xff6a1c], [1200, 0xffb54a], [1400, 0xfff1cf]];
export default {
  how: ['按「抽真空」，等真空度降到 10⁻⁵ 以下。', '慢慢加大電流把鋁熔化蒸發，速率維持在 10 Å/s 左右最好控制。', '開擋板開始鍍膜，膜厚到 1000 Å（100 奈米）就關上。'],
  note: '蒸發速率隨溫度的變化是簡化模型；膜厚累積比實際快 6 倍。真空度的單位看板沒有標。',
  view: { box: [-1.1, .9, -.24, -.62, 1.43, .24], az: 14, el: 7 },
  setup(c) {
    const { T, col } = c, CX = -.86, bell = c.std({ color: '#dfe8ec', transparent: true, opacity: .2, roughness: .08, depthWrite: false }); c.part.bell.traverse(m => { if (m.isMesh) { m.material = bell; m.castShadow = false; m.renderOrder = 4; } }); c.part.port.visible = false;
    // 腔體裡的東西
    const ch = c.group(CX, 0, 0), dark = c.std({ color: '#50565b', metalness: .7, roughness: .35 }), boatM = c.glow('#3a3330'), alM = c.std({ color: '#dfe5e8', metalness: .9, roughness: .2 }), halo = c.glow('#ff8a2a', { transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    [-.075, .075].forEach(x => c.mesh(new T.CylinderGeometry(.011, .011, .1, 14), dark, x, .965, 0, ch)); const halves = [-1, 1].map(q => { const g = c.group(q * .075, 1.017, 0, ch); c.mesh(new T.BoxGeometry(.085, .008, .045), boatM, -q * .0325, 0, 0, g); [-.022, .022].forEach(z => c.mesh(new T.BoxGeometry(.055, .018, .005), boatM, -q * .0475, .01, z, g)); return g; }); // 鎢舟分左右兩半，燒斷時會垂下來
    const al = c.mesh(new T.SphereGeometry(.016, 16, 10), alM, 0, 1.03, 0, ch); al.scale.set(1.8, .7, 1); const glow = c.mesh(new T.SphereGeometry(.06, 16, 12), halo, 0, 1.03, 0, ch); glow.scale.set(1.5, .8, 1);
    const sh = c.group(.12, 1.105, 0, ch); c.mesh(new T.CylinderGeometry(.007, .007, .2, 10), dark, 0, -.1, 0, sh); c.mesh(new T.CylinderGeometry(.07, .07, .006, 30), c.std({ color: '#aab2b8', metalness: .75, roughness: .3 }), -.12, 0, 0, sh); c.mesh(new T.BoxGeometry(.07, .006, .016), dark, -.035, 0, 0, sh);
    const sub = c.group(0, 1.29, 0, ch); sub.rotation.x = -.72; const film = c.std({ color: '#2f5d74', metalness: .1, roughness: .55 }); c.mesh(new T.CylinderGeometry(.115, .115, .012, 40), dark, 0, .008, 0, sub); const wafer = c.mesh(new T.CylinderGeometry(.1, .1, .008, 40), film, 0, -.002, 0, sub); const notch = c.mesh(new T.BoxGeometry(.02, .01, .02), dark, .1, -.002, 0, sub); c.mesh(new T.CylinderGeometry(.008, .008, .1, 10), dark, 0, 1.36, 0, ch); c.mesh(new T.CylinderGeometry(.02, .02, .03, 16), c.std({ color: '#d9ad45', metalness: .8, roughness: .3 }), -.16, 1.25, .02, ch);
    // 鍍好的鋁像鏡子：一層不會跟著轉的反光
    const sheen = c.canvas(256, 256), sg = sheen.x.createLinearGradient(20, 0, 236, 256); [[0, 0], [.26, .1], [.34, .95], [.45, .9], [.5, .12], [.6, .08], [.64, .7], [.69, .1], [1, 0]].forEach(([q, v]) => sg.addColorStop(q, `rgba(255,255,255,${v})`)); sheen.x.fillStyle = sg; sheen.x.fillRect(0, 0, 256, 256); sheen.t.needsUpdate = true; const shineM = c.glow('#ffffff', { map: sheen.t, transparent: true, opacity: 0, depthWrite: false }), shine = c.mesh(new T.CircleGeometry(.099, 40).rotateX(Math.PI / 2), shineM, 0, -.0068, 0, sub); shine.renderOrder = 3; shine.receiveShadow = false;
    const vap = c.dots(90, .014, '#ffe2b0', { add: true, to: ch }); let vi = 0;
    // 面板
    const r = c.read([['vac', '真空度', ''], ['temp', '鎢舟溫度', '°C'], ['rate', '速率', 'Å/s', 1], ['d', '膜厚', 'Å']]), ch2 = c.chart(c.chartH(94), '膜厚隨時間變化'), row = c.row(); let pumping = false, open = false, t = 0;
    const pump = c.button(row, '抽真空', () => { pumping = true; pump.off(true); pump.go(false); c.say('幫浦啟動，等真空度降到 <b>10⁻⁵</b>。'); hiss.set(500, .05); }, { go: true, id: 'ev-pump' }), shut = c.button(row, '開擋板', () => { open = !open; shut.text(open ? '關擋板' : '開擋板'); shut.go(open); c.snd.noise(.12, { f: 900, v: .2 }); if (!open && d > 60) finish(); else if (open) c.say('開始鍍了。盯著膜厚，快到 <b>1000 Å</b> 就準備關。'); }, { id: 'ev-shutter' });
    const amp = c.slider({ label: '加熱電流', min: 0, max: 100, step: 1, unit: '%', id: 'ev-amp' }), hiss = c.loop({ noise: true, q: .5 });
    let lp = 2.9, Tm = 25, d = 0, rough = 0, ox = 0, burn = 0, burnt = false, said = {}, over = false; const log = [[0, 0]], once = (k, s) => { if (!said[k]) { said[k] = 1; c.say(s); } }, rateOf = C => C < 700 ? 0 : 10 * Math.exp(36000 * (1 / 1393 - 1 / (C + 273))), sup = n => [...String(Math.round(n))].map(q => q === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[q]).join('');
    function finish() {
      over = true; const e = Math.abs(d - 1000), dull = ox > .8, spit = rough > .8, st = dull || spit ? (e < 150 ? 1 : 0) : e <= 25 ? 3 : e <= 70 ? 2 : e <= 160 ? 1 : 0; c.look({ box: [-1.0, 1.1, -.1, -.72, 1.37, .16], az: 8, el: 4 }, 1200); c.tween(1.3, p => { const e = c.ease(p); sub.rotation.x = c.lerp(-.72, -1.32, e); sub.position.set(0, c.lerp(1.29, 1.235, e), c.lerp(0, .07, e)); });
      c.end({ stars: st, title: st === 3 ? '剛剛好 100 奈米' : dull ? '膜氧化了' : spit ? '膜太粗糙' : d < 1000 ? (st ? '薄了一點' : '膜太薄') : st ? '厚了一點' : '膜太厚', fact: `膜厚 ${(d / 10).toFixed(1)} 奈米，差 ${(Math.abs(d - 1000) / 10).toFixed(1)} 奈米。${st < 3 && !dull && !spit ? '三顆星要在 2.5 奈米以內。' : ''}`, why: dull ? '真空不夠時，腔體裡還有氧氣和水氣，會跟鋁蒸氣反應，鍍出來的膜霧霧的、電阻也高。' : spit ? '蒸發太快時，熔融的鋁會噴濺，在膜上留下顆粒。' : '膜厚是石英晶體量的：鍍上去的鋁讓晶體變重，振動頻率就下降。擋板先關著，等速率穩定再開，厚度才準。' });
    }
    return {
      wait: 1.5,
      start() { shut.off(true); c.say('先按 <b>抽真空</b>。'); },
      tick(dt) {
        if (over) return; t += dt; if (pumping) lp = Math.max(-6.2, lp - dt * (lp > -2 ? 1.7 : .85)); hiss.set(lp > -2 ? 420 : 900, pumping && lp > -6 ? .035 : .012 * pumping);
        const goal = 25 + 1400 * Math.pow(amp.v / 100, 1.2); Tm += (goal - Tm) * (1 - Math.exp(-dt / 2)); const rate = rateOf(Tm); if (lp > -5 && Tm > 660) ox += dt * (lp > -3 ? 1.4 : .5); if (open) { d += rate * 6 * dt; if (rate > 38) rough += dt * rate / 40; }
        shut.off(rate < .5 && !open); if (Tm > 1330) { burn += dt; once('hot', '<b>太燙了！</b>鎢舟快燒斷，電流調小。'); } else burn = Math.max(0, burn - dt);
        if (burn > 2.6) { over = burnt = true; al.visible = false; c.tween(.5, p => halves.forEach((h, i) => { h.rotation.z = (i ? .55 : -.55) * c.ease(p); })); c.snd.noise(.5, { f: 1800, v: .4, to: 300 }); return c.end({ title: '鎢舟燒斷了', fact: `溫度衝到 ${Tm.toFixed(0)} °C。`, why: '鎢舟靠電流發熱，電流太大會過熱，熔融的鋁也會侵蝕鎢。所以電流要慢慢加，看到速率出來就停。' }); }
        if (d > 1700) { open = false; return finish(); }
        if (lp <= -5) once('vac', '真空夠了。<b>慢慢加大電流</b>，看溫度和速率。'); else if (amp.v > 40 && Tm > 500) once('early', '真空還不夠就加熱，<b>鋁會氧化</b>。先把電流調小。'); if (Tm > 660) once('melt', '660 °C，<b>鋁熔化了</b>。再高一點才會開始蒸發。'); if (rate > 6 && !open) once('go', '速率出來了，可以<b>開擋板</b>。'); if (open && d > 780) once('near', '快到了，準備<b>關擋板</b>！'); if (open && d > 700 && Math.floor(d / 60) !== Math.floor((d - rate * 6 * dt) / 60)) c.snd.tone(700 + d * .4, .05, { type: 'square', v: .05 });
        log.push([t, d]);
      },
      draw(dt) {
        const rate = rateOf(Tm); let i = 0; while (i < hot.length - 2 && Tm > hot[i + 1][0]) i++; boatM.color.setHex(hot[i][1]).lerp(new T.Color(hot[i + 1][1]), c.clamp((Tm - hot[i][0]) / (hot[i + 1][0] - hot[i][0]))); if (burnt) Tm = c.lerp(Tm, 25, 1 - Math.exp(-dt * 1.6)); halo.opacity = c.clamp((Tm - 650) / 800) * .5; if (Tm > 660) { al.scale.set(2.4, .4, 1.15); alM.color.copy(boatM.color).lerp(new T.Color('#fff'), .35); }
        sh.rotation.y = c.lerp(sh.rotation.y, open ? -1.9 : 0, 1 - Math.exp(-dt * 11)); sub.children[0].rotation.y += dt * 1.6; wafer.rotation.y += dt * 1.6; notch.position.set(.1 * Math.cos(-wafer.rotation.y), -.002, .1 * Math.sin(-wafer.rotation.y)); const k = c.clamp(d / 1000); film.color.set('#2f5d74').lerp(new T.Color(ox > .8 ? '#b9b7ac' : '#f3f6f8'), k); film.metalness = ox > .8 ? .15 : .1 + .85 * k; shineM.opacity = ox > .8 ? 0 : .8 * k * k * c.clamp(1 - rough * .6); film.roughness = ox > .8 ? .8 : .55 - .45 * k + Math.min(.4, rough * .2);
        const n = Math.min(3, rate / 5); for (let q = 0; q < 3; q++) if (Math.random() < n / 3) { const p = vap.p[vi++ % 90], a = Math.random() * 6.3, s = Math.random() * .24; Object.assign(p, { x: (Math.random() - .5) * .05, y: 1.035, z: (Math.random() - .5) * .02, vx: Math.cos(a) * s * .5, vz: Math.sin(a) * s * .5, vy: .34, a: .85, t: 0 }); }
        vap.p.forEach(p => { if (p.a <= 0) return; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if ((!open && p.y > 1.095 && Math.hypot(p.x, p.z) < .075) || p.y > 1.28 || Math.hypot(p.x, p.z) > .22) p.a = 0; }); vap.up();
        r.vac(lp > 2.5 ? '大氣' : '10' + sup(Math.ceil(lp - .02)), lp > -5 && Tm > 660); r.temp(Tm, Tm > 1330); r.rate(rate, rate > 38); r.d(d, d > 1030);
        const X = Math.max(30, t); ch2.begin({ x0: 0, x1: X, y0: 0, y1: Math.max(1300, d * 1.1), L: 42 }); ch2.band(975, 1025, col.go).axes({ yt: [[0, '0'], [500, '500'], [1000, '1000']], xl: '秒', yl: '膜厚 Å' }).line(log.length > 400 ? log.filter((_, i) => i % Math.ceil(log.length / 400) === 0) : log, col.red, 3).dot(t, d);
      },
    };
  },
};
