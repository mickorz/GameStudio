# 第三方参考项目清单（REFERENCES.md）

> 维护规则：第三方项目只读，不修改源码（例外：mickorz 名下的库归本人所有，可修改）；复用代码前必须核对 License；本文件随仓库入库。
> 引入方式分两类：本地只读目录（默认也随仓库入库，重新下载/克隆覆盖更新；需排除的单独在 .gitignore 追加）与 Git Submodule（固定 commit，gitlink 入库）。
> 引入日期：逐条在表格登记时记录。

| ID | 项目 | 仓库 | 本地路径 | 固定 commit | License | 复用策略 | 研究目的 |
|---|---|---|---|---|---|---|---|
| REF-001 | appllama | https://github.com/mickorz/webbuild-kb.git（子目录） | `E:\WorkProjects\webbuild-kb\workspace\appllama`（junction 链接到 `thirdparties/appllama`） | 引入时 webbuild-kb @ b9c8e5f | 未发现 LICENSE 文件 | 归属 mickorz（本人维护），可按需复用；123MB 采集产物不入库，仅本机链接查阅 | appllama 站点采集产物与回放报告（archive-appllama、replay-report.md、URL 清单），作为游戏站采集工作流参考 |
| REF-002 | midscene-skills | https://github.com/web-infra-dev/midscene-skills.git | `thirdparties/midscene-skills`（submodule @ e683697，main） | e6836973627a20edc34b844a2e20d4180602ae5d | MIT License | 只读研究 | AI 视觉驱动的 UI 自动化 skills（自然语言操作界面），参考其技能编排与 AI 操作模式，服务 game-experience-capture-spec 的 AI 操作环节与 game-design-mcp 能力设计 |
| REF-004 | awesome-gamedev-agent-skills | https://github.com/gamedev-skills/awesome-gamedev-agent-skills.git | `thirdparties/awesome-gamedev-agent-skills`（submodule，本地为 tarball 快照重建 @ 2edd54a，main） | 2edd54a2af7234030770e862b155057df79988be（上游 main HEAD；本地 git 快照 commit b5e1be2 内容等价） | Apache License 2.0（含 NOTICE，复用时保留） | 只读研究 | 游戏开发 Agent Skills 合集（Godot/Unity/Unreal/Roblox/Phaser/Three.js 等引擎与游戏 AI/关卡/视觉/UI 学科技能 + game-loop/文档/发布工作流），重点研究 create-game-assets（art-direction/raster-pipeline/three-d-pipeline）、game-visuals、game-ui-ux 与 game-loop 编排，服务 game-ui-art Skill 规划（Batch 4.4-T7）与 pi-agentic-workflow 集成参考 |
| REF-005 | screenbench | https://github.com/xintu1314/screenbench.git | `thirdparties/screenbench`（submodule，本地为 tarball 快照重建 @ ef8d43c，main） | ef8d43c76b84467b6802a790f8a0f66fe863ac6c（上游 main HEAD；本地 git 快照 commit af83af0 内容等价） | MIT License（Copyright (c) 2026 ScreenBench） | 只读研究 | ScreenBench：游戏 UI 截图评测基准（MCP app + workbench + 预览资产），与 swarm-intro-demo 同源的演示对象来源；重点研究其评测维度与视觉样本组织方式，服务 GameStudio 4.4 盲评/视觉质量基准设计与 GameLamma 展示参考 |
| REF-006 | godogen | https://github.com/htdt/godogen.git | `thirdparties/godogen`（submodule，本地为 tarball 快照重建 @ 07eaa1d，master） | 07eaa1d11e82dc15bfdee1fcda994ec09cb6d965（上游 master HEAD；本地 git 快照 commit de7f985 内容等价） | MIT License（Copyright 2026 Alex Ermolov） | 只读研究 | 游戏生成 Agent 工作流（skills/asset-gen 资产生成、engine-guide 多引擎指南、SPEC/资产管线与脚本），重点参考资产生成 API 与引擎指南组织方式，服务 game-ui-art 图像生成工具链与 pi-agentic-workflow 编排 |
| REF-007 | Jack-Z-TapTap-Play-Games | https://github.com/JackZH26/Jack-Z-TapTap-Play-Games.git | `thirdparties/Jack-Z-TapTap-Play-Games`（submodule @ 43ba3ce，main，depth 50） | 43ba3ced132c4445f33cb7caf34d8b85e615b26c | MIT License（Copyright (c) 2026 Jack Z） | 只读研究 | 50 款 TapTap Play 小游戏的完整源码合集（games/ 下逐款工程），研究小游戏玩法实现、UI 组织与可直接运行的模板基线；与 GamePack 游戏模板库建设、小游戏 UI 参考直接相关 |
| REF-003 | open-pencil | https://github.com/open-pencil/open-pencil.git | thirdparties/open-pencil（submodule @ a1da7f0，master） | a1da7f0c7e9da184c9b081d39811a932dd851194 | MIT License | 只读研究 | 开源 AI-native 设计编辑器（Vue SDK + CanvasKit WASM + Figma Plugin API 兼容），参考其画布引擎架构与 .pen 声明式节点树格式，为 Screen Canvas Editor 提供画布引擎选型与数据交换格式参考 |
| REF-006 | op-studio | https://github.com/ZSeven-W/op-studio.git | thirdparties/op-studio（submodule @ f099bd0，main） | f099bd01b0914c4fbb0dd1a5017cfcb54f2ab0e9 | MIT License（Copyright (c) 2026 ZSeven—W） | 只读研究 | OP Studio：Rust 实现的设计编辑器（界面设计 + 交互原型 + 分部件 3D 建模，Native/WASM 双端，内置 MCP server 与 CLI），参考其部件级可编辑 3D 模型架构与 MCP 集成方式，为 Screen Canvas Editor 与游戏工具链的 MCP 能力设计提供参考 |
| REF-007 | comfyui_LLM_party | https://github.com/heshengtao/comfyui_LLM_party.git | thirdparties/comfyui_LLM_party（submodule @ v1.5.0，main） | 3790b26a438bb8e77c1ad24d93870f710cc8ae41 | AGPL-3.0 | 只读研究 | ComfyUI 前端的 LLM 工作流节点全套：LLM 对话/ Agent / 参数化节点编排，与图像工作流互嵌；研究其节点化 LLM 编排与游戏生产管线（Pi Agent / 资产生成）的集成参考 |
| REF-008 | Patchy | https://github.com/SethRobinson/Patchy.git | thirdparties/Patchy（submodule @ 3e2a6b5，main，shallow depth 1） | 3e2a6b5d7e16c98cdedf2b3d985866254709970f | MIT License（Copyright (c) 2026 Seth A. Robinson） | 只读研究 | 开源图像编辑器（主打 PSD 兼容、类 Photoshop 工作流，C++/CMake，内置 GmIC/CImg 滤镜与 MCP 相关组件），仓库约 672MB（历史含大量 PSD/JPG/字体二进制测试素材），参考其 PSD 解析与图层滤镜架构、图像编辑器工作流设计，服务 Screen Canvas Editor 与游戏图像工具链参考 |

