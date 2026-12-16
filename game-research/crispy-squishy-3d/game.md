# 脆皮捏捏 3D（B 站完整版）

- 来源：game-clone standalone 构建（B 站小游戏平台，vendor 含 toy-sdk）
- 类型：3D 解压捏捏（Three.js WebGL 场景 + DOM UI 层，hybrid 渲染）
- 采集日期：2026-12-16
- 工具：ego-browser CLI
- interactionMode：hybrid（DOM UI + WebGL 场景）

> 用途声明：本资料包含他人游戏的截图与设计分析，**仅限内部参考**
> （竞品研究与设计模式学习），不得对外发布或商用。

## 采集说明

- 目标对象为 B 站平台构建的完整版（非 GameStudio 自研版本）
- 纯黑盒采集：bundle 混淆，无运行时状态接口，交互全部通过浏览器输入完成
- 重点验证：Pointer Event 生命周期（pointerdown/move/up）驱动的 3D 交互采集
