#!/usr/bin/env node
/**
 * 资料包结构校验 CLI（薄封装，P1-2 单一事实源）
 * 校验逻辑统一在 @gamestudio/game-design-core 的 validateGamePackage()，
 * 本文件只保留 CLI 接口（用法 / PASS/FAIL 输出格式 / 退出码），不再维护独立校验逻辑。
 * 用法：node validate.mjs <资料包目录>
 * 全部通过输出 PASS（退出码 0），否则逐条列出问题（退出码 1），用法错误退出码 2。
 */
import { existsSync, statSync } from 'node:fs';
import { validateGamePackage } from '../../../../packages/game-design-core/index.ts';

const dir = process.argv[2];
if (!dir) {
  console.error('用法: node validate.mjs <资料包目录>');
  process.exit(2);
}
if (!existsSync(dir) || !statSync(dir).isDirectory()) {
  console.error(`[FAIL] 目录不存在: ${dir}`);
  process.exit(2);
}

const result = validateGamePackage(dir);

// 迁移待办（v0.3 新字段缺失等）以 warning 透出，不阻塞 PASS 判定
for (const w of result.warnings) {
  console.warn(`  [迁移待办] ${w}`);
}

if (result.ok) {
  console.log(
    `PASS — ${result.stats.screens} 个 Screen、${result.stats.flows} 个 Flow、` +
    `${result.stats.explorationEntries} 个探索入口、${result.stats.actions} 条操作证据、` +
    `${result.stats.patterns} 条 Pattern 全部通过交叉校验`
  );
  process.exit(0);
}
console.error(`FAIL — ${result.errors.length} 个问题:`);
for (const p of result.errors) console.error(`  - ${p}`);
process.exit(1);