> 引入说明：appllama 是 webbuild-kb 仓库内的子目录（非独立 git 仓库），无法用 Submodule 引入；用 Windows junction 链接，`.gitignore` 排除内容不入库，本表仅登记元信息。固定 commit 指引入时 webbuild-kb 仓库的 HEAD。

## Submodule 引入与登记流程

1. 引入：`git submodule add <仓库地址> thirdparties/<项目名>`，克隆后固定到目标 commit。
2. 忽略规则：`.gitignore` 默认不忽略 `thirdparties/`，无需白名单；如某个本地只读目录不入库，单独追加该目录的 ignore 条目。
3. 登记：在本文件表格新增一行，固定 commit 用 `git -C thirdparties/<项目名> rev-parse HEAD` 获取；License 读取仓库内 LICENSE 文件，无 LICENSE 的仓库填「未发现 LICENSE 文件」并将复用策略标为「只读研究，禁止复制任何代码」。
4. 一并提交：`.gitmodules`、submodule gitlink、本文件。
5. 本地只读目录：无 gitlink，其余流程相同（登记、提交清单）；不入库的单独追加 ignore 条目。

## 说明

1. Submodule 只作为源码研究与方法论参考，不代表全部集成进最终产品；集成决策记录在 `dev-docs/research/`。
2. 更新方式：本地目录用重新下载/克隆覆盖；Submodule 用 `git submodule update --remote <path>` 固定新 commit 并更新本表。
3. 复用第三方代码前核对其 License 与版权声明；复用思想则把提炼后的内容写进本仓库自己的文档并标注来源。
