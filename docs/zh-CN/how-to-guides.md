# 操作指南

任务导向：一个常见任务一节，步骤化。

## 新增一个游戏立项

问题场景：想开始做一个新游戏。

步骤：

1. 在 `GameLibrary/` 下新建游戏目录（kebab-case 或中文项目名，与现有目录风格一致）。
2. 先写需求文档（如 `<游戏名>初步需求.md`）与技术选型（`技术选型.md`），参考 `GameLibrary/脆皮捏捏` 的现有文档。
3. 需求明确后再建源码工程（web 游戏可用 Vite + TypeScript 起步）。
4. 开发中的方案与进度记录进 `dev-docs/design/` 与 `dev-docs/progress/`。

预期结果：`GameLibrary/` 下出现新游戏目录，含需求文档；`dev-docs/` 有对应过程文档。

## 采集一个游戏设计调研包

问题场景：想研究某个竞品/参考游戏的设计。

步骤：

1. 使用 `game-design-capture` skill 采集目标游戏（浏览器实机操作，产出截图、流程与证据）。
2. 产物写入 `game-research/<游戏名>/`：`game.md`、`manifest.json`、`exploration.json`、`flows/`、`screens/`、`design/`、`evidence/`。
3. 提交资料包，commit 信息沿用现有风格（如「xxx Golden Sample：首个 game-research 资料包」）。

预期结果：`game-research/` 下出现结构完整的资料包，可直接阅读 `game.md` 获得设计总览。

## 运行某个已立项游戏

问题场景：想本地跑通 GameLibrary 里的某个 web 游戏。

步骤：

1. 进入对应子目录（如 `GameLibrary/脆皮捏捏`）。
2. `npm install`（首次）→ `npm run dev`。
3. 打开终端输出的本地地址游玩。

预期结果：浏览器中可玩；构建验证用 `npm run build` 与 `npm run check`。

## 引入第三方参考项目

问题场景：想参考某个外部仓库的方法论或代码。

步骤：

1. 引入到 `thirdparties/`（本地只读目录或 Git Submodule）。
2. 在 `thirdparties/REFERENCES.md` 登记一行（ID、仓库地址、固定 commit、License、研究目的），完整流程见该文件。
3. 只读参考；mickorz 名下的库可修改。

预期结果：参考项目可查阅且清单登记完整，`.gitmodules`（如用 Submodule）与清单一并提交。
