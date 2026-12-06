/* 工作项目（只读）· 5. 渲染与交互
   ------------------------------------------------------------------
   和 index.html 读同一份数据（config.js 里的 项目.json），但：
   · 标题 / 正文都是纯文本，不能编辑
   · 没有新建、删除、上传附件的入口
   · 只保留：搜索、折叠展开、看附件（大图 / 悬浮预览）
   依赖：config.js（OSS 地址）、util.js（工具）、data.js（读数据、折叠状态） */

window.P = window.P || {};

(function (P) {
  'use strict';

  const S = P.state;
  const $ = P.$;
  const esc = P.esc;
  const listEl = $('list');
  const navEl = $('nav');

  /* ---------- 正文安全渲染（和编辑页同一套规则） ---------- */
  function cleanHtml(html) {
    return String(html == null ? '' : html)
      .replace(/<\s*(script|style|iframe|object|embed)[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
      .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
      .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
      .replace(/javascript:/gi, '');
  }

  function bodyHtml(raw) {
    const t = String(raw == null ? '' : raw);
    if (!t) return '';
    if (/<\/?[a-z][^>]*>/i.test(t)) return cleanHtml(t);
    return esc(t).replace(/\n/g, '<br>');
  }

  const titleText = o => (o.title || '').trim() || '未命名';

  /* ---------- 附件 ---------- */
  const CLIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 2v6h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const attName = key => String(key).replace(/^files\//, '');
  const isImg = key => /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(attName(key));

  /* ---------- 和编辑页共用的两个本机状态 ---------- */
  // 哪些正文被用户调过行高
  let bodyLines = {};
  try {
    const raw = localStorage.getItem('proj.bodyLines');
    const obj = raw ? JSON.parse(raw) : {};
    bodyLines = (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch (e) { bodyLines = {}; }

  // 哪些卡片的附件行是收起的
  let attsHidden = new Set();
  try {
    const raw = localStorage.getItem('proj.attsHidden');
    const arr = raw ? JSON.parse(raw) : [];
    attsHidden = new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch (e) { attsHidden = new Set(); }

  const isAttsHidden = id => attsHidden.has(String(id));

  function saveAttsHidden() {
    try { localStorage.setItem('proj.attsHidden', JSON.stringify(Array.from(attsHidden))); } catch (e) { /* 忽略 */ }
  }

  function toggleAtts(id) {
    const k = String(id);
    if (attsHidden.has(k)) attsHidden.delete(k); else attsHidden.add(k);
    saveAttsHidden();
    return !attsHidden.has(k);
  }

  /** 正文右下角：附件数 + 收放按钮（有附件才显示） */
  function bodyTools(id, atts) {
    if (!atts || !atts.length) return '';
    const hidden = isAttsHidden(id);
    return '<div class="body-tools">'
      + '<span class="att-count" title="这条有 ' + atts.length + ' 个附件">'
      + CLIP + '<b>' + atts.length + '</b></span>'
      + '<button class="atts-toggle" data-toggleatts="' + esc(id) + '" type="button" title="'
      + (hidden ? '展开附件' : '收起附件') + '">' + (hidden ? '▸' : '▾') + '</button>'
      + '</div>';
  }

  /** 按编辑页记下的行数把正文框高度还原 */
  function lineMetrics(el) {
    const cs = getComputedStyle(el);
    return {
      lh: parseFloat(cs.lineHeight) || 32,
      pad: parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 2
    };
  }

  function applyBodyLines() {
    Array.prototype.forEach.call(listEl.querySelectorAll('.b-in'), el => {
      const card = el.closest('.ss') || el.closest('.sub') || el.closest('.proj');
      const id = card && (card.dataset.ssid || card.dataset.sid || card.dataset.pid);
      const n = id ? bodyLines[String(id)] : 0;
      if (!n) return;
      const m = lineMetrics(el);
      el.style.minHeight = (m.lh * n + m.pad) + 'px';
    });
  }

  function attHtml(key) {
    const name = attName(key);
    const url = P.keyUrl(key);
    if (isImg(key)) {
      return '<span class="att img"><img src="' + esc(url) + '" alt="' + esc(name)
        + '" data-view="' + esc(url) + '" loading="lazy"></span>';
    }
    return '<a class="att" href="' + esc(url) + '" target="_blank" rel="noopener"'
      + ' title="' + esc(name) + '" data-url="' + esc(url) + '" data-name="' + esc(name) + '">'
      + CLIP + '<span class="att-name">' + esc(name) + '</span></a>';
  }

  function attsHtml(atts, id) {
    if (!atts || !atts.length) return '';
    const cls = 'atts-row' + (isAttsHidden(id) ? ' collapsed' : '');
    return '<div class="' + cls + '"><div class="atts">' + atts.map(attHtml).join('') + '</div></div>';
  }

  /* ---------- 三层卡片（只读版） ---------- */
  function foldBtn(id) {
    return '<button class="fold-btn" data-fold type="button" title="收起 / 展开">'
      + (P.isFolded(id) ? '▸' : '▾') + '</button>';
  }

  function foldedChip(cls, attrs, o) {
    return '<div class="' + cls + ' folded' + (o.done ? ' is-done' : '') + '" ' + attrs + ' data-expand="1">'
      + '<button class="fold-btn" data-fold type="button">▸</button>'
      + '<span class="t-txt">' + esc(titleText(o)) + '</span>'
      + '</div>';
  }

  function ssHtml(p, s, ss) {
    const d = 'data-pid="' + esc(p.id) + '" data-sid="' + esc(s.id) + '" data-ssid="' + esc(ss.id) + '"';
    if (P.isFolded(ss.id)) return foldedChip('ss', d, ss);
    return '<div class="ss' + (ss.done ? ' is-done' : '') + '" ' + d + '>'
      + '<div class="ss-head">' + foldBtn(ss.id)
      + '<div class="t-in ro-title">' + esc(ss.title) + '</div>'
      + '</div>'
      + '<div class="body-wrap"><div class="b-in ro-body">' + bodyHtml(ss.body) + '</div>' + bodyTools(ss.id, ss.atts) + '</div>'
      + attsHtml(ss.atts, ss.id)
      + '</div>';
  }

  function subHtml(p, s) {
    const d = 'data-pid="' + esc(p.id) + '" data-sid="' + esc(s.id) + '"';
    if (P.isFolded(s.id)) return foldedChip('sub', d, s);
    return '<div class="sub' + (s.done ? ' is-done' : '') + '" ' + d + '>'
      + '<div class="sub-head">' + foldBtn(s.id)
      + '<div class="t-in ro-title">' + esc(s.title) + '</div>'
      + '</div>'
      + '<div class="body-wrap"><div class="b-in ro-body">' + bodyHtml(s.body) + '</div>' + bodyTools(s.id, s.atts) + '</div>'
      + attsHtml(s.atts, s.id)
      + '<div class="ss-list">' + s.children.map(x => ssHtml(p, s, x)).join('') + '</div>'
      + '</div>';
  }

  function projHtml(p) {
    const d = 'data-pid="' + esc(p.id) + '"';
    if (P.isFolded(p.id)) return foldedChip('proj', d, p);
    return '<div class="proj' + (p.done ? ' is-done' : '') + '" ' + d + '>'
      + '<div class="proj-head">' + foldBtn(p.id)
      + '<div class="t-in ro-title">' + esc(p.title) + '</div>'
      + '</div>'
      + '<div class="body-wrap"><div class="b-in ro-body">' + bodyHtml(p.body) + '</div>' + bodyTools(p.id, p.atts) + '</div>'
      + attsHtml(p.atts, p.id)
      + '<div class="subs">' + p.children.map(s => subHtml(p, s)).join('') + '</div>'
      + '</div>';
  }

  /* ---------- 左侧导航 ---------- */
  function renderNav() {
    if (!S.DATA.projects.length) {
      navEl.innerHTML = '<div class="nav-empty">还没有内容</div>';
      return;
    }
    navEl.innerHTML = S.DATA.projects.map(p => {
      const t = titleText(p);
      return '<button class="nav-item" data-goto="' + esc(p.id) + '" title="' + esc(t) + '">'
        + esc(t)
        + (p.children.length ? '<span class="nav-n">·' + p.children.length + '</span>' : '')
        + '</button>';
    }).join('');
  }

  /* ---------- 搜索 + 总渲染 ---------- */
  function hit(p) {
    const q = S.query.trim().toLowerCase();
    if (!q) return true;
    const plain = s => String(s == null ? '' : s).replace(/<[^>]*>/g, ' ');
    const row = o => [o.title, plain(o.body)].concat(o.atts.map(attName));
    const hay = row(p)
      .concat(p.children.reduce((a, s) => a.concat(row(s), s.children.reduce((b, ss) => b.concat(row(ss)), [])), []))
      .join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }

  function render() {
    renderNav();
    const shown = S.DATA.projects.filter(hit);
    if (!shown.length) {
      listEl.innerHTML = '<div class="empty">'
        + (S.DATA.projects.length ? '没有符合条件的内容。' : '云端还没有内容。') + '</div>';
      return;
    }
    listEl.innerHTML = shown.map(projHtml).join('');
    applyBodyLines();          // 编辑页调过的正文高度要复原
    syncFoldAll();
  }

  /* ---------- 折叠 ---------- */
  function allIds() {
    const ids = [];
    S.DATA.projects.forEach(p => {
      ids.push(p.id);
      p.children.forEach(s => {
        ids.push(s.id);
        s.children.forEach(ss => ids.push(ss.id));
      });
    });
    return ids.map(String);
  }

  function syncFoldAll() {
    const b = $('foldAll');
    if (!b) return;
    const ids = allIds();
    const anyOpen = ids.some(id => !P.folded.has(id));
    b.textContent = anyOpen ? '⌃' : '⌄';
    b.title = anyOpen ? '全部收起' : '全部展开';
  }

  function toggleFold(card) {
    const id = card.dataset.ssid || card.dataset.sid || card.dataset.pid;
    if (!id) return;
    const k = String(id);
    if (P.folded.has(k)) P.folded.delete(k); else P.folded.add(k);
    P.saveFolded();
    render();
  }

  listEl.addEventListener('click', e => {
    const t = e.target;

    const img = t.closest('img[data-view]');
    if (img) {
      $('viewerImg').src = img.dataset.view;
      $('viewer').hidden = false;
      return;
    }

    // 正文右下角：切开 / 合上附件行（只是本地显示，不改数据）
    const at = t.closest('[data-toggleatts]');
    if (at) {
      const show = toggleAtts(at.dataset.toggleatts);
      const card = at.closest('.ss') || at.closest('.sub') || at.closest('.proj');
      const row = card && card.querySelector(':scope > .atts-row');
      if (row) row.classList.toggle('collapsed', !show);
      at.textContent = show ? '▾' : '▸';
      at.title = show ? '收起附件' : '展开附件';
      return;
    }

    const fb = t.closest('[data-fold]');
    if (fb) {
      const card = fb.closest('.ss') || fb.closest('.sub') || fb.closest('.proj');
      if (card) toggleFold(card);
      return;
    }

    const exp = t.closest('[data-expand]');
    if (exp) toggleFold(exp);
    return;
  });

  $('foldAll').addEventListener('click', () => {
    const ids = allIds();
    if (!ids.length) return;
    const anyOpen = ids.some(id => !P.folded.has(id));
    ids.forEach(id => { if (anyOpen) P.folded.add(id); else P.folded.delete(id); });
    P.saveFolded();
    render();
  });

  navEl.addEventListener('click', e => {
    const b = e.target.closest('[data-goto]');
    if (!b) return;
    const box = listEl.querySelector('.proj[data-pid="' + b.dataset.goto + '"]');
    if (box) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });

  $('search').addEventListener('input', e => { S.query = e.target.value; render(); });

  /* ---------- 图片大图 ---------- */
  $('viewer').addEventListener('click', () => {
    $('viewer').hidden = true;
    $('viewerImg').src = '';
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('viewer').hidden) {
      $('viewer').hidden = true;
      $('viewerImg').src = '';
    }
  });

  /* ---------- 附件悬浮预览（PDF / Word / Excel） ---------- */
  const tipEl = $('file-tip');
  let tipTimer = null, tipShow = null, tipOn = false, tipAnchor = null;

  function tipHtml(url, name) {
    const u = String(url || '');
    if (/\.pdf($|[?#])/i.test(u)) {
      return '<iframe src="' + esc(u) + '#toolbar=1&view=FitH" title="PDF 预览"></iframe>';
    }
    if (/\.(docx?|xlsx?|pptx?)($|[?#])/i.test(u)) {
      return '<iframe src="https://view.officeapps.live.com/op/embed.aspx?src='
        + encodeURIComponent(u) + '" title="Office 预览"></iframe>';
    }
    return '<p class="file-tip-hint">' + esc(name || '')
      + '<br>（这种文件不能内嵌预览，点一下用新窗口打开）</p>';
  }

  function hideTip() {
    clearTimeout(tipShow);
    tipEl.hidden = true;
    tipEl.innerHTML = '';
    tipAnchor = null;
    tipOn = false;
  }

  function placeTip(row) {
    const r = row.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    let left = r.right + 10;
    if (left + t.width > window.innerWidth - 8) left = Math.max(8, r.left - t.width - 10);
    let top = r.top;
    if (top + t.height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - t.height - 8);
    tipEl.style.left = left + 'px';
    tipEl.style.top = top + 'px';
  }

  document.addEventListener('mouseover', e => {
    const el = e.target.closest('.att[data-url]');
    if (!el) return;
    if (tipAnchor === el && !tipEl.hidden) return;
    clearTimeout(tipTimer);
    clearTimeout(tipShow);
    tipAnchor = el;
    tipShow = setTimeout(function () {
      if (tipAnchor !== el || !el.isConnected) return;
      tipEl.innerHTML = tipHtml(el.dataset.url, el.dataset.name || '');
      tipEl.hidden = false;
      placeTip(el);
    }, 220);
  });

  document.addEventListener('mouseout', e => {
    if (e.target.closest('.att[data-url]')) {
      clearTimeout(tipShow);
      tipTimer = setTimeout(function () { if (!tipOn) hideTip(); }, 260);
    }
  });

  tipEl.addEventListener('mouseenter', () => { tipOn = true; clearTimeout(tipTimer); });
  tipEl.addEventListener('mouseleave', () => { tipOn = false; hideTip(); });
  window.addEventListener('scroll', () => { if (!tipOn) hideTip(); }, true);

  /* ---------- 载入 ---------- */
  async function loadAll() {
    P.setStatus('读取中…');
    try {
      S.DATA = await P.readData();
      P.setStatus(S.DATA.updated ? '已同步 ' + S.DATA.updated.slice(0, 16) : '已同步（还没有数据）');
      render();
    } catch (e) {
      P.setStatus('读取失败');
      listEl.innerHTML = '<div class="empty">读取云端失败：' + esc(e.message)
        + '<br>请检查网络，或 bucket 是否允许公开读。</div>';
    }
  }

  $('reload').addEventListener('click', loadAll);
  loadAll();
})(window.P);
