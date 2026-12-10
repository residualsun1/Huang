---
title: 负字距：收紧字符间距
description: 从 Apple Music 与 Netflix 品牌名理解负字距
author: 黄国政
date: 2026-12-10
slug: negative-letter-spacing
cover: "https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/cover/2026/12/negative-tracking.webp"
tags:
  - 网页设计
  - 排版
---

![Apple Music 示意图](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-apple-music.webp)

## 负字距

在 𝕏 上看到一位设计师[介绍](https://x.com/serhanbaydi/status/2130722525092925854?a=bIJS7V6CsddHICf5iJM&s=20) Apple Music 和 Netflix 这类巨头公司的应用字体**饱满**、**具备质感**的原因是使用了「负字距」（Negative Letter Spacing）。

原理也不复杂，具体来说是在字体默认排版的基础上，通过缩短字符之间的距离（间距），以使得文本显得更紧凑，更具整体感，进而将视觉效果从「一个个字母」转化为「一个整体的视觉元素」。[^font-space]

简而言之，「负字距」是一种缩短字符间距以达到整体饱满视觉效果的排版技术。

具体的效果演示可以参考下方演示。

<design-demo
  type="letter-spacing-lab"
  text="Apple Music"
  spacing="-2"
  font-size="48"
  font-weight="700">
</design-demo>

下面是以 Apple Music 的不同字距为例展示的视觉差异比较。可以发现，在 -2% 到 -4% 之间，文字没有变粗，但显得更加凝练，也有力量。这应该是许多成熟的品牌在大标题排版中追求的效果。

<design-demo type="letter-spacing-scale" text="Apple Music"></design-demo>

{{% notice info "补充说明" %}}

演示里的 `-2%` 对应 CSS 长度 `-0.02em`。所以字号为 `48px` 时，每个字符的字距调整量为 `-0.96px`。可以从默认值和 `-2%` 这一轻微收紧的档位开始比较。

{{% /notice %}}

## 使用场景

由于负字距主要给视觉带来紧凑和整体感，因此并不大适合用于正文。相反，正文需要「呼吸感」，也就是有一定的字距空间，我们往往设为 0%，某些情况下也可以考虑「正字距」。这样是为了保证读者阅读正文时对文本的**辨识度**和**低疲劳感**。

大标题和品牌字标就不同了。仍然以 Apple Music 和 Netflix 为例，这类品牌字标无需读者逐个字母拼读，相反，其实它们的设计初衷是希望被识别为一个**统一的视觉块**。按照格式塔接近律[^Gestalt-Law-of-Proximity]，字符间距被收紧到合理的范围时，字母内部就会「抱团」，像一个完整的视觉图像，所以标题就显得饱满、有力、有分量，但同时又不需要将字体权重加粗。

| 使用场景 | 建议字距 |
|----------|----------|
| 超大展示标题 | -3% ~ -4% |
| 页面主标题 | -2% ~ -3% |
| 普通小标题 | -1% ~ -2% |
| 英文正文 | 0% |
| 中文正文 | 0% 或适当放宽 |

这里补充一下字体权重、字体形态、大小写、中英文等影响负字距使用的字体情况。

粗字体（Bold）由于笔画占的面积更大，需要更强的凝聚力，通常回避细字体更适合使用负字距。部分专为大标题设计的 Display 字体则在出厂时被设计师收集国，便不再适合增加负字距。

大小写字母搭配时往往会呈现高低起伏——相应地字母上下留出了不规则空白——的视觉效果，如前面的 Apple Music，当字体还被放大时，会更容易通过负字距去除多余空白，进而实现紧凑效果。这种效果我们在 Spotify 和 Youtube 的品牌名中也能看到。

![Spotify 示意图](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-spotify.webp)

![Youtube 示意图](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-youtube.webp)

但如果全是大写字母，如 NETFLIX，则会因为所有字符几乎等高（缺少上下呼吸空间）、全是竖线和方框而容易在使用负字距后挤成一团「竖线墙」。即便是超大字号的品牌字标，字母全大写时往往也只适合极轻微的收紧，或是对特定字母进行微调。

![Netflix 示意图](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-netflix.webp)

{{% notice info "补充" %}}

本网站的 CSS 设置同样遵循这一原理。

详情页主标题 `.detail-editorial` `.article-header h1` 用的是负字距 `letter-spacing: -0.035em`；

而渲染 `01 / PROJECT`、`02 / WRITING` 这类 `12px` 全大写英文小标签的 .`section-kicker`，用的反而是正字距 `letter-spacing: 0.08em`。

{{% /notice %}}

汉字时高填充率的方块字，本身几乎没有拉丁字母般天然的斜边和凹凸余量，因而在相同负百分比的情况下，中文会比英文更早出现拥挤感。

## 实现代码：CSS

实现代码是 CSS 中的 `letter-spacing`，在字体默认排版的基础上增减字符间距，负值会把字符拉近，正值会把它们拉开。

```css
.article-title {
  letter-spacing: -0.02em;
}
```

[^font-space]: 多数现代无衬线字体，如网页常用的系统字体或正文字体，默认的字符间距是围绕 14px - 18px 的正文阅读校准。因此，当字体放大到 48px 、64px 甚至更大时，字距会按照比例线性增大，所以视觉效果上会使得字母之间在「漏风」，像散开的积木。负字距可以将字体较大时被放大的字间距收紧回来，恢复到较为紧凑的视觉比例。

[^Gestalt-Law-of-Proximity]: 格式塔接近律，由心理学中的格式塔学派提出的一条核心视觉感知规律，常用于 UI 设计和平面排版。简单来说，人眼在看东西时，会自动将「距离彼此更近的元素」归为同一组，形成一个整体，但将「距离较远的元素」看作彼此独立的部分。这里「负字距」就体现出通过减小字符以形成完整视觉图形以传达品牌感的效果。另外，格式塔接近律也有控制网页排版层级的作用，如段落标题与下方正文的距离一定要比它与上方段落的距离更近，如此读者不用看样式也一眼可知该标题属于下面的段落。