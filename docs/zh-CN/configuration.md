# 配置参考

本仓库是工作区集合，**没有根级全局配置系统**。配置分布在两个层面：

## 配置字段

| 名称 | 类型 | 位置 | 说明 |
|------|------|------|------|
| 子项目工程配置 | TS/JSON | `GameLibrary/<游戏名>/vite.config.ts` 等 | 各游戏自带的构建与运行配置 |
| 子项目依赖 | JSON | `GameLibrary/<游戏名>/package.json` | 各游戏自带的依赖与脚本 |
| 文档管理规范 | MD | `CLAUDE.md` | dev-docs/ 目录使用约定（面向开发流程） |
| 忽略规则 | gitignore | `.gitignore` | 依赖产物、本地配置等不入库条目 |

## 生效与验证

- 子项目配置：修改后在该子项目目录下执行 `npm run dev` / `npm run check` 验证。
- `CLAUDE.md`：纯约定文档，无需验证；改动后由后续开发会话遵循。
- `.gitignore`：`git status` 确认目标文件不再出现即可。

## 升级

- 子项目依赖升级在对应子项目内执行 `npm update` / 手动改 `package.json`。
- 本仓库无全局锁文件与统一版本策略。

## 卸载

删除整个子目录即移除该游戏的所有内容；调研包同理删除 `game-research/<包名>/`。
