// CNC 加工機：沿虛線銑出蛇形流道。進給越快切削負載越高，超過 100% 會斷刀。
export default {
  how: ['在板子上拖曳，刀具會跟著手指動。不用按在刀具上，拖哪裡都可以。', '沿虛線從「起」銑到「終」。負載超過 100% 會斷刀，偏離虛線會銑壞。', '斷刀會自動換刀，最多換 2 次。'],
  note: '板子和刀具放大顯示，負載是簡化的估計。',
  view: { box: [-.35, 1.04, -.1, .47, 1.4, .34], az: -16, el: 36 },
  setup(c) {
    const { T, col } = c, W = .74, D = .36, X0 = .06 - W / 2, Z0 = .12 - D / 2, TOP = 1.085, R = .011, REC = .2; // 公尺；REC 是負載 85% 的速度
    ['roof1', 'roof2', 'roof3', 'cradle'].forEach(k => { c.part[k].visible = false; });
    const ghost = c.std({ color: '#efeee8', transparent: true, opacity: .16, depthWrite: false }); c.part.housing.traverse(m => { if (m.isMesh) { m.material = ghost; m.castShadow = false; } }); // 主軸外殼變半透明才看得到刀具
    // 虛線路徑
    const rows = [.06, .14, .22, .30], P = []; rows.forEach((y, i) => { const a = [.085, y], b = [W - .06, y]; P.push(...(i % 2 ? [b, a] : [a, b])); });
    const seg = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])), LEN = seg.reduce((a, b) => a + b, 0), at = s => { s = c.clamp(s, 0, LEN); let i = 0; while (i < seg.length - 1 && s > seg[i]) s -= seg[i++]; const t = s / seg[i]; return [c.lerp(P[i][0], P[i + 1][0], t), c.lerp(P[i][1], P[i + 1][1], t)]; };
    // 3D：鋁板與銑出來的槽
    const tex = c.canvas(1024, 498), K = 1024 / W, g = tex.x; const blank = () => { const l = g.createLinearGradient(0, 0, 1024, 498); l.addColorStop(0, '#c3c9cd'); l.addColorStop(.5, '#dfe4e7'); l.addColorStop(1, '#b4bbc0'); g.fillStyle = l; g.fillRect(0, 0, 1024, 498); g.strokeStyle = 'rgba(120,130,138,.18)'; g.lineWidth = 1; for (let i = 0; i < 498; i += 5) { g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); } g.setLineDash([16, 12]); g.lineWidth = 3; g.strokeStyle = '#1b2a6b'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * K, p[1] * K) : g.moveTo(p[0] * K, p[1] * K)); g.stroke(); g.setLineDash([]); tex.t.needsUpdate = true; }; blank();
    const side = c.std({ color: '#9aa1a6', metalness: .6, roughness: .4 }), top = c.std({ map: tex.t, metalness: .35, roughness: .38 }); c.mesh(new T.BoxGeometry(W, .04, D), [side, side, top, side, side, side], .06, TOP - .02, .12); c.mesh(new T.BoxGeometry(W + .08, .025, D + .06), side, .06, TOP - .052, .12);
    const head = c.part.head, tool = c.part.tool, chips = c.dots(70, .017, '#f3f5f6'), hum = c.loop({ lp: 420 }), cut = c.loop({ noise: true, q: 1.4 }); let ci = 0;
    // 面板
    const r = c.read([['feed', '進給 mm/min', ''], ['load', '刀具負載', '%'], ['good', '加工精度', '%'], ['time', '時間', '秒', 1]]), H = c.wide ? 210 : c.short ? 148 : 172, pad = document.createElement('canvas'), x = pad.getContext('2d'); pad.className = 'p-chart'; pad.tabIndex = 0; pad.id = 'cnc-pad'; pad.style.cssText = `height:${H}px;touch-action:none;cursor:grab`; pad.setAttribute('role', 'application'); pad.setAttribute('aria-label', '加工板。拖曳移動刀具，也可以用方向鍵'); c.el.append(pad);
    let px = 1, ox = 0, oy = 0; const size = () => { const d = Math.min(devicePixelRatio || 1, 2), w = pad.clientWidth || 340; if (pad.width !== Math.round(w * d)) { pad.width = Math.round(w * d); pad.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); px = Math.min((w - 2) / W, (H - 2) / D); ox = (w - W * px) / 2; oy = (H - D * px) / 2; };
    let pos = [...P[0]], aim = [...P[0]], sp = 0, load = 0, over = 0, s = 0, broke = 0, wait = 0, t = 0, len = 0, off = 0, lift = 1, done = false, warned = 0; const trail = [[...P[0], 0]], cells = new Set(), cell = p => Math.floor(p[0] / .012) + '_' + Math.floor(p[1] / .012);
    let drag = null; pad.addEventListener('pointerdown', e => { e.preventDefault(); c.capture(pad, e); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, a: [...pos] }; aim = [...pos]; pad.style.cursor = 'grabbing'; }); pad.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; aim = [c.clamp(drag.a[0] + (e.clientX - drag.x) / px, .01, W - .01), c.clamp(drag.a[1] + (e.clientY - drag.y) / px, .01, D - .01)]; }); const up = () => { drag = null; aim = [...pos]; pad.style.cursor = 'grab'; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return; e.preventDefault(); aim = [c.clamp(pos[0] + k[0] * .03, .01, W - .01), c.clamp(pos[1] + k[1] * .03, .01, D - .01)]; });
    const mark = () => { const n = trail.length, seg2 = (i, w, q) => { g.lineWidth = w; g.strokeStyle = q; g.beginPath(); g.moveTo(trail[i - 1][0] * K, trail[i - 1][1] * K); g.lineTo(trail[i][0] * K, trail[i][1] * K); g.stroke(); }; g.lineCap = 'round'; seg2(n - 1, R * 2 * K + 6, '#f6f9fa'); for (let i = Math.max(1, n - 16); i < n; i++) seg2(i, R * 2 * K, trail[i][2] ? '#a33324' : '#363d43'); tex.t.needsUpdate = true; }; // 先畫亮邊，再把最近的槽底補回來
    const acc = () => len ? 100 * (1 - off / len) : 100;
    return {
      start() { c.say('按住板子往右拖，<b>跟著虛線走</b>。'); },
      tick(dt) {
        t += dt; if (wait > 0) { wait -= dt; aim = [...pos]; if (drag) drag = null; if (wait <= 0) { tool.visible = true; c.say('換好刀了，繼續。放慢一點。'); } return; }
        const dx = aim[0] - pos[0], dy = aim[1] - pos[1], d = Math.hypot(dx, dy), v = Math.min(d * 9, .62), old = [...pos]; if (d > 1e-5) { const m = Math.min(d, v * dt); pos[0] += dx / d * m; pos[1] += dy / d * m; } const moved = Math.hypot(pos[0] - old[0], pos[1] - old[1]); sp = c.lerp(sp, moved / dt, 1 - Math.exp(-dt * 14));
        const front = d > 1e-5 ? [pos[0] + dx / d * R * 1.3, pos[1] + dy / d * R * 1.3] : pos, fresh = !cells.has(cell(front)); load = c.lerp(load, sp / REC * 85 * (fresh ? 1 : .25), 1 - Math.exp(-dt * 9)); cells.add(cell(pos));
        // 離虛線多遠
        let best = 9, bs = s; for (let q = Math.max(0, s - .06); q <= Math.min(LEN, s + .1); q += .004) { const p = at(q), e = Math.hypot(p[0] - pos[0], p[1] - pos[1]); if (e < best) { best = e; bs = q; } } if (best < .02 && bs > s) s = bs; const bad = best > R * 1.15;
        if (moved > 0 && lift < .05) { len += moved; if (bad) off += moved; trail.push([...pos, bad ? 1 : 0]); mark(); }
        if (load > 100) { over += dt; if (over > .32) { broke++; over = 0; load = 0; wait = 1.7; sp = 0; tool.visible = false; c.snd.bad(); c.snd.noise(.25, { f: 3200, v: .3 }); if (broke > 2) return c.end({ title: '刀具用完了', fact: '進給一直太快，三把刀都斷了。', why: '進給越快，每個刀刃要切掉的材料越多，刀具受力就越大。細的銑刀很容易折斷，寧可慢一點。' }); c.say(`<b>斷刀了！</b>走太快，自動換第 ${broke + 1} 把刀。`); } } else over = Math.max(0, over - dt);
        if (load > 82 && t - warned > 2.2) { warned = t; c.say('負載快到頂了，<b>放慢</b>。'); } else if (bad && moved > 0 && t - warned > 2.2) { warned = t; c.say('離開虛線了，拉回來。'); }
        if (s > LEN - .012 && !done) { done = true; const a = acc(), st = a >= 94 && !broke && t <= 24 ? 3 : a >= 86 && broke < 2 ? 2 : 1; c.end({ stars: st, title: st === 3 ? '流道銑得又快又準' : '流道銑好了', fact: `精度 ${a.toFixed(0)}%，花了 ${t.toFixed(1)} 秒，斷刀 ${broke} 次。${st < 3 ? '三顆星要 24 秒內、精度 94% 以上，而且沒斷刀。' : ''}`, why: '雙極板常用這種蛇形流道，把氣體送到整片電極。流道深淺寬窄不一，氣體就會走偏，所以進給、轉速和刀具路徑都要先算好。' }); }
      },
      draw(dt) {
        const run = c.playing && !done && wait <= 0; lift = c.lerp(lift, run ? 0 : 1, 1 - Math.exp(-dt * 7)); const X = X0 + pos[0], Z = Z0 + pos[1]; head.position.set(X + .02, TOP - 1.496 + lift * .16, Z - .1); tool.rotation.y += dt * 40; c.shade();
        hum.set(150 + load * .5, run ? .05 : 0); cut.set(2300 + load * 9, run && sp > .01 ? .02 + load * .0011 : 0);
        if (run && sp > .02) for (let i = 0; i < 2; i++) { const p = chips.p[ci++ % 70], a = Math.random() * 6.3, v = .15 + Math.random() * .4; Object.assign(p, { x: X, y: TOP + .005, z: Z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: .4 + Math.random() * .6, a: 1, t: 0 }); }
        chips.p.forEach(p => { if (p.a <= 0) return; p.t += dt; p.vy -= 4.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < TOP) { p.y = TOP; p.vx = p.vz = p.vy = 0; } if (p.t > 1.1) p.a = Math.max(0, p.a - dt * 2); }); chips.up();
        r.feed(sp / REC * 900); r.load(load, load > 90); r.good(acc(), acc() < 86); r.time(t);
        // 上方俯視的加工板
        size(); x.fillStyle = col.paper; x.fillRect(0, 0, pad.clientWidth, H); x.save(); x.translate(ox, oy); x.scale(px, px); x.fillStyle = col.dark ? '#39404a' : '#e3e7ea'; x.fillRect(0, 0, W, D); x.lineWidth = .003; x.strokeStyle = col.ink; x.strokeRect(0, 0, W, D); x.lineCap = x.lineJoin = 'round'; x.lineWidth = R * 2; x.strokeStyle = col.dark ? '#55606c' : '#fff'; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); x.setLineDash([.012, .012]); x.lineWidth = .004; x.strokeStyle = col.blue; x.stroke(); x.setLineDash([]);
        x.lineWidth = R * 2; for (let i = 1, j = 0; i <= trail.length; i++) if (i === trail.length || trail[i][2] !== trail[j][2] || i - j > 200) { x.strokeStyle = trail[Math.min(i, trail.length) - 1][2] ? col.red : col.dark ? '#c9ced3' : '#4d555b'; x.beginPath(); x.moveTo(trail[j][0], trail[j][1]); for (let k = j + 1; k <= Math.min(i, trail.length - 1); k++) x.lineTo(trail[k][0], trail[k][1]); x.stroke(); j = Math.min(i, trail.length - 1); if (i === trail.length) break; }
        x.restore(); const E = P[P.length - 1], put = (p, q) => [ox + p[0] * px + (q || 0), oy + p[1] * px]; x.font = '700 14px "PingFang TC","Noto Sans TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col.ink; x.fillText('起', ...put(P[0], -21)); x.fillText('終', ...put(E, -21));
        const [a, b] = put(pos), hot = c.clamp(load / 100); x.lineWidth = 3; x.strokeStyle = load > 82 ? col.red : col.ink; x.fillStyle = col.ground; x.beginPath(); x.arc(a, b, 10, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.lineWidth = 4; x.strokeStyle = load > 82 ? col.red : col.green; x.arc(a, b, 16, -Math.PI / 2, -Math.PI / 2 + hot * 6.283); x.stroke();
      },
    };
  },
};
