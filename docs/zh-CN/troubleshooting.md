# 常见问题排查

## 安装问题

**`npm install` 失败或很慢**

网络问题概率最大：确认 npm 源可达（可用公司代理或国内镜像）。依赖装不上时先删除子项目内的 `node_modules/` 与 `package-lock.json` 再重试。

**Node 版本报错**

本仓库 web 工程要求 Node.js 18+。用 `node -v` 确认版本，必要时用 nvm 切换。

## 运行问题

**`npm run dev` 端口被占用**

Vite 默认端口 5173 被其他进程占用时会自动换端口，注意终端输出的实际地址；如需固定端口，改子项目的 `vite.config.ts`。

**中文目录进入失败**

`GameLibrary/` 下含中文目录名（如 `脆皮捏捏`、`蚂蚁搬家`）。在 Windows 终端无法进入时，确认终端编码为 UTF-8，或用 Tab 补全路径。

**类型检查失败（`npm run build`）**

`build` 前置 `tsc`，报错优先看类型不匹配的文件与行号，按报错修复而不是绕过检查。

## 仍无法解决

把问题现象、排查过程与根因记录到 `dev-docs/experience/`（一篇一个问题），并在 GitHub Issues 提交反馈。
