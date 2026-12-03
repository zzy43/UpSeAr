/* 工作项目 · 5. 交互与启动
   新建项目、输入即改内存、加/删项目与子项目、搜索、重新加载 */

window.P = window.P || {};

(function (P) {
  'use strict';

  const S = P.state;
  const $ = P.$;
  const esc = P.esc;
  const listEl = $('list');
  const navEl = $('nav');

  /* ---------- 全部收起 / 全部展开 ---------- */
  /** 切换一张卡的收起状态（折叠态与展开态结构不同，直接重绘） */
  function toggleFold(card) {
    const id = card.dataset.ssid || card.dataset.sid || card.dataset.pid;
    if (!id) return;
    const key = String(id);
    if (P.folded.has(key)) P.folded.delete(key); else P.folded.add(key);
    P.saveFolded();
    P.render();
    syncFoldAll();
  }
  /** 三层所有卡片的 id */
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

  /** 按钮上的符号：还有展开的就显示「⌃」（可以收起），全收起了显示「⌄」 */
  function syncFoldAll() {
    const b = $('foldAll');
    if (!b) return;
    const ids = allIds();
    const anyOpen = ids.some(id => !P.folded.has(id));
    b.textContent = anyOpen ? '⌃' : '⌄';
    b.title = anyOpen ? '全部收起' : '全部展开';
  }
  P.syncFoldAll = syncFoldAll;

  $('foldAll').addEventListener('click', () => {
    const ids = allIds();
    if (!ids.length) return;
    const anyOpen = ids.some(id => !P.folded.has(id));
    ids.forEach(id => { if (anyOpen) P.folded.add(id); else P.folded.delete(id); });
    P.saveFolded();
    P.render();
    syncFoldAll();
  });

  /* ---------- 新建项目：就一个加号，新项目放在最上面 ---------- */
  $('addProj').addEventListener('click', () => {
    const p = P.newProj();
    S.DATA.projects.unshift(p);
    S.query = '';
    $('search').value = '';
    P.render();
    const inp = listEl.querySelector('.proj[data-pid="' + p.id + '"] .t-in');
    if (inp) inp.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    P.scheduleSave();
    syncFoldAll();
  });

  $('reload').addEventListener('click', loadAll);

  $('search').addEventListener('input', e => { S.query = e.target.value; P.render(); });

  // 点左侧标题：跳到对应项目卡
  navEl.addEventListener('click', e => {
    const b = e.target.closest('[data-goto]');
    if (b) P.gotoProject(b.dataset.goto);
  });

  /* ---------- 输入：只改内存，不重绘（否则会丢焦点） ---------- */
  listEl.addEventListener('input', e => {
    const el = e.target;
    const f = el.dataset.f;
    if (!f) return;
    const o = P.objOf(el);
    if (!o) return;

    // 正文是 contenteditable（可加粗），其余是普通 input
    o[f] = el.isContentEditable ? P.bodyOut(el) : el.value;

    // 改了项目标题，左边导航那条跟着改
    if (f === 'title' && !el.dataset.sid) {
      const btn = navEl.querySelector('[data-goto="' + el.dataset.pid + '"]');
      if (btn) {
        btn.innerHTML = esc(el.value.trim() || '未命名项目')
          + (o.children.length ? '<span class="nav-n">·' + o.children.length + '</span>' : '');
      }
    }

    P.scheduleSave();
  });

  /* ---------- 正文加粗：选中后 Ctrl+B（Mac 上 ⌘+B） ---------- */
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || (e.key !== 'b' && e.key !== 'B')) return;
    const el = document.activeElement;
    if (el && el.classList && el.classList.contains('b-in')) {
      e.preventDefault();
      document.execCommand('bold');
    }
  });

  /* ---------- 往正文里粘贴：只留纯文字，不要带一堆样式 ---------- */
  document.addEventListener('paste', e => {
    const el = e.target;
    if (!el || !el.classList || !el.classList.contains('b-in')) return;
    e.preventDefault();
    const cd = e.clipboardData || window.clipboardData;
    const txt = cd ? cd.getData('text/plain') : '';
    document.execCommand('insertText', false, txt);
  });

  /* ---------- 点击：折叠 / 看图 / 增删 ---------- */
  listEl.addEventListener('click', e => {
    const t = e.target;

    // 标题前的三角 / 折叠小卡上的三角 → 收起 / 展开
    const fb = t.closest('[data-fold]');
    const card = t.closest('.ss') || t.closest('.sub') || t.closest('.proj');
    if (fb && card) {
      toggleFold(card);
      return;
    }

    // 点折叠小卡的其他地方（标题）也展开
    const exp = t.closest('[data-expand]');
    if (exp) {
      toggleFold(exp);
      return;
    }

    // 图片缩略图 → 大图预览
    const img = t.closest('img[data-view]');
    if (img) { P.showImage(img.dataset.view); return; }

    // 删除项目
    if (t.closest('[data-delproj]')) {
      const p = P.objOf(t.closest('.proj'));
      if (!p) return;
      if (!confirm('删除项目「' + (p.title || '未命名') + '」及其子项目？')) return;
      S.DATA.projects = S.DATA.projects.filter(x => x !== p);
      P.render();
      P.scheduleSave();
      P.toast('项目已删除');
      return;
    }

    // 删除子项目
    if (t.closest('[data-delsub]')) {
      const box = t.closest('.sub');
      const sid = box.dataset.sid;
      const p = S.DATA.projects.find(x => x.id === box.dataset.pid);
      if (!p) return;
      const s = p.children.find(x => x.id === sid);
      if (!confirm('删除子项目「' + ((s && s.title) || '未命名') + '」及其小子项目？')) return;
      p.children = p.children.filter(x => x.id !== sid);
      P.render();
      P.scheduleSave();
      return;
    }

    // 加子项目
    if (t.closest('[data-addsub]')) {
      const p = P.objOf(t.closest('.proj'));
      if (!p) return;
      const s = P.newSub();
      p.children.push(s);
      P.render();
      const inp = listEl.querySelector('.sub[data-sid="' + s.id + '"] .t-in');
      if (inp) inp.focus();
      P.scheduleSave();
      return;
    }

    // 加小子项目
    if (t.closest('[data-addss]')) {
      const s = P.objOf(t.closest('.sub'));
      if (!s) return;
      const ss = P.newSs();
      s.children.push(ss);
      P.render();
      const inp = listEl.querySelector('.ss[data-ssid="' + ss.id + '"] .t-in');
      if (inp) inp.focus();
      P.scheduleSave();
      return;
    }

    // 删小子项目
    if (t.closest('[data-delss]')) {
      const box = t.closest('.ss');
      const p = S.DATA.projects.find(x => x.id === box.dataset.pid);
      const s = p && p.children.find(x => x.id === box.dataset.sid);
      if (!s) return;
      const ss = s.children.find(x => x.id === box.dataset.ssid);
      if (!confirm('删除小子项目「' + ((ss && ss.title) || '未命名') + '」？')) return;
      s.children = s.children.filter(x => x.id !== box.dataset.ssid);
      P.render();
      P.scheduleSave();
      return;
    }

    // 加附件
    if (t.closest('[data-addatt]')) {
      const o = P.objOf(t.closest('.atts'));
      if (o) P.pickFiles(o);
      return;
    }

    // 移除附件（云端文件不删）
    if (t.closest('[data-delatt]')) {
      const key = t.closest('[data-delatt]').dataset.delatt;
      const o = P.objOf(t.closest('.atts'));
      if (!o) return;
      o.atts = o.atts.filter(k => k !== key);
      P.render();
      P.scheduleSave();
      P.toast('附件已移除（云端文件没删）');
    }
  });

  // 页面要关掉 / 切走时，把没保存的存掉
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && S.saveTimer) P.saveNow();
  });

  /* ---------- 载入 ---------- */
  async function loadAll() {
    P.setStatus('读取中…');
    try {
      S.DATA = await P.readData();
      P.loadFolded(S.DATA.folded);          // 云端记着的折叠状态（没记就用本机的）
      P.setStatus(S.DATA.updated ? '已同步 ' + S.DATA.updated.slice(0, 16) : '已同步（还没有数据）');
      P.render();
      syncFoldAll();
    } catch (e) {
      P.setStatus('读取失败');
      listEl.innerHTML = '<div class="empty">读取云端失败：' + esc(e.message)
        + '<br>请检查网络，或 bucket 是否允许公开读写。</div>';
    }
  }

  loadAll();
})(window.P);
