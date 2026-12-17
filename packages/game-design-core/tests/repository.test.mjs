// repository 测试：真实包发现基线（PASS 注册 / FAIL 跳过并带原因）、实体定位、fingerprint、分页
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  discoverPackages,
  loadGame,
  getScreen,
  getFlow,
  getPattern,
  getElement,
  evidenceStatus,
  gameEvidenceStatus,
  gameSummary,
  paginate,
  computeFingerprint,
} from "../repository/index.ts";
import { validateGamePackage } from "../validator/index.ts";

const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../../..");
const RESEARCH_ROOT = path.join(REPO_ROOT, "game-research");

test("真实资料包发现：3 包全 PASS 注册（plop-toys 已补齐）", () => {
  const { packages, skipped } = discoverPackages(RESEARCH_ROOT);
  const ids = packages.map((p) => p.gameId).sort();
  assert.deepEqual(ids, ["antpixelpuzzle", "crispy-squishy-3d", "plop-toys"]);
  assert.deepEqual(skipped, []);
});

test("无效资料包跳过并携带原因清单（M8：不阻塞其他包）", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-disc-"));
  try {
    // 空壳包：只有 manifest.json，缺全部必需文件
    fs.mkdirSync(path.join(root, "broken-pkg"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "broken-pkg/manifest.json"),
      JSON.stringify({ gameId: "broken-pkg" })
    );
    // 非 manifest 目录不应被扫描
    fs.mkdirSync(path.join(root, "not-a-pkg"), { recursive: true });
    const { packages, skipped } = discoverPackages(root);
    assert.deepEqual(packages, []);
    assert.equal(skipped.length, 1);
    assert.equal(skipped[0].gameId, "broken-pkg");
    assert.ok(skipped[0].reasons.some((r) => r.includes("缺少必需文件")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("loadGame 加载 antpixelpuzzle 全量数据", () => {
  const game = loadGame(RESEARCH_ROOT, "antpixelpuzzle");
  assert.equal(game.screens.length, 4);
  assert.equal(game.flows.length, 3);
  assert.equal(game.manifest.gameId, "antpixelpuzzle");
  assert.ok(game.gameMd.includes("蚂蚁搬画"));
  // 实体定位
  assert.equal(getScreen(game, "SCR-001").name, "Home / Level Select");
  assert.equal(getFlow(game, "FLOW-001").id, "FLOW-001");
  assert.throws(() => getScreen(game, "SCR-999"), /可用: SCR-001, SCR-002, SCR-003, SCR-004/);
  assert.throws(() => loadGame(RESEARCH_ROOT, "no-such-game"), /不存在或资料包无效/);
});

test("getElement 在指定 Screen 内查找元素（P0-2：跨屏重复 id 必须作用域化）", () => {
  const game = loadGame(RESEARCH_ROOT, "antpixelpuzzle");
  const { screen, element } = getElement(game, "SCR-001", "ELM-001");
  assert.equal(screen.id, "SCR-001");
  assert.equal(element.id, "ELM-001");
  assert.throws(() => getElement(game, "SCR-999", "ELM-001"), /screen 'SCR-999' 不存在/);
  assert.throws(() => getElement(game, "SCR-001", "ELM-999"), /不存在于 antpixelpuzzle\/SCR-001/);
});

test("plop-toys 跨屏重复 Element id 数据实况：getElement 作用域定位不歧义", () => {
  const game = loadGame(RESEARCH_ROOT, "plop-toys");
  // ELM-001 在多个 Screen 出现——按 screenId 定位应各自命中
  const a = getElement(game, "SCR-002", "ELM-001");
  const b = getElement(game, "SCR-003", "ELM-001");
  assert.equal(a.screen.id, "SCR-002");
  assert.equal(b.screen.id, "SCR-003");
});

test("patterns 迁移后 getPattern 可定位并带完整字段", () => {
  const game = loadGame(RESEARCH_ROOT, "antpixelpuzzle");
  const p = getPattern(game, "PAT-003");
  assert.equal(p.name, "颜色即功能");
  assert.equal(p.observationConfidence, "high");
  // P0-2：元素证据为 screen 作用域局部引用
  assert.ok((p.evidence.elements ?? []).every((x) => /^SCR-\d{3}\/ELM-\d{3}$/.test(x)));
});

test("evidenceStatus 聚合规则（不模糊合并底层字段）", () => {
  assert.equal(evidenceStatus(["verified", "verified"]), "verified");
  assert.equal(evidenceStatus(["verified", "unverified"]), "partially_verified");
  assert.equal(evidenceStatus(["unverified", "partially_verified"]), "partially_verified");
  assert.equal(evidenceStatus(["unverified"]), "unverified");
  assert.equal(evidenceStatus([]), "unverified");
  assert.equal(evidenceStatus([true, true]), "verified");
});

test("gameEvidenceStatus：flows + verified transitions 聚合", () => {
  const game = loadGame(RESEARCH_ROOT, "antpixelpuzzle");
  assert.equal(gameEvidenceStatus(game), "verified");
});

test("gameSummary：M1 多维元数据 + deprecated 别名回退", () => {
  assert.deepEqual(
    gameSummary({
      gameId: "x",
      classification: { genre: ["casual"], gameplay: ["g1"] },
      technology: { engine: "three.js", renderers: ["webgl"], platform: ["web"] },
      interaction: { inputModes: ["pointer-drag"] },
      interactionMode: "hybrid",
    }),
    {
      gameId: "x",
      genre: ["casual"],
      gameplay: ["g1"],
      engine: "three.js",
      renderers: ["webgl"],
      inputModes: ["pointer-drag"],
      interactionModeDeprecated: "hybrid",
    }
  );
  // 仅旧字段时 inputModes 为空数组，别名保留透出
  const legacy = gameSummary({ gameId: "y", interactionMode: "dom" });
  assert.deepEqual(legacy.inputModes, []);
  assert.equal(legacy.interactionModeDeprecated, "dom");
});

test("paginate 分页与上限钳制", () => {
  const items = Array.from({ length: 12 }, (_, i) => i);
  assert.deepEqual(paginate(items, { limit: 5, offset: 5 }), { items: [5, 6, 7, 8, 9], total: 12, limit: 5, offset: 5 });
  // limit 上限 50
  assert.equal(paginate(items, { limit: 100 }).limit, 50);
  assert.equal(paginate(items).items.length, 10);
});

test("loadGame 对损坏包拒绝读取（P0-3：统一合法包入口）", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-load-"));
  try {
    fs.mkdirSync(path.join(root, "broken-pkg"), { recursive: true });
    fs.writeFileSync(path.join(root, "broken-pkg/manifest.json"), JSON.stringify({ gameId: "broken-pkg" }));
    assert.throws(() => loadGame(root, "broken-pkg"), /校验失败，不能读取/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("gameId 与目录名不一致时报错（P0-3）", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-mism-"));
  try {
    fs.mkdirSync(path.join(root, "dir-name"), { recursive: true });
    fs.writeFileSync(path.join(root, "dir-name/manifest.json"), JSON.stringify({ gameId: "other-name" }));
    const r = validateGamePackage(path.join(root, "dir-name"));
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => e.includes("与目录名") && e.includes("不一致")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("computeFingerprint：内容稳定、修改可检出、与路径分隔符无关", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-fp-"));
  try {
    fs.mkdirSync(path.join(dir, "sub"), { recursive: true });
    fs.writeFileSync(path.join(dir, "a.json"), '{"x":1}');
    fs.writeFileSync(path.join(dir, "sub/b.md"), "# b");
    const fp1 = computeFingerprint(dir);
    assert.equal(computeFingerprint(dir), fp1, "同内容两次计算应一致");

    fs.writeFileSync(path.join(dir, "a.json"), '{"x":2}');
    assert.notEqual(computeFingerprint(dir), fp1, "内容修改应改变指纹");

    fs.writeFileSync(path.join(dir, "sub/c.jsonl"), "{}\n");
    assert.notEqual(computeFingerprint(dir), fp1, "新增文件应改变指纹");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
