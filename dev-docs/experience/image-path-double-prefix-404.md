# image_path 重复拼接导致全站图片 404

- 日期：2026-12-16
- 阶段：P2 完成后用户实测发现
- 影响：GameLamma 全站图片不显示（P0~P2 期间一直存在但未被发现）

## 问题现象

页面 img src 为 `/media/<game>/screens/screens/img/xxx.png`（screens 出现两次），media 路由 404，全站图片不显示。

## 排查过程

1. 用户反馈贴出 img src，肉眼可见 `screens/screens/`。
2. 对照 ingest.mts：`toMediaUrl(gameId, relPath)` 内部已拼 `screens/` 前缀，调用处又手动加了 `` `screens/${imageRel}` `` ——双重拼接。
3. 反查为何 P0/T4 验收没发现：media 路由验收用的是**手写正确 URL**；ingestExample 断言只查 `image_path LIKE '/media/%'` 前缀，没有验证「路径→真实文件」映射。坏数据在库里，从未被端到端测过。

## 根因

1. 同一前缀在工具函数与调用方两处拼接（重复职责）。
2. 测试断言只验证格式前缀，未验证语义有效性（文件存在）。
3. 验收路径未覆盖「页面渲染 → DB 页面地址 → media 路由 → 磁盘文件」完整链路。

## 解决方案

1. `ingest.mts`：调用处去掉重复的 `screens/` 前缀，前缀职责只留在 `toMediaUrl` 一处。
2. `ingestExample.mjs` 新增断言：每条 image_path 去掉 `/media/` 前缀后拼资料包根目录，文件必须真实存在（16 项断言 → 含防回归）。
3. 重新 ingest（幂等覆盖）+ 容器 `docker compose up -d --build`（卷内 DB 由 entrypoint 重新导库修复）。

## 预防/注意事项

- **验收断言要验证语义而非格式**：URL 前缀正确不代表目标存在；凡存路径的表，测试必须做文件存在性校验。
- **前缀拼接只留一处**：路径组装集中在单一函数，调用方不重复拼。
- **端到端链路要测真实数据**：手工构造的 URL 验证不了 DB 里的坏数据；用页面实际输出的 src 回灌 curl 验证（本例修复后即如此验证）。
