(async () => {
  // 所有文案和点位都在 content.json 里，改那个文件就行。
  // 点位的 x / y 是星星在插画上的位置（占宽高的百分比），已避开人物；
  // key 写进 NFC 标签和二维码的网址：?spot=1&k=3046db
  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const localFile = location.protocol === 'file:';
  const DEMO = localFile || params.has('demo');
  function loadOfflineContent() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'content-preview.js';
      script.onload = () => window.airstarPreviewContent ? resolve(window.airstarPreviewContent) : reject();
      script.onerror = reject;
      document.head.append(script);
    });
  }
  let T;
  try {
    if (localFile) T = await loadOfflineContent();
    else {
      const copy = await fetch('content.json', { cache: 'no-cache' });
      if (!copy.ok) throw new Error(String(copy.status));
      T = await copy.json();
    }
  } catch (e) {
    const t = $('#toast'); t.textContent = '文案加载失败，请刷新重试'; t.classList.add('show');
    return;
  }
  const SPOTS = T.spots;
  const BG = 'assets/bg.jpg?v=8';
  const TITLE = 'assets/title.png?v=2'; // 「千里又万里」手写标题，蓝色透明底
  const STORE = DEMO ? 'airstar-water-demo' : 'airstar-v2';
  const STAR = 'M0-16C2-5 5-2 16 0C5 2 2 5 0 16C-2 5-5 2-16 0C-5-2-2-5 0-16Z';
  const SERIF = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC",serif';
  const SANS = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  const byId = Object.fromEntries(SPOTS.map(s => [s.id, s]));

  // 「第几位」计数：Abacus 免费计数服务，每次 hit 加一并返回当前值；演示模式用单独的命名空间，不污染正式数据
  const COUNTER = `https://abacus.jasoncameron.dev/hit/${DEMO ? 'aircans-airstar-demo' : 'aircans-airstar'}/`;
  async function hit(key) {
    if (localFile) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await fetch(COUNTER + key, { signal: ctrl.signal, cache: 'no-store' });
      const v = (await r.json()).value;
      return Number.isFinite(v) ? v : null;
    } catch (e) { return null; } finally { clearTimeout(timer); }
  }

  // 预览窗口、无痕模式等环境里 localStorage 可能不可用，退回到内存存储
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } },
    set(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch (e) {} },
    clear() { try { localStorage.removeItem(STORE); } catch (e) {} }
  };
  // state = { stars: { '1': { t: 时间戳 } }, all: 第几位集齐, name: 用户 ID（'' 为匿名，未填过时没有这个字段） }
  let state = Object.assign({ stars: {}, all: null }, store.get());
  const save = () => store.set(state);

  // 文案工具：tpl 把 {name} 这类占位符换成实际值；html 版会先转义文案，再把占位符换成传入的 HTML
  const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const tpl = (str, vars = {}) => String(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const tplHtml = (str, vars = {}) => esc(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const pick = path => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T);
  const num = n => n.toLocaleString('zh-CN');

  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = pick(el.dataset.t) ?? ''; });
  document.querySelectorAll('[data-t-attr]').forEach(el => el.dataset.tAttr.split(';').forEach(pair => {
    const [attr, path] = pair.split(':');
    el.setAttribute(attr, pick(path) ?? '');
  }));
  $('#howSteps').innerHTML = T.sheet.howSteps.map(t => `<li>${esc(t)}</li>`).join('');
  $('#demoSpots').innerHTML = SPOTS.map(s => `<button data-spot="${esc(s.id)}">${esc(s.name)}</button>`).join('');

  $('#stars').innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<radialGradient id="gold"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#E6F6FF"/><stop offset="1" stop-color="#7EC4EE"/></radialGradient>' +
    '<radialGradient id="haloG"><stop offset="0" stop-color="#F2FBFF" stop-opacity=".95"/><stop offset=".3" stop-color="#C9EBFC" stop-opacity=".8"/><stop offset=".6" stop-color="#6FBDF0" stop-opacity=".4"/><stop offset="1" stop-color="#8FCFF5" stop-opacity="0"/></radialGradient>' +
    '</defs></svg>' +
    SPOTS.map(s =>
      `<div class="star" data-id="${s.id}" style="--x:${s.x}%;--y:${s.y}%">` +
      `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle class="halo" r="34" fill="url(#haloG)"/><circle class="ring" r="9"/><path class="core" d="${STAR}"/></svg>` +
      `<span class="star-label">${esc(s.name)}</span></div>`).join('');

  const pad = n => String(n).padStart(2, '0');
  const fmt = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const litCount = () => SPOTS.filter(s => state.stars[s.id]).length;
  const water = createWaterSurface($('#sky'), SPOTS);
  let arrivalTimer, rankGeneration = 0;
  function render(arrival) {
    const n = litCount();
    $('#count').innerHTML = tplHtml(T.sky.count, { n: `<b>${n}</b>`, total: SPOTS.length });
    document.querySelectorAll('.star').forEach(g => {
      g.classList.toggle('lit', !!state.stars[g.dataset.id]);
    });
    $('#list').innerHTML = SPOTS.map(s => {
      const r = state.stars[s.id];
      return `
      <div class="row${r ? ' lit' : ''}">
        <div><b>${esc(s.name)}</b><small>${esc(s.place)}</small></div>
        <span class="st">${r ? `${esc(T.sheet.statusLit)}<small>${fmt(r.t)}</small>` : esc(T.sheet.statusPending)}</span>
      </div>`;
    }).join('');
    $('#cta').hidden = n < SPOTS.length;
    return water.sync(state.stars, arrival);
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  async function light(id) {
    const spot = byId[id];
    if (!spot) return toast(T.toast.unknownSpot);
    if (state.stars[id]) return toast(tpl(T.toast.already, { name: spot.name }));
    state.stars[id] = { t: Date.now() };
    save();
    const {reveal, hold} = render(id);
    const g = document.querySelector(`.star[data-id="${id}"]`);
    g.classList.remove('pop');
    void g.getBoundingClientRect();
    g.classList.add('pop');
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}

    const count = litCount();
    const done = count === SPOTS.length;
    // 集齐时先去拿「第几位」，弹窗出现期间请求在后台进行
    const generation = rankGeneration;
    if (done) rankReq = hit('all').then(v => { if (generation === rankGeneration) { state.all = v; save(); } });
    clearTimeout(arrivalTimer);
    arrivalTimer = setTimeout(() => {
      water.settle();
      if (hold) arrivalTimer = setTimeout(() => showLit(spot, count, done), hold);
      else showLit(spot, count, done);
    }, reveal);
  }

  // ---------- 点亮弹窗：站名 + 这一站的歌词 + 去下一站 ----------
  let rankReq = Promise.resolve();
  function showLit(spot, count, done) {
    const M = T.litModal;
    const rest = SPOTS.filter(s => !state.stars[s.id]);
    $('#litEyebrow').textContent = tpl(M.eyebrow, { count, total: SPOTS.length });
    $('#litName').textContent = spot.name;
    $('#litLyric').textContent = spot.lyric || '';
    $('#litDots').innerHTML = SPOTS.map(s =>
      `<i class="${state.stars[s.id] ? 'on' : ''}${s.id === spot.id ? ' now' : ''}"></i>`).join('');
    $('#litNext').textContent = done ? M.finish : M.next;
    $('#litLeft').textContent = done ? M.finishNote : tpl(M.left, { left: rest.length, names: rest.map(s => s.name).join(' · ') });
    const m = $('#lit');
    m.dataset.done = done ? '1' : '';
    m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
  function hideLit() { $('#lit').classList.remove('show'); document.body.style.overflow = ''; }
  $('#litNext').onclick = async () => {
    const done = $('#lit').dataset.done;
    hideLit();
    if (done) toResult();
  };

  // ---------- 填写 ID 弹窗：集齐后、看结果图前填一次，可以匿名 ----------
  let idDone = null;
  function askId() {
    $('#idNote').textContent = T.idModal.note;
    $('#idNote').classList.remove('warn');
    $('#idInput').value = state.name || '';
    const m = $('#idm');
    m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
    document.body.style.overflow = 'hidden';
    return new Promise(ok => { idDone = ok; });
  }
  function setId(name) {
    state.name = name; save(); resultUrl = '';
    $('#idm').classList.remove('show'); document.body.style.overflow = '';
    if (idDone) { idDone(); idDone = null; }
  }
  $('#idForm').onsubmit = e => {
    e.preventDefault();
    const name = $('#idInput').value.trim().replace(/^[@＠]+/, '').trim();
    if (!name) { $('#idNote').textContent = T.idModal.empty; $('#idNote').classList.add('warn'); return $('#idInput').focus(); }
    $('#idInput').blur();
    setId(name);
  };
  $('#idAnon').onclick = () => setId('');

  async function toResult() {
    if (state.name === undefined) await askId();
    await rankReq;
    showDone();
  }
  $('#lit').onclick = e => { if (e.target.id === 'lit' && $('#lit').dataset.done === '0') hideLit(); };

  // ---------- 结果图：用同一张插画做底，文字和星星都放在人物以外的留白处 ----------
  const loadImg = src => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });

  function glowText(ctx, text, x, y, { size, font = SERIF, italic = false, color = '#1d4657', spacing = 0, glow = 16 }) {
    ctx.font = `${italic ? 'italic ' : ''}${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(255,255,255,.95)';
    ctx.shadowBlur = glow;
    for (let k = 0; k < 2; k++) {
      let cx = x;
      if (!spacing) ctx.fillText(text, cx, y);
      else for (const ch of text) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + spacing; }
    }
    ctx.shadowBlur = 0;
    let w = ctx.measureText(text).width;
    if (spacing) w += spacing * [...text].length;
    return w;
  }

  function wash(ctx, x, y, rx, ry, a) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(.6, `rgba(255,255,255,${a * .6})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  function drawStar(ctx, cx, cy, s) {
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 3.2);
    halo.addColorStop(0, 'rgba(242,251,255,.95)');
    halo.addColorStop(.4, 'rgba(150,210,245,.6)');
    halo.addColorStop(1, 'rgba(185,225,247,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, s * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(s / 16, s / 16);
    const p = new Path2D(STAR);
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 16);
    fill.addColorStop(0, '#fff'); fill.addColorStop(.45, '#E6F6FF'); fill.addColorStop(1, '#7EC4EE');
    ctx.shadowColor = 'rgba(90,175,230,.95)'; ctx.shadowBlur = 30;
    ctx.fillStyle = fill; ctx.fill(p);
    ctx.shadowBlur = 0; ctx.lineWidth = 1.2; ctx.strokeStyle = '#ffffff'; ctx.stroke(p);
    ctx.restore();
  }

  async function makeResult() {
    const [img, title] = await Promise.all([loadImg(BG), loadImg(TITLE)]);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const W = 1080, H = Math.round(W * img.height / img.width);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    const L = W * .06;

    // 左上留白：标题（人物头部从画面 40% 宽度往右才开始）
    wash(ctx, W * .2, H * .1, W * .34, H * .1, .6);
    const R = T.result;
    glowText(ctx, tpl(R.eyebrow, { total: SPOTS.length }), L, H * .05, { size: 22, font: 'Georgia,serif', italic: true, color: '#477F9A', spacing: 3 });
    R.title.forEach((t, i) => glowText(ctx, t, L, H * (.1 + i * .048), { size: 66, spacing: 6 }));

    // 三颗星，位置和星图页一致
    SPOTS.forEach(s => {
      const x = W * s.x / 100, y = H * s.y / 100;
      drawStar(ctx, x, y, W * .034);
      ctx.font = `24px ${SERIF}`;
      const w = ctx.measureText(s.name).width + 4 * [...s.name].length;
      glowText(ctx, s.name, x - w / 2, y + W * .075, { size: 24, color: '#2f6f8f', spacing: 4 });
    });

    // 左下留白：第几位 + 打卡记录 + 寄语引导 + 署名
    wash(ctx, W * .22, H * .8, W * .4, H * .22, .62);
    let y = H * .64;
    if (state.name) {
      // @ 用斜体西文，名字用正体（中文不做斜体）；太长时先缩小字号，再截断加省略号，不压到人物
      const max = W * .3;
      const width = (name, size) => {
        ctx.font = `italic ${size}px Georgia,serif`; const a = ctx.measureText(R.idPrefix).width;
        ctx.font = `${size}px ${SERIF}`; return a + 5 + ctx.measureText(name).width + 2 * [...name].length;
      };
      let name = state.name, size = 26;
      while (size > 20 && width(name, size) > max) size -= 2;
      while ([...name].length > 1 && width(name, size) > max) name = [...name].slice(0, -2).join('') + '…';
      const py = y - H * .034;
      const aw = glowText(ctx, R.idPrefix, L, py, { size, font: 'Georgia,serif', italic: true, color: '#3d86ad', glow: 14 });
      glowText(ctx, name, L + aw + 5, py, { size, color: '#3d86ad', spacing: 2, glow: 14 });
    }
    if (state.all) {
      glowText(ctx, R.rankBefore, L, y, { size: 30, spacing: 4 });
      y += H * .062;
      const dw = glowText(ctx, R.rankPrefix, L, y, { size: 34, spacing: 2 });
      const nw = glowText(ctx, num(state.all), L + dw + 10, y, { size: 104, font: 'Georgia,serif', italic: true, color: '#3d86ad', glow: 20 });
      glowText(ctx, R.rankSuffix, L + dw + nw + 24, y, { size: 34, spacing: 2 });
      y += H * .038;
      glowText(ctx, R.rankAfter, L, y, { size: 30, spacing: 4 });
    } else {
      glowText(ctx, R.noRank, L, y + H * .04, { size: 34, spacing: 3 });
      y += H * .07;
    }
    y += H * .022;
    ctx.fillStyle = 'rgba(41,79,98,.35)';
    ctx.fillRect(L, y, W * .3, 1.5);
    SPOTS.forEach((s, i) => {
      const r = state.stars[s.id] || {};
      const ry = y + H * .026 + i * H * .022;
      glowText(ctx, `${s.name}  ${fmt(r.t || Date.now())}`, L, ry, { size: 20, font: SANS, color: '#294F62' });
    });
    y += H * .026 + SPOTS.length * H * .022 + H * .02;
    R.invite.forEach((t, i) =>
      glowText(ctx, t, L, y + i * H * .024, { size: 25, spacing: 2 }));

    glowText(ctx, R.footer, L, H * .948, { size: 23, spacing: 3 });
    glowText(ctx, R.credits, L, H * .948 + 32, { size: 17, font: `Georgia,${SERIF}`, color: '#477F9A', spacing: 1 });

    // 右下角：「千里又万里」标题，可以压在人物腿部
    const tw = W * .5, th = tw * title.height / title.width;
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,.95)'; ctx.shadowBlur = 18;
    ctx.drawImage(title, W - tw - W * .07, H - th - H * .05, tw, th);
    ctx.restore();

    return c.toDataURL('image/jpeg', .9);
  }

  let resultUrl = '';
  async function showDone() {
    $('#done').classList.add('show');
    document.body.style.overflow = 'hidden';
    $('#doneRank').innerHTML = state.all ? tplHtml(T.done.rank, { rank: `<b>${num(state.all)}</b>` }) : esc(T.done.noRank);
    if (!resultUrl) {
      try {
        resultUrl = await makeResult();
        $('#resultImg').src = resultUrl;
        $('#resultLoading').hidden = true;
      } catch (e) {
        $('#resultLoading').textContent = localFile ? '请使用本地网页预览生成结果图' : T.done.failed;
      }
    }
  }
  function hideDone() { $('#done').classList.remove('show'); document.body.style.overflow = ''; }

  $('#closeDone').onclick = hideDone;
  $('#viewResult').onclick = toResult;
  $('#saveImg').onclick = () => {
    if (!resultUrl) return;
    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = T.result.fileName;
    document.body.appendChild(a); a.click(); a.remove();
    toast(T.toast.saveHint);
  };

  // 演示模式：网址加 ?demo=1 显示底部模拟按钮，计数走单独的演示命名空间
  if (DEMO) {
    $('#demo').hidden = false;
    document.querySelectorAll('#demo [data-spot]').forEach(b => b.onclick = () => light(b.dataset.spot));
    $('#reset').onclick = () => {
      clearTimeout(arrivalTimer); ++rankGeneration; rankReq = Promise.resolve();
      state = { stars: {}, all: null }; resultUrl = '';
      $('#idm').classList.remove('show'); idDone = null;
      $('#resultImg').removeAttribute('src'); $('#resultLoading').hidden = false; $('#resultLoading').textContent = T.done.loading;
      store.clear(); hideLit(); hideDone(); render(); toast(T.toast.reset);
    };
  }

  render();

  // NFC 标签 / 二维码打开 ?spot=1&k=xxxx 时自动点亮对应的星
  const spot = params.get('spot');
  if (spot) {
    const ok = byId[spot] && params.get('k') === byId[spot].key;
    try { history.replaceState(null, '', location.pathname + (DEMO ? '?demo=1' : '')); } catch (e) {}
    setTimeout(() => ok ? light(spot) : toast(T.toast.invalidLink), 600);
  }
})();
