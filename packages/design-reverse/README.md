# @gamestudio/design-reverse

GameStudio 设计稿反推引擎：从游戏工程源码/运行页面转换生成**可编辑 .op 设计文档**（L2 可编辑 UI 层）。

## 架构

采集与转换分离，注册表模式扩展多引擎：

```
浏览器采集脚本（DOM_CAPTURE_SCRIPT，在目标页面 evaluate）
        ↓ 产出 CapturedDom JSON
转换器注册表（registry）
  ├─ dom 转换器：DOM/CSS → .op（HTML5 游戏 HUD 与界面，像素级）
  ├─ godot-scene（预留扩展位）
  └─ unity-prefab（预留扩展位）
        ↓ OpDoc
designStore 落盘 → 设计工作台可编辑
```

## 用法

```ts
import { DOM_CAPTURE_SCRIPT, convertToOp } from "@gamestudio/design-reverse";

// 1. 宿主（ego / Playwright / Pi Agent）在目标页面执行采集
const captured = await page.evaluate(DOM_CAPTURE_SCRIPT);

// 2. 转换为 .op（注册表自动识别源类型）
const doc = convertToOp(captured, {
  boardName: "蚂蚁搬画 首页",
  screen: "/scr-001",
  viewport: { width: 390, height: 844 },
  minArea: 25,
});
```

新增引擎转换器：

```ts
import { registerConverter } from "@gamestudio/design-reverse";
registerConverter({
  id: "godot-scene",
  name: "Godot 场景反推",
  detect: (input) => /* 识别 .tscn 结构 */ false,
  convert: (input) => ({ version: "1.1", children: [] }),
});
```

## 映射规则（dom 转换器）

| DOM | .op |
| --- | --- |
| div/section/button（带背景） | frame（fill=solid/linear_gradient，cornerRadius，stroke=border） |
| 直接文本 | text（content/fontSize/fontWeight/color） |
| img / canvas | image（同源像素 data URI 内嵌，locked:true） |
| linear-gradient | linear_gradient（angle + stops） |
| canvas 游戏区 | 锁定截图底图（诚实降级：canvas 内部不可反推） |
| 响应式 clamp() | 采集时视口凝固为逻辑像素 |

## 边界

- 纯 canvas/WebGL 游戏（如 three.js 3D）无 DOM 可反推——走 vision AI 路线或 L3 源码级
- 采集视口决定坐标基准（建议 390×844 portrait）
- 动态元素（对话框/提示）需逐状态采集，每个状态一个画板
- 测试：`npm test`（node --test）
