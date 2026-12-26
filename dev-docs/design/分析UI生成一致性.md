**You:**

[https://github.com/mickorz/game-ui-design-workflow](https://github.com/mickorz/game-ui-design-workflow) 帮我看一下这个项目，如何做ui的生成一致性的，我现在想学习，如何保证生成的ui 和参考的风格和样式一致

* * *

**ChatGPT:**

我看了这个 [github.com](https://github.com/mickorz/game-ui-design-workflow?utm_source=chatgpt.com) 项目的核心 Skill、设计契约、页面生成提示词、实际案例和校验脚本。

我认为这个项目非常值得你学习，尤其适合你正在做的 **GameStudio、Style Library 和 AI 游戏批量生产工作流**。

不过，它真正值得学习的不是 Prompt 怎么写，而是它如何将 **主观的美术风格转化为可持久化、可继承的设计契约**。

同时，它目前只能在一定程度上减少风格漂移，还没有真正做到工程化地保证视觉一致性。

# 一、这个项目如何实现 UI 生成一致性

**参考 UI 图片**

Reference Images

↓

**参考图视觉分析**

research.md · 提取视觉特征

↓

**Style Contract 样式契约**

颜色 / 字体 / 材质 / 光源 / 几何 / 特效

↓

**生成并批准基准页面**

Golden Reference

↓

**商城页面**

继承同一契约

**背包页面**

继承同一契约

**战斗页面**

继承同一契约

↓

**组件拆解与复用**

按钮 / 图标 / 面板 / 卡片 / 导航

↓

**人工视觉验收 + 自动资源校验**

它主要通过以下五种机制来控制一致性：

| 核心机制 | 作用 |
| --- | --- |
| Style Contract | 保证全局视觉语言一致 |
| Design Token | 将样式转化为具体参数 |
| Golden Reference | 提供已经确认的视觉基准 |
| Component Contract | 保证组件的语义、状态与样式可复用 |
| Approval Gate | 防止未确认的设计继续向下游扩散 |

---

# 二、最核心的设计：Style Contract

源码：[github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/skills/game-ui-specification/SKILL.md?utm_source=chatgpt.com)

传统的 AI 生成方式通常是这样的：

> 参考这张图片，帮我生成一个相同风格的游戏商城页面。

问题是，AI 对「相同风格」的理解是不确定的。每一次生成，都可能重新理解颜色、材质、圆角、光照和图标样式。

这个项目则首先将参考图转换为 `style-contract.yaml`。

## 1. 将美术风格拆解成明确的视觉维度

以仓库里的国风卡牌 RPG 案例为例：

**深蓝鎏金 · 国风卡牌 UI**

仓库中真实定义的 Style Contract 配色

主色

#D9A441

辅色

#1A3A5C

强调色

#E8D7B0

背景色

#071526

---

材质体系

**磨砂白玉、拉丝金属、丝绸**

光照方向

**左上方柔光**

卡片圆角

**20 px**

常规描边

**4 px**

标题文字

**44 px / 700**

主按钮高度

**72 px**

对应的源码：

[github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/examples/guofeng-card-rpg/contracts/style-contract.yaml?utm_source=chatgpt.com)

部分内容如下：

```yaml
visual:
  theme: deep-blue-gilded-guofeng
  mood: elegant-calm-noble
  complexity: medium
  materials:
    - frosted-jade
    - brushed-gold
    - silk
    - translucent-blue-panel
  lighting:
    direction: top-left
    softness: medium

colors:
  primary: "#D9A441"
  secondary: "#1A3A5C"
  accent: "#E8D7B0"
  background: "#071526"

geometry:
  radius:
    small: 10
    card: 20
    modal: 28
  stroke:
    thin: 2
    regular: 4
    strong: 6
```

这样，后续 Agent 不需要每次重新分析参考图片，而是读取已经确认的样式契约。

这和你之前做的游戏需求基座文档思路非常相似，只不过这里建立的是一个**视觉设计基座**。

## 2. 参考图应该提取哪些内容？

我建议你在学习时，重点关注以下十个维度。

| 维度 | 应提取的内容 |
| --- | --- |
| 色彩 | HEX 色值、主辅色比例、饱和度 |
| 字体 | 字体家族、字号、字重、描边 |
| 形状 | 圆角、轮廓、几何特征 |
| 描边 | 粗细、颜色、层数 |
| 材质 | 木材、金属、黏土、玻璃、纸张 |
| 光照 | 光源方向、强度、冷暖 |
| 阴影 | 偏移、模糊、颜色、透明度 |
| 图标 | 透视角度、线条、细节程度 |
| 排版 | 间距、对齐、信息密度 |
| 装饰 | 纹理、花纹、边框、装饰性元素 |

越具体的视觉约束，越有利于减少 AI 自由发挥产生的偏差。

---

# 三、第二个关键：风格与页面结构分离

这个项目没有把所有内容塞进一个 Prompt，而是拆成不同的契约。

**style-contract.yaml**

界面应该长什么样

- 色彩
- 材质
- 圆角
- 字体
- 光照

**screen-contract.yaml**

界面应该有哪些内容

- 页面布局
- 功能入口
- 信息层级
- 页面状态
- 数据需求

**component-contract.yaml**

界面由哪些组件组成

- 按钮
- 卡片
- 图标
- 弹窗
- 组件状态

**asset-manifest.yaml**

实际使用哪些资源

- 图片路径
- 版本
- 资源来源
- 尺寸
- 审批状态

这样做有一个非常大的好处：

**同一套页面结构可以替换风格，同一套风格也可以生成不同的页面结构。**

例如，一个商城的功能结构不变，可以采用不同的原创视觉体系：

![游戏商店界面ui_素材网站_图片免费下载-ZCOOL站酷](https://images.openai.com/static-rsc-4/j-XumoEu6JYUBWAFUno4Obe2n2nar3QW2e9SfdeTxYwQLdTjK9OMIPyrUd7mpzzGbRyE1Gms9RHP0XukJxYSSEuZGBL76PDjqWST5XIXIReHw76iojMFuL3c1EnEw_6R-oMdO-n9CabfI-r5aI1pfbUOwEsBGpS8Fjebl36A6OU?purpose=inline)

**国风鎏金**

![Cute Cat Game Shop Screen Interface + Freebie File Figma by Kari Socol⚡ on Dribbble](https://images.openai.com/static-rsc-4/tklH-oqRJ7yS79rByvoYaOSMQyuXfDUD6qKq8fhZEVUoOeZ6FOXFDZKqO_98k6uEYiLEYH13AzguSzEPq-zweNoBz37FLr3hSVRWBMS4_nrss-ZAucrJboRoW1fPiA4XQNEmFYR5frA4_KlTgiLYzTqnr0-_rbRRJSuhoLK_3o0?purpose=inline)

**黏土卡通**

![War for Galaxy: Inventory and Store Overview – Resources and Items for Effective Gameplay — blog de WarForGalaxy](https://images.openai.com/static-rsc-4/z6-n0XoJs7bIghA1N6xW-dJgvATLYAHsSvx0a1HZGJFbD2ERbMwpUyZbzx79NLDFl6mcLhyR3DseoZu7cQrKaCY9C42K3ajy5IWq8pVyBsluy1zPL70j7DbAqdlJ20MKLY_J3AWGLgW7X7LsTzuY3zqHR0yhb8UurlPnjojsCac?purpose=inline)

**科技科幻**

风格方向示意图，非该仓库实际生成结果。

这正是你之前研究的游戏基座 + 变体需求的思想在 UI 层面的应用。

---

# 四、第三个关键：Golden Reference 基准页面

它并不直接生成十几个页面。

而是：

1. 先生成一个核心页面。
2. 人工确认视觉风格。
3. 将该页面标记为 `approved`。
4. 后续页面继承这个页面的风格。
5. 生成新的版本，而不是覆盖已经批准的版本。

仓库的国风案例就使用主城作为基准页面。

**home-v1**

(Approved)

唯一基准页面

**编队**

(已批准)

**背包**

(已批准)

**战斗**

(已批准)

**商城**

(待审核)

在 `asset-manifest.yaml` 中，延展页面会记录：

```yaml
- id: page-formation-v1
  kind: page
  status: approved
  source_asset: page-home-v1
```

这样就形成了视觉资源的来源关系。

这点非常重要：**每次生成都应该回到同一个已批准风格基准，而不是不断参考上一次生成的图片。**

否则，产生的微小偏差会随着页面增加而不断累积。

---

# 五、这个项目真的能保证视觉一致吗？

我的判断是：**工作流层面做得不错，但视觉生成技术层面还不够。**

我在检查代码和实际案例记录时发现了几个明显的问题。

| 一致性能力 | 当前实现情况 |
| --- | --- |
| 风格定义与持久化 | (已实现) |
| 设计 Token | (已实现) |
| 基准页面管理 | (已实现) |
| 页面版本与来源追踪 | (已实现) |
| 组件拆解与资源交付 | (已实现) |
| 自动编译完整风格 Prompt | (主要依赖 Agent) |
| 强制复用相同组件资源 | (约束不足) |
| 自动视觉相似度检测 | (未发现实现) |
| 风格偏差自动修正 | (未发现实现) |

### 问题一：Style Contract 有数值，不代表生图模型会遵守

虽然规定了卡片圆角是 20px，但图片生成模型并不一定能准确生成 20px 的圆角。

颜色、文字大小、描边宽度也是一样。

Style Contract 对生图模型来说，仍然主要是文字约束，并不是渲染层面的强制限制。

### 问题二：后续页面 Prompt 丢失了部分约束

我对比了它的 [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/examples/guofeng-card-rpg/prompts/pages/home.md?utm_source=chatgpt.com) 和 [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/examples/guofeng-card-rpg/prompts/pages/formation.md?utm_source=chatgpt.com)。

首页的提示词包含光照、材质、云纹、装饰、完整导航等大量信息。

编队页面则主要描述深蓝玉石面板、金色描边和一致的首页风格。

这意味着详细契约中的部分约束，在实际生成时已经被简化了。

我建议不要让 AI 每次自由组织全局风格 Prompt，而是由程序从 Style Contract **确定性地编译出固定的风格提示词前缀**。

### 问题三：实际案例已经出现一致性偏差

仓库的资源清单中明确记录：

- 首页底部导航是五项。
- 编队页面底部导航变成了六项。
- 契约要求 1080×1920，实际生成图片为 1024×1536。
- 商城和抽卡仍处于未批准状态。

编队页面和首页虽然存在差异，但仍被批准了。

这说明项目的验收存在一定的人工弹性，而不是严格的一致性保证。

### 问题四：校验脚本不能判断美术风格是否一致

我检查了 [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/scripts/validate_project.py?utm_source=chatgpt.com)。

它主要检查：

- 契约字段是否合法。
- 文件是否存在。
- 图片实际尺寸是否与记录匹配。
- PNG 是否具有透明通道。
- 组件 ID 是否正确。
- 9-slice 参数是否合法。

但是它不会自动判断两个按钮是否属于同一种材质、光照和美术风格。

另外，策划文档门禁检查使用了 `asset.type`，而实际资源清单采用的是 `asset.kind`，这也是一个值得修复的工程问题。

所以，即使执行 `--strict` 校验通过，也不能证明视觉风格一致。

---

# 六、我建议你学习更进一步的方案：Style Pack

结合你之前的 Style Library 规划，我建议不要只保存 Style Contract，而是建立一套完整的 **Style Pack（风格资产包）**。

一个 Style Pack 应该具备五层资产。

**L1 · Reference Library**

参考图、局部裁片、材质及图标样本

---

**L2 · Style Contract**

结构化视觉规范和设计 Token

---

**L3 · Component Library**

批准后的真实组件及各类状态资源

---

**L4 · Layout Patterns**

导航、弹窗、卡片列表等布局模式

---

**L5 · Visual Evaluation**

视觉一致性检测规则与黄金样本

建议目录结构：

```text
style-library/
└── clay-cartoon/
    ├── manifest.yaml
    ├── references/
    │   ├── overview.png
    │   ├── buttons.png
    │   ├── panels.png
    │   └── icons.png
    ├── style-contract.yaml
    ├── prompts/
    │   ├── global-style.md
    │   └── negative.md
    ├── components/
    │   ├── buttons/
    │   ├── panels/
    │   ├── icons/
    │   ├── progress/
    │   └── navigation/
    ├── layouts/
    │   ├── home.json
    │   ├── shop.json
    │   └── modal.json
    ├── golden-samples/
    └── evaluation/
        └── rules.yaml
```

以后生产一个新游戏，只需要选择：

- Game Template：决定玩法与功能。
- Style Pack：决定美术风格。
- Screen Contract：决定页面内容。
- Component Library：提供实际视觉组件。

这样才能形成真正可复用的游戏 UI 生产体系。

# 七、保证一致性最有效的方法：不要重复生成已有组件

这是我认为整个问题最关键的地方。

假设你已经生成了一个满意的按钮。

接下来生成商城、背包、设置页面的时候，不应该要求 AI 重新绘制一个相似按钮，而应该直接复用同一个按钮组件。

方式 A：每张页面独立重新生成按钮

开始游戏

购买

领取

颜色、圆角、文字与质感发生漂移。

---

方式 B：复用同一个已批准的按钮组件

开始游戏

购买

领取

共享相同组件，只有文字和业务行为发生变化。

**视觉一致性最高的方式不是让 AI 擅长重复生成，而是减少重复生成。**

对于游戏 UI 来说，可以使用：

- 相同的 9-slice 按钮底图。
- 相同的面板背景。
- 相同的导航栏组件。
- 相同的图标资源。
- 相同的字体和描边参数。
- 相同的组件状态定义。

AI 只负责产生缺失的视觉素材和新的布局方案，最终 UI 由组件渲染或画布组装完成。

这比每张页面单独进行 AI 生图要稳定得多。

---

# 八、如何加入自动视觉验收

你可以在现有项目基础上增加一个 `ui-style-evaluator` Skill。

验收分为两个层次。

## 1. 确定性检测

不依赖大模型，使用程序直接检查：

| 检查项 | 实现方式 |
| --- | --- |
| 组件复用 | Component ID / Asset Hash |
| 颜色偏差 | LAB 色彩空间、Delta E |
| 圆角与间距 | 画布节点属性检测 |
| 字体 | 字体与 Token 检测 |
| 描边 | 节点属性检测 |
| 页面尺寸 | 分辨率检测 |
| 组件位置 | Bounding Box 检测 |

如果页面是通过 GameStudio 的结构化画布数据生成的，这些项目大部分可以精确验证。

## 2. AI 视觉检测

使用视觉大模型或者 DINOv2 等视觉特征模型辅助判断：

- 材质是否一致。
- 光照方向是否一致。
- 立体感是否一致。
- 图标绘画方式是否一致。
- 整体视觉复杂度是否一致。

可以先采用下面的评分权重，后续根据人工审核样本进行校准。

**UI 风格一致性评估模型**

建议的初始评分方案

组件样式与复用 · 25%

色彩体系 · 20%

材质与光照 · 20%

字体与排版 · 15%

几何与描边 · 10%

图标与装饰语言 · 10%

---

(≥ 90)  允许通过

(80–89)  局部修改

(低于 80)  重新生成或组装

这里的权重和阈值是我的建议，不是原项目已有能力，也没有经过样本实验验证。另外，关键组件 ID 不一致、使用未批准资源等问题应直接判定失败，不能仅靠综合高分抵消。

视觉检测应该比较同类组件，而不是简单比较两张完整页面的像素相似度，因为不同功能页面的布局本来就可能不同。

---

# 九、我建议 GameStudio 最终采用的架构

你已经有游戏界面截图、UI 元素分析，以及 UI 设计工作台的基础能力。

在这个基础上，完全可以建立下面的生产流程：

**参考图分析**

视觉特征提取

**游戏需求文档**

页面功能及交互

↓

**Style Pack**

风格与素材

**Screen Contract**

页面结构

↓

**UI Generator Agent**

优先检索复用组件，仅生成缺失素材

↓

**GameStudio UI 设计画布**

结构化节点、组件实例、可编辑布局

↓

**Visual QA Agent**

渲染截图、规则检查、视觉差异分析

**不通过**

针对差异局部修改

**通过**

保存并导出开发资产

这个架构和原项目最大的区别是：

| 对比 | 原项目 | 建议的 GameStudio 方案 |
| --- | --- | --- |
| 生成对象 | 整张 UI 图片 | 可编辑的 UI 组件与节点 |
| 风格约束 | Prompt + YAML | Token + 组件 + Prompt |
| 组件生产 | 页面生成后拆解 | 基准页确认后建立组件库 |
| 后续页面 | 重新生图 | 优先组件组装 |
| 验收 | 人工 + 文件校验 | 自动规则 + AI 视觉校验 |
| 修改方式 | 重新生成图片 | 精确修改画布节点 |
| 一致性 | 主要依赖模型遵循指令 | 部分由渲染层强制保证 |

# 十、建议你的学习和验证顺序

先不要急着实现整个 UI Factory。我建议用一个原创游戏风格完成最小实验。

| 阶段 | 验证内容 |
| --- | --- |
| P0 | 从授权参考图中提取 Style Contract |
| P1 | 生成、确认一张基准页面 |
| P2 | 建立按钮、卡片、弹窗、图标组件库 |
| P3 | 分别生成商城、设置、结算三个页面 |
| P4 | 对比独立生图与组件组装的一致性 |
| P5 | 增加自动视觉验收 |
| P6 | 封装成可复用的 Skill 和 Style Pack |

建议优先阅读仓库中的这五个文件：

1. [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/skills/game-ui-specification/SKILL.md?utm_source=chatgpt.com) —— 视觉规范提取。
2. [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/examples/guofeng-card-rpg/contracts/style-contract.yaml?utm_source=chatgpt.com) —— 实际设计契约。
3. [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/skills/game-ui-specification/references/design-tokens.md?utm_source=chatgpt.com) —— Token 设计规范。
4. [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/skills/game-ui-page-generator/SKILL.md?utm_source=chatgpt.com) —— 页面生成约束。
5. [github.com](https://github.com/mickorz/game-ui-design-workflow/blob/main/docs/GAME_UI_FACTORY_V2.zh-CN.md?utm_source=chatgpt.com) —— 完整资产生产架构。

本次分析基于仓库当前源码和案例记录，尚未实际运行生图模型做多轮一致性测试。

**我的最终建议：** 你应该把 UI 风格一致性当作一个设计系统的工程问题，而不是一个 Prompt 优化问题。

从长远来看，GameStudio 最有价值的能力不是参考一张图生成十张相似的 UI，而是将一种美术风格沉淀成一套可以持续生成新页面、新组件和新游戏的、可版本化的视觉资产系统。