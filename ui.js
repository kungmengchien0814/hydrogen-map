// 清單、介紹面板、「動手玩」的進出與網址（#cnc 是介紹，#play-cnc 是動手玩）。清單和介紹不靠 3D 也能用。
{
  const { cats, items } = window.HFSDC, $ = s => document.querySelector(s), byId = Object.fromEntries(items.map(i => [i.id, i]));
  const map = $('#map'), list = $('#list'), rows = $('#rows'), detail = $('#detail'), head = $('#top'), load = $('#load'), planB = $('#b-plan');
  const wide = matchMedia('(min-width:1080px) and (min-height:541px)'), subs = {}; let cur = null, cat = null, plan = false, playing = false, no3d = false;
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), num = s => `<b class="no">${s}</b>`;
  const emit = (k, v) => (subs[k] || []).forEach(f => f(v)), on = (k, f) => (subs[k] = subs[k] || []).push(f);
  const parse = h => { const p = h.startsWith('play-'), id = p ? h.slice(5) : h; return byId[id] ? [id, p] : [null, false]; }, fromHash = () => parse(location.hash.slice(1));
  // 每台的最好成績（1 到 3 顆星）存在這個瀏覽器
  const KEY = 'hfsdc-play'; let best = {}; try { best = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const star = n => n ? `<i class="st" role="img" aria-label="${n} 顆星">${'★'.repeat(n)}<s>${'★'.repeat(3 - n)}</s></i>` : '';
  function score(id, n) { if (n > (best[id] || 0)) { best[id] = n; try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {} } marks(); return Object.keys(best).filter(k => byId[k]).length; }
  function marks() { items.forEach(i => { $(`#row-${i.id} .got`).innerHTML = star(best[i.id]); }); const n = items.filter(i => best[i.id]).length, next = items.find(i => !best[i.id]) || items[0]; $('#quest').href = '#play-' + next.id; $('#quest em').textContent = n ? `${n} / ${items.length}` : '開始玩'; $('#quest b').style.width = n / items.length * 100 + '%'; }

  $('#cats').innerHTML = [['', '全部'], ...cats].map(([k, s]) => `<button type="button" id="cat-${k || 'all'}" data-c="${k}" aria-pressed="${!k}">${s}</button>`).join('');
  rows.innerHTML = items.map(i => `<li data-c="${i.cat}"><a href="#${i.id}" id="row-${i.id}">${num(i.n)}<span>${esc(i.name)}<small>${esc(i.model)}</small></span><span class="got"></span></a></li>`).join(''); marks();

  const li = a => a.map(s => `<li>${esc(s)}</li>`).join('');
  function page(i) {
    const p = items[(i.n + items.length - 2) % items.length], n = items[i.n % items.length];
    return `<div class="bar"><a href="#overview" id="back">全部設備</a><a href="#${p.id}" aria-label="上一台：${esc(p.name)}">上一台</a><a href="#${n.id}" aria-label="下一台：${esc(n.name)}">下一台</a></div>
<header>${num(i.n)}<h2 tabindex="-1">${esc(i.name)}</h2><p>${esc(i.model)}</p></header><p class="lead">${esc(i.lead)}</p>
<a class="try" href="#play-${i.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2.5v19L21 12z"/></svg><span><strong>動手玩：${esc(i.play[0])}</strong>${esc(i.play[1])}</span>${star(best[i.id])}</a>
<div class="pics" tabindex="0" aria-label="看板照片">${i.photos.map(([f, c, w, h]) => `<figure style="--r:${(w / h).toFixed(3)}"><img src="img/${f}.webp" width="${w}" height="${h}" alt="${esc(i.name)}：${esc(c)}" decoding="async"><figcaption>${esc(c)}</figcaption></figure>`).join('')}</div>
<section><h3>規格</h3>${i.big.length ? `<ul class="big">${i.big.map(([v, u, l]) => `<li><strong>${esc(v)}${u ? ` <small>${esc(u)}</small>` : ''}</strong>${esc(l)}</li>`).join('')}</ul>` : ''}<dl>${i.spec.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
<section><h3>可以做什麼</h3><ul>${li(i.does)}</ul></section><section><h3>用在哪裡</h3><ul>${li(i.uses)}</ul></section>
<a class="next" href="#${n.id}">${num(n.n)}<span>下一台<strong>${esc(n.name)}</strong></span></a>`;
  }

  function show(id, play, first) {
    play = !!(id && play && !no3d); const same = id === cur && !first, was = playing; cur = id; playing = play; document.body.classList.toggle('open', !!id); document.body.classList.toggle('play', play); document.documentElement.classList.toggle('play', play);
    if (play) { scrollTo({ top: 0 }); $('#p-name').textContent = byId[id].play[0]; $('#p-no').textContent = byId[id].n; $('#p-say').textContent = ''; $('#p-main').innerHTML = '<p class="p-wait">準備中…</p>'; }
    if (same) { if (id && !play) { detail.innerHTML = page(byId[id]); detail.scrollTop = 0; } emit(play ? 'play' : 'quit', id); if (was && !play && !wide.matches) scrollTo({ top: 0 }); return; } rows.querySelectorAll('a').forEach(a => a.id === 'row-' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    if (id) { detail.innerHTML = page(byId[id]); detail.scrollTop = 0; } else if (!wide.matches) detail.innerHTML = '';
    if (!wide.matches && !first) scrollTo({ top: 0 }); else if (id) { const r = $('#row-' + id); if (r && wide.matches) r.scrollIntoView({ block: 'nearest' }); }
    if (!first) { emit('select', id); if (play) emit('play', id); else if (id && !wide.matches) detail.querySelector('h2').focus({ preventScroll: true }); }
  }
  function select(id, play = false) { play = play === true && !no3d; if (id === cur && play === playing) { if (id && !play && !wide.matches) scrollTo({ top: 0 }); return; } show(id, play); try { const [a, b] = fromHash(); if (a !== id || b !== play) location.hash = id ? (play ? 'play-' : '') + id : 'overview'; } catch (e) {} }
  addEventListener('hashchange', () => { const [id, p] = fromHash(); if (id !== cur || p !== playing) show(id, p); });
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const h = a.getAttribute('href').slice(1), [id, p] = parse(h); if (h === 'overview' || id) { e.preventDefault(); select(id, p); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && cur) select(playing ? cur : null); });
  $('#p-exit').addEventListener('click', () => select(cur));

  $('#cats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c || null; $('#cats').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); rows.querySelectorAll('li').forEach(l => l.hidden = !!cat && l.dataset.c !== cat); emit('filter', cat); });
  const setPlan = p => { plan = p; planB.setAttribute('aria-pressed', p); document.body.classList.toggle('plan', planB.getAttribute('aria-pressed') === 'true'); planB.textContent = p ? '立體圖' : '平面圖'; };
  planB.addEventListener('click', () => { setPlan(!plan); if (cur) { cur = null; playing = false; document.body.classList.remove('open'); try { location.hash = 'overview'; } catch (e) {} rows.querySelectorAll('a').forEach(a => a.removeAttribute('aria-current')); } emit('plan', plan); });
  $('#b-home').addEventListener('click', () => { if (cur) select(null); else emit('home'); });
  $('#b-in').addEventListener('click', () => emit('zoom', .75)); $('#b-out').addEventListener('click', () => emit('zoom', 1.33));
  wide.addEventListener('change', () => { if (!cur) detail.innerHTML = ''; emit('layout'); });

  window.HFUI = {
    on, emit, select, setPlan, selected: () => cur, playing: () => playing, isWide: () => wide.matches, score, best: id => best[id] || 0, items,
    // 地圖上沒被面板遮住的範圍
    free() { const m = map.getBoundingClientRect(); if (playing) { const t = $('#p-top'), l = wide.matches ? list.offsetWidth : 0, r = wide.matches ? $('#play').offsetWidth : 0, y = getComputedStyle(t).position === 'fixed' ? t.offsetHeight : wide.matches ? 20 : 0; return { x: l, y, w: m.width - l - r, h: m.height - y - (wide.matches ? 20 : 0) }; } if (wide.matches) { const l = list.offsetWidth, r = cur ? detail.offsetWidth : 0; return { x: l, y: 64, w: m.width - l - r, h: m.height - 88 }; } const h = cur ? 12 : head.offsetHeight; return { x: 0, y: h, w: m.width, h: m.height - h - 6 }; },
    // 標示要避開的按鈕
    blocks() { const m = map.getBoundingClientRect(), r = $('#tools').getBoundingClientRect(); return [[r.left - m.left, r.top - m.top, r.right - m.left, r.bottom - m.top]]; },
    ready() { load.remove(); document.body.classList.add('ready'); },
    fail() { no3d = true; load.textContent = '這個瀏覽器無法顯示 3D 地圖，設備清單和介紹仍可使用。'; document.body.classList.add('no3d'); if (playing) show(cur, false); },
    playFail() { $('#p-main').innerHTML = '<p class="p-wait">這一台暫時打不開，請重新整理頁面再試一次。</p>'; },
  };
  show(...fromHash(), true);
  { const ps = $('#play'), fit = () => document.body.style.setProperty('--ph', ps.offsetHeight + 'px'); new ResizeObserver(fit).observe(ps); }
  setTimeout(() => { if (load.isConnected && !document.body.classList.contains('no3d')) load.textContent = '3D 地圖還在載入，可以先看設備清單。'; }, 6000);
}
