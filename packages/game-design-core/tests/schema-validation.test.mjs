// Schema 契约验证测试（P0-1 要求）：23 个 Schema 实际编译、$ref 解析、真实资料包数据校验
// - 8 个 core schema + 15 个 MCP 工具 schema 全部通过 ajv 编译（含跨文件 $ref）
// - 三个真实资料包的 manifest / screens / flows / exploration / actions 同时通过 Schema 校验
//   与 validator 交叉证据校验（validator 回归见 validator.test.mjs）
// $id 均为绝对 URI（https://gamestudio.dev/...），core 内 sibling 引用 ./xxx 按 base URI 正确解析
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CORE_SCHEMA_DIR = path.resolve(HERE, "../schemas");
const CORE_SCHEMA_BASE = "https://gamestudio.dev/game-design-core/schemas/";
const MCP_TOOLS_DIR = path.resolve(HERE, "../../game-design-mcp/schemas/tools");
const RESEARCH_ROOT = path.resolve(HERE, "../../../game-research");
const GAMES = ["antpixelpuzzle", "crispy-squishy-3d", "plop-toys"];

/** 跨包相对 $ref（../../../game-design-core/...）归一到绝对 $id，便于 ajv 解析 */
function normalizeRefs(obj, replacements) {
  if (Array.isArray(obj)) return obj.map((v) => normalizeRefs(v, replacements));
  if (obj && typeof obj === "object") {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "string") {
        let s = v;
        for (const [from, to] of replacements) s = s.split(from).join(to);
        out[k] = s;
      } else {
        out[k] = normalizeRefs(v, replacements);
      }
    }
    return out;
  }
  return obj;
}

function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/** 构建 ajv 实例：注册全部 core schema（$id 为绝对 URI，sibling 引用 ./xxx 直接解析） */
function buildAjv() {
  const ajv = new Ajv({ strict: false, allErrors: true });
  const coreSchemas = {};
  for (const f of fs.readdirSync(CORE_SCHEMA_DIR)) {
    if (!f.endsWith(".schema.json")) continue;
    const schema = loadJson(path.join(CORE_SCHEMA_DIR, f));
    coreSchemas[schema.$id] = schema;
  }
  for (const s of Object.values(coreSchemas)) ajv.addSchema(s);
  return { ajv, coreSchemas };
}

test("8 个 core schema 全部可编译（$ref 跨文件解析成功）", () => {
  const { ajv, coreSchemas } = buildAjv();
  assert.equal(Object.keys(coreSchemas).length, 8);
  for (const [id, schema] of Object.entries(coreSchemas)) {
    const validate = ajv.compile(schema);
    assert.ok(typeof validate === "function", `编译失败: ${id}`);
  }
});

test("15 个 MCP 工具 schema 全部可编译（跨包 $ref 解析到 core schema）", () => {
  const { ajv, coreSchemas } = buildAjv();
  const replacements = [["../../../game-design-core/schemas/", CORE_SCHEMA_BASE]];
  const toolFiles = fs.readdirSync(MCP_TOOLS_DIR).filter((f) => f.endsWith(".schema.json"));
  assert.equal(toolFiles.length, 15, "工具契约文件应为 15 个（F1）");
  for (const f of toolFiles) {
    const schema = normalizeRefs(loadJson(path.join(MCP_TOOLS_DIR, f)), replacements);
    const validate = ajv.compile(schema);
    assert.ok(typeof validate === "function", `编译失败: ${f}`);
  }
  // 确认跨包 $ref 确实解析到已注册的 core schema（抽查找回 definitions）
  assert.ok(coreSchemas[`${CORE_SCHEMA_BASE}common.schema.json`]);
});

/** 编译 core schema 的某个子定义（用于校验 JSONL 行、单 Screen 等） */
function compileSubschema(ajv, schemaFile, refPath) {
  return ajv.compile({
    $id: `sub:${schemaFile}${refPath}`,
    $ref: `${CORE_SCHEMA_BASE}${schemaFile}${refPath}`,
  });
}

