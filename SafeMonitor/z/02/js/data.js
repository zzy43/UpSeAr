/* 工作项目 · 2. 数据与云端读写
   ------------------------------------------------------------------
   数据结构：
     { app, version, updated,
       projects: [ { id, title, body, atts:[key], created,
                     children: [ { id, title, body, atts:[key], created,
                                   children: [ 小子项目 ] } ] } ] }
   · 编辑时只改内存里的 P.state.DATA，停下 800ms 再统一 PUT 一次
   · 收缩状态只记在本机 localStorage，不上传 */

window.P = window.P || {};

(function (P) {
  'use strict';

  const S = { DATA: null, query: '', busy: false, saveTimer: null };

  /* ---------- 空数据 / 新建对象 ---------- */
  function emptyData() { return { app: '工作项目', version: 2, updated: '', projects: [] }; }

  function newProj() { return { id: P.uid(), title: '', body: '', atts: [], done: '', created: P.stamp(), children: [] }; }
  function newSub() { return { id: P.uid(), title: '', body: '', atts: [], done: '', created: P.stamp(), children: [] }; }
  function newSs() { return { id: P.uid(), title: '', body: '', atts: [], done: '', created: P.stamp() }; }

  /** 清洗附件 key 列表 */
  const normAtts = a => (Array.isArray(a) ? a : []).map(k => String(k)).filter(Boolean);

  /** 清洗一层「子」级：deep=true 时允许再挂一层小子项目 */
  function normChild(c, deep) {
    return {
      id: String((c && c.id) || P.uid()),
      title: String((c && c.title) || ''),
      body: String((c && c.body) || ''),
      atts: normAtts(c && c.atts),
      done: String((c && c.done) || ''),
      created: String((c && c.created) || ''),
      children: deep && Array.isArray(c && c.children)
        ? c.children.map(x => normChild(x, false))
        : []
    };
  }

  /** 清洗从云端读到的数据（兼容最早的 name / memo 字段） */
  function normalizeData(raw) {
    const d = (raw && typeof raw === 'object') ? raw : {};
    const list = Array.isArray(d.projects) ? d.projects : [];
    return {
      app: '工作项目',
      version: 2,
      updated: String(d.updated || ''),
      // 云端记的折叠状态；没有这个字段就是 null（保留本机的）
      folded: Array.isArray(d.folded) ? d.folded.map(String) : null,
      projects: list.map(p => ({
        id: String((p && p.id) || P.uid()),
        title: String((p && (p.title || p.name)) || ''),
        body: String((p && (p.body || p.memo)) || ''),
        atts: normAtts(p && p.atts),
        done: String((p && p.done) || ''),
        created: String((p && (p.created || p.start)) || ''),
        children: (Array.isArray(p && p.children) ? p.children : []).map(s => normChild(s, true))
      })).filter(p => p.title || p.body || p.atts.length || p.children.length)
    };
  }

  /* ---------- 读 / 写 ---------- */
  async function readData() {
    const r = await fetch(P.objUrl(), { cache: 'no-store' });
    if (r.status === 404) return emptyData();        // 还没建过这个文件
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const txt = await r.text();
    if (!txt.trim()) return emptyData();
    return normalizeData(JSON.parse(txt));
  }

  /** 数据里现有所有卡片的 id（用于把已删除的折叠记录清掉） */
  function liveIds(data) {
    const ids = new Set();
    (data && data.projects || []).forEach(p => {
      ids.add(String(p.id));
      (p.children || []).forEach(s => {
        ids.add(String(s.id));
        (s.children || []).forEach(ss => ids.add(String(ss.id)));
      });
    });
    return ids;
  }

  async function writeData(data) {
    const live = liveIds(data);
    const body = JSON.stringify(Object.assign({}, data, {
      updated: P.stamp(),
      folded: Array.from(folded).filter(id => live.has(String(id)))   // 顺手清掉已删除的 id
    }), null, 2);
    const r = await fetch(P.objUrl(), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body
    });
    if (!r.ok) {
      let code = '';
      try {
        const xml = new DOMParser().parseFromString(await r.text(), 'application/xml');
        const n = xml.getElementsByTagName('Code')[0];
        if (n) code = ' ' + n.textContent;
      } catch (e) { /* 忽略 */ }
      throw new Error('HTTP ' + r.status + code);
    }
  }

  /* ---------- 自动保存 ---------- */
  function scheduleSave() {
    clearTimeout(S.saveTimer);
    P.setStatus('有改动，稍后自动保存…');
    S.saveTimer = setTimeout(saveNow, 800);
  }

  async function saveNow() {
    clearTimeout(S.saveTimer);
    S.saveTimer = null;
    if (S.busy) { scheduleSave(); return; }
    S.busy = true;
    P.setStatus('保存中…');
    try {
      await writeData(S.DATA);
      P.setStatus('已保存 ' + new Date().toTimeString().slice(0, 5));
    } catch (e) {
      P.setStatus('保存失败');
      P.toast('保存失败：' + e.message);
    } finally {
      S.busy = false;
    }
  }

  /* ---------- 收缩状态（只记本机） ---------- */
  const FOLDED = 'proj.folded';
  let folded = new Set();
  try {
    const raw = localStorage.getItem(FOLDED);
    const arr = raw ? JSON.parse(raw) : [];
    folded = new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch (e) { folded = new Set(); /* 隐私模式下就算了 */ }

  function saveFolded() {
    const arr = Array.from(folded);
    try { localStorage.setItem(FOLDED, JSON.stringify(arr)); } catch (e) { /* 忽略 */ }
    // 折叠状态也跟着数据存到云端，换电脑 / 换浏览器打开也是这个样子
    if (P.state && P.state.DATA) scheduleSave();
  }

  /** 用云端的折叠状态覆盖本机（旧数据没这个字段就不动） */
  function loadFolded(arr) {
    if (!Array.isArray(arr)) return;
    folded = new Set(arr.map(String));
    P.folded = folded;
    try { localStorage.setItem(FOLDED, JSON.stringify(Array.from(folded))); } catch (e) { /* 忽略 */ }
  }
  const isFolded = id => folded.has(String(id));

  /** 标题前面那个三角：▾ 展开 / ▸ 收起 */
  function foldBtn(id) {
    return '<button class="fold-btn" data-fold type="button" title="收起 / 展开">'
      + (isFolded(id) ? '▸' : '▾') + '</button>';
  }

  /* ---------- 挂到 P 上 ---------- */
  S.DATA = emptyData();
  P.state = S;
  P.emptyData = emptyData;
  P.newProj = newProj;
  P.newSub = newSub;
  P.newSs = newSs;
  P.normalizeData = normalizeData;
  P.readData = readData;
  P.writeData = writeData;
  P.scheduleSave = scheduleSave;
  P.saveNow = saveNow;
  P.folded = folded;
  P.isFolded = isFolded;
  P.saveFolded = saveFolded;
  P.loadFolded = loadFolded;
  P.foldBtn = foldBtn;
})(window.P);
