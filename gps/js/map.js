/**
 * GPS 干扰地图 · 地图 + 绘制（3/4）
 * ==================================================================
 * 负责：Leaflet 地图、切换底图、把一天的六边形画上去、点击格子时算 H3 并报给外面。
 * 不碰界面上的其它东西 —— 点击结果 / 绘制结果都通过 init() 传进来的回调交给 app.js。
 */

window.GpsMap = (function () {
  'use strict';

  var CFG = window.GpsConfig;
  var D = window.GpsData;

  var map = null;
  var canvasRenderer = null;     // 所有六边形共用一块 canvas（几千个 polygon 也不卡）
  var baseLayer = null;
  var hexGroup = null;           // 当前这一天的六边形图层
  var index = new Map();         // h3 格号 → { good, bad, total, pct, level }
  var curDate = null;
  var handlers = { onPick: null, onDrawn: null };

  /**
   * 初始化地图。
   * @param {Object} opts
   * @param {Function} opts.onPick  点地图任意一点：onPick(hex, rec, date)，rec 为 null = 这一格没数据
   * @param {Function} opts.onDrawn 一天画完了：onDrawn({ date, count:{1,2,3}, total, showLow })
   */
  function init(opts) {
    opts = opts || {};
    handlers.onPick = opts.onPick || function () {};
    handlers.onDrawn = opts.onDrawn || function () {};

    map = L.map('map', {
      center: CFG.INITIAL.center,
      zoom: CFG.INITIAL.zoom,
      minZoom: 2,
      maxZoom: 14,
      zoomControl: true,
      attributionControl: false
    });
    window.gpsMap = map;           // 调试用：控制台里可以直接 gpsMap.setView(...)

    canvasRenderer = L.canvas({ padding: 0.5 });
    setBase(CFG.DEFAULT_BASE);

    map.on('click', onMapClick);
  }

  /** 切换底图（key 见 config.js 的 BASES） */
  function setBase(kind) {
    var b = CFG.BASES[kind] || CFG.BASES[CFG.DEFAULT_BASE];
    if (baseLayer) map.removeLayer(baseLayer);
    baseLayer = L.tileLayer(b.url, {
      subdomains: b.subdomains || 'abc',
      maxZoom: b.maxZoom || 18,
      attribution: b.attribution || ''
    });
    baseLayer.addTo(map);
  }

  /**
   * 把某一天的六边形画出来。
   * @param {string} date 哪一天
   * @param {Object} [levelOn] 三级各自要不要画：{ 1:boolean, 2:boolean, 3:boolean }，不传 = 都画
   */
  function drawDate(date, levelOn) {
    curDate = date;
    var rows = D.rowsOf(date);
    if (!levelOn) levelOn = { 1: true, 2: true, 3: true };

    if (hexGroup) {
      map.removeLayer(hexGroup);
      hexGroup = null;
    }
    hexGroup = L.layerGroup().addTo(map);
    index = new Map();

    var count = { 1: 0, 2: 0, 3: 0 };
    var total = 0;

    for (var i = 0; i < rows.length; i++) {
      var hex = rows[i][0];
      var lvl = rows[i][1];        // 1 低 / 2 中 / 3 高（紧凑数据里只存级别）
      if (!lvl) continue;
      if (!levelOn[lvl]) continue;

      var boundary;
      try {
        boundary = h3.cellToBoundary(hex);       // [[lat, lng], ...]
      } catch (err) {
        continue;                                // 坏数据：跳过
      }
      if (!boundary || boundary.length < 3) continue;

      L.polygon(boundary, {
        renderer: canvasRenderer,
        stroke: true,
        color: CFG.STROKES[lvl],
        weight: 1,
        opacity: 0.9,
        fill: true,
        fillColor: CFG.COLORS[lvl],
        fillOpacity: CFG.FILLS[lvl]
      }).addTo(hexGroup);

      index.set(hex, { level: lvl });

      count[lvl]++;
      total++;
    }

    handlers.onDrawn({
      date: date,
      count: count,
      total: total,
      levelOn: levelOn
    });
  }

  /** 点地图任意一点：算 H3 格号 → 查这一格的数据 → 交给 app.js 显示 */
  function onMapClick(e) {
    var hex;
    try {
      hex = h3.latLngToCell(e.latlng.lat, e.latlng.lng, CFG.RES);
    } catch (err) {
      return;
    }
    handlers.onPick(hex, index.get(hex) || null, curDate);
  }

  /** 现在画的是哪一天 */
  function getDate() { return curDate; }

  function getMap() { return map; }

  return {
    init: init,
    setBase: setBase,
    drawDate: drawDate,
    getDate: getDate,
    getMap: getMap
  };
})();
