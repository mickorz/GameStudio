// validator 回归测试：真实资料包基线 + 合成损坏包反例
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { validateGamePackage } from "../validator/index.ts";
import { discoverPackages } from "../repository/index.ts";

const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../../..");
const RESEARCH_ROOT = path.join(REPO_ROOT, "game-research");

// ---------- 真实资料包基线 ----------
// 注：plop-toys 曾为 FAIL 基线（14 问题），并行会话 commit f52b223 已补齐为合法包；
// 当前基线 3 包全 PASS，FAIL 路径由下方合成损坏 fixture 覆盖。

test("antpixelpuzzle 基线 PASS（4.1-B.1 迁移后 v0.3 字段齐全，零 warning）", () => {
  const r = validateGamePackage(path.join(RESEARCH_ROOT, "antpixelpuzzle"));
  assert.equal(r.ok, true, `应为 PASS，实际 errors: ${r.errors.join(" | ")}`);
  assert.deepEqual(r.stats, { screens: 4, flows: 3, elements: 29, explorationEntries: 4, actions: 16, patterns: 8 });
  assert.deepEqual(r.warnings, [], `迁移完成后不应有 warning: ${r.warnings.join(" | ")}`);
});

test("crispy-squishy-3d 基线 PASS", () => {
  const r = validateGamePackage(path.join(RESEARCH_ROOT, "crispy-squishy-3d"));
  assert.equal(r.ok, true, `应为 PASS，实际 errors: ${r.errors.join(" | ")}`);
  assert.deepEqual(r.stats, { screens: 2, flows: 3, elements: 10, explorationEntries: 10, actions: 8, patterns: 8 });
  assert.deepEqual(r.warnings, []);
});

test("plop-toys 基线 PASS（并行会话已补齐，commit f52b223）", () => {
  const r = validateGamePackage(path.join(RESEARCH_ROOT, "plop-toys"));
  assert.equal(r.ok, true, `应为 PASS，实际 errors: ${r.errors.join(" | ")}`);
  assert.deepEqual(r.stats, { screens: 6, flows: 4, elements: 23, explorationEntries: 11, actions: 17, patterns: 8 });
  assert.deepEqual(r.warnings, []);
});

// ---------- 合成 fixture：合法 v0.3 最小包 ----------

const PNG_4B = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** 构造最小合法资料包（v0.3 字段齐全，应为 ok=true 且无 warning）；在 parentDir/pkg-a 下建包并返回包目录 */
function buildGoodPackage(parentDir) {
  const dir = path.join(parentDir, "pkg-a");
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, "screens/img"), { recursive: true });
  fs.mkdirSync(path.join(dir, "flows"), { recursive: true });
  fs.mkdirSync(path.join(dir, "design"), { recursive: true });
  fs.mkdirSync(path.join(dir, "evidence"), { recursive: true });
  fs.writeFileSync(path.join(dir, "game.md"), "# 测试游戏\n- 类型：测试\n");
  fs.writeFileSync(path.join(dir, "screens/screens.md"), "# screens\n");
  fs.writeFileSync(path.join(dir, "flows/flows.md"), "# flows\n");
  fs.writeFileSync(path.join(dir, "design/design.md"), "# design\n");
  fs.writeFileSync(path.join(dir, "screens/img/SCR-001-home.png"), PNG_4B);
  fs.writeFileSync(path.join(dir, "screens/img/SCR-001-hover.png"), PNG_4B);
  fs.writeFileSync(
    path.join(dir, "manifest.json"),
    JSON.stringify({
      gameId: "pkg-a",
      tool: "ego-browser",
      interactionMode: "canvas",
      screens: ["SCR-001"],
      flows: ["FLOW-001"],
      unexplored: [],
      classification: { genre: ["casual"], gameplay: ["test"] },
      technology: { engine: "unknown", renderers: ["dom"], platform: ["web"] },
      interaction: { inputModes: ["pointer-click"] },
    })
  );
  fs.writeFileSync(
    path.join(dir, "screens/screens.json"),
    JSON.stringify([
      {
        id: "SCR-001",
        name: "主页",
        type: "home",
        screenshot: "img/SCR-001-home.png",
        overlayOf: null,
        flows: ["FLOW-001"],
        states: [
          { stateId: "STATE-001-01", state: "hover", sequence: 1, screenshot: "img/SCR-001-hover.png" },
        ],
        transitions: [
          { trigger: "click_self", target: "SCR-001", verified: true, evidence: ["ACT-001"] },
        ],
        colors: { primary: "#FF0000" },
        elements: [
          {
            id: "ELM-001",
            type: "button",
            family: "primary_action",
            layer: "dom_overlay",
            name: "开始",
            position: "bottom-center",
            bounds: { x: 0.4, y: 0.8, width: 0.2, height: 0.1 },
            source: "visual",
          },
        ],
      },
    ])
  );
  fs.writeFileSync(
    path.join(dir, "flows/flows.json"),
    JSON.stringify([
      { id: "FLOW-001", name: "入口", flowType: "game_entry", entry: "SCR-001", exits: ["SCR-001"], screens: ["SCR-001"], status: "verified" },
    ])
  );
  fs.writeFileSync(
    path.join(dir, "exploration.json"),
    JSON.stringify({ entryScreen: "SCR-001", entries: [], metrics: { explorationCoverage: 0, successRate: 0 } })
  );
  fs.writeFileSync(
    path.join(dir, "evidence/actions.jsonl"),
    JSON.stringify({ id: "ACT-001", action: "click_self", fromScreen: "SCR-001", resultScreen: "SCR-001", status: "success" }) + "\n"
  );
  fs.writeFileSync(
    path.join(dir, "design/patterns.json"),
    JSON.stringify([
      {
        id: "PAT-001",
        name: "测试模式",
        observation: "观察到某事实",
        interpretation: "设计解读",
        evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-001"], actions: ["ACT-001"] },
        observationConfidence: "high",
        tags: ["test"],
      },
    ])
  );
  return dir;
}

