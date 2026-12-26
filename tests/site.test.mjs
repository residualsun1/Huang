import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { detailPage } from "../scripts/build.mjs";
import { homePage } from "../scripts/homepage.mjs";
import { createBuildQueue } from "../scripts/build-queue.mjs";
import { deriveDescription, normalizeList, parseFrontmatter } from "../scripts/frontmatter.mjs";
import { hasAudio, hasMath, hasMetingAudio, renderMarkdown } from "../scripts/markdown.mjs";

const root = new URL("../dist/client/", import.meta.url);
const fixtureRoot = new URL("./fixtures/", import.meta.url);
const groupDefinitions = [
  { key: "design", label: "设计" },
  { key: "writings", label: "写作" },
  { key: "readings", label: "阅读" },
];

const readFixture = (path) => readFile(new URL(path, fixtureRoot), "utf8");

function fixtureEntry(group, overrides = {}) {
  return {
    title: "固定测试文章",
    description: "这是一篇不会发布的测试文章。",
    author: "测试作者",
    date: "2026-01-02",
    tags: ["测试"],
    href: `/${group.key}/fixture-current/`,
    group,
    body: "",
    ...overrides,
  };
}

async function groupDirectoryNames(groupKey) {
  const entries = await readdir(new URL(`${groupKey}/`, root), { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

test("构建产物可独立部署并包含基础上线文件", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const notFound = await readFile(new URL("404.html", root), "utf8");
  const robots = await readFile(new URL("robots.txt", root), "utf8");
  const headers = await readFile(new URL("_headers", root), "utf8");
  const favicon = await readFile(new URL("favicon.png", root));
  const version = JSON.parse(await readFile(new URL("version.json", root), "utf8"));
  const buildSource = await readFile(new URL("../scripts/build.mjs", import.meta.url), "utf8");

  assert.doesNotMatch(html, /chatgpt\.site/);
  const faviconVersion = createHash("sha256").update(favicon).digest("hex").slice(0, 12);
  assert.match(html, new RegExp(`href="/favicon\\.png\\?v=${faviconVersion}"`));
  assert.ok(favicon.length > 1_000);
  assert.match(html, /<meta name="theme-color" content="#ffffff">/);
  assert.match(html, /<meta name="robots" content="index, follow">/);
  assert.match(notFound, /<meta name="robots" content="noindex, follow">/);
  assert.match(notFound, /页面不存在/);
  assert.match(robots, /User-agent: \*\nAllow: \//);
  assert.match(headers, /Strict-Transport-Security: max-age=31536000; includeSubDomains/);
  assert.match(headers, /X-Content-Type-Options: nosniff/);
  assert.match(headers, /\/version\.json[\s\S]*?Cache-Control: no-store/);
  assert.match(headers, /\/vendor\/aplayer\/1\.10\.1\/\*[\s\S]*?Cache-Control: public, max-age=31536000, immutable/);
  assert.match(headers, /\/vendor\/meting\/2\.0\.2\/\*[\s\S]*?Cache-Control: public, max-age=31536000, immutable/);
  assert.match(buildSource, /process\.env\.SITE_URL \|\| process\.env\.CF_PAGES_URL/);
  assert.match(html, /href="\/homepage\.css\?v=[0-9a-f]{12}"/);
  assert.match(version.assetVersion, /^[0-9a-f]{12}$/);
  assert.equal(version.commit, process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || "local");
});

function decodeHtml(value) {
  return value.replaceAll("&quot;", '"').replaceAll("&#039;", "'")
    .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
}

function archiveCards(html) {
  return [...html.matchAll(/<article class="entry entry--archive(?: [^"]+)?"[\s\S]*?<\/article>/g)]
    .map(([card]) => ({
      card,
      href: decodeHtml(card.match(/data-href="([^"]+)"/)?.[1] || ""),
      kind: decodeHtml(card.match(/data-kind="([^"]+)"/)?.[1] || ""),
      tags: JSON.parse(decodeHtml(card.match(/data-tags="([^"]*)"/)?.[1] || "[]")),
    }));
}

test("编辑式首页包含完整文章、可筛选标签和无脚本阅读入口", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const template = html.match(/<template id="archive-cards">([\s\S]*?)<\/template>/)?.[1] || "";
  const cards = archiveCards(template);
  const firstGrid = html.slice(html.indexOf('<div class="archive-grid">'), html.indexOf('<button type="button" class="button see-all"'));
  const additionalGrid = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] || "";
  const expected = [];
  const articleTags = new Set();

  for (const { key, label } of groupDefinitions) {
    const directory = new URL(`../content/${key}/`, import.meta.url);
    const files = await readdir(directory, { recursive: true, withFileTypes: true }).catch((error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    });
    for (const file of files.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md"))) {
      const source = await readFile(path.join(file.parentPath, file.name), "utf8");
      const { data } = parseFrontmatter(source);
      const slug = String(data.slug || path.basename(file.name, path.extname(file.name))).trim();
      const href = `/${key}/${slug}/`;
      expected.push(href);
      const tags = normalizeList(data.tags);
      tags.forEach((tag) => articleTags.add(tag));
      const card = cards.find((entry) => entry.href === href);
      assert.ok(card, `首页应包含 ${href}`);
      assert.equal(card.kind, label);
      assert.deepEqual(card.tags, tags, `${href} 的筛选标签应来自文章本身`);
    }
  }

  assert.deepEqual(cards.map(({ href }) => href).sort(), expected.sort());
  assert.equal(archiveCards(firstGrid).length, Math.min(9, cards.length));
  assert.deepEqual(
    [...archiveCards(firstGrid), ...archiveCards(additionalGrid)].map(({ href }) => href),
    cards.map(({ href }) => href),
    "禁用 JavaScript 时也按同样顺序显示全部文章",
  );
  const tags = [...html.matchAll(/<a href="#archive" data-tag="([^"]*)">/g)]
    .map((match) => decodeHtml(match[1]));
  assert.deepEqual(tags, [...articleTags].sort((a, b) => a.localeCompare(b, "zh-CN")));
  assert.match(html, /class="rs-nav" aria-label="主导航"/);
  assert.match(html, /role="group" aria-label="按内容类型筛选"/);
  assert.match(html, /class="result-count" aria-live="polite"/);
  for (const label of ["首页", "归档", "关于"]) {
    const nav = html.match(/<nav class="rs-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
    assert.ok(nav.includes(`>${label}</a>`));
  }
  const nav = html.match(/<nav class="rs-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
  assert.doesNotMatch(nav, />写作<|>设计<|>阅读</);
  const spotlight = html.match(/<section class="spotlight" aria-label="精选内容">([\s\S]*?)<\/section>/)?.[1] || "";
  const eligibleCount = cards.filter(({ card }) => !card.includes("entry--text-only")).length;
  assert.equal((spotlight.match(/class="entry entry--lead/g) || []).length, Math.min(1, eligibleCount));
  assert.equal((spotlight.match(/class="entry entry--small/g) || []).length, Math.min(4, Math.max(0, eligibleCount - 1)));
  assert.doesNotMatch(spotlight, /entry--text-only/);
  assert.doesNotMatch(html, /ink-hero|training-animation|ink-animations/);
  assert.match(html, /class="profile-socials" aria-label="社交平台"/);
  assert.match(html, /href="https:\/\/x\.com\/Residualsun1\/"/);
  assert.match(html, /href="https:\/\/github\.com\/residualsun1"/);
  assert.match(html, /重要的是此时此刻/);
  assert.doesNotMatch(html, /mailto:|class="hero-intro"|class="breadcrumb"/);
});

test("首页精选按最新时间自动将各栏目有封面文章排到大图位置", () => {
  const designGroup = groupDefinitions[0];
  const writingGroup = groupDefinitions[1];
  const entries = [
    fixtureEntry(writingGroup, { href: "/writings/older-pinned/", date: "2026-01-10", pinned: true, cover: "/images/pinned.webp" }),
    fixtureEntry(writingGroup, { href: "/writings/newer/", date: "2026-02-01", cover: "/images/newer.webp" }),
  ];
  const leadCard = (collections) => homePage(collections)
    .match(/<article class="entry entry--lead[^>]*>[\s\S]*?<\/article>/)?.[0] || "";
  const lead = leadCard([{ group: writingGroup, entries }]);
  assert.match(lead, /href="\/writings\/newer\/"/);
  assert.doesNotMatch(lead, /entry-summary/);
  const designLatest = fixtureEntry(designGroup, { href: "/design/latest-motion/", date: "2026-12-23", cover: "/images/motion.webp" });
  assert.match(leadCard([{ group: designGroup, entries: [designLatest] }, { group: writingGroup, entries }]), /href="\/design\/latest-motion\/"/);
  assert.match(leadCard([{ group: writingGroup, entries: [{ ...entries[1], cover: "" }, entries[0]] }]), /href="\/writings\/older-pinned\/"/);
  assert.match(leadCard([{ group: writingGroup, entries: [{ ...entries[1], homeDescription: "原摘要" }] }]), /class="entry-summary">原摘要</);
});

test("首页图片、图标、字体和筛选脚本均包含在静态构建中", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const css = await readFile(new URL("homepage.css", root), "utf8");
  const chrome = await readFile(new URL("site-chrome.css", root), "utf8");
  const detail = detailPage(fixtureEntry(groupDefinitions[0]));
  const script = await readFile(new URL("homepage.js", root), "utf8");
  assert.match(html, /src="\/homepage\.js\?v=[0-9a-f]{12}"[^>]*defer/);
  assert.doesNotMatch(html, /_next\/|react-dom|next\/|cdn\.tailwindcss/);
  assert.match(css, /\.homepage\s*\{[\s\S]*?--rs-serif:\s*var\(--rs-reading\)/);
  assert.match(chrome, /--rs-brand-font:\s*"Libre Baskerville"/);
  assert.match(html, /class="rs-brand"/);
  assert.doesNotMatch(detail, /homepage\.css|cormorant-garamond/);
  assert.match(detail, /href="\/reader\.css\?v=[0-9a-f]{12}"/);
  assert.match(script, /addEventListener\("hashchange"/);
  assert.match(script, /aria-pressed/);
  assert.match(script, /aria-expanded/);
  const resources = new Set([
    ...[...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map((match) => match[1]),
    ...[...css.matchAll(/url\("(\/fonts\/[^"?#]+\.woff2)"\)/g)].map((match) => match[1]),
    "/icons/github.svg", "/icons/x.svg", "/fonts/libre-baskerville-latin.woff2",
  ]);
  for (const resource of resources) {
    if (!resource.startsWith("/")) continue;
    const bytes = await readFile(new URL(resource.slice(1).split("?")[0], root));
    assert.ok(bytes.length > 0, `${resource} 应包含在静态部署产物中`);
    if (resource.endsWith(".woff2")) assert.equal(bytes.subarray(0, 4).toString("ascii"), "wOF2");
    if (resource.endsWith(".webp")) {
      assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
      assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP");
    }
  }
});

test("后续新文章自动进入首页，封面保留 GIF/WebP 且内容安全转义", () => {
  const group = groupDefinitions[0];
  const entries = Array.from({ length: 12 }, (_, index) => fixtureEntry(group, {
    slug: `fixture-${index}`,
    href: `/design/fixture-${index}/`,
    title: `新文章 ${index} <script>`,
    description: "内容包含 </template> 与 & 符号",
    author: '作者 "A"',
    date: `2026-01-${String(index + 1).padStart(2, "0")}`,
    tags: [index % 2 ? "阅读 & 讨论" : "AI", '标签 "A"'],
    cover: index === 10 ? "/images/new-cover.gif" : index === 9 ? "/images/new-cover.webp" : "",
    coverAlt: '封面 "A"',
  }));
  const html = homePage([{ group, entries }]);
  const template = html.match(/<template id="archive-cards">([\s\S]*?)<\/template>/)?.[1] || "";
  const cards = archiveCards(template);
  assert.equal(cards.length, entries.length);
  assert.deepEqual(cards.slice(0, 4).map(({ href }) => href), [10, 9, 11, 8].map((index) => entries[index].href));
  assert.deepEqual(cards[0].tags, entries[10].tags);
  assert.match(html, /src="\/images\/new-cover\.gif"/);
  assert.match(html, /src="\/images\/new-cover\.webp"/);
  assert.match(html, /class="entry entry--archive entry--text-only"/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;\/template&gt; 与 &amp; 符号/);
  assert.doesNotMatch(template, /<script>|<\/template>/);
  assert.equal((html.match(/data-tag=/g) || []).length, 3);
});

test("文章 YAML 中的 HTTPS 封面用于首页精选和归档", () => {
  const { data } = parseFrontmatter(`---
cover: "https://example.com/images/cover?width=900&format=webp"
coverAlt: '一张 "封面"'
---
正文`);
  const group = groupDefinitions[1];
  const entry = fixtureEntry(group, data);
  const html = homePage([{ group, entries: [entry] }]);
  const cover = /src="https:\/\/example\.com\/images\/cover\?width=900&amp;format=webp" alt="一张 &quot;封面&quot;"/;
  const lead = html.match(/<article class="entry entry--lead"[\s\S]*?<\/article>/)?.[0] || "";
  const archive = archiveCards(html.match(/<template id="archive-cards">([\s\S]*?)<\/template>/)?.[1] || "");

  assert.match(lead, cover);
  assert.match(archive[0].card, cover);
  const textOnly = homePage([{ group, entries: [{ ...entry, cover: undefined }] }]);
  assert.doesNotMatch(textOnly, /class="spotlight"/);
  assert.match(textOnly, /class="entry entry--archive entry--text-only"/);
  assert.doesNotMatch(textOnly, cover);
});

test("设计、写作和阅读归档页采用聚焦且无摘要的布局", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");

  for (const { key, label } of groupDefinitions) {
    const archive = await readFile(new URL(`${key}/index.html`, root), "utf8");
    const slugs = await groupDirectoryNames(key);
    const rows = [...archive.matchAll(/class="writing-row" href="([^"]+)"/g)].map(([, href]) => href);

    assert.ok(archive.includes(`<body class="listing listing-${key}">`));
    assert.match(archive, /class="collection-shell"/);
    assert.ok(archive.includes(`<h1>${label}</h1>`));
    assert.deepEqual(rows.sort(), slugs.map((slug) => `/${key}/${slug}/`).sort(), `${label}归档应列出当前栏目下的全部文章`);
    assert.doesNotMatch(archive, /<\/strong>\s*<span>/);
  }

  assert.match(css, /\.listing \.collection-shell \{[\s\S]*?760px/);
  assert.match(css, /\.collection-header h1 \{[^}]*font-weight: 400;[^}]*letter-spacing: -0\.02em;/);
  assert.match(css, /\.listing \.writing-row \{[\s\S]*?padding: 16px 4px;[\s\S]*?border-bottom: 0;/);
  assert.match(css, /\.listing \.writing-copy strong \{[^}]*font-size: 17px;[^}]*font-weight: 400;[^}]*letter-spacing: -0\.01em;/);
});

test("设计文章进入首页、归档和站点地图，旧归档配置永久重定向", async () => {
  const paths = ["index.html", "design/index.html", "design/negative-letter-spacing/index.html", "sitemap.xml", "_redirects"];
  const [home, archive, article, sitemap, redirects] = await Promise.all(paths.map((file) => readFile(new URL(file, root), "utf8")));
  const filters = [...home.matchAll(/<button type="button" data-kind="([^"]+)"/g)].map(([, kind]) => kind);
  assert.deepEqual(filters, ["全部", "写作", "设计", "阅读"]);
  assert.match(home, /id="design"/);
  assert.match(home, /data-href="\/design\/negative-letter-spacing\/" data-kind="设计"/);
  assert.match(archive, /href="\/design\/negative-letter-spacing\/"/);
  assert.match(archive, /<link rel="canonical" href="https?:\/\/[^"/]+\/design\/"/);
  assert.match(article, /<link rel="canonical" href="https?:\/\/[^"/]+\/design\/negative-letter-spacing\/"/);
  assert.match(sitemap, /\/design\/<\/loc>/);
  assert.match(sitemap, /\/design\/negative-letter-spacing\/<\/loc>/);
  assert.doesNotMatch(sitemap, /\/projects\//);
  assert.match(redirects, /^\/projects\/ \/design\/ 301$/m);
  assert.match(redirects, /^\/projects \/design\/ 301$/m);
  assert.doesNotMatch(`${home}${archive}`, /\/interactive\//);
});

test("Markdown 中的交互演示有静态内容，资源按实际使用挂载", () => {
  const demo = `<design-demo\n  type="letter-spacing-lab" text='<img src=x>' spacing="-3.2" font-size="96" font-weight="500">\n</design-demo>`;
  const body = `演示前\n\n${demo}\n\n演示间\n\n${demo}\n\n演示后`;
  const article = detailPage(fixtureEntry(groupDefinitions[0], { body }));
  assert.match(article, /演示前<\/p>\s*<design-demo\b[\s\S]+?<\/design-demo>\s*<p>演示间<\/p>/);
  assert.equal((article.match(/<design-demo /g) ?? []).length, 2);
  assert.equal((article.match(/\/interactive\/core\/loader\.js\?/g) ?? []).length, 1);
  assert.equal((article.match(/\/interactive\/core\/demo\.css\?/g) ?? []).length, 1);
  assert.match(article, /data-module="\/interactive\/demos\/letter-spacing-lab\.js\?v=[0-9a-f]{12}"/);
  assert.match(article, /font-size="80" font-weight="500"[^>]*--demo-spacing: -0\.032em/);
  assert.match(article, /data-sample>&lt;img src=x&gt;/);
  assert.match(article, /data-pixel-value>-2\.56 px/);
  assert.match(article, /<fieldset[^>]*\bdisabled>/);
  assert.doesNotMatch(article, /<img src=x>/);

  const code = `\`\`\`html\n${demo}\n\`\`\``;
  const escaped = renderMarkdown('<design-demo type="letter-spacing-lab" onclick="alert(1)"></design-demo>');
  assert.doesNotMatch(escaped.html, /<design-demo /);
  assert.equal(escaped.warnings.length, 1);
  assert.doesNotMatch(detailPage(fixtureEntry(groupDefinitions[1], { body: code })), /<design-demo |\/interactive\//);
});

test("字距分档区输出五个静态样本，单独使用时只加载共用样式", () => {
  const body = '<design-demo type="letter-spacing-scale" text="Apple & Music"></design-demo>';
  const article = detailPage(fixtureEntry(groupDefinitions[0], { body }));
  const scale = article.match(/<design-demo type="letter-spacing-scale"[^>]*>[\s\S]*?<\/design-demo>/)?.[0] ?? "";

  assert.deepEqual([...scale.matchAll(/style="--demo-spacing: ([^"]+)"/g)].map(([, value]) => value),
    ["0.03em", "0em", "-0.02em", "-0.04em", "-0.08em"]);
  assert.equal((scale.match(/--adjusted">Apple &amp; Music</g) ?? []).length, 5);
  assert.match(article, /\/interactive\/core\/demo\.css\?/);
  assert.doesNotMatch(article, /\/interactive\/core\/loader\.js|data-module=/);
});

test("固定夹具保留参考资料标题，不依赖正式文章", async () => {
  const fixture = await readFixture("markdown/legacy-features.md");
  const { html } = renderMarkdown(fixture);
  assert.match(html, /<h2 id="参考资料">参考资料<\/h2>/);
});

test("按年份分层的 Markdown 文件保持原有栏目 URL", async () => {
  for (const { key } of groupDefinitions) {
    const archive = await readFile(new URL(`${key}/index.html`, root), "utf8");
    assert.doesNotMatch(archive, new RegExp(`href="/${key}/\\d{4}/`));
  }
});

test("固定夹具覆盖旧 Hugo 语法与详情页结构", async () => {
  const fixture = await readFixture("markdown/legacy-features.md");
  const group = groupDefinitions.find(({ key }) => key === "writings");
  const current = fixtureEntry(group, { body: fixture });
  const previous = fixtureEntry(group, {
    title: "较早的测试文章",
    href: "/writings/fixture-previous/",
  });
  const next = fixtureEntry(group, {
    title: "较新的测试文章",
    href: "/writings/fixture-next/",
  });
  const rendered = renderMarkdown(fixture).html;
  const page = detailPage(current, previous, next);

  assert.match(rendered, /class="notice-box notice-tip"/);
  assert.match(rendered, /class="table-scroll"/);
  assert.match(rendered, /class="footnotes"/);
  assert.match(rendered, /class="image-loop"/);
  assert.match(rendered, /<mark>/);
  assert.match(rendered, /<details>/);
  assert.match(rendered, /<summary>查看测试内容<\/summary>/);
  assert.match(page, /class="article-toc"/);
  assert.doesNotMatch(page, /class="breadcrumb"/);
  assert.match(page, /class="article-pagination"/);
  assert.match(page, /上一篇文章/);
  assert.match(page, /下一篇文章/);
  assert.match(page, /href="\/writings\/fixture-previous\/"/);
  assert.match(page, /href="\/writings\/fixture-next\/"/);
  assert.doesNotMatch(page, /class="article-description"/);
  assert.match(page, /class="article-author">测试作者<\/span>/);
  assert.match(page, /src="\/code-blocks\.js(?:\?v=[0-9a-f]{12})?"/);
});

test("归档和翻页链接只指向当前存在的文章", async () => {
  for (const { key } of groupDefinitions) {
    const directoryNames = await groupDirectoryNames(key);
    const existingSlugs = new Set(directoryNames);
    const archive = await readFile(new URL(`${key}/index.html`, root), "utf8");
    const archiveTargets = [...archive.matchAll(new RegExp(`href="/${key}/([^/]+)/"`, "g"))]
      .map((match) => match[1]);

    for (const target of archiveTargets) {
      assert.ok(existingSlugs.has(target), `归档链接必须指向当前存在的页面：${key}/${target}`);
    }

    for (const slug of directoryNames) {
      const page = await readFile(new URL(`${key}/${slug}/index.html`, root), "utf8");
      const pagination = page.match(/<nav class="article-pagination"[\s\S]*?<\/nav>/)?.[0] ?? "";
      const paginationTargets = [...pagination.matchAll(new RegExp(`href="/${key}/([^/]+)/"`, "g"))]
        .map((match) => match[1]);
      assert.equal((pagination.match(/class="article-pagination-item/g) ?? []).length, 2);
      for (const target of paginationTargets) {
        assert.ok(existingSlugs.has(target), `翻页链接必须指向当前存在的页面：${key}/${target}`);
      }
    }
  }
});

test("正文英数与中文正文、引用分别使用对应的阅读字体", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  const home = await readFile(new URL("index.html", root), "utf8");
  const fixture = await readFixture("markdown/legacy-features.md");
  const detailPages = Object.fromEntries(
    groupDefinitions.map((group) => [group.key, detailPage(fixtureEntry(group, { body: fixture }))]),
  );
  assert.match(css, /--source-han-serif:/);
  assert.match(css, /--body-reading: "Times New Roman"/);
  assert.match(css, /font-family: "FandolKai";[\s\S]*?local\("Kaiti"\)[\s\S]*?AR-PL-KaitiM-GB-from-yihui\.woff2/);
  assert.match(css, /font-family: "FandolKai TC";[\s\S]*?local\("Kaiti TC"\)[\s\S]*?\/fonts\/AR-PL-KaitiM-Big5\.woff2/);
  assert.match(css, /--body-kai: "Times New Roman", "FandolKai", "FandolKai TC", "Kaiti SC", "Kaiti TC"/);
  const traditionalKai = await readFile(new URL("fonts/AR-PL-KaitiM-Big5.woff2", root));
  assert.equal(traditionalKai.subarray(0, 4).toString("ascii"), "wOF2");
  assert.doesNotMatch(home, /lxgw-wenkai-webfont/);
  assert.match(css, /\.prose \{[\s\S]*?font-family: var\(--body-reading\)/);
  assert.match(css, /\.prose blockquote \{[\s\S]*?font-family: var\(--body-kai\)/);
  assert.doesNotMatch(css, /body\.detail-writings \{/);
  assert.match(css, /\.detail-editorial \.prose \{[\s\S]*?font-size: 16px/);
  assert.match(css, /\.detail-editorial \.prose blockquote \{[\s\S]*?background: transparent/);
  assert.match(css, /\.detail-editorial \.article-pagination \{[\s\S]*?border-top: 0/);
  for (const { key } of groupDefinitions) {
    assert.match(detailPages[key], new RegExp(`<body class="detail detail-${key} detail-editorial">`));
    assert.match(detailPages[key], /<time class="article-published" datetime="2026-01-02">2026 <span class="article-date-unit">年<\/span> 1 <span class="article-date-unit">月<\/span> 2 <span class="article-date-unit">日<\/span><\/time>/);
    assert.doesNotMatch(detailPages[key], /class="article-description"/);
    assert.match(detailPages[key], /<div class="article-main">[\s\S]*?<nav class="article-pagination"/);
    assert.doesNotMatch(detailPages[key], /class="eyebrow"/);
  }
});

test("文章头部显示首次发布日期，省略修改历史和标签", async () => {
  for (const { key } of groupDefinitions) {
    const directories = await groupDirectoryNames(key);
    for (const slug of directories) {
      const page = await readFile(new URL(`${key}/${slug}/index.html`, root), "utf8");
      const header = page.match(/<header class="article-header">[\s\S]*?<\/header>/)?.[0] || "";
      assert.match(header, /class="article-published" datetime="\d{4}-\d{2}-\d{2}">\d{4} <span class="article-date-unit">年<\/span>/);
      assert.doesNotMatch(header, /article-record|article-history|article-tags|修改于：|已修改 \d+ 次/);
    }
  }
});

test("移动端 notice、宽表格和文章翻页卡片不会破坏版面", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  const fixture = await readFixture("markdown/legacy-features.md");
  const writing = renderMarkdown(fixture).html;

  assert.match(writing, /<fieldset class="notice-box notice-tip"><legend>测试提示<\/legend>[\s\S]*?<div class="table-scroll">/);
  assert.match(css, /\.table-scroll \{[\s\S]*?overflow-x: auto;[\s\S]*?max-width: 100%;/);
  assert.match(css, /\.notice-box \{[^}]*min-inline-size: 0;[^}]*max-width: min\(100%, 54rem\);/);
  assert.match(css, /\.notice-body \{[\s\S]*?min-width: 0;/);
  assert.match(css, /\.article-pagination-item \{[\s\S]*?background: var\(--paper-surface\), var\(--background-100\);/);
  assert.match(css, /a\.article-pagination-item:hover \{[\s\S]*?background: var\(--paper-surface\), #f6f6f6;/);
  assert.match(css, /@media \(max-width: 767px\) \{\s*\.prose \.notice-box \{ padding: 12px 14px; \}/);
});

test("全站使用白底、近黑文字与中性灰界面层", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  const chrome = await readFile(new URL("site-chrome.css", root), "utf8");
  assert.match(css, /--background-100: #fff;/);
  assert.match(css, /--paper-surface: none;/);
  assert.match(chrome, /--rs-ink: #202020;/);
  assert.match(css, /--gray-1000: var\(--rs-ink\);/);
  assert.match(css, /--gray-700: #737373;/);
  assert.match(css, /--accent-700: #151515;/);
  assert.match(css, /--surface-raised: rgba\(248, 248, 248, 0\.94\);/);
  assert.match(css, /--surface-code-toolbar: #ededed;/);
  assert.doesNotMatch(css, /(?:radial|linear)-gradient\(/);
  assert.match(css, /body \{[\s\S]*?background: var\(--paper-surface\), var\(--background-100\)/);
  assert.match(css, /\.site-header \{[\s\S]*?background: var\(--paper-surface\), var\(--background-100\)/);
});

test("所有写作页面均不残留已知 Hugo 短代码", async () => {
  const writingRoot = new URL("writings/", root);
  const directories = await readdir(writingRoot, { withFileTypes: true });
  for (const directory of directories.filter((entry) => entry.isDirectory())) {
    const html = await readFile(new URL(`${directory.name}/index.html`, writingRoot), "utf8");
    assert.doesNotMatch(html, /\{\{[%<]\s*(?:notice|imgloop)/i, directory.name);
  }
});

test("文章代码块包含语言类并被安全转义", async () => {
  const fixture = await readFixture("markdown/legacy-features.md");
  const html = renderMarkdown(fixture).html;
  assert.match(html, /class="code-toolbar"/);
  assert.match(html, /class="toolbar-left"><span class="toolbar-label">测试代码<\/span><\/div>/);
  assert.match(html, /class="toolbar-right"><button class="inline-prompt-copy-btn" title="Copy prompt">[\s\S]*?<rect x="4" y="8" width="12" height="12" rx="2" ry="2"><\/rect>[\s\S]*?<path d="M8 8V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2"><\/path>/);
  assert.match(html, /<pre data-language="fiodor"><code class="language-fiodor" data-copy-source>/);
  assert.match(html, /称呼共识/);
});

test("代码块拥有本地高亮样式、复制按钮脚本与横向滚动", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  const script = await readFile(new URL("code-blocks.js", root), "utf8");
  const shellCode = renderMarkdown("```bash\nif true; then echo \'ok\'; fi\n```").html;
  const shellUrl = renderMarkdown("```bash\ncurl https://example.com/api\n```").html;
  const filenameCode = renderMarkdown('```python label="app.py"\nprint("hello")\n```').html;
  const escapedLabel = renderMarkdown('```javascript title="<script>"\nconst value = true;\n```').html;
  const chineseLabel = renderMarkdown("```流程\n输入 → 输出\n```").html;
  const asciiLabel = renderMarkdown("```ASCII 图\nA -> B\n```").html;
  assert.match(css, /\.prose pre \{[\s\S]*?overflow: auto/);
  assert.match(css, /--code-font:/);
  assert.match(css, /--surface-code: #f6f6f6;/);
  assert.match(css, /\.code-toolbar \{[\s\S]*?color: #595959;/);
  assert.match(css, /\.prose pre \{[\s\S]*?background: var\(--surface-code\)/);
  assert.match(css, /\.prose pre \{[\s\S]*?font-family: var\(--code-font\)/);
  assert.match(css, /\.prose pre code \{[\s\S]*?font-family: inherit/);
  assert.match(css, /\.code-block \{[\s\S]*?box-shadow:/);
  assert.match(css, /\.code-toolbar \{/);
  assert.match(css, /\.code-toolbar \{[\s\S]*?min-height: 40px;[\s\S]*?padding: 3px 10px 3px 14px/);
  assert.match(css, /\.token-keyword \{ color: #cf222e;/);
  assert.match(css, /\.token-tag \{ color: #116329; font-weight: 600; \}/);
  assert.match(css, /\.token-selector \{ color: #8250df; \}/);
  assert.match(css, /\.token-string \{ color: #0a3069; \}/);
  assert.match(css, /\.token-property \{ color: #116329; \}/);
  assert.match(css, /\.token-constant \{ color: #0550ae; \}/);
  assert.match(script, /navigator\.clipboard/);
  assert.match(script, /\.prose \.code-block, \.prose \.prompt-block/);
  assert.match(script, /querySelector\("\.inline-prompt-copy-btn"\)/);
  assert.match(filenameCode, /class="toolbar-label">app\.py<\/span>/);
  assert.match(filenameCode, /class="language-python"/);
  assert.match(escapedLabel, /class="toolbar-label">&lt;script&gt;<\/span>/);
  assert.match(chineseLabel, /class="toolbar-label">流程<\/span>/);
  assert.match(chineseLabel, /data-language="text"/);
  assert.match(asciiLabel, /class="toolbar-label">ASCII 图<\/span>/);
  assert.doesNotMatch(filenameCode, /toolbar-dot|view-toggle|lang-inline-toggle/);
  assert.match(shellCode, /token-keyword">if<\/span>/);
  assert.match(shellCode, /token-string">&#039;ok&#039;<\/span>/);
  assert.doesNotMatch(shellUrl, /token-comment/);
});

test("CSS 高亮区分选择器、声明属性和带单位的数值", () => {
  const source = "```css\n.article-title, #main:hover {\n  letter-spacing: -0.02em;\n  --opacity: .5;\n  color: #fff;\n}\n```";
  const html = renderMarkdown(source).html;
  assert.match(html, /token-selector">\.article-title<\/span>, <span class="token token-selector">#main<\/span>:hover/);
  assert.match(html, /token-property">letter-spacing<\/span>: <span class="token token-number">-0\.02em<\/span>/);
  assert.match(html, /token-property">--opacity<\/span>: <span class="token token-number">\.5<\/span>/);
  assert.match(html, /token-property">color<\/span>: #fff;/);
});

test("Prompt 与 React 围栏生成可区分的对话组件并兼容中文旧写法", async () => {
  const prompt = renderMarkdown("```prompt\n请分析这段材料。\n保留关键证据。\n```").html;
  const legacyPrompt = renderMarkdown("```提示词\n你好！\n```").html;
  const react = renderMarkdown("```React\n这是 AI 的回应。\n```").html;
  const gptReact = renderMarkdown("```React lable-GPT\n这是 GPT 的回应。\n```").html;
  const claudeReact = renderMarkdown("```React label-Claude\n这是 Claude 的回应。\n```").html;
  const geminiReact = renderMarkdown('```React model="Gemini"\n这是 Gemini 的回应。\n```').html;
  const legacyReact = renderMarkdown("```回应\n这是旧文章中的回应。\n```").html;
  const css = await readFile(new URL("styles.css", root), "utf8");
  assert.match(prompt, /class="prompt-block"/);
  assert.match(prompt, /class="prompt-mark"[^>]*><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">[\s\S]*?<polyline points="16 18 22 12 16 6"><\/polyline>[\s\S]*?<polyline points="8 6 2 12 8 18"><\/polyline>/);
  assert.match(prompt, /class="prompt-content" data-copy-source>请分析这段材料。\n保留关键证据。/);
  assert.match(prompt, /class="inline-prompt-copy-btn" title="Copy prompt"/);
  assert.match(legacyPrompt, /class="prompt-block"/);
  assert.match(prompt, /<span>Prompt<\/span>/);
  assert.match(react, /class="prompt-block react-block"/);
  assert.match(react, /<span>React<\/span>/);
  assert.match(legacyReact, /class="prompt-block react-block"/);
  assert.doesNotMatch(prompt, /class="language-prompt"/);
  assert.doesNotMatch(react, /class="language-react"/);
  assert.match(gptReact, /chatgpt-icon\.svg/);
  assert.match(gptReact, /<span>GPT<\/span>/);
  assert.doesNotMatch(gptReact, />REACT<|>React<|prompt-model-label/);
  assert.match(claudeReact, /claude-ai-icon\.svg/);
  assert.match(claudeReact, /<span>Claude<\/span>/);
  assert.doesNotMatch(claudeReact, />REACT<|>React<|prompt-model-label/);
  assert.match(geminiReact, /google-gemini-icon\.svg/);
  assert.match(geminiReact, /<span>Gemini<\/span>/);
  assert.doesNotMatch(geminiReact, />REACT<|>React<|prompt-model-label/);
  assert.doesNotMatch(react, /class="prompt-model-icon"/);
  assert.match(css, /--codex-ui-font:/);
  assert.match(css, /\.prompt-content \{[\s\S]*?font-family: var\(--codex-ui-font\)/);
  assert.match(css, /\.prompt-content \{[\s\S]*?white-space: pre-wrap/);
  assert.match(css, /\.prompt-content \{[\s\S]*?padding: 13px 20px 16px/);
  assert.match(css, /\.prompt-mark svg \{ display: block; \}/);
  assert.match(css, /\.inline-prompt-copy-btn\.is-copied svg path \{[\s\S]*?opacity: 0/);
  assert.match(css, /--surface-prompt: var\(--surface-code\);/);
  assert.match(css, /--surface-prompt-toolbar: var\(--surface-code-toolbar\);/);
  assert.match(css, /--surface-react: #fff;/);
  assert.match(css, /--border-prompt: var\(--border-code\);/);
  assert.match(css, /--border-react: #e2e2e2;/);
  assert.match(css, /\.prompt-block \{[\s\S]*?background: var\(--surface-prompt\)/);
  assert.match(css, /\.react-block \{[\s\S]*?border: 0;[\s\S]*?background: var\(--surface-react\)[\s\S]*?box-shadow: 0 2px 8px rgba\(0, 0, 0, 0\.04\)/);
  assert.match(css, /\.react-block \.prompt-toolbar \{[\s\S]*?border-bottom-color: var\(--border-react\)/);
});

test("compare 容器支持并排复用 Prompt / React 模型卡片且移动端自动单列", async () => {
  const compareMd = [
    ":::compare",
    "```Prompt label-GPT",
    "请给侧边抽屉加上平滑过渡。",
    "```",
    "",
    "```Prompt Gemini",
    "侧边抽屉使用 480ms 与 cubic-bezier(0.32, 0.72, 0, 1)。",
    "```",
    ":::",
  ].join("\n");
  const compareHtml = renderMarkdown(compareMd).html;
  const reactCompareHtml = renderMarkdown([
    ":::compare",
    "```React label-GPT",
    "duration: 200ms",
    ":::",
    "```",
    "",
    "```React label-Gemini",
    "duration: 480ms",
    "```",
    ":::",
  ].join("\n")).html;
  const css = await readFile(new URL("styles.css", root), "utf8");

  assert.match(compareHtml, /^<div class="compare-grid">[\s\S]*<\/div>$/);
  assert.match(compareHtml, /class="prompt-block" aria-label="GPT"[\s\S]*?chatgpt-icon\.svg[\s\S]*?<span>GPT<\/span>/);
  assert.match(compareHtml, /class="prompt-block" aria-label="Gemini"[\s\S]*?google-gemini-icon\.svg[\s\S]*?<span>Gemini<\/span>/);
  assert.doesNotMatch(compareHtml, /react-block/);

  assert.match(reactCompareHtml, /^<div class="compare-grid">[\s\S]*<\/div>$/);
  assert.match(reactCompareHtml, /class="prompt-block react-block" aria-label="GPT"[\s\S]*?duration: 200ms\n:::/);
  assert.match(reactCompareHtml, /class="prompt-block react-block" aria-label="Gemini"[\s\S]*?duration: 480ms/);

  assert.match(css, /\.prose \.compare-grid \{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.prose \.compare-grid > \.react-block \{[\s\S]*?border: 1px solid var\(--border-react\)/);
  assert.match(css, /@media \(max-width: 767px\) \{\s*\.prose \.compare-grid \{[\s\S]*?grid-template-columns: 1fr;/);
});

test("easing-studio 支持单场景双舞台对比模式并移除大沙盒内的曲线赛跑", async () => {
  const drawerCompare = `<design-demo type="easing-studio" mode="compare" scene="drawer" left-label="GPT" left-easing="ease-out" left-duration="240" left-prop="short" left-dist="16" left-fade="true" right-label="Gemini" right-easing="easeOutCubic" right-duration="480" right-prop="slide" right-fade="false"></design-demo>`;
  const sheetCompare = `<design-demo type="easing-studio" mode="compare" scene="sheet" left-label="GPT" left-easing="0.20, 0.80, 0.20, 1.00" left-duration="280" left-prop="slide" left-fade="false" right-label="Gemini" right-easing="easeOutCubic" right-duration="480" right-prop="slide" right-fade="false"></design-demo>`;
  const article = detailPage(fixtureEntry(groupDefinitions[0], {
    body: `${drawerCompare}\n\n${sheetCompare}\n\n<design-demo type="easing-studio"></design-demo>`,
  }));

  assert.match(article, /data-mode="compare" data-scene="drawer"[^>]*data-left-easing="ease-out" data-left-duration="240" data-left-prop="short" data-left-dist="16" data-left-fade="true"[^>]*data-right-easing="map-final" data-right-duration="480"/);
  assert.match(article, /data-mode="compare" data-scene="sheet"[^>]*data-left-easing="0\.2,0\.8,0\.2,1" data-left-duration="280"/);
  assert.equal((article.match(/\/interactive\/demos\/easing-studio\.css\?/g) ?? []).length, 1);
  assert.equal((article.match(/\/interactive\/core\/loader\.js\?/g) ?? []).length, 1);

  const studioJs = await readFile(new URL("interactive/demos/easing-studio.js", root), "utf8");
  const studioCss = await readFile(new URL("interactive/demos/easing-studio.css", root), "utf8");
  assert.doesNotMatch(studioJs, /data-rival=/);
  assert.match(studioJs, /function mountCompare\(/);
  assert.match(studioJs, /data-cmp-easing=/);
  assert.match(studioJs, /data-cmp-dur-input=/);
  assert.match(studioJs, /data-cmp-prop=/);
  assert.match(studioJs, /data-cmp-fade=/);
  assert.match(studioJs, /data-cmp-reset/);
  assert.match(studioCss, /\.es-cmp-controls \{/);
  const studioModule = await import(new URL("../public/interactive/demos/easing-studio.js", import.meta.url));
  assert.equal(typeof studioModule.mount, "function");
});

test("链接文字与普通正文中的 Markdown 斜体都能正常渲染", () => {
  const { html } = renderMarkdown("这是 *普通斜体*，以及 [*Her*](https://example.com/her)。");
  assert.match(html, /这是 <em>普通斜体<\/em>/);
  assert.match(html, /<a href="https:\/\/example\.com\/her"[^>]*><em>Her<\/em><\/a>/);
});

test("正文支持安全的无属性下划线标签", async () => {
  const underlined = renderMarkdown("这是 <u>带下划线的文字</u>，也支持 <U>大写标签</U>。").html;
  const unsafeAttribute = renderMarkdown('这是 <u onclick="alert(1)">不安全的标签</u>。').html;
  const css = await readFile(new URL("styles.css", root), "utf8");

  assert.match(underlined, /<p>这是 <u>带下划线的文字<\/u>，也支持 <u>大写标签<\/u>。<\/p>/);
  assert.doesNotMatch(unsafeAttribute, /<u\s+onclick=/i);
  assert.match(unsafeAttribute, /&lt;u onclick=&quot;alert\(1\)&quot;&gt;/);
  assert.match(css, /\.prose u \{[\s\S]*?text-decoration-line: underline;[\s\S]*?text-underline-offset: 0\.16em;/);
});

test("普通段落与引用保留 Markdown 行末双空格换行", () => {
  const paragraph = renderMarkdown("第一行。  \n第二行。").html;
  const quote = renderMarkdown("> **规划(Reasoning)**：第一行。  \n> **反应(Acting & Observing)**：第二行。").html;
  assert.match(paragraph, /第一行。<br>第二行。/);
  assert.match(quote, /<blockquote><p><strong>规划\(Reasoning\)<\/strong>：第一行。<br><strong>反应\(Acting &amp; Observing\)<\/strong>：第二行。<\/p><\/blockquote>/);
});

test("Callout 引用语法收敛为 NOTE / IMPORTANT / TIP 三种提示框并兼容旧标签", () => {
  const cases = [
    ["> [!NOTE] 说明\n> 正文内容。", "notice-note", "说明"],
    ["> [!NOTE]\n> 默认标题。", "notice-note", "说明"],
    ["> [!IMPORTANT] 核心结论\n> 正文内容。", "notice-important", "核心结论"],
    ["> [!IMPORTANT]\n> 默认标题。", "notice-important", "重要"],
    ["> [!TIP] 补充\n> 正文内容。", "notice-tip", "补充"],
    ["> [!TIP]\n> 默认标题。", "notice-tip", "补充"],
    // 兼容存量文章中的旧标签，统一归入三种外观
    ["> [!INFO] 补充\n> 正文内容。", "notice-note", "补充"],
    ["> [!QUOTE] 按语\n> 正文内容。", "notice-tip", "按语"],
    ["> [!CONTENT] 按语\n> 正文内容。", "notice-tip", "按语"],
    ["> [!SUCCESS] 成功\n> 正文内容。", "notice-tip", "成功"],
    ["> [!WARNING] 声明\n> 正文内容。", "notice-important", "声明"],
    ["> [!CAUTION] 风险\n> 正文内容。", "notice-important", "风险"],
    ["> [!DANGER]\n> 默认标题。", "notice-important", "警告"],
  ];

  for (const [markdown, expectedClass, expectedTitle] of cases) {
    const { html, warnings } = renderMarkdown(markdown);
    assert.equal(warnings.length, 0);
    assert.match(html, new RegExp(`<fieldset class="notice-box ${expectedClass}"><legend>${expectedTitle}<\\/legend><div class="notice-body"><p>`));
  }

  const nested = renderMarkdown("> [!TIP] 按语\n> 引导说明\n>\n> > 嵌套引用").html;
  assert.match(nested, /<fieldset class="notice-box notice-tip"><legend>按语<\/legend><div class="notice-body"><p>引导说明<\/p>\s*<blockquote><p>嵌套引用<\/p><\/blockquote><\/div><\/fieldset>/);

  const legacyWarnings = [];
  const legacy = renderMarkdown('{{% notice warning "旧写法" %}}正文{{% /notice %}}', { warnings: legacyWarnings }).html;
  assert.doesNotMatch(legacy, /class="notice-box/);
  assert.ok(legacyWarnings.length > 0);

  assert.equal(deriveDescription("> [!QUOTE] 按语\n>\n> 这是提示框里的正文摘要。"), "这是提示框里的正文摘要。");
});

test("数学公式按需加载当前 KaTeX 自动渲染资源", async () => {
  assert.equal(hasMath("行内公式 $E = mc^2$"), true);
  assert.equal(hasMath("$$\\int_0^1 x^2 \\, dx$$"), true);
  assert.equal(hasMath("```text\n$这只是代码$\n```"), false);

  const mathPage = detailPage(fixtureEntry(groupDefinitions[1], { body: "行内公式 $E = mc^2$" }));
  const plainPage = detailPage(fixtureEntry(groupDefinitions[1], { body: "不包含公式的文章。" }));
  const mathScript = await readFile(new URL("math.js", root), "utf8");
  assert.match(mathPage, /katex@0\.18\.1/);
  assert.match(mathPage, /integrity="sha384-/);
  assert.match(mathPage, /src="\/math\.js\?v=[0-9a-f]{12}"/);
  assert.doesNotMatch(plainPage, /katex|\/math\.js/);
  assert.match(mathScript, /renderMathInElement/);
  assert.match(mathScript, /document\.querySelector\("\.prose"\)/);
});

test("文章音频安全渲染、原生降级并按需加载本地 APlayer", async () => {
  const source = '{{< audio title="测试 & 音频" artist="测试作者" url="https://media.example.com/song.mp3" cover="/images/cover.jpg" link="https://example.com/song" >}}';
  const rendered = renderMarkdown(source).html;
  const group = groupDefinitions.find(({ key }) => key === "design");
  const audioPage = detailPage(fixtureEntry(group, { body: source }));
  const plainPage = detailPage(fixtureEntry(group, { body: "没有音频的正文。" }));
  const playerScript = await readFile(new URL("audio-player.js", root), "utf8");
  const playerCss = await readFile(new URL("vendor/aplayer/1.10.1/APlayer.min.css", root), "utf8");
  const playerLicense = await readFile(new URL("vendor/aplayer/1.10.1/LICENSE", root), "utf8");

  assert.equal(hasAudio(source), true);
  assert.equal(hasAudio(`\`\`\`md\n${source}\n\`\`\``), false);
  assert.doesNotMatch(renderMarkdown(`\`\`\`md\n${source}\n\`\`\``).html, /data-audio-player/);
  assert.doesNotMatch(renderMarkdown(`示例：\`${source}\``).html, /data-audio-player/);
  assert.match(rendered, /class="audio-embed" data-audio-player/);
  assert.match(rendered, /data-audio-title="测试 &amp; 音频"/);
  assert.match(rendered, /<audio class="audio-native-fallback" controls preload="none" aria-label="播放：测试 &amp; 音频">/);
  assert.match(rendered, /<source src="https:\/\/media\.example\.com\/song\.mp3">/);
  assert.match(rendered, /rel="noreferrer">打开音频来源<\/a>/);
  assert.match(audioPage, /href="\/vendor\/aplayer\/1\.10\.1\/APlayer\.min\.css"/);
  assert.match(audioPage, /src="\/vendor\/aplayer\/1\.10\.1\/APlayer\.min\.js"[\s\S]*?src="\/audio-player\.js(?:\?v=[0-9a-f]{12})?"/);
  assert.doesNotMatch(audioPage, /Meting\.min\.js/);
  assert.doesNotMatch(plainPage, /APlayer\.min|audio-player\.js/);
  assert.match(playerScript, /autoplay: false/);
  assert.match(playerScript, /preload: "none"/);
  assert.match(playerScript, /if \(fallback\) fallback\.hidden = true/);
  assert.match(playerCss, /\.aplayer\{/);
  assert.match(playerLicense, /MIT License/);
});

test("文章音频拒绝不安全地址并转义文字", () => {
  const warnings = [];
  const unsafe = renderMarkdown('{{< audio title="<script>alert(1)</script>" url="javascript:alert(1)" >}}', { warnings }).html;
  const http = renderMarkdown('{{< audio url="http://media.example.com/song.mp3" >}}').html;

  assert.match(unsafe, /<strong>音频不可用<\/strong>/);
  assert.doesNotMatch(unsafe, /javascript:alert/);
  assert.match(http, /<strong>音频不可用<\/strong>/);
  assert.equal(warnings.length, 1);
});

test("网易云音频支持结构化 ID 与页面 URL，并单独按需加载 MetingJS", async () => {
  const structured = '{{< audio server="netease" type="song" id="28226058" >}}';
  const compatibleUrl = '{{< audio url="https://music.163.com/#/playlist?id=60198" >}}';
  const group = groupDefinitions.find(({ key }) => key === "design");
  const structuredHtml = renderMarkdown(structured).html;
  const compatibleHtml = renderMarkdown(compatibleUrl).html;
  const metingPage = detailPage(fixtureEntry(group, { body: structured }));
  const directPage = detailPage(fixtureEntry(group, { body: '{{< audio url="/audio/song.mp3" >}}' }));
  const metingScript = await readFile(new URL("vendor/meting/2.0.2/Meting.min.js", root));
  const metingLicense = await readFile(new URL("vendor/meting/2.0.2/LICENSE", root), "utf8");
  const playerScript = await readFile(new URL("audio-player.js", root), "utf8");
  const siteCss = await readFile(new URL("styles.css", root), "utf8");

  assert.equal(hasAudio(structured), true);
  assert.equal(hasMetingAudio(structured), true);
  assert.equal(hasMetingAudio(compatibleUrl), true);
  assert.equal(hasMetingAudio(`\`\`\`md\n${structured}\n\`\`\``), false);
  assert.match(structuredHtml, /<meting-js server="netease" type="song" id="28226058"/);
  assert.match(structuredHtml, /autoplay="false"[\s\S]*?preload="none"/);
  assert.doesNotMatch(structuredHtml, /lrc-type=/);
  assert.match(structuredHtml, /class="audio-meting-status" role="status"/);
  assert.doesNotMatch(structuredHtml, /audio-caption|audio-source-link|打开音乐来源/);
  assert.match(compatibleHtml, /<meting-js server="netease" type="playlist" id="60198"/);
  assert.doesNotMatch(compatibleHtml, /audio-caption|audio-source-link|打开音乐来源/);
  assert.match(metingPage, /src="\/vendor\/aplayer\/1\.10\.1\/APlayer\.min\.js"[\s\S]*?src="\/vendor\/meting\/2\.0\.2\/Meting\.min\.js"[\s\S]*?src="\/audio-player\.js(?:\?v=[0-9a-f]{12})?"/);
  assert.doesNotMatch(directPage, /Meting\.min\.js/);
  assert.match(metingScript.toString("utf8"), /MetingJS v2\.0\.2/);
  assert.match(metingScript.toString("utf8"), /lrcType:\w+\.meta\.lrcType\|\|3/);
  assert.equal(createHash("sha256").update(metingScript).digest("hex"), "eb9e8f9f495fcdb8c583313a39db04905b1ac65d327b81d93b357c7c7f3f9d70");
  assert.match(metingLicense, /Copyright \(c\) 2019 metowolf/);
  assert.match(playerScript, /MutationObserver/);
  assert.match(playerScript, /status\.textContent = "播放器暂时无法加载。"/);
  assert.match(siteCss, /\.audio-embed\.is-enhanced \.audio-caption-title,[\s\S]*?display: none;/);
  assert.match(siteCss, /\.audio-embed\.is-enhanced \.audio-caption:not\(\.has-source-link\)[\s\S]*?display: none;/);
});

test("Markdown 无序与有序列表支持多层缩进", () => {
  const { html } = renderMarkdown("- Claude\n  - Web 网页\n    1. Chrome\n- Codex");
  assert.match(html, /<ul><li>Claude<ul><li>Web 网页<ol><li>Chrome<\/li><\/ol><\/li><\/ul><\/li><li>Codex<\/li><\/ul>/);
});

test("有序与无序列表项下方支持缩进引用", () => {
  const ordered = renderMarkdown("1. 文本\n  > *引用文本*\n2. 后续").html;
  const unordered = renderMarkdown("- 文本\n  > **引用文本**\n- 后续").html;
  assert.match(ordered, /<ol><li>文本<blockquote><p><em>引用文本<\/em><\/p><\/blockquote><\/li><li>后续<\/li><\/ol>/);
  assert.match(unordered, /<ul><li>文本<blockquote><p><strong>引用文本<\/strong><\/p><\/blockquote><\/li><li>后续<\/li><\/ul>/);
});

test("引用中的宽松有序列表保持连续编号", () => {
  const source = `> 1. **感知**：接收环境输入。
>
> 2. **思考**：形成行动计划。
>    * 规划
>    * 工具选择
>
> 3. **行动**：执行计划。`;
  const { html } = renderMarkdown(source);
  assert.equal((html.match(/<ol(?:\s|>)/g) ?? []).length, 1);
  assert.ok(html.indexOf("感知") < html.indexOf("思考"));
  assert.ok(html.indexOf("思考") < html.indexOf("行动"));
  assert.match(html, /<ol><li><strong>感知<\/strong>/);
  assert.match(renderMarkdown("3. 第三项\n4. 第四项").html, /<ol start="3">/);
});

test("正文引用与文末脚注编号均使用方括号", () => {
  const { html } = renderMarkdown("正文脚注[^note]。\n\n[^note]: 脚注内容");
  assert.match(html, /class="footnote-ref"><a[^>]*>\[1\]<\/a><\/sup>/);
  assert.match(html, /<li id="fn-note"><span class="footnote-number"[^>]*>\[1\]<\/span>脚注内容/);
  assert.match(html, /class="footnote-backref"[^>]*>&#8617;&#65038;<\/a>/);
  assert.doesNotMatch(html, /<a[^>]*>1<\/a><\/sup>/);
});

test("正文目录默认展开，可独立滚动并随当前章节自动高亮", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  const fixture = await readFixture("markdown/legacy-features.md");
  const writingGroup = groupDefinitions.find(({ key }) => key === "writings");
  const page = detailPage(fixtureEntry(writingGroup, { body: fixture }));
  const tocScript = await readFile(new URL("toc.js", root), "utf8");
  assert.match(css, /\.article-toc a \{[\s\S]*?font-size: 13\.5px/);
  assert.match(css, /\.article-toc ol \{[^}]*max-height:[^}]*overflow-y: auto;[^}]*overscroll-behavior-y: contain/);
  assert.match(css, /\.article-toc a:hover,[\s\S]*?\.article-toc a\[aria-current="location"\][\s\S]*?color: var\(--gray-1000\)/);
  assert.match(page, /<aside class="article-toc" aria-label="文章目录">\s*<details open>\s*<summary>本文目录<\/summary>\s*<ol tabindex="0" aria-label="章节列表">[\s\S]*?<\/aside>\s*<div class="article-main">/);
  assert.match(page, /src="\/toc\.js(?:\?v=[0-9a-f]{12})?"/);
  assert.match(tocScript, /setAttribute\("aria-current", "location"\)/);
  assert.match(tocScript, /getBoundingClientRect\(\)\.top <= readingLine/);
  assert.match(tocScript, /window\.requestAnimationFrame\(updateActiveHeading\)/);
  assert.match(tocScript, /decodeURIComponent\(link\.hash\.slice\(1\)\)/);
  assert.match(tocScript, /event\.stopPropagation\(\)/);
  assert.match(tocScript, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
  assert.match(tocScript, /heading\.scrollIntoView\(\{ behavior, block: "start" \}\)/);
  assert.match(tocScript, /\{ capture: true \}/);
});

test("本地预览将连续文件变化合并为串行构建", async () => {
  let activeBuilds = 0;
  let maximumActiveBuilds = 0;
  let buildCount = 0;
  const releases = [];
  const build = async () => {
    buildCount += 1;
    activeBuilds += 1;
    maximumActiveBuilds = Math.max(maximumActiveBuilds, activeBuilds);
    await new Promise((resolve) => releases.push(resolve));
    activeBuilds -= 1;
  };
  const enqueueBuild = createBuildQueue(build);

  const first = enqueueBuild();
  await new Promise((resolve) => setImmediate(resolve));
  const second = enqueueBuild();
  const third = enqueueBuild();
  assert.equal(buildCount, 1);
  releases.shift()();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(buildCount, 2);
  releases.shift()();
  await Promise.all([first, second, third]);

  assert.equal(maximumActiveBuilds, 1);
  assert.equal(buildCount, 2);
});

test("正文与引用中的西文使用 Times New Roman，引用中文使用网页楷体", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  assert.match(css, /--body-reading: "Times New Roman"/);
  assert.match(css, /--body-kai: "Times New Roman", "FandolKai", "FandolKai TC", "Kaiti SC", "Kaiti TC"/);
  assert.match(css, /\.prose \{[\s\S]*?font-family: var\(--body-reading\)/);
  assert.match(css, /\.prose h1,[\s\S]*?\.prose h6 \{[\s\S]*?font-family: var\(--source-han-serif\)/);
  assert.match(css, /\.prose blockquote \{[\s\S]*?font-family: var\(--body-kai\)/);
  assert.match(css, /\.article-toc \{[\s\S]*?font-family: var\(--body-reading\)/);
  assert.match(css, /\.footnotes \{[\s\S]*?font-family: var\(--body-reading\)/);
  assert.match(css, /\.prose code \{[\s\S]*?font-family: var\(--code-font\)/);
});

test("文章页用标题上方的小链接和页尾链接返回首页", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  for (const group of groupDefinitions) {
    const page = detailPage(fixtureEntry(group));
    assert.doesNotMatch(page, /class="rs-masthead"/);
    assert.match(page, /<header class="article-header">\s*<a class="article-back-home" href="\/" aria-label="返回首页">[\s\S]*?<\/a>\s*<h1>/);
    assert.match(page, /<div class="article-main">[\s\S]*?<footer class="article-footer"><a href="\/">← 回到首页<\/a><\/footer>[\s\S]*?<\/div>/);
    assert.doesNotMatch(page, /回到写作|回到Prompt|回到阅读|回到设计/);
  }
  assert.match(css, /\.article-footer \{[\s\S]*?margin: 24px 0 96px/);
});

test("阅读界面拉丁标题使用 Libre Baskerville，代码保留代码字体", async () => {
  const css = await readFile(new URL("styles.css", root), "utf8");
  assert.match(css, /--sans: "Libre Baskerville", Georgia/);
  assert.match(css, /--mono: "Libre Baskerville", Georgia/);
  assert.match(css, /--serif: "Libre Baskerville", Georgia/);
  assert.match(css, /--source-han-serif: "Libre Baskerville", Georgia/);
  assert.match(css, /--kai: "FandolKai", "Kaiti SC"/);
  assert.match(css, /--editorial: "Libre Baskerville", Georgia/);
  assert.match(css, /\.prose code \{[\s\S]*?font-family: var\(--code-font\)/);
  assert.match(css, /\.prose pre \{[\s\S]*?font-family: var\(--code-font\)/);
});

test("通用 Markdown 扩展可独立渲染", () => {
  const source = `
| 名称 | 状态 |
| :--- | ---: |
| Demo | 完成 |

- [x] 表格
- [ ] 后续任务

这是~~旧结论~~新结论[^note]，参见[文档][docs]。

[^note]: 脚注内容
[docs]: https://example.com "示例"
`;
  const { html, warnings } = renderMarkdown(source);
  assert.equal(warnings.length, 0);
  assert.match(html, /<table>/);
  assert.match(html, /type="checkbox" disabled checked/);
  assert.match(html, /<del>旧结论<\/del>/);
  assert.match(html, /class="footnotes"/);
  assert.match(html, /href="https:\/\/example.com"/);
});

test("UI/UX 细化模块（M1-M5）样式、脚本与移动端可折叠目录均已生效", async () => {
  const [homepageCss, stylesCss, readerCss, tocScript, readerScript] = await Promise.all([
    readFile(new URL("homepage.css", root), "utf8"),
    readFile(new URL("styles.css", root), "utf8"),
    readFile(new URL("reader.css", root), "utf8"),
    readFile(new URL("toc.js", root), "utf8"),
    readFile(new URL("reader-enhancements.js", root), "utf8"),
  ]);
  const detail = detailPage(fixtureEntry(groupDefinitions[1], { body: "## 第一节\n\n正文内容。" }));

  // M1: 首页内描边与克制悬停微交互
  assert.match(homepageCss, /\.entry-image::after \{[\s\S]*?box-shadow: inset 0 0 0 1px rgba\(0, 0, 0, 0\.06\)/);
  assert.match(homepageCss, /@media \(hover: hover\) \{[\s\S]*?transform: scale\(1\.018\)/);
  // M5-a: 桌面端纯文字归档卡片视觉区分
  assert.match(homepageCss, /\.entry--archive\.entry--text-only \{[\s\S]*?background: #fafafa;/);
  // M2 & P2: 提示框保留 fieldset 缺口嵌大字、纯平直角、思源宋体正文与 NOTE / IMPORTANT / TIP 三档黑白灰线框
  assert.match(stylesCss, /\.prose \.notice-box,\s*\.prose \.notice-note \{[\s\S]*?--notice-surface: #ffffff;[\s\S]*?--notice-border: #c8c8c8;/);
  assert.match(stylesCss, /\.prose \.notice-box \{[\s\S]*?border-radius: 0;/);
  assert.match(stylesCss, /\.prose \.notice-box > legend \{[\s\S]*?padding: 0 0\.55em;[\s\S]*?font-size: 17\.5px;/);
  assert.doesNotMatch(stylesCss, /\.prose \.notice-box > legend \{[\s\S]*?float:/);
  assert.match(stylesCss, /\.prose \.notice-body \{[\s\S]*?font-family: var\(--body-reading\);/);
  assert.match(stylesCss, /\.prose \.notice-important \{[\s\S]*?--notice-surface: #ffffff;[\s\S]*?--notice-border: #1a1a1a;/);
  assert.match(stylesCss, /\.prose \.notice-tip \{[\s\S]*?--notice-surface: #f5f5f5;[\s\S]*?--notice-border: #c8c8c8;/);
  // M3 & M5-b/c: 图片放大、标题锚点与顶部阅读进度线
  assert.match(detail, /src="\/reader-enhancements\.js(?:\?v=[0-9a-f]{12})?"/);
  assert.match(stylesCss, /\.image-lightbox::backdrop \{/);
  assert.match(stylesCss, /\.heading-anchor \{/);
  assert.match(stylesCss, /\.reading-progress-bar \{/);
  assert.match(readerScript, /dialog\.showModal\(\)/);
  assert.match(readerScript, /heading-anchor/);
  assert.match(readerScript, /reading-progress-bar/);
  // M4: 移动端保留可折叠目录且由 toc.js 在窄屏默认收起
  assert.doesNotMatch(readerCss, /\.detail-editorial \.article-toc \{ display: none; \}/);
  assert.match(readerCss, /\.detail-editorial \.article-toc \{[\s\S]*?display: block;/);
  assert.match(tocScript, /getComputedStyle\(toc\)\.position !== "sticky"[\s\S]*?disclosure\.open = false/);
});

test("PPT 风格升级（P1-P3）：直角线框、思源宋体排版与学术卡片/并列图版语法生效", async () => {
  const [homepageCss, stylesCss] = await Promise.all([
    readFile(new URL("homepage.css", root), "utf8"),
    readFile(new URL("styles.css", root), "utf8"),
  ]);

  // P1 & P2: 0px 圆角、740px 原栏宽、标题无额外底线、代码与对话块保留圆角轻阴影、引文默认细灰左线
  assert.match(stylesCss, /--radius-sm: 0px;/);
  assert.match(stylesCss, /--article-width: 740px;/);
  assert.match(stylesCss, /\.prose h1,[\s\S]*?letter-spacing: 0;/);
  assert.doesNotMatch(stylesCss, /\.detail-editorial \.prose h2 \{[\s\S]*?border-bottom:/);
  assert.match(stylesCss, /\.code-block \{[\s\S]*?border-radius: 12px;/);
  assert.match(stylesCss, /\.prompt-block \{[\s\S]*?border-radius: 12px;/);
  assert.match(stylesCss, /\.detail-editorial \.prose blockquote \{[\s\S]*?border-left: 1px solid #d0d0d0;/);
  assert.match(homepageCss, /\.archive-filters \{[\s\S]*?border-radius: 0;/);
  assert.match(homepageCss, /\.entry-image \{[\s\S]*?border-radius: 0;/);

  // P3: :::cards 学术卡片语法（自动列数、focal、band、竖线复合标题、出处底栏且不污染 TOC）
  const cardsMd = [
    "## 正文大节",
    "",
    ":::cards",
    '::card kicker="01 脉络" cite="Miller 1987"',
    "### 推进一｜物质状态",
    "#### 既有对照",
    "- 第一条",
    "::",
    "",
    '::card focal band title="（二）结论" subtitle="对应第 4 章"',
    "核心推进内容。",
    "::",
    ":::",
    "",
    "## 第二大节",
  ].join("\n");
  const cardsHtml = renderMarkdown(cardsMd).html;
  assert.match(cardsHtml, /class="cards-grid cards-grid--cols-2"/);
  assert.match(cardsHtml, /class="academic-card"[\s\S]*?class="academic-card__kicker">01 脉络<\/p>/);
  assert.match(cardsHtml, /class="academic-card__title">推进一<span class="academic-card__pipe" aria-hidden="true"><\/span>物质状态<\/p>/);
  assert.match(cardsHtml, /class="academic-card__label">既有对照<\/p>/);
  assert.match(cardsHtml, /class="academic-card__footer">Miller 1987<\/footer>/);
  assert.match(cardsHtml, /class="academic-card is-focal has-band"[\s\S]*?class="academic-card__subtitle">对应第 4 章<\/p>/);

  const pageWithCards = detailPage(fixtureEntry(groupDefinitions[0], { body: cardsMd }));
  const tocBlock = pageWithCards.match(/<aside class="article-toc"[\s\S]*?<\/aside>/)?.[0] || "";
  assert.match(tocBlock, /正文大节/);
  assert.match(tocBlock, /第二大节/);
  assert.doesNotMatch(tocBlock, /推进一|既有对照|结论/);

  // P3: :::plates 并列直角图版语法与比例安全校验
  const platesHtml = renderMarkdown([
    ':::plates contain ratio="16/9" caption="三联对照"',
    "![图一](/images/a.webp)",
    "![图二](/images/b.webp)",
    "![图三](/images/c.webp)",
    ":::",
  ].join("\n")).html;
  assert.match(platesHtml, /class="plate-grid plate-grid--cols-3 is-contain" role="group" style="--plate-ratio: 16 \/ 9"/);
  assert.equal((platesHtml.match(/<figure class="markdown-image">/g) || []).length, 3);
  assert.match(platesHtml, /class="plate-grid__caption">三联对照<\/p>/);

  const unsafeRatioHtml = renderMarkdown(':::plates ratio="16/9;color:red"\n![图一](/images/a.webp)\n![图二](/images/b.webp)\n:::').html;
  assert.doesNotMatch(unsafeRatioHtml, /style=/);
});
