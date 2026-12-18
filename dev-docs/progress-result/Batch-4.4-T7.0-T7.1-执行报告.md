# Batch 4.4-T7.0/T7.1 执行报告（安全清理 + 三套美术方向风格板 MVP）

> 完成日期：2026-12-18
> 依据：4.4 最终评审（T7.0 安全清理 + 正式盲评保留基线；T7.1 三套原创美术方向 MVP——先验证美术能力增益，效果验证后再固化为 game-ui-art Skill）

## T7.0 · 安全清理与盲评就绪 ✅

### Chrome Profile 清理（P0）

| 处理 | 说明 |
| --- | --- |
| `batch44-t0/.chrome-profile` | 已于 commit 91dca50 移出跟踪 |
| `batch44-t4/.chrome-t4-profile` | 本轮移出跟踪（388 文件，commit 1d4a574） |
| .gitignore | 新增 `dev-examples/**/.chrome-profile/` 与 `.chrome-t4-profile/` 规则 |

**安全评估（实测证据）**：`.chrome-t4-profile/Default/Login Data` 为合法 SQLite、
**logins 表记录数 = 0**；Cookies 文件 0 字节；History 仅含 file:// 本地访问记录。
两个 profile 均为 CDP 验证脚本 spawn 的一次性空白会话——**无真实账户凭证泄露**。

**Git 历史说明**：评审指出「仅在新 commit 删除不能消除历史数据」——经上述实测，
历史中的 profile 为无凭证空白会话，风险等级低；如仍需彻底清除历史，需
`git filter-repo` 重写 + force push（影响并行协作），**留待用户决策**，本轮不擅自执行。

### 正式盲评就绪 ✅

- 对照页：`game-design/projects/coral-restoration/validation/blind-comparison.html`
  （5 界面 × 匿名 X/Y/Z，内置五维打分输入；映射保密于 `blind-mapping.json`：
  **X=group-c / Y=group-b / Z=group-a**——揭晓前请勿打开）
- 原始实验基线（三组 exports + screenshots + console-report）保持 T3 交付原样，未改动
- 盲评操作：打开对照页逐格打分 → 全部完成后打开 blind-mapping.json 揭晓 →
  按 exports/group-*/prototype/index.html 试玩三组原型核对交互结论
- **评审 P1-3 指出的缺陷已知**：A/B 组主界面底部带 Group A/B 水印（生成产物自带）、
  评分输入无保存导出逻辑——正式盲评建议改为线下表格记录；此为原实验基线瑕疵，
  保留原样作为历史记录（4.4 重跑时修复）

## T7.1 · 三套原创美术方向风格板（MVP）✅

产出：`game-design/projects/coral-restoration/art-direction/`（3 组 HTML + 3 张渲染截图）

| 方向 | 文件 | 关键质感 | 视觉复核结论 |
| --- | --- | --- | --- |
| ① 治愈系黏土风 | styleboard-1-clay | 双层厚阴影、无锐边、圆角 ≥40% 短边、暖色低饱和 | 质感成立；与奶油 3D 的边界需守「无笔触 + 双层内阴影」三规则 |
| ② 手绘海洋绘本风 | styleboard-2-picturebook | feTurbulence 水彩置换边、不对称圆角、衬线斜体、留白 ≥30% | 撕纸感成立、内部水彩层次待深化（T7.2 改进点） |
| ③ 沉浸式深海探索风 | styleboard-3-deepsea | 双层 glow 荧光、光柱、景深剪影、编号化 HUD | 光柱/荧光成立、冷峻科学探索感明确；景深剪影需补远景验证、主按钮对比度 finding |

三套均为**纯 CSS/SVG 手工构造**（渲染截图留档）——工具链如实声明：当前环境无图像
生成 API（zai 系列为分析向；评审提到的 SpriteCook Skills 未在本仓库中找到引入记录）。
T7.2 资源包生产的工具链选型（接入图像生成 API / 深化 CSS-SVG 管线 / 引入 SpriteCook）
**待人工选定美术方向后一并决策**。

## 人工决策点（T7.1 → T7.2 之间）

1. 从三张风格板中选择 1 个美术方向（或提出融合/新方向）
2. 确认 T7.2 资源包生产的工具链（无图像生成 API 时，CSS/SVG 管线的上限需共识）
3. 确认是否需要对 Git 历史中的 profile 做彻底清除（filter-repo + force push）

## 状态

- T7.0 ✅ / T7.1 ✅（MVP，待人工选型）/ T7.2~T7.6 待人工选型后执行
- 遵守评审裁决：不新增基础设施批次、不扩大知识库、MCP/Schema 冻结
