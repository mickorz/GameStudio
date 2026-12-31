#!/usr/bin/env node
/**
 * taxonomy.mjs — 游戏玩法分类工具（play-compass Skill）
 *
 * 用法：
 *   node scripts/taxonomy.mjs list                 列出 36 大类与 8 机制
 *   node scripts/taxonomy.mjs md                   输出 Markdown 版分类表（生成 references/taxonomy.md）
 *   node scripts/taxonomy.mjs search <关键词>      搜索大类/机制（如 "摆荡"）
 *   node scripts/taxonomy.mjs validate <file|dir>... 校验分类结果 JSON（单条/数组/目录）
 *   node scripts/taxonomy.mjs catalog <dir>        汇总目录（或含 classifications/ 的目录）
 *
 * 分类结果契约见 references/output-contract.md；数据源 scripts/taxonomy-data.mjs。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TAXONOMY, CATEGORY_BY_ID, CONFIDENCE, searchTaxonomy } from "./taxonomy-data.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cmd = process.argv[2] || "list";
const args = process.argv.slice(3);

function printList() {
  for (const [i, c] of TAXONOMY.entries()) {
    console.log(`${String(i + 1).padStart(2, " ")}. ${c.name} (${c.id})`);
    console.log(`    ${c.mechanics.join("、")}`);
  }
}
function printMd() {
  const lines = ["# 游戏玩法分类表（36 大类 × 8 机制）", "", "> 由 `scripts/taxonomy.mjs md` 生成；数据源 `scripts/taxonomy-data.mjs`。", ""];
  for (const [i, c] of TAXONOMY.entries()) {
    lines.push(`## ${i + 1}. ${c.name}（\`${c.id}\`）`, "", c.mechanics.join("、"), "");
  }
  console.log(lines.join("\n"));
}

function validateOne(obj, where) {
  const errs = [];
  const need = (cond, msg) => { if (!cond) errs.push(msg); };
  need(obj && typeof obj === "object", `${where}: 不是对象`);
  if (!obj || typeof obj !== "object") return errs;
  need(typeof obj.gameId === "string" && /^[A-Za-z0-9\u4e00-\u9fff][A-Za-z0-9\u4e00-\u9fff_-]*$/.test(obj.gameId), `${where}: gameId 非法（字母/数字/中文/下划线/连字符，不含空格）`);
  need(typeof obj.title === "string" && obj.title.length > 0, `${where}: 缺 title`);
  const p = obj.primary;
  need(p && typeof p === "object", `${where}: 缺 primary`);
  if (p && typeof p === "object") {
    need(CATEGORY_BY_ID.has(p.categoryId), `${where}: primary.categoryId 不在 36 类中: ${p.categoryId}`);
    need(CONFIDENCE.includes(p.confidence), `${where}: primary.confidence 应为 ${CONFIDENCE.join("/")}: ${p.confidence}`);
    need(typeof p.evidence === "string" && p.evidence.length > 0, `${where}: primary 缺 evidence`);
  }
  if (obj.secondary !== undefined) {
    need(Array.isArray(obj.secondary), `${where}: secondary 应为数组`);
    for (const [i, s] of (obj.secondary || []).entries()) {
      need(s && CATEGORY_BY_ID.has(s.categoryId), `${where}: secondary[${i}].categoryId 非法: ${s?.categoryId}`);
      need(s && s.categoryId !== p?.categoryId, `${where}: secondary[${i}] 与 primary 重复`);
      need(s && typeof s.reason === "string" && s.reason.length > 0, `${where}: secondary[${i}] 缺 reason`);
    }
  }
  need(Array.isArray(obj.mechanics) && obj.mechanics.length > 0, `${where}: mechanics 必填（至少一条，给主类机制切片）`);
  if (obj.mechanics !== undefined) {
    need(Array.isArray(obj.mechanics), `${where}: mechanics 应为数组`);
    need(Array.isArray(obj.mechanics) && obj.mechanics.some((m) => m?.categoryId === p?.categoryId), `${where}: mechanics 至少需要一条属于 primary（${p?.categoryId}）的机制`);
    for (const [i, m] of (obj.mechanics || []).entries()) {
      const cat = CATEGORY_BY_ID.get(m?.categoryId);
      need(!!cat, `${where}: mechanics[${i}].categoryId 非法: ${m?.categoryId}`);
      need(Array.isArray(m?.mechanics) && m.mechanics.length > 0, `${where}: mechanics[${i}].mechanics 不能为空`);
      if (cat && Array.isArray(m?.mechanics)) {
        for (const mech of m.mechanics) {
          need(cat.mechanics.includes(mech), `${where}: mechanics[${i}] 不属于 ${cat.name}: ${mech}`);
        }
      }
      need(typeof m?.evidence === "string" && m.evidence.length > 0, `${where}: mechanics[${i}] 缺 evidence`);
    }
  }
  if (obj.themes !== undefined) need(Array.isArray(obj.themes) && obj.themes.every((x) => typeof x === "string"), `${where}: themes 应为字符串数组`);
  if (obj.classifier !== undefined) {
    need(typeof obj.classifier === "object", `${where}: classifier 应为对象`);
    if (obj.classifier && typeof obj.classifier === "object") {
      need(typeof obj.classifier.reviewed === "boolean", `${where}: classifier.reviewed 应为布尔（是否人工复核）`);
    }
  }
  return errs;
}

function collectFiles(inputs) {
  const out = [];
  for (const f of inputs) {
    const p = path.resolve(f);
    if (!fs.existsSync(p)) { out.push(p); continue; }
    if (fs.statSync(p).isDirectory()) {
      const sub = path.join(p, "classifications");
      const dir = fs.existsSync(sub) && fs.statSync(sub).isDirectory() ? sub : p;
      for (const x of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) out.push(path.join(dir, x));
    } else out.push(p);
  }
  return out;
}

function validateFiles(files) {
  let total = 0, failed = 0;
  for (const f of collectFiles(files)) {
    const p = path.resolve(f);
    if (!fs.existsSync(p)) { console.log(`[FAIL] 文件不存在: ${f}`); failed++; continue; }
    let data;
    try { data = JSON.parse(fs.readFileSync(p, "utf8")); }
    catch (e) { console.log(`[FAIL] ${f}: JSON 解析失败 ${e.message}`); failed++; continue; }
    const list = Array.isArray(data) ? data : [data];
    for (const [i, item] of list.entries()) {
      total++;
      const errs = validateOne(item, `${path.basename(f)}[${i}]`);
      if (errs.length) {
        failed++;
        console.log(`[FAIL] ${path.basename(f)}[${i}] ${item?.gameId ?? ""}`);
        for (const e of errs) console.log(`   - ${e}`);
      } else {
        console.log(`[PASS] ${path.basename(f)}[${i}] ${item.gameId} → ${CATEGORY_BY_ID.get(item.primary.categoryId)?.name}`);
      }
    }
  }
  console.log(`\n共 ${total} 条，通过 ${total - failed}，失败 ${failed}`);
  process.exit(failed === 0 ? 0 : 1);
}

function catalog(dir) {
  let d = path.resolve(dir);
  if (!fs.existsSync(d)) { console.error(`目录不存在: ${d}`); process.exit(2); }
  const sub = path.join(d, "classifications");
  if (fs.existsSync(sub) && fs.statSync(sub).isDirectory()) d = sub;
  const entries = [];
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith(".json")).sort()) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(d, f), "utf8"));
      for (const item of Array.isArray(data) ? data : [data]) {
        if (item && item.gameId && item.primary) entries.push(item);
      }
    } catch { /* 忽略非分类 JSON */ }
  }
  const stats = new Map();
  for (const e of entries) {
    const c = CATEGORY_BY_ID.get(e.primary.categoryId);
    const key = c ? c.name : e.primary.categoryId;
    stats.set(key, (stats.get(key) || 0) + 1);
  }
  console.log(`# 分类汇总（${entries.length} 条）\n`);
  console.log("| 大类 | 数量 |");
  console.log("| --- | --- |");
  for (const [k, v] of [...stats.entries()].sort((a, b) => b[1] - a[1])) console.log(`| ${k} | ${v} |`);
  console.log("\n## 清单\n");
  console.log("| gameId | 名称 | 主类 | 置信度 | 复核 |");
  console.log("| --- | --- | --- | --- | --- |");
  for (const e of entries.sort((a, b) => a.gameId.localeCompare(b.gameId))) {
    console.log(`| ${e.gameId} | ${e.title} | ${CATEGORY_BY_ID.get(e.primary.categoryId)?.name ?? e.primary.categoryId} | ${e.primary.confidence} | ${e.classifier?.reviewed ? "是" : "否"} |`);
  }
}

switch (cmd) {
  case "list": printList(); break;
  case "md": printMd(); break;
  case "search": {
    const hits = searchTaxonomy(args.join(" "));
    if (!hits.length) { console.log("未找到匹配（按大类名/ID/机制名搜索）"); process.exit(1); }
    for (const h of hits) console.log(`${h.category.name} (${h.category.id}) ← ${h.matched.join("、")}`);
    break;
  }
  case "validate": {
    if (!args.length) { console.error("用法: node scripts/taxonomy.mjs validate <file.json>..."); process.exit(2); }
    validateFiles(args);
    break;
  }
  case "catalog": {
    if (!args[0]) { console.error("用法: node scripts/taxonomy.mjs catalog <dir>"); process.exit(2); }
    catalog(args[0]);
    break;
  }
  default:
    console.error(`未知命令: ${cmd}（list|md|search|validate|catalog）`);
    process.exit(2);
}
