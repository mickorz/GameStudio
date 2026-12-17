// 资料包结构校验（迁移自 game-design-capture/scripts/validate.mjs，单一事实源 M8）
// GameLamma ingest 与 MCP 资料包注册共用 validateGamePackage()，不再各自维护判定逻辑。
//
// 返回结构：
//   ok      = errors.length === 0（硬失败判定，PASS 才可注册）
//   errors  契约违反（缺失文件 / 引用断裂 / 证据交叉校验不一致 / 路径越界 ...）
//   warnings 迁移待办（v0.3 新字段缺失：classification/flowType/family/layer/patterns.json，
//            Batch 4.1-B 完成迁移后应清零，届时收紧为 errors）
//
// 两遍扫描：先收集全部 Screen/Flow ID，再检查所有引用关系；
// 证据交叉校验：verified transition 的 evidence 必须存在于 actions.jsonl，
// 且 fromScreen/resultScreen 与 transition 所属 Screen/target 一致。

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import { FLOW_TYPES, ELEMENT_LAYERS, RENDERERS, CAPTURE_MODES } from "../taxonomy/index.ts";
import { resolveContainedPath } from "../media/index.ts";

/** 资料包根内必需文件（v0.3 全量：patterns.json 已随 4.1-B.1 迁移收紧为必需） */
const REQUIRED_FILES = [
  "game.md",
  "manifest.json",
  "exploration.json",
  "screens/screens.md",
  "screens/screens.json",
  "flows/flows.md",
  "flows/flows.json",
  "design/design.md",
  "design/patterns.json",
  "evidence/actions.jsonl",
];

const PNG_MAGIC = "89504e47";

// ---------- E2：JSON Schema 硬校验（正式注册路径） ----------
// 手写结构/交叉校验之外，资料包数据还须通过冻结 JSON Schema（schemas/）。
// schema 契约只读不变，ajv 实例进程级缓存一次编译；资料包数据仍每次实时读盘。

interface SchemaCheck {
  name: string;
  validate: (data: unknown) => boolean;
  errorText: () => string;
}

let schemaChecks: SchemaCheck[] | null = null;

function getSchemaChecks(): SchemaCheck[] {
  if (schemaChecks) return schemaChecks;
  const schemasDir = join(dirname(fileURLToPath(import.meta.url)), "../schemas");
  const ajv = new Ajv({ strict: false, allErrors: true });
  const byId: Record<string, object> = {};
  for (const f of readdirSync(schemasDir).filter((x) => x.endsWith(".schema.json"))) {
    const schema = JSON.parse(readFileSync(join(schemasDir, f), "utf8"));
    byId[schema.$id] = schema;
  }
  for (const s of Object.values(byId)) ajv.addSchema(s);
  const base = "https://gamestudio.dev/game-design-core/schemas/";
  const plan: [string, string][] = [
    ["manifest.schema.json", ""],
    ["screen.schema.json", "#/definitions/screen"],
    ["flow.schema.json", ""],
    ["exploration.schema.json", ""],
    ["pattern.schema.json", ""],
    ["action.schema.json", ""],
  ];
  schemaChecks = plan.map(([file, refPath], i) => {
    const validate = ajv.compile({ $id: `core-schema-check-${i}`, $ref: `${base}${file}${refPath}` });
    return {
      name: file.replace(".schema.json", ""),
      validate: (d: unknown) => validate(d),
      errorText: () =>
        (validate.errors ?? [])
          .slice(0, 5)
          .map((e) => `${e.instancePath || "/"} ${e.message ?? ""}`)
          .join("; "),
    };
  });
  return schemaChecks;
}

