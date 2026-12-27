// 「動手玩」的共用部分：操作面板、圖表、音效、3D 小工具、過關畫面。
// 每台機器的規則在 play/<id>.js，輸出 { how, note, view, keep, setup }：
//   how   開始前的說明（一到三句）
//   note  模型簡化的地方
//   view  鏡頭 { box:[x0,y0,z0,x1,y1,z1], az, el }，用機台自己的座標，az 是偏離正面的角度
//   setup(c) 建立面板和 3D 零件，回傳 { tick(dt), draw(dt) }。tick 只在遊戲進行時跑，draw 一直跑
const capture = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (x) {} }; // 手指移出按鈕也還算按著
const $ = s => document.querySelector(s), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

/* ---------- 音效：全部用 Web Audio 現場合成 ---------- */
const snd = (() => {
  let ac = null, out = null, on = true; const loops = new Set(); try { on = localStorage.getItem('hfsdc-sound') !== '0'; } catch (e) {}
  const get = () => { if (!on) return null; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } };
  let nb = null; const noiseBuf = a => { if (!nb) { nb = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return nb; };
  const env = (a, at, d, v) => { const g = a.createGain(), t = a.currentTime + at; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(out); return [g, t]; };
  const s = {
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('hfsdc-sound', on ? '1' : '0'); } catch (e) {} if (!on) loops.forEach(l => l.stop()); else s.tone(660, .1); return on; },
    tone(f, d = .12, { type = 'triangle', v = .2, to, at = 0 } = {}) { const a = get(); if (!a) return; const [g, t] = env(a, at, d, v), o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(g); o.start(t); o.stop(t + d + .03); },
    noise(d = .2, { f = 1200, q = .8, v = .2, to, at = 0 } = {}) { const a = get(); if (!a) return; const [g, t] = env(a, at, d, v), b = a.createBufferSource(), p = a.createBiquadFilter(); b.buffer = noiseBuf(a); b.loop = true; p.type = 'bandpass'; p.frequency.setValueAtTime(f, t); if (to) p.frequency.exponentialRampToValueAtTime(to, t + d); p.Q.value = q; b.connect(p).connect(g); b.start(t); b.stop(t + d + .03); },
    // 持續的聲音（馬達、幫浦、氣流）；set(頻率, 音量)
    loop({ noise = false, type = 'sawtooth', lp = 700, q = .7 } = {}) {
      let g = null, o = null, p = null; const l = { set(f, v) { const a = get(); if (!a) return; if (!g) { if (v <= .0005) return; g = a.createGain(); g.gain.value = 0; p = a.createBiquadFilter(); p.type = noise ? 'bandpass' : 'lowpass'; p.frequency.value = lp; p.Q.value = q; if (noise) { o = a.createBufferSource(); o.buffer = noiseBuf(a); o.loop = true; } else { o = a.createOscillator(); o.type = type; } o.connect(p).connect(g).connect(out); o.start(); } const t = a.currentTime; g.gain.setTargetAtTime(v, t, .05); (noise ? p.frequency : o.frequency).setTargetAtTime(Math.max(20, f), t, .05); }, stop() { if (!g) return; try { g.gain.setTargetAtTime(0, ac.currentTime, .03); const x = o; setTimeout(() => { try { x.stop(); } catch (e) {} }, 200); } catch (e) {} g = o = null; }, end() { l.stop(); loops.delete(l); } }; loops.add(l); return l;
    },
    click() { s.tone(520, .05, { type: 'square', v: .06 }); }, good() { [523, 659, 784].forEach((f, i) => s.tone(f, .2, { at: i * .08, v: .18 })); }, bad() { s.tone(220, .28, { type: 'sawtooth', v: .12, to: 120 }); },
    win() { [523, 659, 784, 1047].forEach((f, i) => s.tone(f, .32, { at: i * .11, v: .2 })); }, lose() { [330, 262, 196].forEach((f, i) => s.tone(f, .3, { at: i * .15, v: .16 })); }, hush() { [...loops].forEach(l => l.end()); },
  }; return s;
})();
export { snd };

