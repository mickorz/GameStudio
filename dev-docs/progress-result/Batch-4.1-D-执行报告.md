# Batch 4.1-D 执行报告（GameLamma 数据层对齐）

> 完成日期：2026-12-17
> commit：bf2316b
> 范围控制：只做数据层与最小 UI 接入，不扩充网站产品范围、不重设计前端（评审要求）

## 交付清单

### 1. 依赖与构建

- `@gamestudio/game-design-core` 以 `file:` 依赖接入 + `transpilePackages`
- core 包补齐 TS 类型注解（strict 消费要求，见 4.1-C 报告）
- schema **v2**：旧投影库（user_version 不符）自动清表重建——库是可重建投影，ingest 重灌即可

### 2. Schema 扩展

| 表 | 变更 |
| --- | --- |
| games | + classification_json / technology_json / interaction_json / **fingerprint** |
| screens | + sampling_note |
| elements | + **family / layer** / interaction_json / note（+同屏唯一约束） |
| flows | + **flow_type** / note |
| patterns（新） | 24 条 Pattern 结构化行（observation/interpretation/evidence_json/observation_confidence/tags_json） |
| ingest_status（新） | 每包导入状态（ok / skipped / failed）+ 原因清单 + fingerprint + 时间 |

### 3. ingest 对齐（与 MCP 同源）

- 资料包发现改用共享 `discoverPackages()`（PASS 才导入；跳过包连同原因清单写入 ingest_status）
- fingerprint：`computeFingerprint()` 随包记录，供增量检测
- **失效清理**：导入循环结束后，库中存在但本轮不在合法包集合内的 gameId 全部删除
  （目录被删 / 校验损坏的包不再保留为有效检索记录）
- 实证（本批次内完成）：手工移走 plop-toys flows.json → ingest 跳过登记（6 个问题清单）
  → 投影删除（games 只剩 2 包）→ 恢复文件 → 重灌成功

### 4. media 路由对齐

- 弃用自有前缀检查，改用共享 `resolveMedia()`（六层防护，与 MCP 完全同源）；
  400（非法路径）/ 404（文件不存在）语义保留；`image_path 全部映射到真实文件` 断言通过

### 5. 最小 UI 接入（不重设计）

- 设计规范页：**设计模式卡组**（24 条，观察可信度徽章 high/medium 分色 + 证据屏跳转链接 + tags）
- 元素族页：组件家族（family）跨游戏聚合条 + family 筛选视图
- 全站流程卡：flowType 标准分类徽章

### 6. 回归验证

| 验证项 | 结果 |
| --- | --- |
| `npm run build` | 通过（含 strict 类型检查） |
| 样式对齐 | 15 通过 / 0 待修 |
| ingestExample | **36/36**（原 23 项不变量 + 新增 13 项 v0.3 断言：patterns=8/包、flowType 全覆盖、family/layer 全覆盖、fingerprint 64 位、ingest_status 无失效） |
| **Web ↔ MCP 一致性抽查** | get_game 计数（4/3/8 · 2/3/8 · 6/4/8）与 get_screen SCR-002 元素数（11）**全部一致**——同一 ref 在 SQLite 投影与 MCP 实时读盘两条路径返回相同事实数据 |

## 遗留与衔接

- Docker 容器内构建（standalone + entrypoint ingest）未在本批次重跑——4.1-E 联合验收
  包含"干净 checkout 安装运行"，届时覆盖。
- Agent 驱动的真实研究任务（Pi Agent 连接 MCP）在 4.1-E 执行。
