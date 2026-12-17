# Batch 4.1-B.0 执行报告（契约小修正）

> 完成日期：2026-12-17
> 输入：Batch 4.1-A 评审结论（原则通过 + 六问题，dev-docs/meeting/2026-12-17-batch4-1-a-review-verdict.md）

## 六问题修复清单

### P0-1 Schema 遗漏已有采集字段

以三包真实数据字段扫描为基准（脚本遍历 manifest/screens/flows/exploration/actions 全部键）：

| 遗漏字段 | 补全位置 |
| --- | --- |
| `screen.samplingNote` | screen.schema.json + types |
| `element.interaction` `{type, target}` | screen.schema.json + types（交互方案生成关键证据，target 为 SCR-id 或 UNKNOWN） |
| `element.note` | screen.schema.json + types |
| `flow.note` | flow.schema.json + types |
| `action.ts / coordinate / target / backfilled` | action.schema.json（显式化，含 coordinate/fromScreen 可空语义）+ types |

23 个 Schema（8 core + 15 工具）全部经 ajv 实际编译、跨文件 $ref 解析；
三个资料包的 manifest / screens（含 element/state/transition）/ flows / exploration /
actions 逐文件通过 Schema 校验。新增 `tests/schema-validation.test.mjs`（devDependency: ajv）。

**过程中发现并修复**：Schema `$id` 为相对 URI 时 sibling 引用（`./common.schema.json#...`）
按 base URI 二次拼接导致解析失败——全部 `$id` 改为绝对 URI（`https://gamestudio.dev/...`）。
`action.target` 实际为自由文本交互目标描述（"首屏"/"NO.01 关卡卡片"/"ELM-002"），非 Screen id，按实况修正。

### P0-2 Element 引用歧义（plop-toys 实证）

- `getElement(game, elementId)` → `getElement(game, screenId, elementId)`（repository + 测试；
  plop-toys ELM-001 跨屏复用实况新增专项测试，SCR-002/SCR-003 各自定位不歧义）
- Pattern `evidence.elements` 契约改为 screen 作用域局部引用 `SCR-NNN/ELM-NNN`
  （pattern.schema.json + common.schema.json `scopedElementRef` + types + validator 格式与存在性校验）
- validator 新增**同一 Screen 内 Element id 唯一**硬校验（跨屏允许重复）
- plop-toys 原始采集数据未改动；MCP 对外返回完整 ref `{gameId}/{screenId}/{elementId}`（get_element_screens 已如此）
- SPEC M4 示例同步更新为 `[\"SCR-002/ELM-019\"]`

### P0-3 loadGame 绕过合法包校验

- `loadGame()` 先执行 `validateGamePackage()`，校验失败抛可执行错误（含前 5 条问题清单）——
  discoverPackages 跳过的损坏包不再可被 get_game 类入口直接读取
- validator 新增 `manifest.gameId` 与目录名一致性硬校验（防发现结果与读取位置不一致）

### P0-4 媒体安全边界补口

防护链从四层扩为**六层**：
1. gameId 格式校验（**任何文件读取之前**——resolveAssetRef 原先先读 screens.json，已修正顺序）
2. 路径段校验（.. / 分隔符 / 隐藏段 / 绝对路径）
3. resolve 逻辑前缀检查
4. realpath 文件层（符号链接落点必须在包含根真实位置内）
5. **realpath 目录层（新增）**：资料包真实根目录必须处于 researchRoot 真实根内——
   整个游戏目录为外部 junction 时逃逸被拒
6. 扩展名白名单

validator 的 `checkShot()` 弃用自有前缀检查，改用共享 `resolveContainedPath()`
（包含根为资料包目录，screens/ 子目录为外部 junction 时同样被 realpath 层拒绝）。

### P1-1 跨游戏 Pattern 聚合语义

`get_pattern` 契约按评审四分法修订：
- `related: [{ref, matchReasons[]}]`——MCP 按 name/tag 确定性检索候选（替代原 `supportingPatternRefs`）
- `crossGameSupport: integer|null`——**研究期确认后回填**，MCP 检索阶段为 null（标签重合只是候选相关）
- `generalizationConfidence: enum|null`——Research Skill 研究期字段
- `list_patterns` 的 crossGameSupport 描述同步修订
- SPEC F2 表与 RESEARCH 文档 R2 节新增「相关性不等于已验证」说明

### P1-2 Validator 单一事实源

- Capture CLI（`.pi/skills/game-design-capture/scripts/validate.mjs`）改为 core validator
  **薄封装**（28 行）：保留用法 / PASS/FAIL 输出格式 / 退出码（0/1/2），迁移待办以 warning 透出；
  独立校验逻辑删除。实测三包 PASS 输出与退出码正确
- `interactionMode` 定为**必需采集模式字段**（dom/canvas/hybrid）：dom/hybrid 驱动 DOM snapshot
  证据要求，与 `interaction.inputModes`（玩家输入方式）语义正交，不再标注 deprecated；
  manifest.schema required / common `captureMode` / taxonomy `CAPTURE_MODES` / validator / SPEC M1 同步
- 三调用方状态：Capture CLI 已接 ✓；MCP 4.1-C 接入；GameLamma ingest 4.1-D 接入（4.1-E 联合验收核对）

## 验证结果

| 验证项 | 结果 |
| --- | --- |
| 全量测试 | **44/44 通过**（原 23 项 + 新增 21 项，含 schema-validation） |
| ajv 编译 | 8 core + 15 工具 schema 全部编译成功，跨文件/跨包 $ref 解析正确 |
| 三包 Schema 校验 | manifest/screens/flows/exploration/actions 全部通过（含 plop-toys 6 屏 23 元素） |
| 三包交叉证据校验 | validator 回归全 PASS（与 CLI 输出一致） |
| 媒体反例 | ../ 逃逸 / 整包 junction / screens 子目录 junction / 非法扩展 / 先读后校验，全部拒绝 |
| Element 作用域 | plop-toys 跨屏重复 id 按 screenId 定位各自命中 |
| 文档版本 | SPEC / RESEARCH → 0.2.2（M1 采集模式语义、M4 元素作用域示例、F2 聚合表、R2 相关性说明） |

## 遗留与衔接

- 4.1-B.1：三包补 classification/technology/interaction + flowType + family/layer +
  **24 条候选 Pattern**（蚂蚁 8 + 脆皮 8 + plop 8，evidence.elements 用 SCR-NNN/ELM-NNN）；
  迁移 warnings 清零后收紧 patterns.json 为必需。
- 4.1-C / 4.1-D 可并行开工；实体定位、证据引用、数据输出部分以本次收口后的契约为准。
- 下一步尽快转向 UI Research / Design Skill 与全新 UI 设计验证（评审最终期望）。
