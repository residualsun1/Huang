---
title: 理解负字距：为什么大标题需要收紧字母间距？
description: 调整同一行字的字距和字号，观察大标题何时更紧凑，何时又容易挤在一起。
author: 黄国政
date: 2026-12-10
slug: negative-letter-spacing
tags:
  - 网页设计
  - 排版
---

把同一个词排成标题时，字母之间的空隙也会跟着放大。调整少量字距，再用同样的字号和字重比较两行，更容易看出哪些间距变化值得保留。

## 什么是字距？

网页上的 `letter-spacing` 在字体默认排版的基础上增减字符间距。负值会把字符拉近，正值会把它们拉开。在下面的实验中，字号、字重和文字会同时作用于两行，字距调整只应用在 AFTER 一行。

<design-demo
  type="letter-spacing-lab"
  text="Residualsun"
  spacing="-2"
  font-size="48"
  font-weight="700">
</design-demo>

## 为什么大标题可以试着收紧？

适当收紧时，原先显眼的空隙变小，整个词看起来可能更连贯。可以在实验中把字号放大，比较 `Residualsun` 的默认字距与 −2%。再看下方同一组 `Apple Music` 样字，留意什么程度开始让相邻字母难以分辨。

<design-demo type="letter-spacing-scale" text="Apple Music"></design-demo>

## 什么时候会收得太紧？

字体本身已经为字形安排了宽度和间距。同样的负值，用在宽阔的字体和原本就紧凑的字体上，效果可能差很多。笔画彼此贴近、单词边界变得难辨时，可以往默认值退一点。中英混排也值得单独比较，中文标点和拉丁字母之间的空隙看起来未必一致。

## CSS 中怎么写？

```css
.article-title {
  letter-spacing: -0.02em;
}
```

演示里的 `-2%` 对应 CSS 长度 `-0.02em`。字号为 `48px` 时，每个字符的字距调整量为 `-0.96px`。可以从默认值和这个轻微收紧的档位开始比较，再根据字体、标题和它实际显示的尺寸决定。
