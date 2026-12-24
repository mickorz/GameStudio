# @gamestudio/game-design-canvas

GameStudio 统一设计工作台画布：OP Studio Portable Editor 的无 iframe 原生挂载封装。

## 使用

```tsx
import { DesignCanvas } from "@gamestudio/game-design-canvas";

// 依赖静态产物 /op-canvas（build-wasm.sh 步骤 7 部署到 gamelamma/public）
<DesignCanvas gameId="antpixelpuzzle" />
```

- 生命周期方案 A：实例随浏览器 Document 存活，切文档走 `open(json)`，不做销毁重建
- 加载顺序：`docUrl` 夹具优先；否则 `GET /api/games/{gameId}/design`（404 开空白文档）
- 保存：`PUT /api/games/{gameId}/design`（body 为 snapshot JSON 文本）

## Agent 编辑接口（P7）

```ts
import { agentRunDesignEdit } from "@gamestudio/game-design-canvas";

const r = await agentRunDesignEdit("antpixelpuzzle", (doc) => {
  doc.children[0].children.push({ type: "text", id: "note-1", content: "分析结论" });
  return doc;
});
// r.steps: 六步轨迹；r.applied=false 时 r.reason 给出失败环节
```

六步约束：快照+revision → 结构化修改 → 校验（结构/ID 唯一/screen 路由唯一/events 形态/图片引用 scheme）→ 版本冲突检查 → apply_shared（保留撤销）→ 持久化。

## 需求关联 sidecar Schema（P8）

Sidecar 与 .op 文档分离存储：`GAME_DESIGNS_ROOT/<gameId>/design.meta.json`，
接口 `GET/PUT /api/games/[gameId]/design/meta`。

```json
{
  "gameId": "antpixelpuzzle",
  "gameTitle": "蚂蚁搬画",
  "generatedAt": "2026-12-24T00:00:00.000Z",
  "source": "migrate-design.mts P5",
  "boards": [
    {
      "boardId": "board-scr-001",
      "screenId": "SCR-001",
      "screenName": "Home / Level Select",
      "imagePath": "/media/antpixelpuzzle/screens/img/SCR-001-home.png",
      "annotationCount": 0,
      "requirementRefs": ["REQ-001"],
      "note": "可选：与需求文档的关联说明"
    }
  ]
}
```

约束：`boards` 必为数组且每项含非空 `boardId`；`requirementRefs`/`note` 为可选扩展字段（P8 业务层使用，迁移工具生成时缺省）。
