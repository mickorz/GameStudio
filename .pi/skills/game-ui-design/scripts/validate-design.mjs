#!/usr/bin/env node
/**
 * validate-design.mjs — UI Design Package 交付校验（game-ui-design Skill 自检）
 * 用法：node validate-design.mjs <project-dir>
 * 机检范围（人工部分——美术质量/原创性——不在机检范围）：
 *   D1 输入存在（GAME_BRIEF + research/games.md）
 *   D3 文档齐全（ART_DIRECTION~VALIDATION_REPORT）
 *   D3 一致性：SCREEN_LIST 每屏在 SCREEN_DESIGN 有对应小节、previews 覆盖
 *   D6 DESIGN_TOKENS 与 prototype 实际色值一致（抽取比对）
 *   D7 TRACEABILITY 无孤儿决策（decisionId 唯一 + target + ≥1 basis）
 *   D8 VALIDATION_REPORT 含截图引用与 finding/修正记录
 *   D9 输入只读：VALIDATION_REPORT 登记的 research 哈希与当前实况一致
 * 退出码：0=PASS，1=FAIL，2=用法错误
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "../../../..");

const projectDir = path.resolve(process.argv[2] ?? "");
if (!projectDir || !fs.existsSync(projectDir)) {
  console.error("用法: node validate-design.mjs <project-dir>");
  process.exit(2);
}
const read = (p) => fs.readFileSync(path.join(projectDir, p), "utf8");

let failed = 0;
let skipped = 0;
const check = (label, ok, detail = "") => {
  if (ok === "SKIP") { skipped++; console.log(`[SKIP] ${label}${detail ? `  ${detail}` : ""}`); return; }
  console.log(`${ok ? "[PASS]" : "[FAIL]"} ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
};

// D1 输入存在
check("D1 GAME_BRIEF.md 存在", fs.existsSync(path.join(projectDir, "GAME_BRIEF.md")));
const researchDir = path.join(projectDir, "research");
const researchOk = fs.existsSync(path.join(researchDir, "games.md"));
check("D1 Research Package 存在（research/games.md）", researchOk);

// D3 文档齐全
const DOCS = [
  "ART_DIRECTION.md", "UI_ARCHITECTURE.md", "SCREEN_LIST.md", "SCREEN_DESIGN.md",
  "COMPONENT_SPEC.md", "INTERACTION_SPEC.md", "DESIGN_TOKENS.json",
  "TRACEABILITY.json", "VALIDATION_REPORT.md",
];
for (const f of DOCS) check(`文档齐全 ${f}`, fs.existsSync(path.join(projectDir, f)));
const missingDoc = DOCS.some((f) => !fs.existsSync(path.join(projectDir, f)));

// SCREEN_LIST ↔ SCREEN_DESIGN ↔ previews
let screens = [];
if (!missingDoc) {
  const sl = read("SCREEN_LIST.md");
  // 行解析：| SCR-001 | 名称 | 状态 | 实现状态 |；「未实现」行显式 SKIP（契约允许未实现标记）
  for (const line of sl.split("\n")) {
    const m = line.match(/(SCR-\d{3})/);
    if (!m) continue;
    const notImpl = /未实现/.test(line);
    screens.push({ sid: m[1], notImpl });
  }
  const uniq = [...new Set(screens.map((s) => s.sid))];
  check("D3 SCREEN_LIST 含至少一个 Screen", uniq.length >= 1);
  const sd = read("SCREEN_DESIGN.md");
  const previews = fs.existsSync(path.join(projectDir, "previews"))
    ? fs.readdirSync(path.join(projectDir, "previews"))
    : [];
  for (const { sid, notImpl } of screens) {
    if (notImpl) {
      skipped++;
      console.log(`[SKIP] ${sid} 未实现（SCREEN_LIST 显式标记，不计入交付要求）`);
      continue;
    }
    check(`D3 SCREEN_DESIGN 含 ${sid}`, new RegExp(`SCR-${sid.slice(4)}|${sid}`).test(sd));
    check(`D4 ${sid} 有视觉预览`, previews.some((p) => p.includes(sid)));
  }
} else {
  skipped++; // SCREEN_LIST 缺失时文档齐全项已 FAIL
}

// D6 Tokens ↔ prototype
if (!missingDoc && fs.existsSync(path.join(projectDir, "prototype", "index.html"))) {
  let tokens;
  try {
    tokens = JSON.parse(read("DESIGN_TOKENS.json"));
    check("D6 DESIGN_TOKENS.json 合法 JSON", true);
  } catch (e) {
    check("D6 DESIGN_TOKENS.json 合法 JSON", false, e.message);
    tokens = null;
  }
  if (tokens) {
    const proto = read(path.join("prototype", "index.html"));
    const colors = tokens.colors ?? {};
    const entries = Object.entries(colors).filter(([, v]) => typeof v === "string");
    if (entries.length === 0) {
      check("D6 tokens.colors 至少一个色值", false);
    } else {
      let matched = 0;
      const miss = [];
      for (const [k, v] of entries) {
        // token 值（HEX 或 var 名）应在原型中出现；HEX 大小写不敏感
        const hit = proto.toLowerCase().includes(String(v).toLowerCase());
        if (hit) matched++; else miss.push(`${k}=${v}`);
      }
      check(`D6 tokens 色值在原型中实际使用（${matched}/${entries.length}）`,
        matched === entries.length, miss.join("; "));
    }
  }
} else if (!missingDoc) {
  check("D5 prototype/index.html 存在", false);
  skipped++;
}

// D7 TRACEABILITY
if (!missingDoc && fs.existsSync(path.join(projectDir, "TRACEABILITY.json"))) {
  let tr;
  try { tr = JSON.parse(read("TRACEABILITY.json")); check("TRACEABILITY.json 合法 JSON", true); }
  catch (e) { tr = null; check("TRACEABILITY.json 合法 JSON", false, e.message); }
  if (tr) {
    const decisions = tr.decisions ?? [];
    const ids = decisions.map((d) => d.decisionId);
    check("decisionId 唯一", new Set(ids).size === ids.length);
    let orphan = 0;
    for (const d of decisions) {
      if (!d.target || !Array.isArray(d.basis) || d.basis.length === 0) orphan++;
      else if (!d.basis.every((b) => b.type && b.ref)) orphan++;
    }
    check("无孤儿决策（每个决策有 target + ≥1 basis[type,ref]）", orphan === 0, `${orphan} 个孤儿`);
  }
} else if (!missingDoc) {
  skipped++;
}

// D8 验证报告
if (!missingDoc && fs.existsSync(path.join(projectDir, "VALIDATION_REPORT.md"))) {
  const vr = read("VALIDATION_REPORT.md");
  check("D8 报告含截图引用", /previews\/|\.png|截图/.test(vr));
  check("D8 报告含 finding 与修正记录", /finding|Finding|问题/i.test(vr) && /修正|修复|fix/i.test(vr));
}

// D9 输入只读：research 哈希登记与实况一致
function hashDir(dir) {
  if (!fs.existsSync(dir)) return "absent";
  const lines = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else lines.push(`${path.relative(dir, full)}:${createHash("sha256").update(fs.readFileSync(full)).digest("hex")}`);
    }
  };
  walk(dir);
  return createHash("sha256").update(lines.sort().join("\n")).digest("hex");
}
if (researchOk && !missingDoc) {
  const vr = read("VALIDATION_REPORT.md");
  const registered = (vr.match(/research-hash:\s*([0-9a-f]{64})/) ?? [])[1];
  const actual = hashDir(researchDir);
  if (!registered) check("D9 research 哈希已登记", false, "VALIDATION_REPORT 缺 research-hash: <sha256>");
  else check("D9 Research Package 未被修改（哈希一致）", registered === actual,
    registered === actual ? "" : "登记与实况不一致——Research Package 被改动");
} else {
  skipped++;
}

console.log(
  failed === 0
    ? `\n[validate-design] PASS（真实执行 ${46 - skipped - failed} 项，SKIP ${skipped} 项）— 可交开发 Agent`
    : `\n[validate-design] FAIL — ${failed} 项未过（SKIP ${skipped}）`
);
process.exit(failed === 0 ? 0 : 1);
