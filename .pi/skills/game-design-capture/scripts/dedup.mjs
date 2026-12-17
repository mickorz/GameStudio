#!/usr/bin/env node
/**
 * 截图去重核对（game-design-capture skill）
 * 用法：node dedup.mjs <screens-img-dir>
 *
 * 使用 Node 内置 crypto SHA-256 对全部文件计算完整哈希，字节级去重可靠无漏报。
 * 额外从 PNG IHDR 头读取真实像素尺寸（宽高），同尺寸组合给出疑似组提示。
 *
 * 能力边界：本脚本只做字节级判重与尺寸提示；视觉相似判重（如"分数变了但
 * 界面相同"）由 Agent 在采集时依据 exploration-rules.md 的判重规则决策。
 *
 * 输出：
 *  - EXACT DUPLICATES：SHA-256 相同的文件组（保留首个，其余可删）
 *  - SUSPICIOUS：同像素尺寸且同文件大小的疑似组（需 Agent 视觉复核）
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir || !statSync(dir).isDirectory()) {
  console.error('用法: node dedup.mjs <screens-img-dir>');
  process.exit(2);
}

const files = readdirSync(dir).filter((f) => f.endsWith('.png')).sort();

/** 读取 PNG IHDR 的像素宽高（IHDR 固定在文件头：宽度偏移 16，高度偏移 20，各 4 字节大端） */
function pngSize(buf) {
  if (buf.length < 24 || buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

const items = [];
for (const f of files) {
  const buf = readFileSync(join(dir, f));
  const size = pngSize(buf);
  items.push({ name: f, buf, hash: sha256(buf), bytes: buf.length, png: size });
}

// SHA-256 分组：完全相同的文件
const byHash = new Map();
for (const item of items) {
  if (!byHash.has(item.hash)) byHash.set(item.hash, []);
  byHash.get(item.hash).push(item);
}
const dupGroups = [...byHash.values()].filter((g) => g.length > 1);

if (dupGroups.length > 0) {
  console.log('EXACT DUPLICATES（SHA-256 相同，保留每组首个，其余可删）:');
  for (const g of dupGroups) console.log('  - ' + g.map((i) => i.name).join(' == '));
} else {
  console.log('无字节级重复。');
}

// 疑似组提示：同像素尺寸 + 同文件大小，且不属于已确认的重复组
const suspicious = [];
const dupNames = new Set(dupGroups.flat().map((i) => i.name));
const byMeta = new Map();
for (const item of items) {
  if (!item.png) continue;
  const key = `${item.png.width}x${item.png.height}|${item.bytes}`;
  if (!byMeta.has(key)) byMeta.set(key, []);
  byMeta.get(key).push(item);
}
for (const [, group] of byMeta) {
  if (group.length < 2) continue;
  if (group.every((i) => dupNames.has(i.name))) continue;
  suspicious.push(group.map((i) => `${i.name}(${i.png.width}x${i.png.height})`).join(' ~= '));
}
if (suspicious.length > 0) {
  console.log('\nSUSPICIOUS（同像素尺寸且同文件大小，需 Agent 视觉复核）:');
  for (const g of suspicious) console.log('  - ' + g);
}

process.exit(0);
