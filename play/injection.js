// 射出成型機：看不良品的樣子，調料溫、射速和保壓。每一局的最佳條件都不一樣。
const DEF = { Tl: ['短射', '熔膠太冷，還沒流到末端就凝固了'], Th: ['變黃', '料溫太高，塑膠開始裂解'], vl: ['流痕', '射出太慢，熔膠邊走邊冷，表面一圈一圈'], vh: ['燒焦', '射出太快，空氣來不及排掉，末端被壓到燒焦'], pl: ['凹陷', '冷卻時會收縮，保壓不夠就補不進料'], ph: ['毛邊', '壓力撐開模具，塑膠從縫隙擠出來'] };
export default {
  how: ['調好料溫、射出速度和保壓，按「射出一模」。', '看成品哪裡不良，再調整。綠色是還可能正確的範圍，每射一模就會縮小。', '五模以內做出良品就過關，三模以內三顆星。'],
  note: '以 PA6 內膽為例。每一局的材料批次不同，最佳條件也不同。良品範圍是簡化過的。',
  view: { box: [-.92, .72, -.3, .5, 1.52, .62], az: -5, el: 12 },
  setup(c) {
    const { T, col } = c, best = { T: c.rnd(238, 272), v: c.rnd(37, 73), p: c.rnd(40, 66) }, half = { T: 8, v: 8, p: 6 }, mold = c.part.mold;
    // 3D：加熱的料管、射出來的內膽半球
    const ring = c.glow('#ff6a1c', { transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); [.365, .505, .645].forEach(x => c.mesh(new T.CylinderGeometry(.084, .084, .095, 24).rotateZ(Math.PI / 2), ring, x, 1.08, 0)); const jet = c.glow('#ff8a3a', { transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }), jm = c.mesh(new T.CylinderGeometry(.03, .03, .4, 16).rotateZ(Math.PI / 2), jet, 0, 1.08, 0);
    const partM = c.std({ color: '#f3efe2', roughness: .38, side: T.DoubleSide }), pro = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pro.push(new T.Vector2(Math.sin(a) * .1, -Math.cos(a) * .1)); } pro.push(new T.Vector2(.1, .06)); const part = c.group(-.35, 1.17, 0), shell = c.mesh(new T.LatheGeometry(pro, 40).rotateX(-Math.PI / 2 + .0001), partM, 0, 0, 0, part), rim = c.mesh(new T.RingGeometry(.098, .135, 40), c.std({ color: '#f3efe2', roughness: .4, side: T.DoubleSide }), 0, 0, .06, part), char = c.mesh(new T.TorusGeometry(.1, .008, 8, 40), c.std({ color: '#2b1a10', roughness: .9 }), 0, 0, .055, part); part.visible = false; shell.castShadow = true;
    const dents = [0, 1.3, 2.7, 4.1, 5.3].map(a => c.mesh(new T.SphereGeometry(.017, 14, 10), c.std({ color: '#b9b29c', roughness: .7 }), Math.cos(a) * .084, Math.sin(a) * .084, -.02, part)), lines = [-.055, -.02, .015].map((z, i) => c.mesh(new T.TorusGeometry([.085, .1, .101][i], .0022, 6, 40), c.std({ color: '#b5ab8e' }), 0, 0, z, part));
    // 面板：模穴剖面、五模紀錄、三個旋鈕
    const ch = c.chart(c.chartH(112, 170), '模穴剖面，看熔膠流動和成品缺陷'), log = document.createElement('ol'); log.className = 'p-log'; log.innerHTML = '<li></li>'.repeat(5); c.el.append(log); const cell = [...log.children]; cell.forEach((e, i) => { e.innerHTML = `<b>${i + 1}</b>`; });
    const S = { T: c.slider({ label: '料溫', min: 200, max: 300, step: 1, value: 215, unit: '°C', id: 'in-t' }), v: c.slider({ label: '射出速度', min: 20, max: 100, step: 1, value: 90, unit: '%', id: 'in-v' }), p: c.slider({ label: '保壓', min: 20, max: 80, step: 1, value: 28, unit: 'MPa', id: 'in-p' }) }, rng = { T: [200, 300], v: [20, 100], p: [20, 80] }, row = c.row(), go = c.button(row, '射出一模', () => shoot(), { go: true, id: 'in-go' });
    let n = 0, busy = 0, fill = 0, sev = null, cool = 0, st = 'open', lastT = 215; const hiss = c.loop({ noise: true, q: .6 });
    const judge = () => { const o = []; for (const k of ['T', 'v', 'p']) { const d = (S[k].v - best[k]) / half[k]; if (Math.abs(d) > 1) o.push([k + (d < 0 ? 'l' : 'h'), Math.min(1, .35 + (Math.abs(d) - 1) * .3), k, d]); } return o.sort((a, b) => b[1] - a[1]); };
    function shoot() {
      if (busy) return; busy = 1; go.off(true); Object.values(S).forEach(s => s.off(true)); part.visible = false; fill = cool = 0; const bad = judge(), end = bad.some(b => b[0] === 'Tl') ? 1 - .5 * bad.find(b => b[0] === 'Tl')[1] : 1, v = S.v.v; sev = null; lastT = S.T.v; st = 'close'; c.say('關模'); c.snd.noise(.5, { f: 260, v: .25 });
      c.tween(.55, p => { mold.position.x = .14 * c.ease(p); c.shade(); }, () => { c.snd.tone(110, .16, { type: 'square', v: .16 }); st = 'fill'; c.say('射出，熔膠流進模穴'); c.tween(1.7 - v / 100, p => { fill = end * p; hiss.set(400 + v * 14, .09); }, () => { hiss.set(400, 0); st = 'pack'; sev = bad; c.say('保壓、冷卻'); c.tween(1.1, p => { cool = p; }, () => { st = 'open'; c.say('開模'); c.snd.noise(.4, { f: 500, v: .2 }); c.tween(.45, p => { mold.position.x = .14 * (1 - c.ease(p)); c.shade(); }, () => show(bad)); }); }); });
    }
    function show(bad) {
      const g = k => (bad.find(b => b[0] === k) || [0, 0])[1], sh = g('Tl'); n++; busy = 0; part.visible = true; part.scale.setScalar(1); shell.scale.set(1, 1, 1 - sh * .55); partM.color.set('#f3efe2').lerp(new T.Color('#b5711f'), g('Th') * .8); rim.visible = g('ph') > 0; rim.scale.setScalar(.92 + g('ph') * .3); char.visible = g('vh') > 0; char.scale.set(1, 1, 1 + g('vh') * 2); dents.forEach((d, i) => { d.visible = g('pl') > i * .16; }); lines.forEach(l => { l.visible = g('vl') > 0; });
      const from = [-.35, 1.17, 0], to = [-.36, 1.03, .8]; c.tween(.8, p => { const e = c.ease(p); part.position.set(...from.map((f, i) => c.lerp(f, to[i], e))); part.position.y -= Math.sin(p * Math.PI) * .12; part.scale.setScalar(1 + e * 1.1); part.rotation.set(-.35 * e, -2.35 * e, 0); }); c.snd[bad.length ? 'bad' : 'good']();
      const e = cell[n - 1]; e.className = bad.length ? 'ng' : 'gd'; e.innerHTML = bad.length ? bad.map(b => DEF[b[0]][0]).join('<br>') : `<b>${n}</b>良品`; e.setAttribute('aria-label', `第 ${n} 模：${bad.length ? bad.map(b => DEF[b[0]][0]).join('、') : '良品'}`);
      if (!bad.length) { const s = n <= 3 ? 3 : n === 4 ? 2 : 1; return c.end({ stars: s, title: `第 ${n} 模就做出良品`, fact: `料溫 ${S.T.v} °C、射速 ${S.v.v}%、保壓 ${S.p.v} MPa。${s < 3 ? '三顆星要在三模以內。' : ''}`, why: '內膽是儲氫瓶最裡面那一層，負責不讓氫氣漏出去。只要有凹陷、毛邊或沒射滿，後面纏碳纖維和焊接都會出問題。' }); }
      for (const [k, , p] of bad) { const v = S[p].v; if (k[1] === 'l') rng[p][0] = Math.max(rng[p][0], v + 1); else rng[p][1] = Math.min(rng[p][1], v - 1); } for (const p of ['T', 'v', 'p']) if (!bad.some(b => b[2] === p)) rng[p] = [Math.max(rng[p][0], S[p].v - half[p] / 2), Math.min(rng[p][1], S[p].v + half[p] / 2)];
      if (n >= 5) return c.end({ title: '五模都是不良品', fact: `這批料的最佳條件是 ${best.T.toFixed(0)} °C、射速 ${best.v.toFixed(0)}%、保壓 ${best.p.toFixed(0)} MPa。`, why: '一次看清楚缺陷再調，比亂猜快。短射要加料溫，毛邊要降保壓，燒焦要放慢射速。' });
      Object.keys(S).forEach(p => { S[p].off(false); S[p].band(...rng[p]); }); go.off(false); c.say(`<b>${DEF[bad[0][0]][0]}</b>：${DEF[bad[0][0]][1]}。`);
    }
    // 剖面的中心線：從澆口往上下兩邊流
    const path = f => { const L1 = Math.PI / 2 * .4, L2 = .95, s = f * (L1 + L2); if (s < L1) { const a = s / .4; return [.4 - .4 * Math.cos(a), .4 * Math.sin(a), a]; } return [.4 + s - L1, .4, Math.PI / 2]; };
    return {
      wait: 1.3,
      start() { c.say('先射一模看看。'); },
      tick() { ring.opacity = c.clamp((S.T.v - 180) / 130) * .6; },
      draw(dt) {
        jet.opacity = st === 'fill' ? .8 : Math.max(0, jet.opacity - dt * 2); jm.visible = jet.opacity > .01; if (!busy && part.visible) part.rotation.y += dt * .25 * (c.calm ? 0 : 1);
        ch.begin(); const x = ch.x, H = ch.h, k = Math.min(H * 1.02, (ch.w - 100) / 1.42), ox = (ch.w - 1.42 * k) / 2 + 14, oy = H / 2, th = .085 * k, P = f => { const [a, b, q] = path(f); return [ox + a * k, b * k, q]; }, gap = st === 'open' || st === 'close' ? 0 : 1;
        // 模具
        x.fillStyle = col.dark ? '#4a525b' : '#c3cad0'; x.fillRect(ox - 34, 4, 1.42 * k + 40, H - 8); x.fillStyle = col.dark ? '#39404a' : '#aeb7be'; x.beginPath(); x.moveTo(ox + .4 * k, oy - .4 * k); x.lineTo(ox + 1.42 * k + 6, oy - .4 * k); x.lineTo(ox + 1.42 * k + 6, oy + .4 * k); x.lineTo(ox + .4 * k, oy + .4 * k); x.arc(ox + .4 * k, oy, .4 * k, Math.PI / 2, -Math.PI / 2); x.fill(); x.fillStyle = col.paper; x.fillRect(ox - 34, oy - 3.5, 36, 7);
        const stroke = (a, b, w, s, off = 0) => { [-1, 1].forEach(q => { x.strokeStyle = s; x.lineWidth = w; x.lineCap = 'butt'; x.beginPath(); for (let i = 0; i <= 40; i++) { const [px, py, g] = P(a + (b - a) * i / 40), nx = -Math.cos(g) * off, ny = Math.sin(g) * off; i ? x.lineTo(px + nx, oy + q * (py + ny)) : x.moveTo(px + nx, oy + q * (py + ny)); } x.stroke(); }); }; stroke(0, 1, th, col.paper);
        if (fill > 0) { const m = new T.Color('#ffb45a').lerp(new T.Color('#ff4a12'), c.clamp((lastT - 205) / 90)), w = new T.Color('#f3efe2'), sv = q => sev ? (sev.find(b => b[0] === q) || [0, 0])[1] : 0; w.lerp(new T.Color('#b5711f'), sv('Th') * .8); const cc = m.lerp(w, cool), hex = '#' + cc.getHexString(); x.fillStyle = hex; x.fillRect(ox - 34, oy - 3.5, 36, 7); stroke(0, fill, th, hex); stroke(0, fill, 1.5, col.ink, th / 2); stroke(0, fill, 1.5, col.ink, -th / 2);
          if (sev) { x.globalAlpha = c.clamp(cool * 1.6); if (sv('vl')) for (let i = 1; i < 12; i++) stroke(i / 12 * fill, i / 12 * fill + .012, th, '#a99e7c'); if (sv('vh')) stroke(fill - .06 - sv('vh') * .1, fill, th, '#26150c'); if (sv('pl')) [.42, .6, .78, .93].forEach(f => [-1, 1].forEach(q => { const [px, py] = P(f); x.fillStyle = col.dark ? '#4a525b' : '#c3cad0'; x.beginPath(); x.ellipse(px, oy + q * (py + th / 2), th * .75, th * .62 * (.5 + sv('pl') * .5), 0, 0, 7); x.fill(); })); if (sv('ph')) { x.fillStyle = hex; [-1, 1].forEach(q => { const [px, py] = P(.32); x.fillRect(px - 1.5, oy + q * py - (q < 0 ? 30 * sv('ph') : 0), 3.5, 30 * sv('ph')); const [ex, ey] = P(1); x.fillRect(ex - 3, oy + q * ey - (q < 0 ? 26 * sv('ph') : 0), 3.5, 26 * sv('ph')); }); } x.globalAlpha = 1; } }
        ch.text('澆口', ox - 32, oy - 13, { c: col.ink }); if (n === 0 && !busy) ch.text('模穴（內膽剖面）', ox + .82 * k, oy, { al: 'center', c: col.ink, size: 13 });
      },
    };
  },
};
