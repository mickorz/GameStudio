#!/usr/bin/env node
/**
 * 资料包结构校验（game-design-capture skill）
 * 用法：node validate.mjs <game-research-dir>
 * 全部通过输出 PASS，否则逐条列出问题并以非零码退出。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('用法: node validate.mjs <game-research-dir>');
  process.exit(2);
}
if (!existsSync(dir) || !statSync(dir).isDirectory()) {
  console.error(`[FAIL] 目录不存在: ${dir}`);
  process.exit(2);
}

const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };

// 1. 必需文件
const required = [
  'game.md',
  'manifest.json',
  'screens/screens.md',
  'screens/screens.json',
  'flows/flows.md',
  'design/design.md',
  'evidence/actions.jsonl'
];
for (const rel of required) {
  check(existsSync(join(dir, rel)), `缺少必需文件: ${rel}`);
}
check(existsSync(join(dir, 'screens', 'img')), '缺少截图目录: screens/img/');

// 2. screens.json 结构
let screens = [];
const jsonPath = join(dir, 'screens', 'screens.json');
if (existsSync(jsonPath)) {
  try {
    screens = JSON.parse(readFileSync(jsonPath, 'utf8'));
    check(Array.isArray(screens), 'screens.json 顶层必须是数组');
  } catch (e) {
    problems.push(`screens.json 解析失败: ${e.message}`);
  }
}
const ids = new Set();
for (const s of screens) {
  check(typeof s.id === 'string' && /^SCR-\d{3}$/.test(s.id), `Screen id 非法: ${JSON.stringify(s.id)}`);
  check(!ids.has(s.id), `Screen id 重复: ${s.id}`);
  ids.add(s.id);
  check(typeof s.name === 'string' && s.name.length > 0, `Screen ${s.id} 缺 name`);
  check(typeof s.type === 'string' && s.type.length > 0, `Screen ${s.id} 缺 type`);
  check(typeof s.screenshot === 'string' && s.screenshot.length > 0, `Screen ${s.id} 缺 screenshot`);
  // 3. 截图文件存在
  if (typeof s.screenshot === 'string' && s.screenshot.length > 0) {
    check(existsSync(join(dir, 'screens', s.screenshot)), `Screen ${s.id} 截图不存在: ${s.screenshot}`);
  }
  // 4. transitions target 合法
  if (Array.isArray(s.transitions)) {
    for (const tr of s.transitions) {
      check(typeof tr.trigger === 'string' && tr.trigger.length > 0, `Screen ${s.id} 的 transition 缺 trigger`);
      const okTarget = tr.target === 'UNKNOWN' || ids.has(tr.target);
      check(okTarget, `Screen ${s.id} 的 transition target 不存在: ${tr.target}`);
    }
  }
  // 5. colors 是 HEX
  if (s.colors && typeof s.colors === 'object') {
    for (const [k, v] of Object.entries(s.colors)) {
      check(/^#[0-9a-fA-F]{6}$/.test(v), `Screen ${s.id} colors.${k} 不是 6 位 HEX: ${v}`);
    }
  }
}

// 6. manifest 一致性
const manifestPath = join(dir, 'manifest.json');
if (existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    for (const id of manifest.screens ?? []) {
      check(ids.has(id), `manifest 引用了不存在的 Screen: ${id}`);
    }
    for (const s of screens) {
      check((manifest.screens ?? []).includes(s.id), `Screen ${s.id} 未登记到 manifest.screens`);
    }
    check(Array.isArray(manifest.unexplored), 'manifest 缺 unexplored 数组');
  } catch (e) {
    problems.push(`manifest.json 解析失败: ${e.message}`);
  }
}

// 输出
if (problems.length === 0) {
  console.log(`PASS — ${screens.length} 个 Screen 全部通过校验`);
  process.exit(0);
}
console.error(`FAIL — ${problems.length} 个问题:`);
for (const p of problems) console.error(`  - ${p}`);
process.exit(1);
