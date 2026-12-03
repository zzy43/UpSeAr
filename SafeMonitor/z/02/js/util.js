/* 工作项目 · 1. 小工具
   DOM 取值 / 转义 / 时间戳 / 唯一 id / 轻提示 / 左下角状态文字 */

window.P = window.P || {};

(function (P) {
  'use strict';

  P.$ = function (id) { return document.getElementById(id); };

  /** 转义 HTML（用户输入的标题、正文、文件名都要过一遍） */
  P.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };

  const p2 = n => String(n).padStart(2, '0');

  /** 2026-12-03 22:39（周四） */
  P.stamp = function () {
    const d = new Date();
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())
      + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes())
      + '（周' + '日一二三四五六'[d.getDay()] + '）';
  };

  /** 记录 / 子项目 / 小子项目的唯一 id */
  P.uid = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  };

  let toastTimer = null;
  /** 底部一闪而过的提示 */
  P.toast = function (msg) {
    const el = P.$('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  };

  /** 左下角那行小字：保存中 / 已保存 hh:mm */
  P.setStatus = function (msg) {
    const el = P.$('status');
    if (el) el.textContent = msg;
  };
})(window.P);
