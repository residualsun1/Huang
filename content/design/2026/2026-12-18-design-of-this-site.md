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
| `[!NOTE]` | 白底细灰缺口嵌字框（`notice-note`） | `> [!NOTE] 说明` |
| `[!IMPORTANT]` | 白底重黑缺口嵌字框（`notice-important`） | `> [!IMPORTANT] 重要` |
| `[!TIP]` | 次级浅灰底细灰缺口嵌字框（`notice-tip`） | `> [!TIP] 补充` |

```
> [!NOTE] 说明
> 这是一段说明。
```

> [!NOTE] 说明
> 这是一段说明。

```
> [!IMPORTANT] 重要
> 这是一段重要提示或核心结论。
```

> [!IMPORTANT] 重要
> 这是一段重要提示或核心结论。

```
> [!TIP] 补充
> 这是一段补充或按语。
```

> [!TIP] 补充
> 这是一段补充或按语。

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

## 学术脉络卡片

### 文献脉络与焦点收束卡（眉题 + 底线出处 + `focal`）

```markdown
:::cards
::card kicker="01 物质文化反思" cite="Miller 1987 · Kopytoff 1986"
### 打破“人先于物”
- 具象化：人在制作与照料物中重塑自身与关系
- 物的文化传记：身份随流转与使用而变化
::

::card kicker="02 宗教物质转向" cite="Asad 1993 · Keane 2008"
### 物质媒介与神圣在场
- “内在信仰中心”是近代历史与权力的建构
- 媒介引导感官参与，使无形神圣真实“在场”
::

::card focal kicker="03 对本研究启示" cite="聚焦具体造像与地方实践"
### 重估神像媒介地位
- 超越“偶像崇拜 / 迷信”的既有偏见
- 聚焦材质、形态与周期维护如何生成灵力
::
:::
```

:::cards
::card kicker="01 物质文化反思" cite="Miller 1987 · Kopytoff 1986"
### 打破“人先于物”
- 具象化：人在制作与照料物中重塑自身与关系
- 物的文化传记：身份随流转与使用而变化
::

::card kicker="02 宗教物质转向" cite="Asad 1993 · Keane 2008"
### 物质媒介与神圣在场
- “内在信仰中心”是近代历史与权力的建构
- 媒介引导感官参与，使无形神圣真实“在场”
::

::card focal kicker="03 对本研究启示" cite="聚焦具体造像与地方实践"
### 重估神像媒介地位
- 超越“偶像崇拜 / 迷信”的既有偏见
- 聚焦材质、形态与周期维护如何生成灵力
::
:::

### 对照推进卡（竖线复合标题 `｜` + 内部分隔线 `---`）

```markdown
:::cards
::card
### 推进一｜物质状态与灵力维系
#### 既有对照
- 既有研究多强调神像香火熏黑与陈旧状态显灵，或聚焦供奉中断。
---
#### 本研究推进
周期性“庆光”仪式如何借由物质光彩更新来维系灵力感知？
::

::card focal
### 推进二｜人神互动视角转换
#### 既有对照
- 区域社会史侧重“神随人走”，视流转神明为整合家户的纽带。
---
#### 本研究推进
**转向日常实践中的“人随神走”**——神像如何反过来影响头人生计与地方秩序？
::
:::
```

:::cards
::card
### 推进一｜物质状态与灵力维系
#### 既有对照
- 既有研究多强调神像香火熏黑与陈旧状态显灵，或聚焦供奉中断。
---
#### 本研究推进
周期性“庆光”仪式如何借由物质光彩更新来维系灵力感知？
::

::card focal
### 推进二｜人神互动视角转换
#### 既有对照
- 区域社会史侧重“神随人走”，视流转神明为整合家户的纽带。
---
#### 本研究推进
**转向日常实践中的“人随神走”**——神像如何反过来影响头人生计与地方秩序？
::
:::

### 浅灰顶栏章节卡（`band`）

```markdown
:::cards
::card band title="（一）神明的人格化" subtitle="对应正文第 3 章"
- 供奉格局：金身 / 无金身、驻庙 / 不驻庙
- 身体塑造：材质、构造、入神与开光
::

::card band title="（二）流动中的地方化" subtitle="对应正文第 4 章"
- 民宅“坐衙”：头人厅堂布置与供奉规矩
- “过衙”交接：道士主持周期性家户流转
::

::card band focal title="（三）“人随神走”与祭祀" subtitle="对应正文第 5 章"
- 灵验感知：海事平安与家庭灵应叙事
- 日常安排：头人停海侍神与村民循迹迎请
::
:::
```

:::cards
::card band title="（一）神明的人格化" subtitle="对应正文第 3 章"
- 供奉格局：金身 / 无金身、驻庙 / 不驻庙
- 身体塑造：材质、构造、入神与开光
::

::card band title="（二）流动中的地方化" subtitle="对应正文第 4 章"
- 民宅“坐衙”：头人厅堂布置与供奉规矩
- “过衙”交接：道士主持周期性家户流转
::

::card band focal title="（三）“人随神走”与祭祀" subtitle="对应正文第 5 章"
- 灵验感知：海事平安与家庭灵应叙事
- 日常安排：头人停海侍神与村民循迹迎请
::
:::

## 并列直角图版

```markdown
:::plates contain ratio="16/9"
![大小写混合字标：Spotify](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-spotify.webp)
![大小写混合字标：YouTube](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-youtube.webp)
![全大写字标对照：NETFLIX](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-netflix.webp)
:::
```

:::plates contain ratio="16/9"
![大小写混合字标：Spotify](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-spotify.webp)
![大小写混合字标：YouTube](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-youtube.webp)
![全大写字标对照：NETFLIX](https://cdn.jsdelivr.net/gh/residualsun1/Huang-static/images/design/2026/12/12-10-netflix.webp)
:::