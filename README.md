# 游戏史生成器

把每年玩过的游戏拖成一张「个人游戏史」梗图。纯前端、零依赖、可离线使用，打开网页即用。

## 功能

- **两种版式**：单栏；双栏（左「一直在玩」/ 右「浅尝辄止 · 已弃坑」，两个栏标题可改）
- **行完全自定义**：年份或学段都能用，可增删、改名、上下移动（如 2016–2026，或 初中 / 高中 / 大一…）
- **内置 148 款热门游戏图标**：App Store 国区手游 106 款 + Steam PC 游戏 36 款 + 6 款特别收录（卡拉彼丘端游版、DOTA2、云顶之弈、新月同行、哈利波特：魔法觉醒、环行旅舍），搜索名字（支持星铁 / FGO / 黑神话这类缩写别名）点一下即可加入
- **自定义导入 icon**：上传本地图片，或粘贴图片 URL（自动居中裁方，统一圆角）
- **拖拽排布**：拖动图标换年份、换栏、排序；也可点图标弹出菜单（前移/后移、换栏、删除）
- **自动对齐**（可关）：连续年份都在玩的游戏保持同一列，每行排满不留空；关闭后完全自由拖拽
- **可选在图标下显示游戏名**（图标辨识度不够时用）
- **一键导出整张 PNG**（2x 高清，白底）
- **草稿自动保存**在本浏览器；配置可导出/导入 JSON

## 本地使用

直接双击 `index.html` 即可（图标库内嵌在 `data/games.js` 里，不需要联网，不需要起服务）。

也可以起一个静态服务器：

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

## 免费部署到公网

- **GitHub Pages**：新建仓库 → 把本目录全部文件上传/推送 → 仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支选 `main`、目录 `/ (root)` → 保存后得到 `https://<你的用户名>.github.io/<仓库名>/`
- 其他静态托管同样可用：Cloudflare Pages、Vercel、Netlify、Qoder Sites 等（纯静态文件，无后端需求）

## 目录结构

```
index.html        页面骨架
style.css         界面样式
app.js            全部逻辑（排版模型 / 自动对齐 / 拖拽 / 导出 PNG / 草稿存储）
data/games.js     内置游戏图标库（148 款，图标为 192px webp 内嵌 dataURL）
scripts/          图标库维护脚本（Python）
  _probe_mobile.py  用 App Store 搜索接口按关键词找候选图标
  _probe_steam.py   用 Steam 官方 logo 合成深底方形图标（PC 游戏）
  _dl_mobile.py     按白名单下载选定的手游图标
  _build_library.py 把图标压成 192px webp 并生成 data/games.js
  assets/           特别收录的 6 个图标源文件
```

## 扩充图标库

- 临时加游戏：界面左侧「自定义导入 icon」上传图片或贴 URL 即可（推荐）
- 长期扩充：改 `scripts/_build_library.py` 里的清单（手游走 `WHITELIST`，PC 走 `PC` 列表），重跑脚本生成新的 `data/games.js`

## 说明

- 网页端没有任何后端，不上传、不收集任何数据，草稿只存在浏览器 localStorage。
- 内置图标来自 App Store 与 Steam 的公开信息，仅供个人娱乐制作梗图，版权归各游戏厂商所有。
