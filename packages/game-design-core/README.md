# @gamestudio/game-design-core

GameStudio 设计资料共享契约与能力包。GameLamma（Web 展示）与 Game Design MCP（AI 检索）
共用同一套资料包判定标准与读取能力（Batch 4.1-A 冻结，对应评审架构调整）。

## 模块

| 目录 | 职责 |
| --- | --- |
| `schemas/` | JSON Schema 冻结契约（common / manifest / screen / flow / exploration / action / pattern / board） |
| `types/` | TypeScript 类型（与 schemas 对应） |
| `taxonomy/` | flowType 枚举、element layer/family、renderers、inputModes 等标准分类 |
| `validator/` | `validateGamePackage()`：资料包结构 + 证据交叉校验（迁移自 game-design-capture validate.mjs，单一事实源） |
| `references/` | ref 生成 / 解析 / 格式验证 |
| `media/` | 媒体安全定位（gameId 先行校验 + 段校验 + resolve 前缀 + realpath 双层防逃逸[文件层/资料包目录层] + 扩展名白名单）、assetRef 解析；validator 截图检查复用同一共享解析器 |
| `repository/` | 资料包发现（PASS 才注册）、加载、实体定位、基础检索、fingerprint |

## 使用

```js
import { validateGamePackage, discoverPackages, resolveMedia, parseRef } from "@gamestudio/game-design-core";

const result = validateGamePackage("game-research/antpixelpuzzle");
// { ok, errors: [], warnings: [], stats: {...} }

const { packages, skipped } = discoverPackages("game-research");
// skipped 携带每个被拒资料包的失败原因清单
```

## 契约版本说明

当前数据契约对应 SPEC v0.2.1。v0.3 结构化字段（classification / technology / interaction /
flowType / element.family / element.layer / patterns.json）已冻结，但既有 Golden Sample
尚在 4.1-B 迁移中：validator 对这些字段缺失报 `warnings`（不阻塞），迁移完成后收紧为必需。

## 测试

```bash
npm test    # node --test tests/
```

测试含 3 个真实资料包回归基线（antpixelpuzzle / crispy-squishy-3d / plop-toys 均 PASS——plop-toys 由并行会话 commit f52b223 补齐）
与损坏包 fixture 反例（路径逃逸、非法 ref、symlink/junction 逃逸、证据断裂、废弃 confidence 字段）。
