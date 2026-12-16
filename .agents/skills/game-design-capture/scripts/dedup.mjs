#!/usr/bin/env node
/**
 * 截图字节级去重核对（game-design-capture skill）
 * 用法：node dedup.mjs <screens-img-dir>
 *
 * 能力边界：只做字节级精确匹配与"相同尺寸 + 相同大小"的疑似组提示。
 * 视觉相似判重由 Agent 在采集时决策，本脚本不替代。
 *
 * 输出：
 *  - EXACT DUPLICATES：内容完全相同的文件（保留首个，其余可删）
 *  - SUSPICIOUS PAIRS：同尺寸同大小的疑似组（需人工/Agent 复核）
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir || !statSync(dir).isDirectory()) {
  console.error('用法: node dedup.mjs <screens-img-dir>');
  process.exit(2);
}

const files = readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
const bySize = new Map();
for (const f of files) {
  const buf = readFileSync(join(dir, f));
  const key = `${buf.length}`;
  if (!bySize.has(key)) bySize.set(key, []);
  bySize.get(key).push({ name: f, buf });
}

// 字节级精确匹配（同 size 组内做首尾 4KB 抽样哈希，一致再全量比对）
const exactGroups = [];
for (const [, group] of bySize) {
  if (group.length < 2) continue;
  const seen = new Map();
  for (const item of group) {
    const { buf } = item;
    const probe = `${buf.subarray(0, 4096).toString('base64')}|${buf.subarray(-4096).toString('base64')}`;
    if (seen.has(probe)) {
      const first = seen.get(probe);
      const identical = first.buf.equals(buf);
      if (identical) {
        if (!exactGroups[exactGroups.length - 1] || exactGroups[exactGroups.length - 1][0] !== first.name) {
          exactGroups.push([first.name]);
        }
        exactGroups[exactGroups.length - 1].push(item.name);
      }
    } else {
      seen.set(probe, item);
    }
  }
}

if (exactGroups.length > 0) {
  console.log('EXACT DUPLICATES（内容完全相同，保留每组首个，其余可删）:');
  for (const g of exactGroups) console.log('  - ' + g.join(' == '));
} else {
  console.log('无字节级重复。');
}

// 疑似组提示（同尺寸同大小，供 Agent 复核）
const suspicious = [];
for (const [, group] of bySize) {
  if (group.length >= 2 && !exactGroups.some((g) => group.every((item) => g.includes(item.name)))) {
    suspicious.push(group.map((item) => item.name));
  }
}
if (suspicious.length > 0) {
  console.log('\nSUSPICIOUS（同尺寸同大小，需视觉复核是否重复截图）:');
  for (const g of suspicious) console.log('  - ' + g.join(' ~= '));
}

process.exit(0);
