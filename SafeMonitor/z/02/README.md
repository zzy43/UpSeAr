# 工作项目（z/02）· 说明与维护手册

一个纯前端的工作项目记录本：项目 → 子项目 → 小子项目 三层卡片，带附件上传与预览，
数据直接存在阿里云 OSS 上（匿名 GET / PUT，没有后端、没有构建、没有依赖包）。

已具备的功能：左导航搜索、点＋新建卡片、三层嵌套、正文可加粗（Ctrl+B）、附件拖入/上传、
PDF/Word/Excel 悬浮预览、单张折叠与"全部收起/展开"、自动保存到云端。

换电脑后照着这份文档就能继续改。

---

## 1. 一句话说明

| 项 | 内容 |
|---|---|
| 入口 | `index.html`（双击打开也行，但本地跑个 http 服务更稳） |
| 数据文件 | `https://datarestore.oss-cn-hangzhou.aliyuncs.com/项目.json` |
| 附件目录 | 同 bucket 的 `files/`（原文件名，重名就是覆盖） |
| 认证 | 无。bucket 已开匿名读写 + CORS（GET / PUT / DELETE） |
| 样式 | 只有亮色一套：米黄底 `#f0e8d5` + 土黄 `#b8873a` / 蓝灰 / 紫，全是直角框 |
| 依赖 | 无（无 npm、无框架、无 CDN） |

---

## 2. 目录结构

```
02/
├─ index.html          页面骨架：左侧导航 + 内容区 + 预览层 + toast
├─ README.md           本文档
├─ css/
│  ├─ base.css         变量、重置、布局、左侧导航、按钮、空态、轻提示、窄屏适配
│  ├─ card.css         三层卡片、标题/正文（可加粗）、折叠三角与折叠小卡、删除按钮、附件行
│  └─ attach.css       附件虚线框、附件牌子、悬浮预览、图片大图
└─ js/
   ├─ config.js        ① OSS 配置 + 地址生成（换 bucket 只改这里）
   ├─ util.js          ② $ / esc / stamp / uid / toast / setStatus
   ├─ data.js          ③ 数据结构、清洗、读写云端、自动保存、收缩状态
   ├─ attach.js        ④ 附件上传（点选/拖入）、渲染、悬浮预览、大图
   ├─ render.js        ⑤ 左侧导航、三层卡片 HTML、搜索、自动撑高、objOf
   └─ main.js          ⑥ 事件绑定、载入、启动
```

**脚本加载顺序不能乱**（`index.html` 底部）：`config → util → data → attach → render → main`。
模块之间用 `window.P` 共享，每个文件是一个 IIFE，末尾把对外的东西挂到 `P.xxx`。

---

## 3. 数据结构（`项目.json`）

```json
{
  "app": "工作项目",
  "version": 2,
  "updated": "2026-12-03 22:39（周四）",
  "projects": [
    {
      "id": "lk2j3h4a",
      "title": "项目标题",
      "body": "项目内容（HTML 片段，可含 <b>加粗</b> 和 <br>）",
      "atts": ["files/测试.pdf", "files/高图.png"],
      "created": "2026-12-03 22:30（周四）",
      "children": [
        {
          "id": "m3n4b5c6",
          "title": "子项目标题",
          "body": "…",
          "atts": [],
          "created": "…",
          "children": [
            { "id": "s7d8e9f0", "title": "小子项目", "body": "…", "atts": [], "created": "…" }
          ]
        }
      ]
    }
  ]
}
```

- 三层封顶：`projects[].children[]` 是子项目，`children[].children[]` 是小子项目，再往下不支持。
- 还有一个可选的 `"folded": ["卡片id", ...]` 字段：记哪些卡是收起的。
  它**同时存在 localStorage 和云端**，所以换电脑 / 换浏览器打开还是上次那个折叠状态；
  存的时候会顺手把已删除卡片的 id 清掉。
- **`body` 存的是 HTML 片段**（正文是 `contenteditable` 的 div，Ctrl+B 加粗靠 `<b>`）。
  老数据是纯文本也没关系：`render.js` 的 `bodyHtml()` 会把 `\n` 转成 `<br>`；
  保存前 `bodyOut()` 会清掉 `<script>` / `on*=` 之类的危险内容，空内容存空串。