test("v0.3 合法最小包：ok=true 且零 warning", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-good-"));
  try {
    const dir = buildGoodPackage(root);
    const r = validateGamePackage(dir);
    assert.equal(r.ok, true, `errors: ${r.errors.join(" | ")}`);
    assert.deepEqual(r.warnings, [], `不应有迁移 warning: ${r.warnings.join(" | ")}`);
    assert.equal(r.stats.patterns, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("损坏包反例：契约违反进 errors，v0.3 字段缺失进 warnings", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-bad-"));
  try {
    const dir = buildGoodPackage(root);
    // 破坏 1：删除必需文件
    fs.rmSync(path.join(dir, "design/design.md"));
    // 破坏 2：flowType 非法值
    const flows = JSON.parse(fs.readFileSync(path.join(dir, "flows/flows.json"), "utf8"));
    flows[0].flowType = "some_free_text";
    fs.writeFileSync(path.join(dir, "flows/flows.json"), JSON.stringify(flows));
    // 破坏 3：element layer 非法值 + 另一个元素完全缺 family/layer（触发迁移 warning）
    const screens = JSON.parse(fs.readFileSync(path.join(dir, "screens/screens.json"), "utf8"));
    screens[0].elements[0].layer = "css";
    screens[0].elements.push({
      id: "ELM-002",
      type: "text",
      name: "缺分层元素",
      bounds: { x: 0, y: 0, width: 0.1, height: 0.1 },
      source: "visual",
    });
    // 破坏 4：同屏 Element id 重复（P0-2）
    screens[0].elements.push({ ...screens[0].elements[1], id: "ELM-002" });
    // 破坏 5：pattern 使用废弃 confidence 字段 + 裸 ELM id 证据（P0-2）
    const patterns = JSON.parse(fs.readFileSync(path.join(dir, "design/patterns.json"), "utf8"));
    patterns[0].confidence = "high";
    patterns[0].evidence.elements = ["ELM-001"];
    fs.writeFileSync(path.join(dir, "screens/screens.json"), JSON.stringify(screens));
    fs.writeFileSync(path.join(dir, "design/patterns.json"), JSON.stringify(patterns));

    const r = validateGamePackage(dir);
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => e.includes("缺少必需文件: design/design.md")));
    assert.ok(r.errors.some((e) => e.includes("flowType 缺失或非法")));
    assert.ok(r.errors.some((e) => e.includes("layer 非法")));
    assert.ok(r.errors.some((e) => e.includes("废弃字段 confidence")));
    assert.ok(r.errors.some((e) => e.includes("元素 id 重复")), "同屏元素 id 重复应报错");
    assert.ok(r.errors.some((e) => e.includes("格式应为 SCR-NNN/ELM-NNN")), "裸 ELM id 证据应报错");
    // v0.3 迁移收紧后：family/layer 缺失为硬失败
    assert.ok(r.errors.some((e) => e.includes("缺 family 或 layer 非法")), "缺 family/layer 应报错");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("E2：仅 Schema 可抓的违规也被正式注册路径拒绝（manifest 未知字段）", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-schema-"));
  try {
    const dir = buildGoodPackage(root);
    // 手写结构校验不检查未知字段；冻结 Schema additionalProperties:false 会拒
    const mPath = path.join(dir, "manifest.json");
    const m = JSON.parse(fs.readFileSync(mPath, "utf8"));
    m.customLegacyField = 123;
    fs.writeFileSync(mPath, JSON.stringify(m, null, 2));

    const r = validateGamePackage(dir);
    assert.equal(r.ok, false, "Schema 违规应硬失败");
    assert.ok(r.errors.some((e) => e.includes("[schema:manifest]")), `应含 schema 错误: ${r.errors.join(" | ")}`);

    // 正式注册路径（discoverPackages）同样拒绝
    const { packages, skipped } = discoverPackages(root);
    assert.deepEqual(packages, []);
    assert.equal(skipped.length, 1);
    assert.ok(skipped[0].reasons.some((x) => x.includes("[schema:manifest]")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("证据交叉校验反例：evidence 引用不存在的 ACT / fromScreen 不一致", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-ev-"));
  try {
    const dir = buildGoodPackage(root);
    const screens = JSON.parse(fs.readFileSync(path.join(dir, "screens/screens.json"), "utf8"));
    screens[0].transitions[0].evidence = ["ACT-404"];
    fs.writeFileSync(path.join(dir, "screens/screens.json"), JSON.stringify(screens));
    const r = validateGamePackage(dir);
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => e.includes("不存在于 actions.jsonl: ACT-404")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
