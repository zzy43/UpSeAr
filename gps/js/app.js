/**
 * GPS 干扰地图 · 界面与启动（4/4）
 * ==================================================================
 * 页面上的控件（日期 / 底图 / 绿黄红开关 / 更新数据）和启动顺序。
 * 必须最后加载：地图（map.js）和数据（data.js）先挂好。
 */

window.GpsApp = (function () {
  'use strict';

  var D = window.GpsData;
  var M = window.GpsMap;

  /* ============================================================
   * 日期下拉
   * ============================================================ */

  function refreshDateList(selected) {
    var sel = document.getElementById('dateSel');
    var dates = D.dates();
    sel.innerHTML = '';

    if (!dates.length) {
      var o = document.createElement('option');
      o.value = '';
      o.textContent = '（还没有数据）';
      sel.appendChild(o);
      return;
    }

    dates.forEach(function (d) {
      var opt = document.createElement('option');
      opt.value = d;
      opt.textContent = d;
      sel.appendChild(opt);
    });

    sel.value = selected && D.rowsOf(selected).length ? selected : dates[0];
  }

  /** 当前选中的日期 */
  function currentDate() {
    var sel = document.getElementById('dateSel');
    return sel.value || D.dates()[0] || null;
  }

  /** 绿 / 黄 / 红 三个开关的当前状态：{ 1:.., 2:.., 3:.. } */
  function levelFlags() {
    return {
      1: document.getElementById('showLow').checked,
      2: document.getElementById('showMid').checked,
      3: document.getElementById('showHigh').checked
    };
  }

  /** 按当前选项重画当前日期 */
  function redraw() {
    var d = currentDate();
    if (d) M.drawDate(d, levelFlags());
  }

  /* ============================================================
   * 「更新数据」按钮：跑 gpsupdate:// （→ 更新数据.bat）
   * ============================================================ */

  /**
   * 浏览器不能直接启动本地程序，所以走自定义协议：
   *   gpsupdate:// → 更新数据.bat（要先用 注册更新协议.bat 注册一次）
   *
   * 脚本跑完（约 1 分钟）会把 data/gpsjam-data.js 重写一遍，
   * 这里紧跟着 watchForUpdate() 盯着：文件变了就自动重新加载 + 重画，
   * 不用手动刷新页面。
   */
  /** 把 2026/12/18 、2026-12-18 、2026/12/8 这种写法统一成 2026-12-18；认不出来就返回空 */
  function normalizeDate(v) {
    var m = String(v || '').trim().match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
    if (!m) return '';
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  }

  function openUpdateBat() {
    // 填了日期就带上（gpsupdate://run/2026-12-19），留空 = 下最新一天
    var el = document.getElementById('updateDate');
    var day = el ? normalizeDate(el.value) : '';

    window.location.href = 'gpsupdate://run' + (day ? '/' + day : '');
    watchForUpdate();
  }

  /* ============================================================
   * 等数据文件更新后自动重新加载
   * ============================================================ */

  var lastSig = '';
  var watching = false;

  /** 当前数据的「指纹」：日期 + 每天有多少个格子 */
  function sigOf() {
    return D.dates().map(function (d) {
      return d + ':' + D.rowsOf(d).length;
    }).join(',');
  }

  /** 重新加载 data/gpsjam-data.js（加 ?t= 防缓存），不动页面其它东西 */
  function reloadDataScript() {
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'data/gpsjam-data.js?t=' + Date.now();
      s.onload = function () { s.remove(); resolve(true); };
      s.onerror = function () { s.remove(); resolve(false); };
      document.head.appendChild(s);
    });
  }

  /**
   * 每 5 秒加载一次 data/gpsjam-data.js，最多看 5 分钟：
   * 文件一有新内容（日期或格子数变了）就换上并重画。
   */
  function watchForUpdate() {
    if (watching) return;
    watching = true;

    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      reloadDataScript().then(function () {
        // 重新加载后 window.GPSJAM_DATA 是一个新的对象
        D.setStore(window.GPSJAM_DATA || {});
        var sig = sigOf();
        if (sig !== lastSig) {
          lastSig = sig;
          refreshDateList();
          redraw();
          clearInterval(timer);
          watching = false;
        } else if (tries >= 60) {
          clearInterval(timer);
          watching = false;
        }
      });
    }, 5000);
  }

  /* ============================================================
   * 启动
   * ============================================================ */

  function boot() {
    M.init();

    // 顶栏「日期」
    document.getElementById('dateSel').addEventListener('change', function (e) {
      if (e.target.value) M.drawDate(e.target.value, levelFlags());
    });

    // 顶栏「绿 / 黄 / 红」三个开关
    ['showLow', 'showMid', 'showHigh'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', redraw);
    });

    // 顶栏「底图」
    document.getElementById('baseSel').addEventListener('change', function (e) {
      M.setBase(e.target.value);
    });

    // 顶栏「更新数据」
    var btnUpdate = document.getElementById('btnUpdate');
    if (btnUpdate) btnUpdate.addEventListener('click', openUpdateBat);

    refreshDateList();
    var d = currentDate();
    if (d && D.rowsOf(d).length) {
      M.drawDate(d, levelFlags());
    }
    lastSig = sigOf();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  return { boot: boot };
})();