- `data.js` 的 `normalizeData()` 会兜底：缺字段补默认、空条目丢掉、兼容最早的 `name`/`memo` 字段。
- 手动改云端 JSON 后刷新页面即可看到；反过来改坏了也能靠 `normalizeData` 救回来大半。

---

## 4. 本地怎么跑

```powershell
# 在 z 目录下起一个静态服务（Windows 自带 Python 即可）
cd G:\HYT\202609\safemonitor\test\z
python -m http.server 8811
# 浏览器打开 http://127.0.0.1:8811/02/
```

直接用 `file://` 打开 `index.html` 也能用（fatch OSS 是跨域请求，OSS 已开 CORS），
但 Office 预览等场景用 http 服务更保险。

---

## 5. 部署

纯静态，把整个 `02/` 目录（含 `css/`、`js/`）原样上传即可：

- **OSS**：上传到某个目录，开静态页面托管；或
- **GitHub Pages**：复制到发布仓库对应目录，`git push`。

⚠️ 上传时 `css/`、`js/` 两个子目录必须一起传，漏了就是白屏（样式/脚本 404）。

---

## 6. 常见改动怎么做

| 想改什么 | 改哪里 |
|---|---|
| 换 bucket / 换数据文件名 | `js/config.js` 的 `P.OSS` |
| 改配色（米黄/土黄/蓝灰/紫） | `css/base.css` 顶部 `:root` 变量；三层边框色在 `card.css` 里搜 `rgba(184, 135, 58` / `rgba(122, 152, 184` / `rgba(150, 116, 176` |
| 正文框高度（默认 8 行） | `css/card.css` 的 `.b-in { min-height }`（20px × 1.6 × 行数）。内容多了会自己往上长；在正文里按 **Delete** 键可以一行一行往下收（Backspace 不改高度），记录在 `proj.bodyLines`，逻辑在 `main.js` 的 keydown |
| 左侧导航宽度 | `css/base.css` 的 `.side { width: 22% }` |
| 自动保存延迟（现在 800ms） | `js/data.js` 的 `scheduleSave()` |
| 加一个新字段（比如"负责人"） | ① `data.js` 的 `newProj()` / `normalizeData()` 加字段；② `attach.js` 不用管；③ `render.js` 的 `projHtml()` 加一个 `<input data-f="owner">`；④ `main.js` 的 input 事件不用改（`data-f` 会自动写进对象） |
| 加第四层 | 不推荐；要加就改 `data.js` 的 `normChild()`、`render.js` 加一个 `sssHtml()`、`main.js` 加 `data-addsss` 分支、`card.css` 加一层配色 |
| 附件改为支持更多预览类型 | `js/attach.js` 的 `tipHtml()` |
| 手机/iPad 窄屏 | 已在 `css/base.css` 的 `@media (max-width: 760px)` 里处理（导航变顶部横条） |
| 正文加粗的快捷键（现在 Ctrl/⌘+B） | `js/main.js` 里的那个 `keydown` 监听（`document.execCommand('bold')`） |
| 正文允许更多格式（下划线/列表） | 在 `main.js` 加对应的 `execCommand` 快捷键；`render.js` 的 `cleanHtml()` 保留要用的标签 |
| 折叠小卡的高度 / 字号 | `css/card.css` 搜索 `.proj.folded` / `.t-txt` |
| 正文右下角那两个小图标 | 生成在 `render.js` 的 `bodyTools()`，样式在 `card.css` 搜 `.body-tools` / `.att-count` / `.atts-toggle` |
| 顶部"全部收起/展开"按钮的位置或图标 | `index.html` 的 `.top-tools`，图标在 `main.js` 的 `syncFoldAll()` |

**改完 CSS / JS 一定要改 `index.html` 里的版本号**：

```html
<link rel="stylesheet" href="css/base.css?v=23">
<script src="js/data.js?v=23"></script>
```

不升版本号 → 浏览器吃旧缓存 → 改了没效果（这个坑踩过）。

---

## 7. 已知的坑

1. **缓存**：见上，`?v=` 一定要升。
2. **中文文件编码**：改文件时务必用 UTF-8 保存。**不要用 PowerShell 的 `Get-Content -Raw` / `Set-Content` 批量改**，
   它会按 GBK 读写，把中文写成 `�` 且不可逆（在别的项目上踩过）。
   用 VS Code 编辑，或 Python `io.open(..., encoding='utf-8', newline='\n')`。