/* ---------- 圖表 ---------- */
function makeChart(host, h, label, col) {
  const cv = mk('canvas', 'p-chart'), x = cv.getContext('2d'); cv.style.height = h + 'px'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label); host.append(cv);
  const F = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif', o = { cv, x, w: 0, h, L: 36, R: 10, T: 10, B: 22, x0: 0, x1: 1, y0: 0, y1: 1, dirty: true };
  o.begin = (a = {}) => { Object.assign(o, a); const r = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth || o.w || 340; o.w = w; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); } x.setTransform(r, 0, 0, r, 0, 0); x.fillStyle = col.paper; x.fillRect(0, 0, w, h); x.lineJoin = x.lineCap = 'round'; o.dirty = true; return o; };
  o.X = v => o.L + (v - o.x0) / (o.x1 - o.x0) * (o.w - o.L - o.R); o.Y = v => o.h - o.B - (v - o.y0) / (o.y1 - o.y0) * (o.h - o.T - o.B); o.V = px => o.x0 + (px - o.L) / (o.w - o.L - o.R) * (o.x1 - o.x0);
  o.text = (s, px, py, { c = col.soft, size = 12, al = 'left', base = 'middle', w = 400 } = {}) => { x.fillStyle = c; x.font = `${w} ${size}px ${F}`; x.textAlign = al; x.textBaseline = base; x.fillText(s, px, py); };
  o.axes = ({ xt = [], yt = [], xl = '', yl = '' } = {}) => { x.lineWidth = 1; x.strokeStyle = col.line; xt.forEach(([v, s]) => { const p = Math.round(o.X(v)) + .5; x.beginPath(); x.moveTo(p, o.T); x.lineTo(p, o.h - o.B); x.stroke(); if (s !== undefined && s !== '') o.text(s, p, o.h - o.B + 11, { al: v === o.x0 ? 'left' : v === o.x1 ? 'right' : 'center' }); }); yt.forEach(([v, s]) => { const p = Math.round(o.Y(v)) + .5; x.beginPath(); x.moveTo(o.L, p); x.lineTo(o.w - o.R, p); x.stroke(); if (s !== undefined) o.text(s, o.L - 5, p, { al: 'right' }); }); x.strokeStyle = col.ink; x.lineWidth = 1.5; x.beginPath(); x.moveTo(o.L, o.T); x.lineTo(o.L, o.h - o.B); x.lineTo(o.w - o.R, o.h - o.B); x.stroke(); if (yl) o.text(yl, o.L + 6, o.T + 5, { c: col.ink }); if (xl) o.text(xl, o.w - o.R, o.h - o.B - 9, { al: 'right', c: col.ink }); return o; };
  o.line = (pts, c = col.ink, w = 2.5, dash) => { if (pts.length < 2) return o; x.strokeStyle = c; x.lineWidth = w; x.setLineDash(dash || []); x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(o.X(a), o.Y(b)) : x.moveTo(o.X(a), o.Y(b))); x.stroke(); x.setLineDash([]); return o; };
  o.area = (pts, base, c) => { if (pts.length < 2) return o; x.fillStyle = c; x.beginPath(); x.moveTo(o.X(pts[0][0]), o.Y(base)); pts.forEach(([a, b]) => x.lineTo(o.X(a), o.Y(b))); x.lineTo(o.X(pts[pts.length - 1][0]), o.Y(base)); x.fill(); return o; };
  o.band = (a, b, c, vertical) => { x.fillStyle = c; if (vertical) x.fillRect(o.X(a), o.T, o.X(b) - o.X(a), o.h - o.T - o.B); else x.fillRect(o.L, o.Y(b), o.w - o.L - o.R, o.Y(a) - o.Y(b)); return o; };
  o.dot = (a, b, r = 5, c = col.red) => { x.fillStyle = c; x.beginPath(); x.arc(o.X(a), o.Y(b), r, 0, 7); x.fill(); x.lineWidth = 1.5; x.strokeStyle = col.paper; x.stroke(); return o; };
  return o;
}

