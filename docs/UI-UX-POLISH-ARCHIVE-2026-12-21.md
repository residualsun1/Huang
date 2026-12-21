# UI/UX 美化升级变更档案（2026-12-21）

本文档记录 2026-12-21 对 Residualsun 站点实施的 **M1 ~ M5** 五项 UI / UX 细化升级，包含设计原理、改动位置与逐项回退方法，便于后续学习对照或按模块精准撤回。

- **改动前 Git 基线**：`c9481e6`（`增加本网站样式的展示页面`）
- **同步纳入的基础规范**：[homepage.css](file:///d:/03_Project/Huang/public/homepage.css) 移动端精选小图统一回 `3:2`，以及 [README.md](file:///d:/03_Project/Huang/README.md) 新增封面 `3:2` 出图与中央 `1:1` 安全区说明。

---

## 模块清单与回退指南

### M1：首页卡片微交互与白底封面内描边

- **改动文件**：`public/homepage.css`（搜索注释 `/* M1:`）
- **改动内容**：
  - 给 `.entry-image::after` 增加极淡内描边 `box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06)`，解决浅色/白底封面与页面背景融成一片的问题；
  - 在 `@media (hover: hover)` 下，悬停卡片时图片缓慢缩放至 `scale(1.018)`（避开已有漂移动画的 `.entry-cover--animated`），标题显现细下划线；
  - 在 `@media (prefers-reduced-motion: reduce)` 下自动关闭缩放动画。
  - **移动端精选区统一全出血（`/* M1-mobile:`）**：在 `≤ 767px` 下，`.entry--lead` 头条也取消左右留白和圆角（`padding: 0 0 36px`、`border-radius: 0`），文字区保留左右 `16px` 边距并居中排版；移除精选区（`.entry--lead` 与 `.spotlight > .entry--small`）之间的底部分割线，改以留白（`36px` / `32px`）衔接下一张全出血大图；同时关闭 `.spotlight .entry-image::after` 的内描边（桌面端与移动端 `1:1` 归档缩略图仍保留）。
- **如何单独回退**：删除 `public/homepage.css` 中 `/* M1:` 与 `/* M1-mobile:` 注释块（并将移动端 `.spotlight` / `.entry--lead` 恢复为 `margin: 12px 0 24px` 与 `padding: 8px 12px 28px`），并同步移除 `tests/site.test.mjs` 中对应 M1 的 2 行断言。

---

### M2：提示框（`.notice-box`）低饱和出版物色板与圆角统一

- **改动文件**：`public/styles.css`（搜索注释 `/* M2:`）
- **改动前后对照**：

| 变体 | 改动前（`--notice-surface` / `--notice-border`） | 改动后（`--notice-surface` / `--notice-border` / `--notice-accent`） |
| :--- | :--- | :--- |
| 默认 / `notice-content` | `#f5f5f5` / `#f5f5f5` | `#f5f4f1` / `rgba(32, 32, 32, 0.14)` / `#4a4642` |
| `notice-info` | `#fff` / `#000` | `#fafaf9` / `rgba(32, 32, 32, 0.34)` / `#202020` |
| `notice-warning` | `#fff8e6` / `#f0ad4e` | `#fbf6eb` / `rgba(154, 103, 24, 0.38)` / `#8a5a14` |
| `notice-success` | `#e6f4ea` / `#5cb85c` | `#f1f6f1` / `rgba(58, 107, 68, 0.34)` / `#2f6239` |
| `notice-danger` | `#ffecec` / `#d9534f` | `#fbf1f0` / `rgba(158, 58, 52, 0.36)` / `#96342e` |

- **附加造型**：增加 `border-radius: var(--radius-sm)`（`6px`），`legend` 增加 `color: var(--notice-accent)` 与 `letter-spacing: 0.03em`。
- **如何单独回退**：按上表色值恢复 `public/styles.css` 中 `.prose .notice-box` 及四个语义类，删除 `border-radius` 与 `--notice-accent` 即可。

---

### M3：正文图片原生 `<dialog>` 轻量放大预览（Lightbox）

- **改动文件**：
  - `public/reader-enhancements.js`（`// M3:` 段落）
  - `public/styles.css`（`/* M3:` 段落）
  - `scripts/template.mjs`（详情页引入 `reader-enhancements.js`）
- **设计原理**：使用浏览器原生 `<dialog>.showModal()` 实现图片点击放大，天然支持 `Esc` 退出、点击遮罩关闭和键盘焦点管理，零第三方依赖，禁用 JS 时图片仍正常显示。
- **如何单独回退**：删除 `public/reader-enhancements.js` 中的 `// M3:` 段落和 `public/styles.css` 中的 `/* M3:` 段落。

---

### M4：移动端长文保留可折叠目录

- **改动文件**：
  - `public/reader.css`（`/* M4:` 段落）
  - `public/toc.js`（`// M4:` 段落）
- **改动前后对照**：
  - 改动前：`public/reader.css` 在 `@media (max-width: 767px)` 下设置 `.detail-editorial .article-toc { display: none; }`；
  - 改动后：移动端改为浅灰底圆角折叠条，并在 `toc.js` 初始化时判断非 `sticky` 窄屏默认折叠（`disclosure.open = false`），桌面端保持默认展开。
- **如何单独回退**：将 `public/reader.css` 的 `/* M4:` 段落改回 `.detail-editorial .article-toc { display: none; }`，并删除 `public/toc.js` 中 3 行 `// M4:` 初始化折叠判断。

---

### M5：三处克制的「编辑部级」细节

- **M5-a（桌面端纯文字归档卡片区分）**：`public/homepage.css`（`/* M5-a:` 段落）
  - 给 `≥ 768px` 下的 `.entry--archive.entry--text-only` 添加 `#fafafa` 底色、细边框与内边距，使无封面文章像刻意排版的短记卡。
- **M5-b（正文 `h2`/`h3` 悬浮 `#` 章节锚点）**：`public/reader-enhancements.js`（`// M5-b:`）+ `public/styles.css`（`/* M5-b:`）
  - 悬停或键盘聚焦标题时淡入 `#` 按钮，点击复制带 `#id` 的章节链接并短暂显示 `✓`。
- **M5-c（文章页顶部 `1.5px` 极细阅读进度线）**：`public/reader-enhancements.js`（`// M5-c:`）+ `public/styles.css`（`/* M5-c:`）
  - 视口顶部 `1.5px` 深灰进度线，使用 `requestAnimationFrame` + `transform: scaleX(...)` 驱动，不触发页面重排。
- **M5-d（头部 `Residualsun` 字标负字距微调）**：`public/site-chrome.css`（`.rs-brand`）
  - 桌面端字标从正字距 `0.015em` 收紧至 `-0.018em`，移动端（`≤ 767px`）设为 `-0.01em`，增强 `Libre Baskerville` 400 常规衬线报头的凝聚力且避免衬线脚粘连。
- **如何单独回退**：四个子项彼此独立，只需按注释标记（`M5-a`、`M5-b`、`M5-c`）或恢复 `.rs-brand` 的 `letter-spacing: 0.015em` 分别撤回即可。如果同时回退 M3、M5-b 和 M5-c，可连同 `public/reader-enhancements.js` 及 `scripts/template.mjs` 中该 `<script>` 引用一起移除。

---

## 一键整批回退命令

如果想把本次 5 项升级全部撤回到改动前的状态，可在项目根目录执行：

```powershell
git checkout c9481e6 -- public/homepage.css public/styles.css public/reader.css public/site-chrome.css public/toc.js scripts/template.mjs tests/site.test.mjs README.md
Remove-Item public/reader-enhancements.js, docs/UI-UX-POLISH-ARCHIVE-2026-12-21.md
npm test
```
