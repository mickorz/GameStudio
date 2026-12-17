# MCP 工具速查（按研究场景）

15 个只读工具，stdio MCP（`packages/game-design-mcp/src/server.ts`）。
工具契约即 `packages/game-design-mcp/schemas/tools/*.schema.json`（tools/list 直接暴露，
外部 $ref 已内联，严格解析器可独立解析）。

选择原则：**先明确研究问题，再选工具**；同一问题优先用能带证据状态的聚合工具。

## 游戏检索（研究起点：候选池）

| 工具 | 用途 | 研究示例 |
| --- | --- | --- |
| `list_games` | 候选池 + genre/gameplay/engine/renderer/inputMode 过滤 + sort | 「找解压类参考」→ filters.gameplay=["squishy-interaction"] |
| `get_game` | 单包全量：manifest、counts、unexplored、evidenceStatus | 评估候选覆盖面与盲区（unexplored 是重要信号） |

## 界面研究（逐屏深读）

| 工具 | 用途 | 研究示例 |
| --- | --- | --- |
| `list_game_screens` | 单包 Screen 清单（journey 顺序），可按 flowId/type 过滤 | 短名单包的逐屏遍历 |
| `search_screens` | 跨游戏关键词（name/元素名/samplingNote，多词 AND）+ type/elementFamily/state 过滤 | 「找所有带锁定卡的界面」 |
| `get_screen` | Screen 全量（elements/states/transitions）+ **relatedScreens**（M6 多维度可解释推荐） | 深读单屏 + 发现同类屏 |
| `get_screen_asset` | 主截图 / State 截图（真实 Image Content） | **必须实际读图**，不要只看 JSON 描述 |

## 流程研究（Flow 对照）

| 工具 | 用途 | 研究示例 |
| --- | --- | --- |
| `list_flows` | Flow 清单，按 flowType 过滤；跨游戏 groups 计数 | 「对比各家的核心循环」 |
| `get_flow` | Flow 全量（含 note 的未验证边界）+ 成员屏 | 单流程的屏序列与状态 |
| `get_flow_games` | 含指定 flowType 的游戏列表 | 「哪些游戏有 core_gameplay_loop」 |

## 组件研究（Element 家族对照）

| 工具 | 用途 | 研究示例 |
| --- | --- | --- |
| `list_ui_elements` | type/family taxonomy + 跨游戏计数 | 「HUD 家族都有哪些实例」 |
| `get_element_screens` | 使用某 family/type 的屏清单（完整 elementRef） | 「对比 progress_indicator 的表达」 |

## 模式研究（设计知识）

| 工具 | 用途 | 研究示例 |
| --- | --- | --- |
| `list_patterns` | Pattern 摘要，observationConfidence 过滤；**crossGameSupport 恒为 null（研究期回填）** | 扫描知识条目 |
| `get_pattern` | Pattern 全量 + **related 候选**（shared-tag / name-token，附 matchReasons） | 正反案例配对（相关性 ≠ 已验证） |

## 研究收藏

| 工具 | 用途 |
| --- | --- |
| `list_boards` | 现有收藏板（boardId = `<projectId>/BOARD-NNN`） |
| `get_board` | Board 全量（references[].ref + reason + limitations） |

## 通用约定

- 返回 envelope：列表 `{ items, total, limit, offset }`；单实体 `{ ref, data, evidenceStatus }`
- 证据状态（verified / partially_verified / unverified）**必须透出到研究结论**，不得隐藏
- 错误信息可执行（附可用列表）——把「可用: ...」当作导航线索
- 空结果是空数组非错误：意味着知识库未覆盖，如实记录为盲区