/** 对已解析的包数据执行 Schema 校验；返回错误清单（空数组 = 通过）。文件缺失时跳过（缺失本身由结构校验报错） */
function runSchemaValidation(data: {
  manifest?: unknown;
  screens?: unknown[];
  flows?: unknown[];
  exploration?: unknown;
  patterns?: unknown[];
  actions?: unknown[] | null;
}): string[] {
  const errs: string[] = [];
  const rowsFor: Record<string, unknown[]> = {
    manifest: data.manifest !== undefined ? [data.manifest] : [],
    screen: data.screens ?? [],
    flow: data.flows ?? [],
    exploration: data.exploration !== undefined ? [data.exploration] : [],
    pattern: data.patterns ?? [],
    action: data.actions ?? [],
  };
  for (const check of getSchemaChecks()) {
    const rows = rowsFor[check.name] ?? [];
    for (const [i, row] of rows.entries()) {
      if (row === undefined || row === null) continue;
      if (!check.validate(row)) {
        errs.push(`[schema:${check.name}] 第 ${i + 1} 项未通过: ${check.errorText()}`);
      }
    }
  }
  return errs;
}

export function validateGamePackage(pkgDir: string) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const stats = { screens: 0, flows: 0, elements: 0, explorationEntries: 0, actions: 0, patterns: 0 };
  // 已解析对象收集器（供 E2 Schema 硬校验复用，避免重复读盘）
  const parsedData: { manifest?: unknown; screens?: unknown[]; flows?: unknown[]; exploration?: unknown; patterns?: unknown[]; actions?: unknown[] } = {};

  if (!existsSync(pkgDir) || !statSync(pkgDir).isDirectory()) {
    return { ok: false, errors: [`目录不存在: ${pkgDir}`], warnings, stats };
  }

  // ---------- 1. 必需文件与目录 ----------
  for (const rel of REQUIRED_FILES) {
    if (!existsSync(join(pkgDir, rel))) errors.push(`缺少必需文件: ${rel}`);
  }
  if (!existsSync(join(pkgDir, "screens", "img"))) errors.push("缺少截图目录: screens/img/");

  // ---------- 2. manifest ----------
  let manifest = null;
  const manifestPath = join(pkgDir, "manifest.json");
  if (existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      parsedData.manifest = manifest;
      if (typeof manifest.gameId !== "string") {
        errors.push("manifest 缺 gameId");
      } else if (manifest.gameId !== basename(resolve(pkgDir))) {
        // P0-3：gameId 必须与目录名一致，防止发现结果与实际读取位置不一致
        errors.push(`manifest.gameId(${manifest.gameId}) 与目录名(${basename(resolve(pkgDir))}) 不一致`);
      }
      if (manifest.tool !== "ego-browser") {
        errors.push(`manifest.tool 应为 ego-browser: ${manifest.tool}`);
      }
      if (!Array.isArray(manifest.screens)) errors.push("manifest 缺 screens 数组");
      if (!Array.isArray(manifest.flows)) errors.push("manifest 缺 flows 数组");
      if (!Array.isArray(manifest.unexplored)) errors.push("manifest 缺 unexplored 数组");
      const mode = manifest.interactionMode;
      // P1-2：interactionMode 为必需的采集观测模式（dom/hybrid 驱动 DOM snapshot 证据要求），不可省略
      if (!CAPTURE_MODES.includes(mode)) {
        errors.push(`manifest.interactionMode 应为必需的采集模式 ${CAPTURE_MODES.join("/")}: ${JSON.stringify(mode)}`);
      }

      // v0.3 结构化元数据（M1，4.1-B.1 迁移后收紧为必需）：缺失即硬失败
      if (!manifest.classification || !manifest.technology || !manifest.interaction) {
        errors.push(
          "manifest 缺 classification/technology/interaction 结构化元数据（M1）"
        );
      }
      if (manifest.classification) {
        const c = manifest.classification;
        if (!Array.isArray(c.genre) || !c.genre.every((x: any) => typeof x === "string")) {
          errors.push("manifest.classification.genre 应为字符串数组");
        }
        if (!Array.isArray(c.gameplay) || !c.gameplay.every((x: any) => typeof x === "string")) {
          errors.push("manifest.classification.gameplay 应为字符串数组");
        }
      }
      if (manifest.technology) {
        const t = manifest.technology;
        if (typeof t.engine !== "string" || t.engine.length === 0) {
          errors.push('manifest.technology.engine 应为字符串（"unknown" 合法）');
        }
        if (!Array.isArray(t.renderers) || !t.renderers.every((r: any) => RENDERERS.includes(r))) {
          errors.push(`manifest.technology.renderers 应为闭枚举 ${RENDERERS.join("/")}: ${JSON.stringify(t.renderers)}`);
        }
        if (!Array.isArray(t.platform) || !t.platform.every((x: any) => typeof x === "string")) {
          errors.push("manifest.technology.platform 应为字符串数组");
        }
      }
      if (manifest.interaction) {
        const i = manifest.interaction;
        if (!Array.isArray(i.inputModes) || !i.inputModes.every((x: any) => typeof x === "string")) {
          errors.push("manifest.interaction.inputModes 应为字符串数组");
        }
      }
    } catch (e) {
      errors.push(`manifest.json 解析失败: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // DOM/hybrid 模式必须有 DOM 观测记录
  const snapDir = join(pkgDir, "evidence", "snapshots");
  const snapFiles = existsSync(snapDir)
    ? readdirSync(snapDir).filter((f: any) => f.endsWith(".txt"))
    : [];
  if (manifest && ["dom", "hybrid"].includes(manifest.interactionMode)) {
    if (snapFiles.length === 0) {
      errors.push("interactionMode 为 dom/hybrid 时 evidence/snapshots/ 至少需要一个 DOM 观测记录（.txt）");
    }
  }

  // ---------- 3. screens.json 第一遍：类型与 ID 收集 ----------
  let screens = null;
  const jsonPath = join(pkgDir, "screens", "screens.json");
  if (existsSync(jsonPath)) {
    try {
      const parsed = JSON.parse(readFileSync(jsonPath, "utf8"));
      if (!Array.isArray(parsed)) {
        errors.push("screens.json 顶层必须是数组");
      } else if (parsed.length === 0) {
        errors.push("screens.json 不能为空数组（至少采集一个 Screen）");
      } else {
        screens = parsed;
        parsedData.screens = screens;
      }
    } catch (e) {
      errors.push(`screens.json 解析失败: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const ids = new Set();
  if (screens) {
    for (const s of screens) {
      if (!s || typeof s !== "object") {
        errors.push("screens.json 含非对象条目");
        continue;
      }
      if (typeof s.id !== "string" || !/^SCR-\d{3}$/.test(s.id)) {
        errors.push(`Screen id 非法: ${JSON.stringify(s.id)}`);
        continue;
      }
      if (ids.has(s.id)) errors.push(`Screen id 重复: ${s.id}`);
      ids.add(s.id);
    }
  }

  // ---------- 4. actions.jsonl 索引（唯一性与引用基础） ----------
  const actIndex = new Map();
  const actionsPath = join(pkgDir, "evidence", "actions.jsonl");
  if (existsSync(actionsPath)) {
    const lines = readFileSync(actionsPath, "utf8").split("\n").filter((l: any) => l.trim().length > 0);
    for (let i = 0; i < lines.length; i++) {
      try {
        const rec = JSON.parse(lines[i]);
        if (typeof rec.id !== "string" || !/^ACT-/.test(rec.id)) {
          errors.push(`actions 第 ${i + 1} 行 id 非法: ${JSON.stringify(rec.id)}`);
        } else {
          if (actIndex.has(rec.id)) {
            errors.push(`actions id 重复: ${rec.id}（第 ${i + 1} 行）`);
          } else {
            actIndex.set(rec.id, rec);
          }
        }
        if (!["success", "failed", "uncertain", "blocked"].includes(rec.status)) {
          errors.push(`actions ${rec.id} status 枚举非法: ${rec.status}`);
        }
        if (rec.fromScreen != null && screens && !ids.has(rec.fromScreen)) {
          errors.push(`actions ${rec.id} fromScreen 不存在: ${rec.fromScreen}`);
        }
        if (rec.resultScreen != null && screens && !ids.has(rec.resultScreen)) {
          errors.push(`actions ${rec.id} resultScreen 不存在: ${rec.resultScreen}`);
        }
      } catch (e) {
        errors.push(`actions 第 ${i + 1} 行解析失败: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    if (actIndex.size === 0) errors.push("actions.jsonl 至少需要一条操作记录");
    stats.actions = actIndex.size;
    parsedData.actions = [...actIndex.values()];
  } else {
    errors.push("缺少 evidence/actions.jsonl");
  }

  // ---------- 5. flows.json ----------
  const flows = [];
  const flowIds = new Set();
  const flowsJsonPath = join(pkgDir, "flows", "flows.json");
  if (existsSync(flowsJsonPath)) {
    try {
      const parsed = JSON.parse(readFileSync(flowsJsonPath, "utf8"));
      if (!Array.isArray(parsed)) {
        errors.push("flows.json 顶层必须是数组");
      } else {
        flows.push(...parsed);
        parsedData.flows = flows;
      }
    } catch (e) {
      errors.push(`flows.json 解析失败: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  let flowsMissingType = 0;
  for (const fl of flows) {
    if (typeof fl.id !== "string" || !/^FLOW-\d{3}$/.test(fl.id)) {
      errors.push(`Flow id 非法: ${JSON.stringify(fl.id)}`);
      continue;
    }
    if (flowIds.has(fl.id)) errors.push(`Flow id 重复: ${fl.id}`);
    flowIds.add(fl.id);
    if (typeof fl.entry !== "string" || !ids.has(fl.entry)) {
      errors.push(`Flow ${fl.id} 的 entry 指向不存在的 Screen`);
    }
    if (Array.isArray(fl.screens)) {
      for (const sid of fl.screens) {
        if (!ids.has(sid)) errors.push(`Flow ${fl.id} 的 screens 引用不存在的 Screen: ${sid}`);
      }
    }
    if (!["verified", "partially_verified", "unverified"].includes(fl.status)) {
      errors.push(`Flow ${fl.id} status 枚举非法: ${fl.status}`);
    }
    // v0.3：flowType（M2）迁移后必需，缺失即硬失败
    if (!FLOW_TYPES.includes(fl.flowType)) {
      errors.push(`Flow ${fl.id} flowType 缺失或非法（应为 ${FLOW_TYPES.join("/")}）: ${JSON.stringify(fl.flowType)}`);
    }
  }
  stats.flows = flows.length;

  // ---------- 6. exploration.json ----------
  const explorationPath = join(pkgDir, "exploration.json");
  let explorationEntries = [];
  if (existsSync(explorationPath)) {
    try {
      const ex = JSON.parse(readFileSync(explorationPath, "utf8"));
      parsedData.exploration = ex;
      if (typeof ex.entryScreen !== "string") errors.push("exploration.json 缺 entryScreen");
      if (!Array.isArray(ex.entries)) errors.push("exploration.json 缺 entries 数组");
      const validStatus = ["pending", "explored", "blocked", "skipped", "failed"];
      for (const e of ex.entries ?? []) {
        if (!validStatus.includes(e.status)) {
          errors.push(`exploration entry 状态非法: ${JSON.stringify(e.status)}`);
        }
        if (typeof e.id !== "string" || !/^ENT-/.test(e.id)) {
          errors.push(`exploration entry id 非法: ${JSON.stringify(e.id)}`);
        }
        if (e.status === "explored") {
          if (typeof e.result !== "string" || (e.result !== "UNKNOWN" && !ids.has(e.result))) {
            errors.push(`exploration entry ${e.element} 的 result 指向不存在的 Screen`);
          }
        }
        if (e.status === "blocked" && (typeof e.reason !== "string" || e.reason.length === 0)) {
          errors.push(`exploration entry ${e.element} blocked 缺 reason`);
        }
        if (e.screen !== undefined && !ids.has(e.screen)) {
          errors.push(`exploration entry 的 screen 不存在: ${e.screen}`);
        }
        explorationEntries.push(e);
      }
      // 覆盖率与实际状态一致
      const total = (ex.entries ?? []).length;
      if (total > 0) {
        const done = (ex.entries ?? []).filter((e: any) => ["explored", "blocked", "skipped"].includes(e.status)).length;
        const success = (ex.entries ?? []).filter((e: any) => e.status === "explored").length;
        const cov = +(done / total).toFixed(2);
        const rate = +(success / total).toFixed(2);
        if (!ex.metrics || Math.abs((ex.metrics.explorationCoverage ?? -1) - cov) >= 0.01) {
          errors.push(`exploration metrics.explorationCoverage(${ex.metrics?.explorationCoverage}) 与实际(${cov})不一致`);
        }
        if (!ex.metrics || Math.abs((ex.metrics.successRate ?? -1) - rate) >= 0.01) {
          errors.push(`exploration metrics.successRate(${ex.metrics?.successRate}) 与实际(${rate})不一致`);
        }
      }
    } catch (e) {
      errors.push(`exploration.json 解析失败: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  stats.explorationEntries = explorationEntries.length;

  // ---------- 7. Screen 第二遍：字段、文件、引用、evidence 交叉校验 ----------
  const referencedShots = new Set();
  let elementsTotal = 0;
  if (screens) {
    for (const s of screens) {
      if (!s || typeof s.id !== "string") continue;
      const sid = s.id;
      if (typeof s.name !== "string" || s.name.length === 0) errors.push(`Screen ${sid} 缺 name`);
      if (typeof s.type !== "string" || s.type.length === 0) errors.push(`Screen ${sid} 缺 type`);
      checkShot(s.screenshot, `Screen ${sid}`);

      if (s.overlayOf != null && !ids.has(s.overlayOf)) {
        errors.push(`Screen ${sid} 的 overlayOf 指向不存在的 Screen: ${s.overlayOf}`);
      }

      if (Array.isArray(s.states)) {
        for (const st of s.states) {
          if (typeof st.stateId !== "string" || !/^STATE-\d{3}-\d{2}$/.test(st.stateId)) {
            errors.push(`Screen ${sid} 的 stateId 格式应为 STATE-<screen>-<seq>: ${JSON.stringify(st.stateId)}`);
          }
          if (typeof st.state !== "string" || st.state.length === 0) {
            errors.push(`Screen ${sid} 的 state ${st.stateId} 缺 state 名`);
          }
          if (typeof st.sequence !== "number") {
            errors.push(`Screen ${sid} 的 state ${st.stateId} 缺 sequence`);
          }
          checkShot(st.screenshot, `Screen ${sid} state ${st.stateId}`);
        }
      }

      if (Array.isArray(s.transitions)) {
        for (const tr of s.transitions) {
          if (typeof tr.trigger !== "string" || tr.trigger.length === 0) {
            errors.push(`Screen ${sid} 的 transition 缺 trigger`);
            continue;
          }
          const okTarget = tr.target === "UNKNOWN" || ids.has(tr.target);
          if (!okTarget) errors.push(`Screen ${sid} 的 transition target 不存在: ${tr.target}`);
          if (tr.target === "UNKNOWN" && tr.verified !== false) {
            errors.push(`Screen ${sid} 的 transition target=UNKNOWN 必须标记 verified: false`);
          }
          if (tr.verified === true) {
            if (!Array.isArray(tr.evidence) || tr.evidence.length === 0) {
              errors.push(`Screen ${sid} 的 verified transition 缺 evidence 引用（${tr.trigger}）`);
              continue;
            }
            for (const ev of tr.evidence) {
              if (typeof ev !== "string" || !actIndex.has(ev)) {
                errors.push(`Screen ${sid} 的 transition evidence 不存在于 actions.jsonl: ${ev}`);
                continue;
              }
              const rec = actIndex.get(ev);
              if (rec.fromScreen !== sid) {
                errors.push(`Screen ${sid} 的 evidence ${ev} fromScreen(${rec.fromScreen}) 与所属 Screen 不一致`);
              }
              if (rec.resultScreen !== tr.target) {
                errors.push(`Screen ${sid} 的 evidence ${ev} resultScreen(${rec.resultScreen}) 与 target(${tr.target}) 不一致`);
              }
              const actionOk =
                rec.action === "screenshot" ||
                rec.action === tr.trigger.split("_")[0] ||
                rec.status === "success";
              if (!actionOk) {
                errors.push(`Screen ${sid} 的 evidence ${ev} 操作状态异常: ${rec.status}`);
              }
            }
          }
        }
      }

      if (s.colors && typeof s.colors === "object") {
        for (const [k, v] of Object.entries(s.colors ?? {}) as [string, string][]) {
          if (!/^#[0-9a-fA-F]{6}$/.test(v)) {
            errors.push(`Screen ${sid} colors.${k} 不是 6 位 HEX: ${v}`);
          }
        }
      }

      if (Array.isArray(s.elements)) {
        // P0-2：同一 Screen 内 Element id 必须唯一（跨屏允许重复）
        const screenElmIds = new Set();
        for (const el of s.elements) {
          elementsTotal++;
          if (typeof el.id !== "string" || !/^ELM-\d{3}$/.test(el.id)) {
            errors.push(`Screen ${sid} 的 element id 非法: ${JSON.stringify(el.id)}`);
            continue;
          }
          if (screenElmIds.has(el.id)) {
            errors.push(`Screen ${sid} 元素 id 重复: ${el.id}（同屏内必须唯一）`);
          }
          screenElmIds.add(el.id);
          if (!el.bounds || typeof el.bounds !== "object") {
            errors.push(`Screen ${sid} 的 element ${el.id} 缺 bounds`);
          } else {
            for (const k of ["x", "y", "width", "height"]) {
              const v = el.bounds[k];
              if (typeof v !== "number" || v < 0 || v > 1) {
                errors.push(`Screen ${sid} 的 element ${el.id} bounds.${k} 应为 0~1 相对坐标: ${v}`);
              }
            }
            if (typeof el.bounds.x === "number" && typeof el.bounds.width === "number" &&
              el.bounds.x + el.bounds.width > 1.001) {
              errors.push(`Screen ${sid} 的 element ${el.id} bounds 越出右边界`);
            }
            if (typeof el.bounds.y === "number" && typeof el.bounds.height === "number" &&
              el.bounds.y + el.bounds.height > 1.001) {
              errors.push(`Screen ${sid} 的 element ${el.id} bounds 越出下边界`);
            }
          }
          if (el.source !== undefined && !["visual", "dom", "estimated"].includes(el.source)) {
            errors.push(`Screen ${sid} 的 element ${el.id} source 枚举非法: ${el.source}`);
          }
          // v0.3：family/layer（M3）迁移后必需，缺失即硬失败
          if (!ELEMENT_LAYERS.includes(el.layer) || typeof el.family !== "string" || el.family.length === 0) {
            errors.push(
              `Screen ${sid} 的 element ${el.id} 缺 family 或 layer 非法（layer 应为 ${ELEMENT_LAYERS.join("/")}）: ${JSON.stringify([el.family, el.layer])}`
            );
          }
        }
        stats.elements += s.elements.length;
      }
    }
  }

  // 截图检查闭包（登记到引用集 + PNG 魔数 + 共享安全解析器 P0-4）
  // 包含根为资料包目录本身：screens/ 子目录若是外部 junction，realpath 层同样拒觉
  function checkShot(relPath: unknown, label: string): void {
    if (typeof relPath !== "string" || relPath.length === 0) {
      errors.push(`${label} 缺 screenshot`);
      return;
    }
    let resolved;
    try {
      ({ resolved } = resolveContainedPath(pkgDir, ["screens", ...relPath.split(/[\\/]/)], { mustExist: false }));
    } catch (e) {
      errors.push(`${label} 截图路径非法或越界: ${relPath}（${e instanceof Error ? e.message : String(e)}）`);
      return;
    }
    referencedShots.add(relPath);
    if (existsSync(resolved)) {
      const head = readFileSync(resolved).subarray(0, 4).toString("hex");
      if (head !== PNG_MAGIC) errors.push(`${label} 截图不是 PNG: ${relPath}`);
    } else {
      errors.push(`${label} 截图不存在: ${relPath}`);
    }
  }

  // ---------- 8. 孤立截图检查 ----------
  const imgDir = join(pkgDir, "screens", "img");
  if (existsSync(imgDir)) {
    for (const f of readdirSync(imgDir)) {
      if (!f.endsWith(".png")) continue;
      const rel = `img/${f}`;
      if (!referencedShots.has(rel)) errors.push(`孤立截图（未登记到 screens.json）: ${rel}`);
    }
  }

  // ---------- 9. manifest 一致性 ----------
  if (manifest) {
    for (const id of manifest.screens ?? []) {
      if (!ids.has(id)) errors.push(`manifest 引用了不存在的 Screen: ${id}`);
    }
    if (screens) {
      for (const s of screens) {
        if (typeof s.id === "string" && !(manifest.screens ?? []).includes(s.id)) {
          errors.push(`Screen ${s.id} 未登记到 manifest.screens`);
        }
      }
    }
    for (const fid of manifest.flows ?? []) {
      if (!flowIds.has(fid)) errors.push(`manifest 引用了不存在的 Flow: ${fid}`);
    }
    if ((manifest.flows ?? []).length !== flowIds.size) {
      errors.push("manifest.flows 数量与 flows.json 不一致");
    }
  }

  // ---------- 10. patterns.json（M4/F2，v0.3 迁移期） ----------
  const patternsPath = join(pkgDir, "design", "patterns.json");
  if (existsSync(patternsPath)) {
    try {
      const patterns = JSON.parse(readFileSync(patternsPath, "utf8"));
      parsedData.patterns = patterns;
      if (!Array.isArray(patterns)) {
        errors.push("patterns.json 顶层必须是数组");
      } else {
        const patIds = new Set();
        for (const p of patterns) {
          if (!p || typeof p !== "object") {
            errors.push("patterns.json 含非对象条目");
            continue;
          }
          if (typeof p.id !== "string" || !/^PAT-\d{3}$/.test(p.id)) {
            errors.push(`Pattern id 非法: ${JSON.stringify(p.id)}`);
            continue;
          }
          if (patIds.has(p.id)) errors.push(`Pattern id 重复: ${p.id}`);
          patIds.add(p.id);
          if (typeof p.name !== "string" || p.name.length === 0) errors.push(`Pattern ${p.id} 缺 name`);
          if (typeof p.observation !== "string" || p.observation.length === 0) {
            errors.push(`Pattern ${p.id} 缺 observation`);
          }
          if (!["high", "medium", "low"].includes(p.observationConfidence)) {
            errors.push(`Pattern ${p.id} observationConfidence 应为 high/medium/low: ${JSON.stringify(p.observationConfidence)}`);
          }
          if (p.confidence !== undefined) {
            errors.push(`Pattern ${p.id} 使用了废弃字段 confidence（F2：应拆分为 observationConfidence，泛化/适用性由研究期表达）`);
          }
          const ev = p.evidence ?? {};
          for (const sid of ev.screens ?? []) {
            if (!ids.has(sid)) errors.push(`Pattern ${p.id} evidence.screens 引用不存在的 Screen: ${sid}`);
          }
          if (ids.size === 0) continue;
          for (const scoped of ev.elements ?? []) {
            // P0-2：局部证据引用必须带 screen 作用域（SCR-NNN/ELM-NNN）
            const m = /^(SCR-\d{3})\/(ELM-\d{3})$/.exec(scoped);
            if (!m) {
              errors.push(`Pattern ${p.id} evidence.elements 格式应为 SCR-NNN/ELM-NNN: ${JSON.stringify(scoped)}`);
              continue;
            }
            const [, evSid, evEid] = m;
            if (!ids.has(evSid)) {
              errors.push(`Pattern ${p.id} evidence.elements 引用不存在的 Screen: ${evSid}`);
              continue;
            }
            const evScreen = screens?.find((s: any) => s.id === evSid);
            const found = evScreen && Array.isArray(evScreen.elements) && evScreen.elements.some((el: any) => el.id === evEid);
            if (!found) errors.push(`Pattern ${p.id} evidence.elements 引用不存在的 Element: ${scoped}`);
          }
          for (const aid of ev.actions ?? []) {
            if (!actIndex.has(aid)) errors.push(`Pattern ${p.id} evidence.actions 引用不存在的 Action: ${aid}`);
          }
        }
        stats.patterns = patterns.length;
      }
    } catch (e) {
      errors.push(`patterns.json 解析失败: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // E2：冻结 JSON Schema 硬校验（正式注册路径；与手写结构/交叉校验互补）
  errors.push(...runSchemaValidation(parsedData));

  stats.screens = ids.size;
  return { ok: errors.length === 0, errors, warnings, stats };
}
