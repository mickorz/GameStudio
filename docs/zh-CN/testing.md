# 安装与运行验收清单

## 概述

验证本仓库克隆完整、文档结构齐全、子项目可运行。按顺序逐项勾选。

## 安装检查

- [ ] `git clone` 完成无报错
- [ ] `GameLibrary/`、`game-research/`、`docs/`、`dev-docs/`、`dev-examples/`、`thirdparties/` 均存在
- [ ] `docs/` 与 `docs/zh-CN/` 各有 6 篇同名文档
- [ ] `dev-docs/` 下恰有 10 个子目录（design、meeting、todos、troubleshooting、research、planning、progress、progress-result、guides、experience）
- [ ] `thirdparties/REFERENCES.md` 存在

## 冒烟测试

- [ ] 进入 `GameLibrary/脆皮捏捏` 执行 `npm install` 成功
- [ ] `npm run dev` 启动，浏览器打开本地地址可见游戏画面
- [ ] `npm run build` 构建成功
- [ ] `npm run check` 自检通过

## 最终清单

- [ ] `git status` 无意外未跟踪产物（node_modules、dist 已被忽略）
- [ ] `docs/` 双语版本内容一致（同名同结构）
- [ ] 新增过程文档已放入 `dev-docs/` 对应子目录
