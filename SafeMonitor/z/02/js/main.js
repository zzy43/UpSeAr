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
    P.setAllAttsHidden(anyOpen);      // 全部收起时附件行也一起收起；全部展开时都放出来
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

  /* ---------- 拖动排序：折叠的小标题条 + 左侧导航 ---------- */
  let dragKind = null, dragId = null, dragOver = null;

  function clearDropHint() {
    if (dragOver) { dragOver.classList.remove('drop-hint'); dragOver = null; }
  }

  const kindOfCard = el => el.classList.contains('proj') ? 'proj'
    : el.classList.contains('sub') ? 'sub' : 'ss';
  const idOfCard = el => el.dataset.ssid || el.dataset.sid || el.dataset.pid;

  /** 找到某个 id 所在的那个数组（同层移动用） */
  function listContaining(kind, id) {
    if (kind === 'proj') return S.DATA.projects;
    for (let i = 0; i < S.DATA.projects.length; i++) {
      const p = S.DATA.projects[i];
      const subs = p.children || [];
      if (kind === 'sub' && subs.some(s => s.id === id)) return subs;
      for (let j = 0; j < subs.length; j++) {
        const ss = subs[j].children || [];
        if (kind === 'ss' && ss.some(x => x.id === id)) return ss;
      }
    }
    return null;
  }

  /** 把 fromId 挪到 toId 的位置 */
  function moveWithin(list, fromId, toId) {
    const from = list.findIndex(x => x.id === fromId);
    const to = list.findIndex(x => x.id === toId);
    if (from < 0 || to < 0 || from === to) return false;
    const item = list.splice(from, 1)[0];
    list.splice(to, 0, item);
    return true;
  }

  function dragStart(e, el, kind, id) {
    dragKind = kind;
    dragId = id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    el.classList.add('dragging');
  }

  function dragEnd() {
    Array.prototype.forEach.call(document.querySelectorAll('.dragging'), el => el.classList.remove('dragging'));
    clearDropHint();
    dragKind = dragId = null;
  }

  // 折叠小卡之间拖动
  listEl.addEventListener('dragstart', e => {
    const card = e.target.closest('.proj.folded, .sub.folded, .ss.folded');
    if (!card) return;
    dragStart(e, card, kindOfCard(card), idOfCard(card));
  });

  listEl.addEventListener('dragover', e => {
    if (!dragId) return;
    const card = e.target.closest('.proj.folded, .sub.folded, .ss.folded');
    if (card) {
      if (kindOfCard(card) !== dragKind) return;
      e.preventDefault();                       // 每次都要调，否则松手时 drop 会被浏览器取消
      if (card !== dragOver) { clearDropHint(); dragOver = card; card.classList.add('drop-hint'); }
      return;
    }
    // 拖到同一层的空白处（折叠卡之间的空隙）也算数，松手就挪到最后
    const box = e.target.closest('.subs, .ss-list, #list');
    if (box) {
      e.preventDefault();
      if (box !== dragOver) { clearDropHint(); dragOver = box; box.classList.add('drop-hint'); }
    }
  });

  listEl.addEventListener('drop', e => {
    if (!dragId) return;                       // 不是标题拖动（文件拖入走另一个监听）
    const card = e.target.closest('.proj.folded, .sub.folded, .ss.folded');
    clearDropHint();
    const list = listContaining(dragKind, dragId);

    if (card) {
      const toId = idOfCard(card);
      if (!list || toId === dragId || !list.some(x => x.id === toId)) return;
      e.preventDefault();
      if (moveWithin(list, dragId, toId)) { P.render(); P.scheduleSave(); }
    } else if (e.target.closest('.subs, .ss-list, #list') && list) {
      // 拖到空白处：挪到这一层的最后
      e.preventDefault();
      const from = list.findIndex(x => x.id === dragId);
      if (from >= 0 && from < list.length - 1) {
        list.push(list.splice(from, 1)[0]);
        P.render();
        P.scheduleSave();
      }
    }
    dragKind = dragId = null;
  });

  listEl.addEventListener('dragend', dragEnd);

  // 左侧导航里拖动改项目顺序
  navEl.addEventListener('dragstart', e => {
    const it = e.target.closest('.nav-item');
    if (!it) return;
    dragStart(e, it, 'proj', it.dataset.goto);
  });

  navEl.addEventListener('dragover', e => {
    if (!dragId) return;
    const it = e.target.closest('.nav-item');
    if (!it || it.dataset.goto === dragId) return;
    e.preventDefault();                          // 同上：每次 dragover 都得 preventDefault
    if (it !== dragOver) { clearDropHint(); dragOver = it; it.classList.add('drop-hint'); }
  });

  navEl.addEventListener('drop', e => {
    if (!dragId) return;
    const it = e.target.closest('.nav-item');
    clearDropHint();
    if (!it) return;
    e.preventDefault();
    if (moveWithin(S.DATA.projects, dragId, it.dataset.goto)) { P.render(); P.scheduleSave(); }
    dragKind = dragId = null;
  });

  navEl.addEventListener('dragend', dragEnd);

  /* ---------- 正文里按 Tab：缩进 4 个空格 ---------- */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const el = document.activeElement;
    if (!el || !el.classList || !el.classList.contains('b-in')) return;
    e.preventDefault();
    document.execCommand('insertText', false, '    ');
  });

  /** 光标是不是在正文的最末尾（后面只剩空白/空行） */
  function caretAtEnd(el) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return false;
    const r = sel.getRangeAt(0);
    if (!r.collapsed) return false;                  // 选中了一段内容：不当成"末尾"
    if (!el.contains(r.endContainer)) return false;
    const after = r.cloneRange();
    after.selectNodeContents(el);
    after.setStart(r.endContainer, r.endOffset);
    // 光标后面还有文字 → 说明是在中间，只删字不改高度
    return !after.toString().replace(/[\s\u00a0\u200b]/g, '');
  }

  /* ---------- 正文末尾按 Delete：框高减一行（Backspace 不管，光标在中间也不管） ---------- */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Delete') return;
    const el = document.activeElement;
    if (!el || !el.classList || !el.classList.contains('b-in')) return;
    if (!caretAtEnd(el)) return;                     // 只有停在文字末尾才收行高

    const m = P.lineMetrics(el);

    // 量两样：现在显示多高、内容本身需要多高（临时去掉 min-height 才能量准）
    const shownH = el.clientHeight;
    const prevMin = el.style.minHeight;
    el.style.minHeight = '0px';
    const contentH = el.clientHeight;
    el.style.minHeight = prevMin;

    const need = Math.max(1, Math.ceil((contentH - m.pad) / m.lh));
    const shown = Math.max(1, Math.round((shownH - m.pad) / m.lh));
    const cur = parseInt(el.dataset.lines, 10) || shown;
    const next = Math.max(need, cur - 1);
    if (next >= cur) return;                 // 已经到内容高度了

    el.dataset.lines = String(next);
    el.style.minHeight = (m.lh * next + m.pad) + 'px';

    const card = el.closest('.ss') || el.closest('.sub') || el.closest('.proj');
    const id = card && (card.dataset.ssid || card.dataset.sid || card.dataset.pid);
    if (id) P.setBodyLines(id, next);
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

    // 完成标记：一个符号，点一下在已完成 / 未完成之间切
    const dm = t.closest('[data-done-toggle]');
    if (dm) {
      const card = dm.closest('.ss') || dm.closest('.sub') || dm.closest('.proj');
      const o = card && P.objOf(card);
      if (!o) return;
      o.done = o.done ? '' : P.stamp();
      P.render();
      P.scheduleSave();
      return;
    }

    // 正文右下角：切开 / 合上附件行
    const at = t.closest('[data-toggleatts]');
    if (at) {
      const show = P.toggleAtts(at.dataset.toggleatts);
      const card = at.closest('.ss') || at.closest('.sub') || at.closest('.proj');
      const row = card && card.querySelector(':scope > .atts-row');
      if (row) row.classList.toggle('collapsed', !show);
      at.textContent = show ? '▾' : '▸';
      at.title = show ? '收起附件' : '展开附件';
      return;
    }

    // 移除附件
    if (t.closest('[data-delatt]')) {
      const key = t.closest('[data-delatt]').dataset.delatt;
      const o = P.objOf(t.closest('.atts'));
      if (!o) return;
      if (!confirm('移除附件「' + P.attName(key) + '」？')) return;
      o.atts = o.atts.filter(k => k !== key);
      P.render();
      P.scheduleSave();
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
