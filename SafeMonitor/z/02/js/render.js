/* 工作项目 · 4. 渲染
   左侧导航（项目标题列表）、三层卡片 HTML、搜索过滤、内容框自动撑高 */

window.P = window.P || {};

(function (P) {
  'use strict';

  const S = P.state;
  const esc = P.esc;
  const listEl = P.$('list');
  const navEl = P.$('nav');

  /* ---------- 左侧导航 ---------- */
  const navTitle = p => (p.title || '').trim() || '未命名项目';

  /** 左边那一列：我加过的项目标题（有子项目就跟一个数字） */
  function renderNav() {
    if (!S.DATA.projects.length) {
      navEl.innerHTML = '<div class="nav-empty">还没有项目</div>';
      return;
    }
    navEl.innerHTML = S.DATA.projects.map(p => {
      const t = navTitle(p);
      return '<button class="nav-item" data-goto="' + esc(p.id) + '" title="' + esc(t) + '" draggable="true">'
        + esc(t)
        + (p.children.length ? '<span class="nav-n">·' + p.children.length + '</span>' : '')
        + '</button>';
    }).join('');
  }

  /** 点导航里的标题 → 滚到那张卡 */
  function gotoProject(pid) {
    const box = listEl.querySelector('.proj[data-pid="' + pid + '"]');
    if (!box) return;
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    Array.prototype.forEach.call(navEl.children, c => {
      c.classList.toggle('on', c.dataset.goto === pid);
    });
  }

  /* ---------- 正文：可编辑富文本 ---------- */
  /** 去掉危险标签 / 事件属性（数据是自己上传的，但粘贴进来的东西得防一下） */
  function cleanHtml(html) {
    return String(html == null ? '' : html)
      .replace(/<\s*(script|style|iframe|object|embed)[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
      .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
      .replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
      .replace(/javascript:/gi, '');
  }

  /** 存着的 body → 显示用的 HTML：已经是 HTML 就直接用；老数据是纯文本就按行转 */
  function bodyHtml(raw) {
    const t = String(raw == null ? '' : raw);
    if (!t) return '';
    if (/<\/?[a-z][^>]*>/i.test(t)) return cleanHtml(t);
    return esc(t).replace(/\n/g, '<br>');
  }

  /** 从编辑框取出要保存的 HTML（空内容存空串，别存一个 <br>） */
  function bodyOut(el) {
    const html = el.innerHTML || '';
    if (!html.trim() || /^(<br\s*\/?>|\s|&nbsp;)*$/i.test(html)) return '';
    return cleanHtml(html);
  }

  /* ---------- 正文右下角的工具：附件行收放 + 附件数量 ---------- */
  const ATTS_KEY = 'proj.attsHidden';        // 哪些卡片的附件行是收起的（只记本机）
  let attsHidden = new Set();
  try {
    const raw = localStorage.getItem(ATTS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    attsHidden = new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch (e) { attsHidden = new Set(); /* 隐私模式下就算了 */ }

  const isAttsHidden = id => attsHidden.has(String(id));

  function saveAttsHidden() {
    try { localStorage.setItem(ATTS_KEY, JSON.stringify(Array.from(attsHidden))); } catch (e) { /* 忽略 */ }
  }

  /** 切开 / 合上附件行，返回切完之后是“展开”还是“收起” */
  function toggleAtts(id) {
    const k = String(id);
    if (attsHidden.has(k)) attsHidden.delete(k); else attsHidden.add(k);
    saveAttsHidden();
    return !attsHidden.has(k);
  }

  /** 一次性把所有卡片的附件行都收起来（或都放出来） */
  function setAllAttsHidden(hide) {
    const walk = (list) => {
      (list || []).forEach(o => {
        const k = String(o.id);
        if (hide) attsHidden.add(k); else attsHidden.delete(k);
        walk(o.children);
      });
    };
    walk(S.DATA.projects);
    saveAttsHidden();
  }

  const CLIP_SM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 2v6h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

  /** 正文右下角那一小排：附件数（有附件才显示）+ 收放按钮 */
  function bodyTools(id, atts) {
    const hidden = isAttsHidden(id);
    return '<div class="body-tools">'
      + (atts.length
        ? '<span class="att-count" title="这条有 ' + atts.length + ' 个附件">'
          + CLIP_SM + '<b>' + atts.length + '</b></span>'
        : '')
      + '<button class="atts-toggle" data-toggleatts="' + esc(id) + '" type="button"'
      + ' title="' + (hidden ? '展开附件' : '收起附件') + '">' + (hidden ? '▸' : '▾') + '</button>'
      + '</div>';
  }

  /** 附件行右边的完成标记：未完成显示 ✓（点它标记完成），已完成显示 ✕（点它取消） */
  function doneBox(id, o) {
    const on = !!o.done;
    return '<div class="done-box' + (on ? ' is-done' : '') + '" title="'
      + (on ? '已完成，点一下取消' : '点一下标记完成') + '">'
      + '<button class="done-mark ' + (on ? 'no' : 'ok') + ' on" data-done-toggle="1" type="button">'
      + (on ? '✕' : '✓') + '</button>'
      + '</div>';
  }

  const rowCls = id => 'atts-row' + (isAttsHidden(id) ? ' collapsed' : '');

  /* ---------- 正文高度：按 Delete 键可以一行一行往下收（左删除键不管） ---------- */
  const LINES_KEY = 'proj.bodyLines';     // { 卡片id: 行数 }，只记本机
  let bodyLines = {};
  try {
    const raw = localStorage.getItem(LINES_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    bodyLines = (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch (e) { bodyLines = {}; /* 隐私模式下就算了 */ }

  function setBodyLines(id, lines) {
    if (!id) return;
    bodyLines[String(id)] = lines;
    try { localStorage.setItem(LINES_KEY, JSON.stringify(bodyLines)); } catch (e) { /* 忽略 */ }
  }

  /** 一行多高、上下 padding + 边框合计多少 */
  function lineMetrics(el) {
    const cs = getComputedStyle(el);
    return {
      lh: parseFloat(cs.lineHeight) || 32,
      pad: parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 2
    };
  }

  /** 把调过的行高重新套上去（每次重绘后调） */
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

  /** 正文格子（contenteditable，可加粗） */
  function bodyCell(o, attrs) {
    return '<div class="b-in" contenteditable="true" data-f="body" '
      + attrs + '>' + bodyHtml(o.body) + '</div>';
  }

  /* ---------- 三层卡片 ---------- */
  /** 折叠成一行的标题文字（未命名就用“未命名”） */
  const titleText = o => (o.title || '').trim() || '未命名';

  /** 折叠态的小卡：只有三角 + 标题，点一下展开（不带删除按钮） */
  function foldedHtml(cls, attrs, o) {
    return '<div class="' + cls + ' folded' + (o.done ? ' is-done' : '') + '" ' + attrs
      + ' data-expand="1" draggable="true" title="点击展开，拖动可换顺序">'
      + '<button class="fold-btn" data-fold type="button" title="展开">▸</button>'
      + '<span class="t-txt">' + esc(titleText(o)) + '</span>'
      + '</div>';
  }

  /** 小子项目（第三层，不能再往下加） */
  function ssHtml(p, s, ss) {
    const d = 'data-pid="' + esc(p.id) + '" data-sid="' + esc(s.id) + '" data-ssid="' + esc(ss.id) + '"';
    if (P.isFolded(ss.id)) return foldedHtml('ss', d, ss);
    return '<div class="ss' + (ss.done ? ' is-done' : '') + '" ' + d + '>'
      + '<div class="ss-head">'
      + P.foldBtn(ss.id)
      + '<input class="t-in" data-f="title" ' + d + ' value="' + esc(ss.title) + '">'
      + '<button class="ss-del" data-delss title="删除这个小子项目">✕</button>'
      + '</div>'
      + '<div class="body-wrap">' + bodyCell(ss, d, ss.id)
      + bodyTools(ss.id, ss.atts)
      + '</div>'
      + '<div class="' + rowCls(ss.id) + '">' + P.attsHtml(ss.atts, p.id, s.id, ss.id) + doneBox(ss.id, ss) + '</div>'
      + '</div>';
  }

  /** 子项目（第二层）：内容 + 附件行（左边「＋」加小子项目）+ 小子项目列表 */
  function subHtml(p, s) {
    const d = 'data-pid="' + esc(p.id) + '" data-sid="' + esc(s.id) + '"';
    if (P.isFolded(s.id)) return foldedHtml('sub', d, s);
    return '<div class="sub' + (s.done ? ' is-done' : '') + '" ' + d + '>'
      + '<div class="sub-head">'
      + P.foldBtn(s.id)
      + '<input class="t-in" data-f="title" ' + d + ' value="' + esc(s.title) + '">'
      + '<button class="sub-del" data-delsub title="删除这个子项目">✕</button>'
      + '</div>'
      + '<div class="body-wrap">' + bodyCell(s, d, s.id)
      + bodyTools(s.id, s.atts)
      + '</div>'
      + '<div class="' + rowCls(s.id) + '">'
      + '<button class="sub-add" data-addss type="button" title="添加小子项目">＋</button>'
      + P.attsHtml(s.atts, p.id, s.id)
      + doneBox(s.id, s)
      + '</div>'
      + '<div class="ss-list">' + s.children.map(x => ssHtml(p, s, x)).join('') + '</div>'
      + '</div>';
  }

  /** 项目（第一层）：内容 + 附件行（左边「＋」加子项目）+ 子项目列表 */
  function projHtml(p) {
    const d = 'data-pid="' + esc(p.id) + '"';
    if (P.isFolded(p.id)) return foldedHtml('proj', d, p);
    return '<div class="proj' + (p.done ? ' is-done' : '') + '" ' + d + '>'
      + '<div class="proj-head">'
      + P.foldBtn(p.id)
      + '<input class="t-in" data-f="title" ' + d + ' value="' + esc(p.title) + '">'
      + '<button class="proj-del" data-delproj title="删除这个项目">✕</button>'
      + '</div>'
      + '<div class="body-wrap">' + bodyCell(p, d, p.id)
      + bodyTools(p.id, p.atts)
      + '</div>'
      + '<div class="' + rowCls(p.id) + '">'
      + '<button class="sub-add" data-addsub type="button" title="添加子项目">＋</button>'
      + P.attsHtml(p.atts, p.id)
      + doneBox(p.id, p)
      + '</div>'
      + '<div class="subs">'
      + p.children.map(s => subHtml(p, s)).join('')
      + '</div>'
      + '</div>';
  }

  /* ---------- 搜索 + 总渲染 ---------- */
  /** 搜索命中：标题 / 内容 / 附件名（三层都搜；正文是 HTML，先去标签） */
  function hit(p) {
    const q = S.query.trim().toLowerCase();
    if (!q) return true;
    const plain = s => String(s == null ? '' : s).replace(/<[^>]*>/g, ' ');
    const row = o => [o.title, plain(o.body)].concat(o.atts.map(P.attName));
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
        + (S.DATA.projects.length
          ? '没有符合条件的项目。'
          : '还没有项目。点上面的「＋」建一个。')
        + '</div>';
      return;
    }

    listEl.innerHTML = shown.map(projHtml).join('');
    growAll();                          // 清掉可能写死的旧高度
    applyBodyLines();                   // 把用 Delete 调过的行数套回去
  }

  /** 正文是 contenteditable，本身会随内容长高（min-height 保证至少 8 行）。
      这里只把以前可能写死过的内联高度清掉，别让它卡在 8 行上不长。 */
  function growAll() {
    Array.prototype.forEach.call(listEl.querySelectorAll('.b-in'), el => {
      el.style.height = '';
    });
  }

  /* ---------- 定位：元素 → 数据对象 ---------- */
  /** 元素上带 data-pid / data-sid / data-ssid，逐层往下找 */
  function objOf(el) {
    const p = S.DATA.projects.find(x => x.id === el.dataset.pid);
    if (!p) return null;
    if (!el.dataset.sid) return p;
    const s = p.children.find(x => x.id === el.dataset.sid);
    if (!s) return null;
    if (!el.dataset.ssid) return s;
    return s.children.find(x => x.id === el.dataset.ssid) || null;
  }

  /* ---------- 挂到 P 上 ---------- */
  P.render = render;
  P.renderNav = renderNav;
  P.gotoProject = gotoProject;
  P.growAll = growAll;
  P.objOf = objOf;
  P.navTitle = navTitle;
  P.bodyHtml = bodyHtml;
  P.bodyOut = bodyOut;
  P.isAttsHidden = isAttsHidden;
  P.toggleAtts = toggleAtts;
  P.setAllAttsHidden = setAllAttsHidden;
  P.setBodyLines = setBodyLines;
  P.lineMetrics = lineMetrics;
})(window.P);
