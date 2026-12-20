# GPS 干扰地图（gpsjam 数据 · 国内可访问底图）

仿照 <https://gpsjam.org/> 做的本地版：数据还是 gpsjam 的，**底图换成了 Esri 的全球底图**
（国内能直连、不需要 key，欧美 / 中东 / 美国这些有干扰的区域覆盖完整）。

底图下拉里有五套：

| 底图 | 说明 |
| --- | --- |
| **Esri 航行图（全球航路）** | 默认。IFR 航路、航路点、导航台、FIR 都有，给运控看干扰区压在哪些航路上 |
| Esri 街图（全球） | 干净，看位置关系最清楚 |
| Esri 影像（全球） | 卫星图 |
| Esri 地形（全球） | 地形 |
| 高德（中国境内更细） | 只看中国境内细节时用；高德海外覆盖很差 |

## 怎么用

1. 双击 `index.html` 打开（或放到任意静态服务器下）。
2. 地图上就是当天全球的 GPS 干扰格子：
   - 🟩 低干扰（0–2%）　🟨 中干扰（2–10%）　🟥 高干扰（>10%）
3. 点地图上任意一格 → 右下角显示这一格的详情（经过的飞机数、报告低精度的飞机数、干扰比例）。
4. 右上角可以：切日期、开关「低干扰」图层、切矢量/影像底图。

## 怎么更新数据

gpsjam.org 每天 UTC 0 点后更新。**页面里的「联网获取」按钮会被浏览器的 CORS 拦住**——
gpsjam.org 的响应里没有 `Access-Control-Allow-Origin` 头，这是浏览器层面的限制，
不是网速问题（控制台会看到 `blocked by CORS policy`）。

所以数据用本地脚本抓：

```bat
双击 更新数据.bat
```

或者命令行：

```bash
python download.py              # 抓最新一天
python download.py 2026-12-19   # 抓指定日期
python download.py --days 7     # 抓最近 7 天
```

脚本会下 `https://gpsjam.org/data/merged/YYYY-MM-DD-h3_4.csv`，只保留「有低精度飞机报告」
的 H3 格子（其它几万个「全是好飞机」的格子在另一份数据里，用不上），写进
`data/gpsjam-data.js` —— 页面用 `<script>` 加载它，所以**双击 html（file://）也能用**。

> 也可以手工来：在 gpsjam.org 抓一天的 csv（`.../data/merged/YYYY-MM-DD-h3_4.csv` 存成 csv，
> 列是 `hex,count_good_aircraft,count_bad_aircraft`），点页面右上「选本地 CSV」选进来就行。

## 数据怎么算的（和 gpsjam 一致）

- 数据源：飞机 ADS-B 报告里的导航系统精度（NIC / NACp），来自 airplanes.live 和 ADS-B Exchange。
- 每天按 H3 分辨率 4 的六边形聚合（一格约 20~45 km）。
- 干扰比例：`百分比 = 100 × (报告低精度的飞机数 − 1) ÷ 总飞机数`（减 1 是为了压掉只有一两架飞机时的误报）。
- 分级：<2% 低（绿）、2–10% 中（黄）、>10% 高（红）。
- 红/黄只能说明「很多飞机报告导航精度差」，不等于一定有干扰；没有数据的区域（例如中国上空
  ADS-B 接收少）不会画格子。

## 文件清单

| 文件 | 说明 |
| --- | --- |
| `index.html` | 页面结构（只放 HTML） |
| `css/style.css` | 页面样式 |
| `js/config.js` | 配置：H3 分辨率、颜色分级、底图地址（换底图 / 改颜色只动这里） |
| `js/data.js` | 数据：CSV 解析、干扰百分比与分级、每日数据存取 |
| `js/map.js` | 地图：Leaflet 初始化、切底图、画六边形、点击反查 H3 |
| `js/app.js` | 界面：工具栏控件、状态栏、格子详情框、启动顺序 |
| `lib/leaflet.js` `lib/leaflet.css` | Leaflet 1.9.4（本地，不依赖外网 CDN） |
| `lib/h3-js.js` | h3-js 4.1.0：H3 编号 → 六边形边界 |
| `data/gpsjam-data.js` | 每日数据（`download.py` 生成，紧凑格式，见下） |
| `download.py` | 数据下载脚本（只用 Python 3 标准库，不需要装包） |
| `更新数据.bat` | 双击下载最新一天（调用上面的 download.py） |

> js 的加载顺序不能乱：`config → data → map → app`（app.js 最后启动）。

## 数据格式（紧凑）

`data/gpsjam-data.js` 里每天的数据是一个字符串，**每 6 个字符一个格子**：

- 前 5 位：H3 格号中间那段（res 4 的格号全是 `84xxxxxffffffff`，固定的首尾不存）
- 最后 1 位：干扰级别（1 低 / 2 中 / 3 高）

只存级别，不存飞机数和百分比（页面上不显示这两项）。
两天 6927 个格子 ≈ **40 KB**（原来的 `[hex,good,bad]` 写法是 176 KB）。
页面 `js/data.js` 里的 `unpackDay()` 还原，`download.py` 里的 `pack_day()` 打包；
`python download.py --repack` 可以把旧格式转成新的（不用联网）。

## 已知限制

- 不能直接网页里抓 gpsjam.org 的数据（CORS），所以需要跑一次 `download.py`。抓到本地后是秒开。
- 默认底图是 Esri 的 World Navigation Charts（全球 IFR 航行图，带航路/航路点/导航台），
  它和 H3 数据都是 WGS-84，不需要转坐标；看干扰时会比较花，可以切到「Esri 街图」。
  看中国境内细节可以切到高德（GCJ-02，会有几百米偏移，但一个格子 20 km 以上，看不出来）。
- 打开页面时的初始位置 / 缩放写在 `js/config.js` 的 `INITIAL` 里。
- 中国上空没有/极少有 ADS-B 数据，所以国内基本不会有格子，属正常。
