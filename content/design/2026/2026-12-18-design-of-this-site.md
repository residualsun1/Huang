---
title: 本站设计样式
description: 本文展示本网站所有样式代码，持续更新
author: 黄国政
date: 2026-12-18
slug: design-of-this-site
tags:
  - 网页设计
---

## 提示框样式

| 写法 | 对应样式 | 示例 |
| --- | --- | --- |
| `[!NOTE]` / `[!INFO]` | 白底黑框（`notice-info`） | `> [!NOTE] Additional Details` |
| `[!QUOTE]` / `[!CONTENT]` | 灰底框（`notice-content`） | `> [!QUOTE] 按语` |
| `[!WARNING]` | 浅黄底橙框（`notice-warning`） | `> [!WARNING] 声明` |
| `[!TIP]` / `[!SUCCESS]` | 浅绿底绿框（`notice-success`） | `> [!TIP] 补充` |
| `[!CAUTION]` / `[!DANGER]` | 浅红底红框（`notice-danger`） | `> [!CAUTION] 风险` |

```
> [!NOTE] 说明
> 这是一段说明。
```

> [!NOTE] 说明
> 这是一段说明。

```
> [!CONTENT] 按语
> 这是一段按语。
```
> [!CONTENT] 按语
> 这是一段按语。

```
> [!WARNING] 声明
> 这是一段声明。
```
> [!WARNING] 声明
> 这是一段声明。

```
> [!TIP] 补充
> 这是一段补充。
```

> [!TIP] 补充
> 这是一段补充。

```
> [!CAUTION] 警告
> 这是一段警告。
```

> [!CAUTION] 警告
> 这是一段警告。

## 信息对比

### 对比模型输出的参数

:::compare
```React GPT
这里写 GPT 给出的参数……
```

```React Gemini
这里写 Gemini 给出的参数……
```
:::

### 对比用户给予模型的提示词

:::compare
```Prompt GPT
这里写给 GPT 的提示词……
```

```Prompt Gemini
这里写给 Gemini 的提示词……
```
:::