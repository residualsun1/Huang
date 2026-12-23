// Huang's reader content and interactions, with the shared Residualsun brand shell.
import { escapeHtml } from "./frontmatter.mjs";
import { assetUrl } from "./assets.mjs";
import { hasAudio, hasMath, hasMetingAudio, renderMarkdown } from "./markdown.mjs";
const siteUrl = String(process.env.SITE_URL || process.env.CF_PAGES_URL || "https://guozheng.dev").trim().replace(/\/+$/, "");

function formatDate(value) {
  const [year, month, day] = String(value).split("-");
  return [year, month, day].filter(Boolean).join(".");
}

function publicationDateHtml(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(value);
  if (!match) return escapeHtml(value);
  const [, year, month, day, time] = match;
  return `${year} <span class="article-date-unit">年</span> ${Number(month)} <span class="article-date-unit">月</span> ${Number(day)} <span class="article-date-unit">日</span>${time ? ` ${time}` : ""}`;
}

function absoluteUrl(pathname) {
  return siteUrl ? new URL(pathname, `${siteUrl}/`).href : "";
}

function layout({
  title,
  description,
  content,
  bodyClass = "",
  audio = false,
  metingAudio = false,
  math = false,
  designDemos = false,
  easingStudio = false,
  interactiveDemos = false,
  pathname = "/",
  index = true,
}) {
  const canonicalUrl = absoluteUrl(pathname);
  const socialImageUrl = absoluteUrl("/images/avatar.jpg");
  const canonicalAssets = canonicalUrl ? `
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(socialImageUrl)}">
  <meta name="twitter:image" content="${escapeHtml(socialImageUrl)}">` : "";
  const mathAssets = math ? `
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.18.1/dist/katex.min.css" integrity="sha384-1vdNCNel6Tx/NQa8IR1mGOGKsbGreCkOPfbtPPnUURJ5Tu2PRVfQ/7KLZC+Pi1p1" crossorigin="anonymous">
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.18.1/dist/katex.min.js" integrity="sha384-ycJ6GAwiS15LoUPipwJOrWTvkUHl/YqELValBwI5I4awP1EeEQJYarj+w85ntcz7" crossorigin="anonymous"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.18.1/dist/contrib/auto-render.min.js" integrity="sha384-bjyGPfbij8/NDKJhSGZNP/khQVgtHUE5exjm4Ydllo42FwIgYsdLO2lXGmRBf5Mz" crossorigin="anonymous"></script>
  <script defer src="${assetUrl("/math.js")}"></script>` : "";
  const audioStyles = audio ? `
  <link rel="stylesheet" href="/vendor/aplayer/1.10.1/APlayer.min.css">` : "";
  const audioScripts = audio ? `
  <script defer src="/vendor/aplayer/1.10.1/APlayer.min.js"></script>
  ${metingAudio ? '<script defer src="/vendor/meting/2.0.2/Meting.min.js"></script>' : ""}
  <script defer src="${assetUrl("/audio-player.js")}"></script>` : "";
  const designDemoAssets = designDemos ? `
  <link rel="stylesheet" href="${assetUrl("/interactive/core/demo.css")}">` : "";
  const easingStudioAssets = easingStudio ? `
  <link rel="stylesheet" href="${assetUrl("/interactive/demos/easing-studio.css")}">` : "";
  const designDemoLoader = interactiveDemos ? `
  <script type="module" src="${assetUrl("/interactive/core/loader.js")}"></script>` : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="theme-color" content="#ffffff">
  <meta name="robots" content="${index ? "index, follow" : "noindex, follow"}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta name="twitter:card" content="summary_large_image">
  ${canonicalAssets}
  <link rel="icon" href="${assetUrl("/favicon.png")}" type="image/png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="preload" href="/fonts/libre-baskerville-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${assetUrl("/fonts.css")}">
  <link rel="stylesheet" href="${assetUrl("/styles.css")}">
  <link rel="stylesheet" href="${assetUrl("/site-chrome.css")}">
  <link rel="stylesheet" href="${assetUrl("/reader.css")}">${mathAssets}${audioStyles}${designDemoAssets}${easingStudioAssets}${designDemoLoader}
</head>
<body class="${escapeHtml(bodyClass)}">
${content}${audioScripts}
</body>
</html>`;
}

export function siteHeader({ homepage = false } = {}) {
  const brandTag = homepage ? "h1" : "p";
  return `<header class="rs-header" id="home">
    <div class="rs-masthead">
      <${brandTag} class="rs-brand"><a href="/" aria-label="Residualsun 首页">Residualsun</a></${brandTag}>
    </div>
    <nav class="rs-nav" aria-label="主导航">${homepage ? `
      <a href="#home" class="is-active" data-nav-kind="全部">首页</a>
      <a href="#archive" data-nav-kind="全部">归档</a>
      <a href="#about">关于</a>` : `
      <a href="/">首页</a>
      <a href="/#archive">归档</a>
      <a href="/#about">关于</a>`}
    </nav>
  </header>`;
}

function siteFooter() {
  return `<div class="rs-footer-width"><footer class="rs-footer">
    <div class="rs-footer-title">Residualsun</div>
    <nav aria-label="页脚导航">
      <a href="/#about">关于</a><a href="/#archive">归档</a>
      <a href="https://github.com/residualsun1" target="_blank" rel="noreferrer">GitHub</a>
    </nav>
  </footer></div><div class="rs-copyright">© 2026 Residualsun</div>`;
}

export function listRow(entry, { summary = entry.description, showPinned = false } = {}) {
  const isPinned = showPinned && entry.pinned;
  const titlePinBadge = isPinned ? `<span class="pin-badge pin-badge--writing-title">置顶</span>` : "";
  const metaPinBadge = isPinned ? `<span class="pin-badge pin-badge--writing-meta">置顶</span>` : "";
  return `<a class="writing-row${isPinned ? " is-pinned" : ""}" href="${entry.href}">
    <span class="writing-meta">
      <time datetime="${escapeHtml(entry.date)}">${formatDate(entry.date)}</time>
      ${metaPinBadge}
    </span>
    <span class="writing-copy">
      <strong><span class="writing-title-text">${escapeHtml(entry.title)}</span>${titlePinBadge}</strong>
      ${summary ? `<span>${escapeHtml(summary)}</span>` : ""}
    </span>
    <span class="row-arrow" aria-hidden="true">→</span>
  </a>`;
}

function collectionPage(collection) {
  const { group, entries } = collection;
  const archive = `<div class="writing-list">${entries.map((entry) => listRow(entry, { summary: "" })).join("")}</div>`;

  return layout({
    title: `${group.label} — Residualsun`,
    description: `Residualsun 的${group.label}归档。`,
    pathname: `/${group.key}/`,
    bodyClass: `listing listing-${group.key}`,
    content: `${siteHeader()}
    <main class="collection-shell">
      <header class="collection-header">
        <p class="section-kicker">${group.number} / ${group.eyebrow}</p>
        <h1>${group.label}</h1>
      </header>
      ${archive}
      <a class="collection-back" href="/#${group.key}">← 返回首页</a>
    </main>
    ${siteFooter()}`,
  });
}

function createTableOfContents(html) {
  const headings = [...html.matchAll(/<h([2-4]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)].map((match) => ({
    level: Number(match[1]),
    id: match[2],
    label: match[3].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&"),
  }));
  if (headings.length < 2) return "";

  return `<aside class="article-toc" aria-label="文章目录">
    <details open>
      <summary>本文目录</summary>
      <ol tabindex="0" aria-label="章节列表">${headings.map((heading) => `<li class="toc-level-${heading.level}"><a href="#${heading.id}">${heading.label}</a></li>`).join("")}</ol>
    </details>
  </aside>`;
}

export function articlePagination(previousEntry, nextEntry) {
  const item = (entry, direction) => {
    const isPrevious = direction === "previous";
    const label = isPrevious ? "← 上一篇文章" : "下一篇文章 →";
    if (!entry) {
      return `<span class="article-pagination-item is-disabled ${direction}">
        <span>${label}</span>
        <strong>暂无${isPrevious ? "上一篇" : "下一篇"}</strong>
      </span>`;
    }
    return `<a class="article-pagination-item ${direction}" href="${entry.href}" aria-label="${label}：${escapeHtml(entry.title)}">
      <span>${label}</span>
      <strong>${escapeHtml(entry.title)}</strong>
    </a>`;
  };

  return `<nav class="article-pagination" aria-label="上一篇与下一篇文章">
    ${item(previousEntry, "previous")}
    ${item(nextEntry, "next")}
  </nav>`;
}

export function detailPage(entry, previousEntry, nextEntry) {
  const warnings = [];
  const rendered = renderMarkdown(entry.body, { warnings });
  for (const warning of warnings) {
    console.warn(`[${entry.group.key}/${entry.slug}] ${warning}`);
  }
  const toc = createTableOfContents(rendered.html);
  const author = `<span class="article-author">${escapeHtml(entry.author || "Residualsun")}</span>`;
  const subtitle = entry.homeDescription ? `<p class="article-subtitle">${escapeHtml(entry.homeDescription)}</p>` : "";
  const pagination = articlePagination(previousEntry, nextEntry);
  return layout({
    title: `${entry.title} — Residualsun`,
    description: entry.description,
    pathname: entry.href,
    bodyClass: `detail detail-${entry.group.key} detail-editorial`,
    audio: hasAudio(entry.body),
    metingAudio: hasMetingAudio(entry.body),
    math: hasMath(entry.body),
    designDemos: rendered.html.includes("<design-demo "),
    easingStudio: /<design-demo [^>]*\btype="easing-studio"/.test(rendered.html),
    interactiveDemos: /<design-demo [^>]*\bdata-module="/.test(rendered.html),
    content: `<main class="article-shell">
      <header class="article-header">
        <a class="article-back-home" href="/" aria-label="返回首页"><span aria-hidden="true">←</span> 首页</a>
        <h1>${escapeHtml(entry.title)}</h1>
        ${subtitle}
        <div class="article-meta">
          <div class="article-byline">
            <img class="article-avatar" src="/images/avatar.jpg" alt="作者头像" width="48" height="48">
            <div class="article-author-details">
              ${author}<time class="article-published" datetime="${escapeHtml(entry.date)}">${publicationDateHtml(entry.date)}</time>
            </div>
          </div>
        </div>
      </header>
      ${toc}
      <div class="article-main">
        <article class="prose">${rendered.html}</article>
        ${pagination}
        <footer class="article-footer"><a href="/">← 回到首页</a></footer>
      </div>
    </main>
    ${siteFooter()}
    <script defer src="${assetUrl("/code-blocks.js")}"></script>
    <script defer src="${assetUrl("/toc.js")}"></script>
    <script defer src="${assetUrl("/reader-enhancements.js")}"></script>`,
  });
}

function notFoundPage() {
  return layout({
    title: "页面不存在 — Residualsun",
    description: "你访问的页面不存在。",
    pathname: "/404.html",
    index: false,
    content: `${siteHeader()}
    <main class="collection-shell">
      <header class="collection-header">
        <p class="section-kicker">404 / NOT FOUND</p>
        <h1>页面不存在</h1>
      </header>
      <p>这个链接可能已经失效，或者页面地址有误。</p>
      <a class="collection-back" href="/">← 返回首页</a>
    </main>
    ${siteFooter()}`,
  });
}


export { collectionPage, notFoundPage };
