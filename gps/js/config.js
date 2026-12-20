/**
 * GPS 干扰地图 · 配置（1/4）
 * ==================================================================
 * 常量、颜色分级、底图地址都放在这里，改样式/换底图只动这一个文件。
 * 用 window.GpsConfig 挂到全局，其他 js 从这里读。
 */

window.GpsConfig = {

  /** H3 分辨率：gpsjam 的数据就是 4（一格约 20~45 km） */
  RES: 4,

  /* ---------------- 分级配色（和 gpsjam.org 一致） ---------------- */

  /** 填充色：1 = 低干扰（绿） 2 = 中干扰（黄） 3 = 高干扰（红） */
  COLORS: { 1: '#2fd44a', 2: '#ffcc33', 3: '#ff3b30' },

  /** 边框色（比填充色略深一点，格子之间能分清） */
  STROKES: { 1: '#1b8f30', 2: '#b98a00', 3: '#b3241c' },

  /** 填充透明度：低的淡一点，红的最醒目 */
  FILLS: { 1: 0.34, 2: 0.5, 3: 0.56 },

  LEVEL_NAME: { 0: '无数据', 1: '低干扰', 2: '中干扰', 3: '高干扰' },

  /* ---------------- 底图 ---------------- */

  /**
   * 每一套都是「国内能直连」的瓦片。
   * ⚠ 高德（gaode）的海外覆盖很差（大片空白），所以默认用 Esri 的全球底图；
   *   看中国境内细节时可以切到高德。
   * Esri 的瓦片顺序是 {z}/{y}/{x}（注意 y 在前）。
   */
  BASES: {
    street: {
      label: 'Esri 街图（全球）',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      attribution: '底图 © Esri',
      maxZoom: 18
    },
    nav: {
      label: 'Esri 航行图（概览，放大模糊）',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Specialty/World_Navigation_Charts/MapServer/tile/{z}/{y}/{x}',
      attribution: '航行图 © Esri',
      maxZoom: 18
    },
    imagery: {
      label: 'Esri 影像（全球）',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: '影像 © Esri',
      maxZoom: 18
    },
    topo: {
      label: 'Esri 地形（全球）',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      attribution: '底图 © Esri',
      maxZoom: 18
    },
    gaode: {
      label: '高德（中国境内更细）',
      url: 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}',
      subdomains: ['1', '2', '3', '4'],
      attribution: '底图 © 高德地图',
      maxZoom: 18
    }
  },

  /** 默认底图 */
  DEFAULT_BASE: 'gaode',

  /** 打开页面时的初始位置（[纬度, 经度]）和缩放 */
  INITIAL: { center: [23.8523, 98.8989], zoom: 6 },

  /* ---------------- 数据接口（联网获取用） ---------------- */

  /**
   * gpsjam.org 的数据地址。
   * ⚠ 它没开跨域（CORS），浏览器里 fetch 会被拦 —— 页面里的「联网获取」按钮
   *   只是碰运气用的，正经拿数据请用 download.py（见 README）。
   */
  GDP: 'https://gpsjam.org/data/',
  MANIFEST: 'manifest.csv',
  DAY_FILE: 'merged/{date}-h3_4.csv'
};
