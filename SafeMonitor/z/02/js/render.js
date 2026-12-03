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
      return '<button class="nav-item" data-goto="' + esc(p.id) + '" title="' + esc(t) + '">'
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

  /* ---------- 三层卡片 ---------- */
  /** 折叠成一行的标题文字（未命名就用“未命名”） */
  const titleText = o => (o.title || '').trim() || '未命名';

  /** 折叠态的小卡：只有三角 + 标题，点一下展开（不带删除按钮） */
  function foldedHtml(cls, attrs, o) {
    return '<div class="' + cls + ' folded" ' + attrs + ' data-expand="1" title="点击展开">'
      + '<button class="fold-btn" data-fold type="button" title="展开">▸</button>'
      + '<span class="t-txt">' + esc(titleText(o)) + '</span>'
      + '</div>';
  }

  /** 小子项目（第三层，不能再往下加） */
  function ssHtml(p, s, ss) {
    const d = 'data-pid="' + esc(p.id) + '" data-sid="' + esc(s.id) + '" data-ssid="' + esc(ss.id) + '"';
    if (P.isFolded(ss.id)) return foldedHtml('ss', d, ss);
    return '<div class="ss" ' + d + '>'
      + '<div class="ss-head">'
      + P.foldBtn(ss.id)
      + '<input class="t-in" data-f="title" ' + d + ' value="' + esc(ss.title) + '">'
      + '<button class="ss-del" data-delss title="删除这个小子项目">✕</button>'
      + '</div>'
      + '<div class="b-in" contenteditable="true" data-f="body" ' + d + '>' + bodyHtml(ss.body) + '</div>'
      + '<div class="atts-row">' + P.attsHtml(ss.atts, p.id, s.id, ss.id) + '</div>'
      + '</div>';
  }

  /** 子项目（第二层）：内容 + 附件行（左边「＋」加小子项目）+ 小子项目列表 */
  function subHtml(p, s) {
    const d = 'data-pid="' + esc(p.id) + '" data-sid="' + esc(s.id) + '"';
    if (P.isFolded(s.id)) return foldedHtml('sub', d, s);
    return '<div class="sub" ' + d + '>'
      + '<div class="sub-head">'
      + P.foldBtn(s.id)
      + '<input class="t-in" data-f="title" ' + d + ' value="' + esc(s.title) + '">'
      + '<button class="sub-del" data-delsub title="删除这个子项目">✕</button>'
      + '</div>'
      + '<div class="b-in" contenteditable="true" data-f="body" ' + d + '>' + bodyHtml(s.body) + '</div>'
      + '<div class="atts-row">'
      + '<button class="sub-add" data-addss type="button" title="添加小子项目">＋</button>'
      + P.attsHtml(s.atts, p.id, s.id)
      + '</div>'
      + '<div class="ss-list">' + s.children.map(x => ssHtml(p, s, x)).join('') + '</div>'
      + '</div>';
  }

  /** 项目（第一层）：内容 + 附件行（左边「＋」加子项目）+ 子项目列表 */
  function projHtml(p) {
    const d = 'data-pid="' + esc(p.id) + '"';
    if (P.isFolded(p.id)) return foldedHtml('proj', d, p);
    return '<div class="proj" ' + d + '>'
      + '<div class="proj-head">'
      + P.foldBtn(p.id)
      + '<input class="t-in" data-f="title" ' + d + ' value="' + esc(p.title) + '">'
      + '<button class="proj-del" data-delproj title="删除这个项目">✕</button>'
      + '</div>'
      + '<div class="b-in" contenteditable="true" data-f="body" ' + d + '>' + bodyHtml(p.body) + '</div>'
      + '<div class="atts-row">'
      + '<button class="sub-add" data-addsub type="button" title="添加子项目">＋</button>'
      + P.attsHtml(p.atts, p.id)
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
    growAll();                          // 内容框按文字量撑高
  }

  /** 让内容框保持最新高度（contenteditable 会自己长高，这里主要处理折叠展开后） */
  function growAll() {
    Array.prototype.forEach.call(listEl.querySelectorAll('.b-in'), el => {
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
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
})(window.P);