/* ---------- 一局遊戲 ---------- */
export function start(game, env) {
  const UI = window.HFUI, { THREE: T, n } = env, main = $('#p-main'), sayEl = $('#p-say'), sb = $('#p-snd'), wide = UI.isWide(), short = innerHeight < 700 && !wide;
  let phase = 'intro', run = null, timers = [], tweens = [], taps = [], loops = [], quiet = 0, view = null, shade = false, shadeAt = 0, clock = 0, holder = null, node = null, res = [], said = '', c = null;

  const col = {}; const colors = () => { const s = getComputedStyle(document.body), v = k => s.getPropertyValue(k).trim(); for (const k of ['ink', 'paper', 'soft', 'line', 'red', 'ground', 'fill', 'go']) col[k] = v('--' + k); const p = new T.Color(col.paper), dark = p.r + p.g + p.b < 1; Object.assign(col, dark ? { dark, blue: '#6db3ff', orange: '#ffa04a', green: '#6fd08a', purple: '#c39bff' } : { dark, blue: '#1f66c9', orange: '#d9680f', green: '#1c8a49', purple: '#7a45c4' }); };
  const sound = () => { sb.textContent = snd.on ? '聲音開' : '聲音關'; sb.setAttribute('aria-pressed', snd.on); }; sb.onclick = () => { snd.toggle(); sound(); }; sound(); colors();
  const say = s => { if (s !== said) { said = s; sayEl.innerHTML = '<span>' + s + '</span>'; } };
  const keep = x => { res.push(x); return x; };

  function context(box) {
    const o = {
      T, THREE: T, id: env.id, wide, short, col, snd, lerp, clamp, say, env, cell: env.cell,
      get g() { return holder; }, get model() { return node; }, get part() { return node.userData.parts; }, get time() { return clock; }, get playing() { return phase === 'run'; }, calm: env.calm.matches, face: env.FACE * env.DEG,
      rnd: (a = 0, b = 1) => a + Math.random() * (b - a), capture, pick: a => a[Math.floor(Math.random() * a.length)], shuffle: a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      after: (s, f) => { const t = { t: s, f }; timers.push(t); return t; }, tween: (d, f, done) => { const w = { p: 0, d, f, done }; tweens.push(w); return w; }, ease: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
      shade() { shade = true; }, night: env.night, shake: env.shake, look(v, ms = 700) { view = v; env.look(ms); }, el: box,

      /* 面板元件 */
      read(defs) { const dl = mk('dl', 'p-read'), r = {}; defs.forEach(([k, l, u, d = 0]) => { const e = mk('div', '', `<dt>${l}</dt><dd><b style="font-weight:400">–</b><small>${u || ''}</small></dd>`), b = e.querySelector('b'); let old; r[k] = (v, bad) => { const s = typeof v === 'string' ? v : v.toFixed(d); if (s !== old) b.textContent = old = s; e.classList.toggle('bad', !!bad); }; dl.append(e); }); box.append(dl); return r; },
      chart: (h, label) => makeChart(box, h, label, col), chartH: (a, b = a + 90) => wide || (innerWidth > 640 && innerHeight > 900) ? b : innerHeight < 541 && innerWidth > 640 ? Math.round(a * .66) : short ? Math.round(a * .82) : a,
      slider({ label, min = 0, max = 1, step = .01, value = min, unit = '', digits = 0, fmt, on, id }) {
        const e = mk('label', 'sl', `<span>${label}</span><output></output><div class="trk"><u hidden></u><input type="range" min="${min}" max="${max}" step="${step}" aria-label="${label}"${id ? ` id="${id}"` : ''}><i></i></div>`), out = e.querySelector('output'), trk = e.querySelector('.trk'), inp = e.querySelector('input'), th = trk.querySelector('i'), band = trk.querySelector('u');
        const at = v => `calc(${((v - min) / (max - min) * 100).toFixed(2)}% - ${((v - min) / (max - min) * 28).toFixed(1)}px)`, show = () => { th.style.left = at(s.v); out.innerHTML = fmt ? fmt(s.v) : s.v.toFixed(digits) + (unit ? `<small>${unit}</small>` : ''); };
        const s = { v: value, el: e, set(v, quiet) { v = clamp(Math.round((v - min) / step) * step + min, min, max); if (v === s.v && !quiet) return; s.v = v; inp.value = v; show(); if (!quiet && on) on(v); }, band(a, b) { if (a === undefined) { band.hidden = true; return; } band.hidden = false; const p = v => clamp((v - min) / (max - min)); band.style.left = `calc(${(p(a) * 100).toFixed(2)}% + ${(14 - p(a) * 28).toFixed(1)}px)`; band.style.width = `calc(${((p(b) - p(a)) * 100).toFixed(2)}% - ${((p(b) - p(a)) * 28).toFixed(1)}px)`; }, off(b) { e.classList.toggle('off', b); inp.disabled = b; } };
        const grab = ev => { const r = trk.getBoundingClientRect(); s.set(min + clamp((ev.clientX - r.left - 14) / (r.width - 28)) * (max - min)); };
        trk.addEventListener('pointerdown', ev => { if (inp.disabled) return; ev.preventDefault(); capture(trk, ev); s.drag = ev.pointerId; grab(ev); }); trk.addEventListener('pointermove', ev => { if (s.drag === ev.pointerId) grab(ev); }); const end = () => { s.drag = null; }; trk.addEventListener('pointerup', end); trk.addEventListener('pointercancel', end); e.addEventListener('click', ev => ev.preventDefault());
        inp.value = value; inp.addEventListener('input', () => s.set(+inp.value)); box.append(e); s.v = value; show(); return s;
      },
      row() { const r = mk('div', 'p-btns'); box.append(r); return r; },
      button(row, label, on, { go, hold, id } = {}) {
        const b = mk('button', 'pb' + (go ? ' go' : ''), label); b.type = 'button'; if (id) b.id = id; row.append(b); const s = { el: b, held: false, off(v) { b.disabled = v; if (v) s.held = false; }, text(t) { if (b.innerHTML !== t) b.innerHTML = t; }, on(v) { b.classList.toggle('on', v); }, go(v) { b.classList.toggle('go', v); } };
        if (hold) { b.style.touchAction = 'none'; const dn = e => { if (b.disabled) return; e.preventDefault(); capture(b, e); s.held = true; b.classList.add('on'); on && on(true); }, up = () => { if (!s.held) return; s.held = false; b.classList.remove('on'); on && on(false); }; b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) dn(e); }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') up(); }); b.addEventListener('blur', up); } else b.addEventListener('click', () => { snd.click(); on(); }); return s;
      },
      choose(opts, on, value) { const r = o.row(), bs = opts.map(([v, l]) => o.button(r, l, () => { s.set(v); on(v); })), s = { row: r, bs, set(v) { opts.forEach(([k], i) => bs[i].el.setAttribute('aria-pressed', k === v)); s.v = v; }, off(b) { bs.forEach(x => x.off(b)); } }; s.set(value); return s; },
      timebar() { const e = mk('div', 'p-time', '<b></b>'); box.prepend(e); return p => { e.firstChild.style.width = clamp(p) * 100 + '%'; }; },
      note(s) { const e = mk('p', 'p-note', s); box.append(e); return e; },

      /* 3D 小工具：加進 holder 的東西離開時會一起清掉 */
      std: a => keep(env.std(a)), glow: (color, a = {}) => keep(new T.MeshBasicMaterial({ color, ...a })),
      mesh(geo, mat, x = 0, y = 0, z = 0, to = holder) { const m = new T.Mesh(keep(geo), mat); m.position.set(x, y, z); m.castShadow = !mat.transparent; m.receiveShadow = true; to.add(m); return m; },
      kit(fn, x = 0, y = 0, z = 0, to = holder) { const k = new env.Kit(true); fn(k, env.cell); const g = k.build(env.mats, .5); g.position.set(x, y, z); to.add(g); return g; },
      group(x = 0, y = 0, z = 0, to = holder) { const g = new T.Group(); g.position.set(x, y, z); to.add(g); return g; },
      canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const t = keep(new T.CanvasTexture(cv)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return { cv, x: cv.getContext('2d'), t, w, h }; },
      // 會發亮的螢幕，內容是一張畫布
      screen(tex, w, h, x, y, z, ry = 0, rx = 0, to = holder) { const m = o.mesh(new T.PlaneGeometry(w, h), keep(new T.MeshBasicMaterial({ map: tex })), x, y, z, to); m.rotation.set(rx, ry, 0, 'YXZ'); m.receiveShadow = false; return m; },
      mirror(chart, w, h, x, y, z, ry = 0, rx = 0) { const g = o.group(x, y, z), t = keep(new T.CanvasTexture(chart.cv)), bg = o.glow(col.paper); g.rotation.set(rx, ry, 0, 'YXZ'); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; o.mesh(new T.PlaneGeometry(w, h), bg, 0, 0, 0, g).receiveShadow = false; const m = o.screen(t, 1, 1, 0, 0, .001, 0, 0, g); let dim = ''; o.mirrors.push(() => { const d = chart.cv.width + 'x' + chart.cv.height; if (d !== dim) { dim = d; t.dispose(); const k = Math.min(w * .97 / chart.cv.width, h * .97 / chart.cv.height); m.scale.set(chart.cv.width * k, chart.cv.height * k, 1); } t.needsUpdate = true; }); return g; }, mirrors: [],
      label(s, size, x, y, z, { ry = 0, rx = 0, c = '#18140a', bg, to = holder, pad = 10 } = {}) { const q = document.createElement('canvas').getContext('2d'), f = `72px ${env.FONT},sans-serif`; q.font = f; const w = Math.ceil(q.measureText(s).width) + pad * 2, a = o.canvas(w, 92); if (bg) { a.x.fillStyle = bg; a.x.fillRect(0, 0, w, 92); } a.x.font = f; a.x.fillStyle = c; a.x.textBaseline = 'middle'; a.x.fillText(s, pad, 50); a.t.needsUpdate = true; const m = o.mesh(new T.PlaneGeometry(size * w / 92, size), keep(new T.MeshBasicMaterial({ map: a.t, transparent: true })), x, y, z, to); m.rotation.set(rx, ry, 0, 'YXZ'); m.receiveShadow = false; return m; },
      // 一群小圓點（氣泡、蒸氣、火花）。p[i] = {x,y,z,a}，a 是透明度 0–1
      dots(count, size, color, { add, to = holder } = {}) {
        const pos = new Float32Array(count * 3), al = new Float32Array(count * 4), geo = keep(new T.BufferGeometry()); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(al, 4)); const m = new T.Points(geo, keep(new T.PointsMaterial({ size, map: keep(sprite()), vertexColors: true, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, sizeAttenuation: true }))); m.frustumCulled = false; m.renderOrder = 6; to.add(m); const k = new T.Color(color), p = Array.from({ length: count }, () => ({ x: 0, y: -9, z: 0, a: 0, vx: 0, vy: 0, vz: 0, t: 0 }));
        return { m, p, color(c) { k.set(c); }, up() { p.forEach((q, i) => { pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; al[i * 4] = k.r; al[i * 4 + 1] = k.g; al[i * 4 + 2] = k.b; al[i * 4 + 3] = q.a; }); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; } };
      },
      // 直接點 3D 裡的東西（面板上一定也有同樣功能的按鈕）
      tap(obj, on) { taps.push({ obj, on }); },
      loop(a) { const l = snd.loop(a); loops.push(l); return l; },

      /* 結束：stars 0 表示沒過關 */
      end({ stars = 0, title, fact = '', why = '' }) {
        if (phase !== 'run') return; phase = 'end'; loops.forEach(l => l.stop()); const before = UI.best(env.id), done = stars ? UI.score(env.id, stars) : 0; stars ? snd.win() : snd.lose(); say(stars ? '完成！' : '這次沒成功，再試一次。');
        const i = UI.items.findIndex(k => k.id === env.id), nx = UI.items[(i + 1) % UI.items.length], all = done === UI.items.length && !before;
        o.after(run && run.wait || .9, () => { const e = mk('div', 'p-end', `<i class="st" role="img" aria-label="${stars} 顆星，滿分 3 顆">${'★'.repeat(stars)}<s>${'★'.repeat(3 - stars)}</s></i><h3>${title}</h3>${fact ? `<p>${fact}</p>` : ''}${why ? `<p class="why">${why}</p>` : ''}${all ? '<p><b>13 台全部玩過了！</b></p>' : ''}`), r = mk('div', 'p-btns'); const a = mk('button', 'pb' + (stars ? '' : ' go'), '再玩一次'), b = mk('button', 'pb' + (stars ? ' go' : ''), '下一台：' + nx.short); a.type = b.type = 'button'; a.id = 'p-again'; b.id = 'p-next'; a.onclick = () => { snd.click(); again(); }; b.onclick = () => { snd.click(); UI.select(nx.id, true); }; r.append(a, b); e.append(r); main.replaceChildren(e); main.parentNode.scrollTop = 0; });
      },
    }; return o;
  }

  let sp = null; function sprite() { if (sp) return sp; const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); sp = new T.CanvasTexture(cv); return sp; }

  function clean() { loops.forEach(l => l.end()); loops = []; timers = []; tweens = []; taps = []; res.forEach(r => r.dispose && r.dispose()); res = []; env.night(null); }
  function build() { // 每一局都從乾淨的模型開始
    clean(); node = env.fresh(); holder = new T.Group(); node.add(holder); clock = 0; view = game.view; const box = mk('div', 'p-run'); c = context(box); run = game.setup(c) || {}; return box;
  }
  function begin(box) { main.replaceChildren(box); main.parentNode.scrollTop = 0; phase = 'run'; quiet = 0; live.rest = false; env.wake(); snd.tone(440, .08, { v: .12 }); if (run.start) run.start(); }
  function again() { const box = build(); env.look(500); begin(box); }

  const it = n.it, live = {
    n, keep: game.keep || [],
    frame() { const v = view, [x0, y0, z0, x1, y1, z1] = v.box, b = new T.Box3(), p = new T.Vector3(); if (v.world) b.set(p.set(x0, y0, z0).clone(), p.set(x1, y1, z1).clone()); else { node.updateMatrixWorld(true); for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) b.expandByPoint(p.set(x, y, z).applyMatrix4(node.matrixWorld)); } const f = UI.free(); return env.frameBox(b, ((v.world ? 0 : env.FACE) + v.az) * env.DEG, v.el * env.DEG, Math.min(wide ? 50 : 14, f.w * .06), Math.min(wide ? 50 : 12, f.h * .06)); },
    tick(dt) {
      dt *= live.speed; clock += dt; const tm = timers, tw = tweens; timers = []; tweens = []; tm.forEach(t => { if ((t.t -= dt) > 0) timers.push(t); else t.f(); }); tw.forEach(w => { w.p = Math.min(1, w.p + dt / w.d); if (w.p < 1) tweens.push(w); w.f(w.p); if (w.p >= 1 && w.done) w.done(); });
      quiet = phase === 'run' || tweens.length || timers.length ? 0 : quiet + dt; live.rest = quiet > 5; // 看說明或看結果時，過幾秒就不再一直重畫，省電
      if (phase === 'run' && run.tick && dt > 0) run.tick(dt); if (run.draw) run.draw(dt); if (c) c.mirrors.forEach(f => f());
      if (shade && clock - shadeAt > .07) { shade = false; shadeAt = clock; return true; } return false;
    },
    after() {},
    // 手指點下去的位置落在哪個東西上（外框放大 12px，手指比較好點）；test 只看有沒有點到
    tap(x, y, test) { if (phase !== 'run') return false; const b = new T.Box3(), v = new T.Vector3(); let hit = null, best = 1e9; for (const t of taps) { b.setFromObject(t.obj); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < 8; i++) { const [p, q] = env.proj(v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); u0 = Math.min(u0, p); u1 = Math.max(u1, p); v0 = Math.min(v0, q); v1 = Math.max(v1, q); } const d = Math.hypot(x - (u0 + u1) / 2, y - (v0 + v1) / 2); if (x > u0 - 12 && x < u1 + 12 && y > v0 - 12 && y < v1 + 12 && d < best) { best = d; hit = t; } } if (hit && !test) { snd.click(); hit.on(); } return !!hit; },
    stop() { phase = 'off'; clean(); snd.hush(); sb.onclick = null; }, speed: 1, hold: false, rest: false, get phase() { return phase; }, get run() { return run; }, get c() { return c; },
    // 測試用：不畫畫面，直接往前跑。speed 可以放慢，hold 讓畫面不要一直重畫
    skip(sec, step = 1 / 30) { const v = live.speed; live.speed = 1; for (let t = 0; t < sec - 1e-6; t += step) live.tick(step); live.speed = v; env.look(0); },
  };
  env.use(live);
  const box = build(), intro = mk('div', 'p-intro', `<ol>${game.how.map(s => `<li><span>${s}</span></li>`).join('')}</ol>`), go = mk('button', 'pb go', '開始'); go.type = 'button'; go.id = 'p-go'; go.style.width = '100%'; go.onclick = () => begin(box); intro.append(go); if (game.note) intro.append(mk('p', 'p-note', game.note)); main.replaceChildren(intro); say(it.play[1] + '。'); $('#p-bar h2').focus({ preventScroll: true });
  return live;
}
