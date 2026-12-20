/**
 * GPS 干扰地图 · 数据（2/4）
 * ==================================================================
 * 管理内存里的每日数据（解码紧凑格式 + 按日期取）。
 * 不碰 DOM、不碰地图。
 *
 * 数据格式（紧凑）：
 *   window.GPSJAM_DATA = { '2026-12-19': '00539200eb73...' }
 * 每 6 个字符是一条格子：
 *   · 前 5 位 = H3 格号去掉固定前缀后的中间段（res 4 的格号都是 84xxxxxffffffff）
 *   · 最后 1 位 = 干扰级别：1 低 / 2 中 / 3 高
 */

window.GpsData = (function () {
  'use strict';

  // 本地数据（data/gpsjam-data.js 用 <script> 挂上来的）
  var store = window.GPSJAM_DATA || {};
  window.GPSJAM_DATA = store;

  var HEAD = '84';            // res 4 的 H3 格号固定前缀
  var TAIL = 'ffffffff';      // res 4 的 H3 格号固定后缀
  var CELL = 6;               // 紧凑串里一条占几个字符

  /** 紧凑串 → [[h3格号, 级别], ...] */
  function unpackDay(str) {
    var out = [];
    for (var i = 0; i + CELL <= str.length; i += CELL) {
      out.push([HEAD + str.substr(i, 5) + TAIL, str.charCodeAt(i + 5) - 48]);
    }
    return out;
  }

  /** 有数据的所有日期（新的在前） */
  function dates() {
    return Object.keys(store).sort().reverse();
  }

  /**
   * 某一天的数据：[[h3格号, 级别], ...]（没有就返回空数组）。
   * 存的是紧凑串的话，这里解码一次并把结果缓存回 store，之后就是数组了。
   */
  function rowsOf(date) {
    var v = store[date];
    if (!v) return [];
    if (typeof v === 'string') {
      v = unpackDay(v);
      store[date] = v;
    }
    return v;
  }

  /**
   * 换一份数据 —— data/gpsjam-data.js 被重新加载后调用
   * （网页里点了「更新数据」，update.bat 跑完写了新文件）。
   */
  function setStore(obj) {
    store = obj || {};
    window.GPSJAM_DATA = store;
  }

  return {
    unpackDay: unpackDay,
    dates: dates,
    rowsOf: rowsOf,
    setStore: setStore
  };
})();