for (const game of GAMES) {
  test(`[${game}] manifest.json 通过 manifest.schema 校验`, () => {
    const { ajv, coreSchemas } = buildAjv();
    const validate = ajv.compile(coreSchemas[`${CORE_SCHEMA_BASE}manifest.schema.json`]);
    const data = loadJson(path.join(RESEARCH_ROOT, game, "manifest.json"));
    const ok = validate(data);
    assert.ok(ok, `Schema 校验失败: ${JSON.stringify(validate.errors)}`);
  });

  test(`[${game}] screens.json 通过 screen.schema 校验（含 element/state/transition）`, () => {
    const { ajv } = buildAjv();
    const validate = compileSubschema(ajv, "screen.schema.json", "#/definitions/screen");
    const screens = loadJson(path.join(RESEARCH_ROOT, game, "screens", "screens.json"));
    assert.ok(Array.isArray(screens) && screens.length > 0);
    for (const s of screens) {
      const ok = validate(s);
      assert.ok(ok, `Screen ${s?.id} Schema 校验失败: ${JSON.stringify(validate.errors)}`);
    }
  });

  test(`[${game}] flows.json 通过 flow.schema 校验`, () => {
    const { ajv, coreSchemas } = buildAjv();
    const validate = ajv.compile(coreSchemas[`${CORE_SCHEMA_BASE}flow.schema.json`]);
    const flows = loadJson(path.join(RESEARCH_ROOT, game, "flows", "flows.json"));
    for (const f of flows) {
      const ok = validate(f);
      assert.ok(ok, `Flow ${f?.id} Schema 校验失败: ${JSON.stringify(validate.errors)}`);
    }
  });

  test(`[${game}] exploration.json 通过 exploration.schema 校验`, () => {
    const { ajv, coreSchemas } = buildAjv();
    const validate = ajv.compile(coreSchemas[`${CORE_SCHEMA_BASE}exploration.schema.json`]);
    const data = loadJson(path.join(RESEARCH_ROOT, game, "exploration.json"));
    const ok = validate(data);
    assert.ok(ok, `Schema 校验失败: ${JSON.stringify(validate.errors)}`);
  });

  test(`[${game}] actions.jsonl 每行通过 action.schema 校验`, () => {
    const { ajv } = buildAjv();
    const validate = compileSubschema(ajv, "action.schema.json", "");
    const lines = fs
      .readFileSync(path.join(RESEARCH_ROOT, game, "evidence", "actions.jsonl"), "utf8")
      .split("\n")
      .filter((l) => l.trim().length > 0);
    assert.ok(lines.length > 0);
    for (const [i, line] of lines.entries()) {
      const ok = validate(JSON.parse(line));
      assert.ok(ok, `actions 第 ${i + 1} 行 Schema 校验失败: ${JSON.stringify(validate.errors)}`);
    }
  });
}

test("pattern.schema 与 board.schema：真实包 24 条 patterns + 契约示例校验通过", () => {
  const { ajv, coreSchemas } = buildAjv();
  const patternValidate = ajv.compile(coreSchemas[`${CORE_SCHEMA_BASE}pattern.schema.json`]);

  // 4.1-B.1 迁移后：真实包 patterns.json 全量 Schema 校验
  for (const game of GAMES) {
    const patterns = loadJson(path.join(RESEARCH_ROOT, game, "design", "patterns.json"));
    assert.ok(Array.isArray(patterns) && patterns.length > 0);
    for (const p of patterns) {
      const ok = patternValidate(p);
      assert.ok(ok, `[${game}] Pattern ${p?.id} Schema 校验失败: ${JSON.stringify(patternValidate.errors)}`);
    }
  }

  // 契约示例（SPEC M4）
  // 契约示例（SPEC M4）
  const patternOk = patternValidate({
    id: "PAT-001",
    name: "颜色与功能三重绑定",
    observation: "盒子颜色=蚂蚁色=像素色，三重一致",
    interpretation: "颜色承担玩法识别功能，降低认知负担",
    evidence: { screens: ["SCR-002"], elements: ["SCR-002/ELM-019"] },
    observationConfidence: "high",
    tags: ["color-coding"],
  });
  assert.ok(patternOk, `Pattern 示例校验失败: ${JSON.stringify(patternValidate.errors)}`);

  const boardValidate = ajv.compile(coreSchemas[`${CORE_SCHEMA_BASE}board.schema.json`]);
  const boardOk = boardValidate({
    boardId: "coral-restoration/BOARD-001",
    projectId: "coral-restoration",
    topic: "3D Casual Game UI",
    createdAt: "2026-12-16",
    accessMethod: "mcp",
    selection: { strategy: "flow-first", targetGameTypes: ["casual", "simulation"] },
    references: [{ ref: "crispy-squishy-3d/SCR-002", role: "primary", reason: "包含实时交互与工具栏" }],
    limitations: ["目前只有一个相关 3D 样本"],
  });
  assert.ok(boardOk, `Board 示例校验失败: ${JSON.stringify(boardValidate.errors)}`);
});
