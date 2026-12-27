// Hot Disk：同樣的功率加熱，溫度升得越多，代表熱越傳不出去。
const KIND = { eps: ['保麗龍', .035, 1.35], pmma: ['壓克力', .19, .11], glass: ['玻璃', 1.0, .5], steel: ['不鏽鋼', 14.8, 3.9] }, r0 = 3.2, P0 = .02, TM = 10; // 導熱係數 W/mK、熱擴散係數 mm²/s；探頭半徑 mm、功率 W、時間 s
const rise = (k, t) => { const [, K, a] = KIND[k], u = Math.sqrt(a * t) / r0; return P0 / (Math.pow(Math.PI, 1.5) * r0 / 1000 * K) * .752 * (1 - Math.exp(-u / .752)); };
export default {
  how: ['四塊樣品都塗成黑色，看不出材質。點一塊，再按「量測」。', '探頭會加熱並記錄溫度。熱傳得快的材料，溫度幾乎不會上升。', '幫四塊樣品選好材料就交卷。'],
  note: '升溫用 Hot Disk 的公式簡化計算，四塊都用 20 mW 加熱 10 秒。縱軸每一格差 10 倍。',
  view: { box: [-.75, .74, .02, -.12, 1.05, .38], az: 8, el: 27 },
  setup(c) {
    const { T, col } = c, ks = c.shuffle(Object.keys(KIND)), S = ks.map((k, i) => ({ k, name: 'ABCD'[i], pts: [], done: false, ans: null, home: new T.Vector3([-.405, -.262][i % 2], .757, [.155, .29][i >> 1]) })), hue = () => [col.blue, col.orange, col.purple, col.green], HX = -.6, HZ = .2; let cur = 0, busy = false, over = false;
    ['low', 'up'].forEach(k => { c.part[k].visible = false; }); const black = c.std({ color: '#1d1f23', roughness: .55 }), probe = c.part.probe, screw = c.part.screw, hotM = c.glow('#ff5a1e', { transparent: true, opacity: 0, depthWrite: false }), hot = c.mesh(new T.CylinderGeometry(.03, .03, .007, 28), hotM, HX, .853, HZ); hot.renderOrder = 6; probe.visible = true;
    c.kit(k => k.box(.3, .006, .28, -.333, .7405, .222, '#e6dcc2', { c: .002 }));
    S.forEach((s, i) => { s.g = c.group(s.home.x, s.home.y, s.home.z); s.lo = c.mesh(new T.CylinderGeometry(.05, .05, .022, 40), black, 0, -.0, 0, s.g); s.hi = c.mesh(new T.CylinderGeometry(.05, .05, .022, 40), black, 0, .024, 0, s.g); s.tag = c.label(s.name, .062, 0, .0365, .0, { c: '#f2bf1d', to: s.g, rx: -Math.PI / 2, pad: 4 }); s.face = c.std({ color: { eps: '#f7f7f4', pmma: '#bfe3ee', glass: '#9fd3c0', steel: '#c9ced2' }[s.k], metalness: s.k === 'steel' ? .85 : 0, roughness: s.k === 'eps' ? .95 : .18, transparent: s.k === 'pmma' || s.k === 'glass', opacity: s.k === 'pmma' ? .62 : s.k === 'glass' ? .5 : 1 }); });
    const rings = S.map(s => { const m = c.mesh(new T.RingGeometry(.054, .063, 40).rotateX(-Math.PI / 2), c.glow('#cf2a1d'), 0, -.0095, 0, s.g); return m; }); // 目前選的那一塊
    // 面板
    const ch = c.chart(c.chartH(148, 250), '四塊樣品的升溫曲線'), pick = c.choose(S.map((s, i) => [i, s.name]), i => go(i), 0), mats = c.choose(Object.keys(KIND).map(k => [k, KIND[k][0]]), k => { S.forEach(s => { if (s.ans === k) s.ans = null; }); S[cur].ans = k; sync(); const n = S.findIndex(s => !s.ans); if (n < 0) c.say('四塊都選好了，可以<b>交卷</b>，也可以再改。'); else { c.say(`${S[cur].name} 是${KIND[k][0]}。接著量 ${S[n].name}。`); go(n, true); } }, null), row = c.row(), run = c.button(row, '量測', () => measure(), { go: true, id: 'hd-run' }), send = c.button(row, '交卷', () => finish(), { id: 'hd-send' }), tick1 = c.loop({ type: 'sine', lp: 1600 }); pick.bs.forEach((b, i) => { b.el.id = 'hd-' + 'abcd'[i]; }); mats.bs.forEach((b, i) => { b.el.id = 'hd-' + Object.keys(KIND)[i]; b.el.style.cssText = 'padding:4px 2px;font-size:20px'; }); S.forEach((s, i) => c.tap(s.g, () => { if (!busy) go(i); }));
    function sync() { pick.set(cur); mats.set(S[cur].ans); mats.off(!S[cur].done || busy); pick.off(busy); pick.bs.forEach((b, i) => b.text(S[i].name + (S[i].ans ? `<small style="display:block;font-size:13px;line-height:1.2">${KIND[S[i].ans][0]}</small>` : ''))); const all = S.every(s => s.ans); run.off(busy || S[cur].done); run.go(!all && !S[cur].done); send.off(!all || busy); send.go(all); rings.forEach((m, i) => { m.visible = i === cur && !over && !S[i].on; }); }
    function go(i, quiet) { cur = i; sync(); if (!quiet) c.say(S[i].done ? `${S[i].name} 上升 ${fmt(S[i])}。你覺得是哪一種？` : `按<b>量測</b>，看 ${S[i].name} 升溫多少。`); }
    const fmt = s => { const v = rise(s.k, TM); return v.toFixed(v < 1 ? 2 : 1) + ' °C'; };
    function measure() {
      if (busy || S[cur].done) return; busy = true; const s = S[cur]; sync(); c.say(`把 ${s.name} 夾到探頭上。`); const a = s.home.clone(), b = new T.Vector3(HX, .8405, HZ); c.snd.noise(.15, { f: 700, v: .15 });
      c.tween(.75, p => { const e = c.ease(p); s.g.position.lerpVectors(a, b, e); s.g.position.y += Math.sin(p * Math.PI) * .13; s.hi.position.y = c.lerp(.024, .032, e); s.tag.position.y = c.lerp(.0365, .0445, e); screw.position.y = c.lerp(.74, .74 - .012, c.clamp(p * 4 - 3)); c.shade(); }, () => { c.snd.tone(260, .1, { type: 'square', v: .1 }); c.say('加熱中，看溫度上升多少。'); s.t = 0; s.on = true; });
    }
    function back(s) { const a = s.g.position.clone(), b = s.home; c.tween(.6, p => { const e = c.ease(p); s.g.position.lerpVectors(a, b, e); s.g.position.y += Math.sin(p * Math.PI) * .12; s.hi.position.y = c.lerp(.032, .024, e); s.tag.position.y = c.lerp(.0445, .0365, e); c.shade(); }); }
    function finish() {
      if (over) return; over = true; sync(); const n = S.filter(s => s.ans === s.k).length, st = n === 4 ? 3 : n >= 2 ? 2 : n; S.forEach((s, i) => c.after(.2 + i * .35, () => { s.lo.material = s.hi.material = s.face; s.lo.castShadow = s.hi.castShadow = true; s.tag.visible = false; c.label((s.ans === s.k ? '○ ' : '× ') + KIND[s.k][0], .034, s.home.x, .84, s.home.z + .02, { bg: s.ans === s.k ? '#1c8a49' : '#cf2a1d', c: '#ffffff', rx: -.3 }); c.snd[s.ans === s.k ? 'good' : 'bad'](); c.shade(); }));
      c.look({ box: [-.5, .74, .06, -.17, .9, .38], az: 8, el: 36 }, 900); c.end({ stars: st, title: n === 4 ? '四塊全部答對' : n ? `答對 ${n} 塊` : '全部猜錯了', fact: S.map(s => `${s.name} ${KIND[s.k][0]} ${KIND[s.k][1]}`).join('、') + '（W/m·K）。', why: '探頭一邊加熱一邊當溫度計。熱傳不出去，溫度就一直升，所以保麗龍升最多，不鏽鋼幾乎不動。金屬摸起來冰冰的，也是因為它把手的熱很快帶走。' });
    }
    sync(); probe.renderOrder = 2;
    return {
      wait: 2.2, S,
      start() { c.say('先按<b>量測</b>，看樣品 A 升溫多少。'); },
      tick(dt) { const s = S.find(q => q.on); if (!s) return; s.t = Math.min(TM, s.t + dt * 3.4); s.pts.push([s.t, rise(s.k, s.t)]); if (s.t >= TM) { s.on = false; s.done = true; busy = false; back(s); sync(); c.snd.good(); c.say(`${s.name} 上升 <b>${fmt(s)}</b>。這是哪一種材料？`); } },
      draw(dt) {
        const s = S.find(q => q.on); hotM.opacity = c.lerp(hotM.opacity, s ? .35 + .5 * c.clamp((Math.log10(rise(s.k, Math.max(.01, s.t))) + 2) / 3.2) : 0, 1 - Math.exp(-dt * 7)); hot.scale.setScalar(s ? 1 + .5 * s.t / TM : 1); tick1.set(s ? 260 + 120 * (Math.log10(rise(s.k, Math.max(.01, s.t))) + 2) : 200, s ? .05 : 0); screw.position.y = c.lerp(screw.position.y, s ? .728 : .74, 1 - Math.exp(-dt * 8));
        ch.begin({ x0: 0, x1: TM, y0: -2, y1: 2, L: 44, R: 26 }); ch.axes({ xt: [[0, '0'], [5, '5'], [10, '10 秒']], yt: [[-2, '0.01'], [-1, '0.1'], [0, '1'], [1, '10'], [2, '100']], yl: '上升 °C' }); const h = hue(); S.forEach((q, i) => { if (q.pts.length > 1) { ch.line(q.pts.map(([t, v]) => [t, Math.log10(Math.max(.01, v))]), h[i], i === cur ? 4 : 2.5); const [t, v] = q.pts[q.pts.length - 1]; if (q.done) ch.text(q.name, ch.X(TM) + 6, ch.Y(Math.log10(v)), { c: h[i], size: 16, w: 700 }); else ch.dot(t, Math.log10(v), 5, h[i]); } }); if (!S.some(q => q.pts.length)) ch.text('按「量測」開始', ch.X(5), ch.Y(0), { al: 'center', size: 14 });
      },
    };
  },
};
