# 快速开始

从零到第一次跑通本仓库内容。

## 前提条件

- Git（克隆仓库）
- Node.js 18+ 与 npm（仅运行 `GameLibrary/` 下的 web 游戏工程需要；阅读文档与调研包无任何依赖）

## 安装

```bash
git clone https://github.com/mickorz/GameStudio.git
cd GameStudio
```

无需根级安装：依赖按子项目各自安装。

## 验证

```bash
ls GameLibrary game-research docs
```

能看到 `GameLibrary/`（游戏项目）、`game-research/`（调研资料包）与 `docs/`（本文档）即克隆完整。

## 第一次运行

以 `GameLibrary/脆皮捏捏`（Three.js + Vite 的 3D 解压休闲小游戏）为例：

```bash
cd GameLibrary/脆皮捏捏
npm install
npm run dev
```

浏览器打开终端输出的本地地址（默认 `http://localhost:5173`），能看到游戏画面即跑通。

## 下一步

- 配置参考：[configuration.md](configuration.md)
- 常见任务操作：[how-to-guides.md](how-to-guides.md)
