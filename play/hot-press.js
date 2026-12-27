// 熱壓機：溫度、壓力和時間都對，膜和兩片電極才會接成一片 MEA。
const T1 = 120, T2 = 140, P1 = 5, P2 = 10; // 綠框：120–140 °C、5–10 MPa
export default {
  how: ['溫度調到 130 °C 左右，再按住「加壓」。', '壓力會慢慢往下掉，要不時補壓。讓紅點留在綠框裡，接合度就會上升。', '接合度到 100% 就洩壓取件。太燙、太大力、壓太久，膜都會受傷。'],
  note: '綠框參考公開專利與論文常見的條件（約 130 °C、5–10 MPa、3 分鐘），時間壓縮成十幾秒。',
  view: { box: [-.5, .86, -.24, .12, 1.42, .26], az: 15, el: 13 },
  setup(c) {
    const { T, col } = c, GAP = .129, X = -.19, ram = c.part.ram, rod = c.part.rod; c.part.work.visible = false;
    // 熱板發熱的顏色
    const heat = c.glow('#ef4a12', { transparent: true, opacity: 0, depthWrite: false }), pl = (y, to) => c.mesh(new T.BoxGeometry(.47, .09, .41), heat, to ? 0 : X, y, to ? 0 : -.02, to); pl(1.385); pl(.318, ram);
    // 樣品：鋼板上放著電極、膜、電極
    const steel = c.std({ color: '#c3c8cc', metalness: .8, roughness: .3 }), work = c.group(0, .36, .02, ram); c.mesh(new T.BoxGeometry(.24, .012, .24), steel, 0, .006, 0, work); const top = c.mesh(new T.BoxGeometry(.24, .008, .24), steel, 0, .022, 0, work); c.mesh(new T.BoxGeometry(.15, .006, .15), c.std({ color: '#1c1d20' }), 0, .015, 0, work);
    const mea = c.group(X, 1.2, .1); mea.visible = false; const memM = c.std({ color: '#f1d9a0', transparent: true, opacity: .82, roughness: .25, side: T.DoubleSide }), gdl = c.std({ color: '#26282c', roughness: .85, side: T.DoubleSide }), bot = c.mesh(new T.BoxGeometry(.15, .005, .15), gdl, 0, -.005, 0, mea); c.mesh(new T.BoxGeometry(.21, .003, .21), memM, 0, 0, 0, mea); const hinge = c.group(-.075, .004, 0, mea); c.mesh(new T.BoxGeometry(.15, .005, .15), gdl, .075, 0, 0, hinge); const h2 = c.group(.075, -.006, 0, mea); mea.remove(bot); h2.add(bot); bot.position.set(-.075, 0, 0);
    const burnM = c.std({ color: '#5b2c12', roughness: .9, side: T.DoubleSide }), burns = [[.082, .08, .022], [-.086, .06, .017], [.06, -.087, .017], [-.09, -.085, .014]].map(([x, z, r]) => { const m = c.mesh(new T.CircleGeometry(r, 18).rotateX(-Math.PI / 2), burnM, x, .0025, z, mea); m.visible = false; return m; });
    // 面板
    const r = c.read([['t', '溫度', '°C'], ['p', '壓力', 'MPa', 1], ['b', '接合度', '%'], ['d', '損傷', '%']]), ch = c.chart(c.chartH(150, 240), '溫度和壓力的操作範圍，紅點要留在綠框裡'), set = c.slider({ label: '設定溫度', min: 25, max: 200, step: 1, value: 25, unit: '°C', id: 'hp-temp' }), row = c.row();
    const pump = c.button(row, '按住加壓', v => { if (v) c.snd.click(); }, { hold: true, go: true, id: 'hp-pump' }), rel = c.button(row, '洩壓取件', () => finish(), { id: 'hp-out' }), hum = c.loop({ type: 'square', lp: 260 });
    let Tm = 25, P = 0, lift = 0, bond = 0, dmg = 0, over = false, t = 0, down = false, said = {}, hit = false; const trail = [], once = (k, s) => { if (!said[k]) { said[k] = 1; c.say(s); } };
    function finish() {
      if (over) return; over = true; down = true; const b = Math.min(100, bond), d = Math.min(100, dmg), st = b >= 97 && d <= 6 ? 3 : b >= 85 && d <= 22 ? 2 : b >= 65 && d <= 45 ? 1 : 0, hurt = d > 22 && d > 100 - b, weak = b < 85 && !hurt;
      c.after(.9, () => { work.visible = false; mea.visible = true; burns.forEach((m, i) => { m.visible = d > 8 + i * 12; }); memM.color.set('#f1d9a0').lerp(new T.Color('#8a4a1c'), c.clamp(d / 80)); c.look({ box: [-.4, .98, .18, .02, 1.34, .5], az: 10, el: 16 }, 900); c.tween(1, p => { const e = c.ease(p); mea.position.set(X, c.lerp(1.2, 1.15, e), c.lerp(.1, .36, e)); mea.rotation.x = e * .72; mea.scale.setScalar(1 + e * .35); hinge.rotation.z = c.clamp((97 - b) / 60) * .85 * c.clamp(p * 2 - 1); h2.rotation.z = c.clamp((90 - b) / 70) * .5 * c.clamp(p * 2 - 1); }); });
      c.end({ stars: st, title: st === 3 ? '一片完美的 MEA' : weak ? '電極沒接牢' : hurt ? '膜受傷了' : '壓好了，還可以更好', fact: `接合度 ${b.toFixed(0)}%，損傷 ${d.toFixed(0)}%。${st < 3 ? '三顆星要接合度 97% 以上、損傷 6% 以下。' : ''}`, why: weak ? '溫度或壓力不夠，膜表面的離子聚合物沒有軟化黏住電極，介面電阻就會很高，電極也容易剝落。' : hurt ? '太燙會讓膜脫水、變質，壓力太大會把電極的孔隙壓扁，氣體就進不去。' : '離子聚合物在 130 °C 左右會軟化，加壓幾分鐘就能把觸媒層和膜黏在一起，又不會壓扁電極的孔隙。' });
    }
    return {
      wait: 2.4,
      start() { rel.off(true); c.say('先把<b>溫度</b>調到 130 °C 左右。'); },
      tick(dt) {
        if (over) return; t += dt; Tm += (set.v - Tm) * (1 - Math.exp(-dt / 2.4));
        if (pump.held) { if (lift < GAP) lift = Math.min(GAP, lift + dt * .12); else P = Math.min(18, P + dt * 4.6); } if (lift >= GAP && !hit) { hit = true; c.snd.noise(.12, { f: 300, v: .3 }); } P = Math.max(0, P - dt * (.18 + P * .055)); hum.set(70 + P * 5, pump.held ? .07 : 0);
        const fT = Math.exp(-Math.pow(Math.max(0, T1 - Tm) / 13, 2)), fP = c.clamp(P / P1), inside = Tm >= T1 && Tm <= T2 && P >= P1 && P <= P2; if (P > .3) bond = Math.min(100, bond + dt * 100 / 13 * fT * fP * fP);
        const hot = Math.max(0, Tm - 148) * .34 * (P > .5 ? 1 : .15), hard = Math.max(0, P - 12) * 5, long = bond >= 100 ? 2.4 : 0; dmg += dt * (hot + hard + long); rel.off(P < .3 && bond < 1);
        if (Tm > 112 && Tm < 150 && P < .5) once('press', '溫度夠了，<b>按住加壓</b>。'); if (pump.held && Tm < 95 && lift >= GAP) once('cold', '還太冷，膜不會軟化，先等溫度上來。'); if (inside) once('in', '在綠框裡了，接合度正在上升。'); if (Tm > 148) once('hot', '<b>太燙</b>，膜開始變質，調低一點。'); if (P > 12) once('hard', '<b>壓太大力</b>，電極會被壓扁，先放開。'); if (P < P1 && bond > 12 && bond < 90 && !pump.held) once('leak', '壓力掉下來了，<b>補壓</b>。'); if (bond >= 100 && !said.done) { once('done', '接合完成，<b>洩壓取件</b>！'); c.snd.good(); rel.go(true); pump.go(false); }
        if (dmg >= 100) finish(); if (t > 90) finish();
      },
      draw(dt) {
        if (down) { P = Math.max(0, P - dt * 14); if (P <= 0) lift = Math.max(0, lift - dt * .22); } ram.position.y = .825 + lift; rod.scale.y = (.2 + lift) / .2; top.position.y = .022 - .002 * c.clamp(P / 8); heat.opacity = c.clamp((Tm - 50) / 150) * .5; if (lift > 0) c.shade();
        r.t(Tm, Tm > 148); r.p(P, P > 12); r.b(Math.min(100, bond)); r.d(Math.min(100, dmg), dmg > 6);
        if (c.playing && (!trail.length || Math.hypot(Tm - trail[trail.length - 1][0], (P - trail[trail.length - 1][1]) * 8) > 1.5)) { trail.push([Tm, P]); if (trail.length > 160) trail.shift(); }
        ch.begin({ x0: 25, x1: 200, y0: 0, y1: 16, L: 30 }); const x = ch.x, box = (a, b, p, q, f) => { x.fillStyle = f; x.fillRect(ch.X(a), ch.Y(q), ch.X(b) - ch.X(a), ch.Y(p) - ch.Y(q)); }, red = col.dark ? 'rgba(255,110,90,.2)' : 'rgba(207,42,29,.13)'; box(148, 200, 0, 16, red); box(25, 148, 12, 16, red); x.globalAlpha = .85; box(T1, T2, P1, P2, col.go); x.globalAlpha = 1;
        ch.axes({ xt: [[25, '25'], [80, '80'], [130, '130'], [200, '200 °C']], yt: [[0, '0'], [5, '5'], [10, '10'], [15, '15']], yl: '壓力 MPa' }); ch.text('接不牢', ch.X(70), ch.Y(4), { al: 'center', size: 13 }); ch.text('膜會變質', ch.X(174), ch.Y(7.5), { al: 'center', size: 13, c: col.red }); ch.text('電極會壓扁', ch.X(100), ch.Y(13.9), { al: 'center', size: 13, c: col.red }); ch.line(trail, col.ink, 1.5).dot(Tm, Math.min(16, P), 7);
      },
    };
  },
};
