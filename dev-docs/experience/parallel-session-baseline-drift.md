# 并行会话导致回归基线漂移

## 问题现象

Batch 4.1-A 执行会话开始时，对 game-research 三包跑 capture validate.mjs 建立基线：
antpixelpuzzle PASS、crispy-squishy-3d PASS、plop-toys FAIL（14 个问题：缺 flows/design、
metrics 不一致、7 张孤立截图、SCR-001 未登记 manifest）。据此把「plop-toys FAIL + 14 errors」
写死进 core 包的回归测试。数十分钟后跑测试，plop-toys 基线用例失败——
validateGamePackage 返回 ok=true 且 0 errors，discoverPackages 也把它注册成了合法包。

## 排查过程

1. 先怀疑新迁移的 validator 丢了检查逻辑：用会话内早前建好的「损坏包 fixture」验证，
   缺文件/非法枚举/证据断链全部正常进 errors——validator 本身没问题。
2. 直接对 plop-toys 重跑原始 validate.mjs：PASS（6 屏 4 流程 17 证据）。
3. `git log --all -- game-research/plop-toys`：发现本会话进行中落库的两个新 commit
   （f52b223 完整采集入库 + 391bec2 进度记录），plop-toys 已被并行会话补齐。

## 根因

本仓库存在多会话并行开发（评审结论本身也提到 GameLamma 并行推进）。会话开始时
建立的「事实基线」是快照，不是恒定量；把快照硬编码进测试断言后，并行修改会让断言
从「验证逻辑正确性」变成「验证历史快照」，必然漂移失效。

## 解决方案

1. 真实数据包的测试断言改为**当前实况**（三包全 PASS + 各包 stats），并在测试文件
   注释中标注基线变更来源（commit f52b223）。
2. FAIL 路径的回归覆盖改由**自建的合成 fixture**承担（tmp 目录构造损坏包），
   不依赖仓库内真实数据是否被并行修改。
3. repository 的 skip 路径同样用 tmp fixture 测试（空壳包 → skipped + 原因清单）。

## 预防与注意事项

- 多会话并行仓库中，任何「基线断言」写测试前先重跑一次获取实况，不要复用会话早前的输出。
- 依赖仓库真实数据做断言时，断言「结构性不变量」（如三包 PASS、stats 与 manifest 一致），
  而非「历史状态」（如某包 FAIL 且错误数 = 14）。
- 反例覆盖一律走自造 fixture；真实数据只测 happy path 的稳定性。
- 同理适用于评审/设计文档中的数字（如「两个 Golden Sample」）——执行时以仓库实况为准
  并在文档中记录差异（本批次即出现「两包 → 三包」）。
