# Residualsun

个人网站，正式地址为 [guozheng.dev](https://guozheng.dev)。Huang 集中管理站点页面、Markdown 文章、静态资源和 Cloudflare 发布流程。

在 `D:\03_Project\Huang` 写作和维护站点。`dist/` 由构建生成。

## 本地写作

需要 Node.js 24。首次使用：

```powershell
npm ci
npm run hooks:install
npm run dev
```

预览默认在 `http://127.0.0.1:4173`。修改 Markdown 或 `public/` 资源后自动重新构建，刷新浏览器即可查看。修改 `scripts/` 模板后重启预览。

文章放在 `content/writings/`、`content/design/`、`content/readings/`，支持年份子目录，例如 `content/writings/2026/example.md`：

```md
---
title: 文章标题
description: 一句话摘要
author: 作者名称
date: 2026-10-03
slug: example
tags:
  - 写作
cover: "https://example.com/images/example.webp"
coverAlt: "图片内容的简要说明"
---

这里写 Markdown 正文。
```

`title`、`date` 必填；其余字段按需填写。`slug` 决定固定文章网址，已发布文章请保持其值。省略时使用文件名。首页自动读取标题、摘要、日期、标签与封面；标签侧栏自动汇总所有文章。原有文章的 URL 和正文保留。

在文章开头的 YAML 区域修改 `cover`，首页精选与归档卡片会使用同一张图。填可直接打开图片的 HTTPS 地址，带查询参数时也建议用引号包住整个网址。本地图片放在 `public/images/`，对应写法为 `cover: "/images/example.webp"`。`coverAlt` 可选，用来描述图片内容。删掉 `cover` 或将它留空，卡片会只显示文字。动态 WebP 和 GIF 会直接播放。已有的轻缓漂移动效由 `coverAnimated: true` 控制。

封面图统一采用 `3:2` 比例铺满裁切（`object-fit: cover`），移动端归档列表缩略图为 `1:1`。建议按 `3:2`（如 `1200×800`）导出封面，尽量不在图内放靠边文字，并将核心主体保留在画面中央 `1:1` 安全区内。

## 在 Markdown 中插入交互演示

在正文的两个 Markdown 区块之间单独放置一组标签，属性值用引号包住：

```html
<design-demo type="letter-spacing-lab" text="Residualsun" spacing="-2" font-size="48" font-weight="700"></design-demo>

<design-demo type="letter-spacing-scale" text="Apple Music"></design-demo>
```

`spacing` 是字号的百分比数值，`font-size` 以像素为单位，`font-weight` 可用 `400`、`500`、`600`、`700`。省略可选属性即沿用演示默认值。同一篇文章可插入多个演示，每个实例可使用自己的起始值。`letter-spacing-scale` 仅接受样本文字，生成五档静态对照。

新增类型时，在 `scripts/design-demos.mjs` 中注册生成静态 HTML 的函数。需要交互时，在 `public/interactive/demos/` 下添加一个与 `type` 同名的模块，并用 `assetUrl()` 将模块路径写入 `data-module`。浏览器滚动接近元素时加载模块并调用 `mount(element, signal)`。事件监听用传入的 `signal`，其余资源也在中止时清理。共用样式放在 `public/interactive/core/demo.css`。

## 发布

```powershell
npm test
git add <本次修改的文件>
git commit -m "更新文章"
git push origin main
```

推送 `main` 后，现有 Cloudflare Pages 自动检查并发布到 guozheng.dev。构建命令仍为 `npm test`，输出目录仍为 `dist/client`，无需更换托管或域名。正式环境 `SITE_URL=https://guozheng.dev`；预览环境可使用平台的 `CF_PAGES_URL`。Git pre-push hook 会在普通推送前再运行检查。

## 维护位置

- `content/`：Markdown 正文，原文件保留。
- `scripts/build.mjs`：内容读取、Git 历史、静态产物、robots 与 sitemap。
- `scripts/homepage.mjs`、`public/homepage.js`：首页模板、分类/标签筛选与展开。
- `scripts/template.mjs`：阅读页、归档、404 模板。
- `scripts/markdown.mjs`：原 Markdown 转换器及兼容能力。
- `scripts/frontmatter.mjs`、`scripts/assets.mjs`：元数据解析与资源版本。
- `public/homepage.css`：首页排版、与阅读正文一致的英文 Times New Roman 与局部动效。
- `public/site-chrome.css`：共用页头、Libre Baskerville 字标与 240ms 页面淡化。
- `public/reader.css`、`public/styles.css`：阅读页适配和原正文样式。
- `public/fonts/`、`public/images/`、`public/icons/`：本地字体、头像、封面和社交图标。
- `tests/`：内容格式、资源、链接、交互约定及构建回归。

分类/标签结果淡入 200ms；展开只让新增卡片浮现 280ms、上移 6px。首次内容和正文直接可见，新增动效遵守减少动态偏好，不支持原生跨页过渡的浏览器正常跳转。

## 本地归档

原 `Website` 的 Next.js 原型、设计资料和迁移前 Git 备份已移入 `artifacts/website-prototype/`。该目录只在这台电脑上保留，由 Git 忽略。迁移与恢复步骤见 [迁移记录](docs/RESIDUALSUN-MIGRATION.md)，发布配置见 [部署文档](docs/DEPLOYMENT.md)。