3. **附件同名覆盖**：上传时保留原文件名，所以两个不同目录的 `说明.pdf` 会互相覆盖。
   要避免就在 `attach.js` 的 `uploadKey()` 里给文件名加时间戳前缀。
4. **Office 预览**（docx/xlsx/pptx）依赖 `view.officeapps.live.com`，需要该 OSS 地址**公网可访问**；
   内网/被墙时预览会一直转圈 —— 点附件名用新窗口打开照样能看。
5. **删除附件只从记录里移除**，云端 `files/` 里的文件不会删（避免误删别人的引用）。
6. **折叠状态存在两处**：localStorage（`proj.folded`，秒开）+ 云端 JSON 的 `folded` 字段（跨设备）。
   载入时以云端为准（`P.loadFolded()`）；旧数据没有这个字段时保留本机记录。
7. **多人同时编辑**：整份 JSON 全量 PUT，两个人同时改会互相覆盖（后保存的赢）。单人用没问题。
8. **正文是 `contenteditable`，不是 textarea**：高度靠 CSS `min-height` + 内容自动长高；
   粘贴时已强制转纯文本（`main.js` 的 paste 监听），否则会把网页样式一起带进来。
9. **折叠态和展开态是两套 DOM**：折叠时只有「▸ + 标题」，没有删除按钮和输入框，
   所以切换折叠要重绘（`main.js` 的 `toggleFold()` → `P.render()`），不能只 toggle class。
10. **折叠卡是 `inline-flex`**：宽度跟着标题字数走，多个折叠卡会横着排、自动换行。

---

## 8. 改过的历史（备忘）

- 最初是单文件 `项目.html`，带亮/暗两套主题 → 按要求只保留亮色。
- 交互从"表单填字段 + 列表"改成"点＋直接生成卡片（标题 + 内容 + 附件）"。
- 加了子项目、小子项目（三层），三层各用一种边框色。
- 附件从"点选"扩展到"拖入虚线框"；PDF / Word / Excel 支持鼠标悬浮预览。
- 加了折叠（▾ 只留标题）；加载三角放大便于点击。
- 拆成 `index.html + css/×3 + js/×6`，模块用 `window.P` 共享。
- 标题框平时不显边框（只有 hover / 聚焦才描边）；所有框体改直角；正文通栏不留边。
- 正文从 `textarea` 改成 `contenteditable` 的 div，支持选中后 **Ctrl+B 加粗**（存 HTML，兼容老纯文本）。
- 顶部加号右边加了「全部收起 / 全部展开」符号；折叠态不再压扁，改成按标题宽度收缩的小卡，
  多个收起的内容排在同一行，且折叠时不显示删除按钮。
- 折叠状态改为**同时存云端**（`folded` 字段），关闭后重新打开、换设备打开都是上次的样子。
- 正文右下角加了小工具：有附件时显示「回形针 + 数量」，旁边一个 ▾/▸ 用来单独收放这条的附件行
  （只记本机 localStorage：`proj.attsHidden`）。正文因此套了一层 `.body-wrap` 做定位锚点。

---

## 9. 给接手的人 / AI

- 先看 `js/render.js` 的 `projHtml / subHtml / ssHtml` —— 三层卡片的 HTML 都在那儿，改结构从这里下手。
- 再找 `js/main.js` 底部那个 `listEl.addEventListener('click', ...)` —— 所有按钮（折叠、增删、加附件）都在这一个委托里。
- 数据流：输入 → `main.js` 写进 `P.state.DATA` → `scheduleSave()` → 800ms 后 `data.js` 全量 PUT。
- 任何操作后要重画，调 `P.render()`（会重绘左侧导航 + 全部卡片，会丢焦点，所以输入过程中不重绘）。
- **折叠要重绘**：`main.js` 的 `toggleFold()` 改完 `P.folded` 直接 `P.render()`，因为折叠态/展开态 HTML 不同
  （`render.js` 的 `foldedHtml()` 生成折叠小卡）。
- **正文是富文本**：读用 `P.bodyOut(el)`，写用 `P.bodyHtml(raw)`（都在 `render.js`），别直接拼 `esc()`。
- 找不到元素就先看 `index.html` 的 id：`list` / `nav` / `search` / `addProj` / `foldAll` / `reload` / `status` / `toast` / `viewer` / `file-tip`。
