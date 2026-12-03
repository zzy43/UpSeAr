/* 工作项目 · 3. 附件
   上传（点选 / 拖入）、附件牌子渲染、悬浮预览（PDF / Word / Excel）、图片大图预览 */

window.P = window.P || {};

(function (P) {
  'use strict';

  const S = P.state;
  const esc = P.esc;
  const listEl = P.$('list');

  /* ---------- 渲染 ---------- */
  const attName = key => String(key).replace(/^files\//, '');
  const attUrl = key => P.keyUrl(key);
  const isImg = key => /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(attName(key));

  const CLIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M14 2v6h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

  /** 一个附件：图片给缩略图（点开看大图），其它给一个小牌子（悬停预览、点开新窗口） */
  function attHtml(key) {
    const name = attName(key);
    const url = attUrl(key);
    const del = '<button class="att-del" data-delatt="' + esc(key) + '" title="移除这个附件">✕</button>';
    if (isImg(key)) {
      return '<span class="att img">'
        + '<img src="' + esc(url) + '" alt="' + esc(name) + '" data-view="' + esc(url) + '" loading="lazy">'
        + del + '</span>';
    }
    // 非图片（PDF / Word / Excel…）：鼠标停上去会弹预览
    return '<a class="att" href="' + esc(url) + '" target="_blank" rel="noopener" title="' + esc(name) + '"'
      + ' data-url="' + esc(url) + '" data-name="' + esc(name) + '">'
      + CLIP + '<span class="att-name">' + esc(name) + '</span></a>'
      + del;
  }

  /** 附件框（文件可以直接拖进来）；pid / sid / ssid 决定挂在哪一层 */
  function attsHtml(atts, pid, sid, ssid) {
    return '<div class="atts" data-pid="' + esc(pid) + '"'
      + (sid ? ' data-sid="' + esc(sid) + '"' : '')
      + (ssid ? ' data-ssid="' + esc(ssid) + '"' : '') + '>'
      + atts.map(attHtml).join('')
      + '<button class="btn mini" data-addatt type="button">＋ 附件</button>'
      + '</div>';
  }

  /* ---------- 上传 ---------- */
  /** 上传一个文件，返回它在 bucket 里的 key */
  async function uploadKey(file) {
    const safe = String(file.name || 'file').replace(/[\\/]/g, '_');
    const key = P.FILE_PREFIX + safe;
    const r = await fetch(P.keyUrl(key), {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return key;
  }

  /** 点「＋ 附件」后选文件（obj = 项目 / 子项目 / 小子项目） */
  function pickFiles(obj) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.multiple = true;
    inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.addEventListener('change', () => {
      const files = Array.from(inp.files || []);
      document.body.removeChild(inp);
      if (files.length) addAttachments(obj, files);
    });
    inp.click();
  }

  async function addAttachments(obj, files) {
    if (S.busy) { P.toast('上一个操作还没结束，稍等一下'); return; }
    S.busy = true;
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        P.setStatus('正在上传 ' + f.name + '（' + (i + 1) + '/' + files.length + '）…');
        const key = await uploadKey(f);          // eslint-disable-line no-await-in-loop
        if (obj.atts.indexOf(key) < 0) obj.atts.push(key);
      }
      P.render();
      S.busy = false;
      await P.saveNow();
      P.toast('附件已上传');
    } catch (e) {
      S.busy = false;
      P.setStatus('上传失败');
      P.toast('上传失败：' + e.message);
    }
  }

  /* ---------- 悬浮预览：PDF / Word / Excel ---------- */
  const tipEl = P.$('file-tip');
  let tipTimer = null, tipShow = null, tipOn = false, tipAnchor = null;

  /** 按扩展名决定预览里放什么 */
  function tipHtml(url, name) {
    const u = String(url || '');
    if (/\.pdf($|[?#])/i.test(u)) {
      return '<iframe src="' + esc(u) + '#toolbar=1&view=FitH" title="PDF 预览"></iframe>';
    }
    if (/\.(docx?|xlsx?|pptx?)($|[?#])/i.test(u)) {
      // Word / Excel / PPT 浏览器不会直接渲染，交给微软的在线预览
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

  /** 鼠标离开后等一下再关，好让人能移进预览框里翻页 */
  function scheduleHide() {
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () { if (!tipOn) hideTip(); }, 260);
  }

  /** 摆在这一行的右边；右边不够就放左边，别出屏 */
  function placeTip(row) {
    const r = row.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    let left = r.right + 10;
    if (left + t.width > window.innerWidth - 8) left = Math.max(8, r.left - t.width - 10);
    let top = r.top;
    if (top + t.height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - t.height - 8);
    tipEl.style.left = left + 'px';
    tipEl.style.top = top + 'px';
  }

  // 停 220ms 才弹，免得鼠标划过去就加载一堆 iframe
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
    if (e.target.closest('.att[data-url]')) { clearTimeout(tipShow); scheduleHide(); }
  });

  // 鼠标进到预览框里就别关（可以滚 PDF / 翻页）
  tipEl.addEventListener('mouseenter', () => { tipOn = true; clearTimeout(tipTimer); });
  tipEl.addEventListener('mouseleave', () => { tipOn = false; scheduleHide(); });
  window.addEventListener('scroll', () => { if (!tipOn) hideTip(); }, true);

  /* ---------- 图片大图预览 ---------- */
  P.showImage = function (url) {
    P.$('viewerImg').src = url;
    P.$('viewer').hidden = false;
  };
  P.hideImage = function () {
    P.$('viewer').hidden = true;
    P.$('viewerImg').src = '';
  };
  P.$('viewer').addEventListener('click', P.hideImage);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !P.$('viewer').hidden) P.hideImage();
  });

  /* ---------- 拖文件进附件框 ---------- */
  function clearDropMarks() {
    Array.prototype.forEach.call(listEl.querySelectorAll('.atts.drop'), b => b.classList.remove('drop'));
  }
  const hasFiles = e => e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;

  // 拖到页面上时别让浏览器直接把文件打开（会把当前页面顶掉）
  document.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', e => { if (hasFiles(e)) e.preventDefault(); });

  listEl.addEventListener('dragover', e => {
    const box = e.target.closest('.atts');
    if (!box || !hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!box.classList.contains('drop')) { clearDropMarks(); box.classList.add('drop'); }
  });

  listEl.addEventListener('dragleave', e => {
    const box = e.target.closest('.atts');
    if (box && !box.contains(e.relatedTarget)) box.classList.remove('drop');
  });

  listEl.addEventListener('drop', e => {
    const box = e.target.closest('.atts');
    if (!box) return;
    e.preventDefault();
    clearDropMarks();
    const o = P.objOf(box);
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    if (o && files.length) addAttachments(o, files);
  });

  /* ---------- 挂到 P 上 ---------- */
  P.attName = attName;
  P.attUrl = attUrl;
  P.isImg = isImg;
  P.attHtml = attHtml;
  P.attsHtml = attsHtml;
  P.uploadKey = uploadKey;
  P.pickFiles = pickFiles;
  P.addAttachments = addAttachments;
})(window.P);
