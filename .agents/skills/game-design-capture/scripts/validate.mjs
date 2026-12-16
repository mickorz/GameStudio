#!/usr/bin/env node
/**
 * 资料包结构校验（game-design-capture skill）
 * 用法：node validate.mjs <game-research-dir>
 * 全部通过输出 PASS，否则逐条列出问题并以非零码退出。
 *
 * 两遍扫描：先收集全部 Screen/Flow/ACT ID，再检查所有引用关系。
 * 证据交叉校验：verified transition 的 evidence 必须存在于 actions.jsonl，
 * 且 fromScreen/resultScreen 与 transition 的所属 Screen/target 一致。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('用法: node validate.mjs <game-research-dir>');
  process.exit(2);
}
if (!existsSync(dir) || !statSync(dir).isDirectory()) {
  console.error(`[FAIL] 目录不存在: ${dir}`);
  process.exit(2);
}
const root = resolve(dir) + sep;

const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };

// ---------- 1. 必需文件与目录 ----------
const required = [
  'game.md',
  'manifest.json',
  'exploration.json',
  'screens/screens.md',
  'screens/screens.json',
  'flows/flows.md',
  'flows/flows.json',
  'design/design.md',
  'evidence/actions.jsonl'
];
for (const rel of required) {
  check(existsSync(join(dir, rel)), `缺少必需文件: ${rel}`);
}
check(existsSync(join(dir, 'screens', 'img')), '缺少截图目录: screens/img/');

// ---------- 2. manifest ----------
let manifest = null;
const manifestPath = join(dir, 'manifest.json');
if (existsSync(manifestPath)) {
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    check(typeof manifest.gameId === 'string', 'manifest 缺 gameId');
    check(manifest.tool === 'ego-browser', `manifest.tool 应为 ego-browser: ${manifest.tool}`);
    check(Array.isArray(manifest.screens), 'manifest 缺 screens 数组');
    check(Array.isArray(manifest.flows), 'manifest 缺 flows 数组');
    check(Array.isArray(manifest.unexplored), 'manifest 缺 unexplored 数组');
    const mode = manifest.interactionMode;
    check(['dom', 'canvas', 'hybrid'].includes(mode), 'manifest.interactionMode 应为 dom/canvas/hybrid');
  } catch (e) {
    problems.push(`manifest.json 解析失败: ${e.message}`);
  }
}

// DOM/hybrid 模式必须有 DOM 观测记录（不强制空目录存在）
const snapDir = join(dir, 'evidence', 'snapshots');
const snapFiles = existsSync(snapDir) ? readdirSync(snapDir).filter((f) => f.endsWith('.txt')) : [];
if (manifest && ['dom', 'hybrid'].includes(manifest.interactionMode)) {
  check(snapFiles.length > 0, 'interactionMode 为 dom/hybrid 时 evidence/snapshots/ 至少需要一个 DOM 观测记录（.txt）');
}

// ---------- 3. screens.json 第一遍：类型与 ID 收集 ----------
let screens = null;
const jsonPath = join(dir, 'screens', 'screens.json');
if (existsSync(jsonPath)) {
  try {
    const parsed = JSON.parse(readFileSync(jsonPath, 'utf8'));
    if (!Array.isArray(parsed)) {
      problems.push('screens.json 顶层必须是数组');
    } else if (parsed.length === 0) {
      problems.push('screens.json 不能为空数组（至少采集一个 Screen）');
    } else {
      screens = parsed;
    }
  } catch (e) {
    problems.push(`screens.json 解析失败: ${e.message}`);
  }
}

const ids = new Set();
if (screens) {
  for (const s of screens) {
    if (!s || typeof s !== 'object') {
      problems.push('screens.json 含非对象条目');
      continue;
    }
    check(typeof s.id === 'string' && /^SCR-\d{3}$/.test(s.id), `Screen id 非法: ${JSON.stringify(s.id)}`);
    if (typeof s.id === 'string') {
      check(!ids.has(s.id), `Screen id 重复: ${s.id}`);
      ids.add(s.id);
    }
  }
}

// ---------- 4. actions.jsonl 索引（唯一性与引用基础） ----------
const actIndex = new Map(); // id -> record
const actionsPath = join(dir, 'evidence', 'actions.jsonl');
if (existsSync(actionsPath)) {
  const lines = readFileSync(actionsPath, 'utf8').split('\n').filter((l) => l.trim().length > 0);
  for (let i = 0; i < lines.length; i++) {
    try {
      const rec = JSON.parse(lines[i]);
      check(typeof rec.id === 'string' && /^ACT-/.test(rec.id), `actions 第 ${i + 1} 行 id 非法: ${JSON.stringify(rec.id)}`);
      if (typeof rec.id === 'string') {
        check(!actIndex.has(rec.id), `actions id 重复: ${rec.id}（第 ${i + 1} 行）`);
        actIndex.set(rec.id, rec);
      }
      check(['success', 'failed', 'uncertain', 'blocked'].includes(rec.status), `actions ${rec.id} status 枚举非法: ${rec.status}`);
      if (rec.fromScreen !== undefined && rec.fromScreen !== null) {
        check(ids.has(rec.fromScreen) || !screens, `actions ${rec.id} fromScreen 不存在: ${rec.fromScreen}`);
      }
      if (rec.resultScreen !== undefined && rec.resultScreen !== null) {
        check(ids.has(rec.resultScreen) || !screens, `actions ${rec.id} resultScreen 不存在: ${rec.resultScreen}`);
      }
    } catch (e) {
      problems.push(`actions 第 ${i + 1} 行解析失败: ${e.message}`);
    }
  }
  check(actIndex.size > 0, 'actions.jsonl 至少需要一条操作记录');
} else {
  problems.push('缺少 evidence/actions.jsonl');
}

// ---------- 5. flows.json ----------
const flows = [];
const flowIds = new Set();
const flowsJsonPath = join(dir, 'flows', 'flows.json');
if (existsSync(flowsJsonPath)) {
  try {
    const parsed = JSON.parse(readFileSync(flowsJsonPath, 'utf8'));
    if (!Array.isArray(parsed)) {
      problems.push('flows.json 顶层必须是数组');
    } else {
      flows.push(...parsed);
    }
  } catch (e) {
    problems.push(`flows.json 解析失败: ${e.message}`);
  }
}
for (const fl of flows) {
  check(typeof fl.id === 'string' && /^FLOW-\d{3}$/.test(fl.id), `Flow id 非法: ${JSON.stringify(fl.id)}`);
  if (typeof fl.id === 'string') {
    check(!flowIds.has(fl.id), `Flow id 重复: ${fl.id}`);
    flowIds.add(fl.id);
  }
  check(typeof fl.entry === 'string' && ids.has(fl.entry), `Flow ${fl.id} 的 entry 指向不存在的 Screen`);
  if (Array.isArray(fl.screens)) {
    for (const sid of fl.screens) {
      check(ids.has(sid), `Flow ${fl.id} 的 screens 引用不存在的 Screen: ${sid}`);
    }
  }
  check(['verified', 'partially_verified', 'unverified'].includes(fl.status), `Flow ${fl.id} status 枚举非法: ${fl.status}`);
}

// ---------- 6. exploration.json ----------
const explorationPath = join(dir, 'exploration.json');
let explorationEntries = [];
if (existsSync(explorationPath)) {
  try {
    const ex = JSON.parse(readFileSync(explorationPath, 'utf8'));
    check(typeof ex.entryScreen === 'string', 'exploration.json 缺 entryScreen');
    check(Array.isArray(ex.entries), 'exploration.json 缺 entries 数组');
    const validStatus = ['pending', 'explored', 'blocked', 'skipped', 'failed'];
    for (const e of ex.entries ?? []) {
      check(validStatus.includes(e.status), `exploration entry 状态非法: ${JSON.stringify(e.status)}`);
      check(typeof e.id === 'string' && /^ENT-/.test(e.id), `exploration entry id 非法: ${JSON.stringify(e.id)}`);
      if (e.status === 'explored') {
        check(typeof e.result === 'string' && (e.result === 'UNKNOWN' || ids.has(e.result)),
          `exploration entry ${e.element} 的 result 指向不存在的 Screen`);
      }
      if (e.status === 'blocked') {
        check(typeof e.reason === 'string' && e.reason.length > 0, `exploration entry ${e.element} blocked 缺 reason`);
      }
      if (e.screen !== undefined) check(ids.has(e.screen), `exploration entry 的 screen 不存在: ${e.screen}`);
      explorationEntries.push(e);
    }
    // 覆盖率与实际状态一致
    const total = (ex.entries ?? []).length;
    if (total > 0) {
      const done = (ex.entries ?? []).filter((e) => ['explored', 'blocked', 'skipped'].includes(e.status)).length;
      const success = (ex.entries ?? []).filter((e) => e.status === 'explored').length;
      const cov = +(done / total).toFixed(2);
      const rate = +(success / total).toFixed(2);
      check(ex.metrics && Math.abs((ex.metrics.explorationCoverage ?? -1) - cov) < 0.01,
        `exploration metrics.explorationCoverage(${ex.metrics?.explorationCoverage}) 与实际(${cov})不一致`);
      check(ex.metrics && Math.abs((ex.metrics.successRate ?? -1) - rate) < 0.01,
        `exploration metrics.successRate(${ex.metrics?.successRate}) 与实际(${rate})不一致`);
    }
  } catch (e) {
    problems.push(`exploration.json 解析失败: ${e.message}`);
  }
}

// ---------- 7. Screen 第二遍：字段、文件、引用、evidence 交叉校验 ----------
const PNG_MAGIC = '89504e47';
const referencedShots = new Set();
if (screens) {
  for (const s of screens) {
    if (!s || typeof s.id !== 'string') continue;
    const sid = s.id;
    check(typeof s.name === 'string' && s.name.length > 0, `Screen ${sid} 缺 name`);
    check(typeof s.type === 'string' && s.type.length > 0, `Screen ${sid} 缺 type`);
    check(typeof s.screenshot === 'string' && s.screenshot.length > 0, `Screen ${sid} 缺 screenshot`);

    // 截图文件：存在、PNG、路径边界、登记到引用集
    const checkShot = (relPath, label) => {
      if (typeof relPath !== 'string' || relPath.length === 0) {
        check(false, `${label} 缺 screenshot`);
        return;
      }
      const shotPath = resolve(join(dir, 'screens', relPath));
      check(shotPath.startsWith(root), `${label} 截图路径越界: ${relPath}`);
      referencedShots.add(relPath);
      if (existsSync(shotPath)) {
        const head = readFileSync(shotPath).subarray(0, 4).toString('hex');
        check(head === PNG_MAGIC, `${label} 截图不是 PNG: ${relPath}`);
      } else {
        check(false, `${label} 截图不存在: ${relPath}`);
      }
    };
    checkShot(s.screenshot, `Screen ${sid}`);

    if (s.overlayOf !== undefined && s.overlayOf !== null) {
      check(ids.has(s.overlayOf), `Screen ${sid} 的 overlayOf 指向不存在的 Screen: ${s.overlayOf}`);
    }

    if (Array.isArray(s.states)) {
      for (const st of s.states) {
        check(typeof st.stateId === 'string' && /^STATE-\d{3}-\d{2}$/.test(st.stateId),
          `Screen ${sid} 的 stateId 格式应为 STATE-<screen>-<seq>: ${JSON.stringify(st.stateId)}`);
        check(typeof st.state === 'string' && st.state.length > 0, `Screen ${sid} 的 state 缺 state 名`);
        check(typeof st.sequence === 'number', `Screen ${sid} 的 state ${st.stateId} 缺 sequence`);
        checkShot(st.screenshot, `Screen ${sid} state ${st.stateId}`);
      }
    }

    if (Array.isArray(s.transitions)) {
      for (const tr of s.transitions) {
        check(typeof tr.trigger === 'string' && tr.trigger.length > 0, `Screen ${sid} 的 transition 缺 trigger`);
        const okTarget = tr.target === 'UNKNOWN' || ids.has(tr.target);
        check(okTarget, `Screen ${sid} 的 transition target 不存在: ${tr.target}`);
        if (tr.target === 'UNKNOWN') {
          check(tr.verified === false, `Screen ${sid} 的 transition target=UNKNOWN 必须标记 verified: false`);
        }
        if (tr.verified === true) {
          check(Array.isArray(tr.evidence) && tr.evidence.length > 0,
            `Screen ${sid} 的 verified transition 缺 evidence 引用（${tr.trigger}）`);
          if (Array.isArray(tr.evidence)) {
            for (const ev of tr.evidence) {
              check(typeof ev === 'string' && actIndex.has(ev),
                `Screen ${sid} 的 transition evidence 不存在于 actions.jsonl: ${ev}`);
              if (actIndex.has(ev)) {
                const rec = actIndex.get(ev);
                check(rec.fromScreen === sid,
                  `Screen ${sid} 的 evidence ${ev} fromScreen(${rec.fromScreen}) 与所属 Screen 不一致`);
                check(rec.resultScreen === tr.target,
                  `Screen ${sid} 的 evidence ${ev} resultScreen(${rec.resultScreen}) 与 target(${tr.target}) 不一致`);
                check(rec.action === 'screenshot' || rec.action === tr.trigger.split('_')[0] || rec.status === 'success',
                  `Screen ${sid} 的 evidence ${ev} 操作状态异常: ${rec.status}`);
              }
            }
          }
        }
      }
    }

    if (s.colors && typeof s.colors === 'object') {
      for (const [k, v] of Object.entries(s.colors)) {
        check(/^#[0-9a-fA-F]{6}$/.test(v), `Screen ${sid} colors.${k} 不是 6 位 HEX: ${v}`);
      }
    }

    if (Array.isArray(s.elements)) {
      for (const el of s.elements) {
        check(typeof el.id === 'string' && /^ELM-\d{3}$/.test(el.id), `Screen ${sid} 的 element id 非法: ${JSON.stringify(el.id)}`);
        // bounds 必须完整（0~1 相对坐标，且 x+w / y+h 不越界）
        check(el.bounds && typeof el.bounds === 'object', `Screen ${sid} 的 element ${el.id} 缺 bounds`);
        if (el.bounds && typeof el.bounds === 'object') {
          for (const k of ['x', 'y', 'width', 'height']) {
            const v = el.bounds[k];
            check(typeof v === 'number' && v >= 0 && v <= 1,
              `Screen ${sid} 的 element ${el.id} bounds.${k} 应为 0~1 相对坐标: ${v}`);
          }
          check(typeof el.bounds.x === 'number' && typeof el.bounds.width === 'number' &&
            el.bounds.x + el.bounds.width <= 1.001,
            `Screen ${sid} 的 element ${el.id} bounds 越出右边界`);
          check(typeof el.bounds.y === 'number' && typeof el.bounds.height === 'number' &&
            el.bounds.y + el.bounds.height <= 1.001,
            `Screen ${sid} 的 element ${el.id} bounds 越出下边界`);
        }
        if (el.source !== undefined) {
          check(['visual', 'dom', 'estimated'].includes(el.source), `Screen ${sid} 的 element ${el.id} source 枚举非法: ${el.source}`);
        }
      }
    }
  }
}

// ---------- 8. 孤立截图检查：img/ 内所有 PNG 必须被 screens.json 引用 ----------
const imgDir = join(dir, 'screens', 'img');
if (existsSync(imgDir)) {
  for (const f of readdirSync(imgDir)) {
    if (!f.endsWith('.png')) continue;
    const rel = `img/${f}`;
    check(referencedShots.has(rel), `孤立截图（未登记到 screens.json）: ${rel}`);
  }
}

// ---------- 9. manifest 一致性 ----------
if (manifest) {
  for (const id of manifest.screens ?? []) {
    check(ids.has(id), `manifest 引用了不存在的 Screen: ${id}`);
  }
  if (screens) {
    for (const s of screens) {
      check((manifest.screens ?? []).includes(s.id), `Screen ${s.id} 未登记到 manifest.screens`);
    }
  }
  for (const fid of manifest.flows ?? []) {
    check(flowIds.has(fid), `manifest 引用了不存在的 Flow: ${fid}`);
  }
  check((manifest.flows ?? []).length === flowIds.size, 'manifest.flows 数量与 flows.json 不一致');
}

// ---------- 输出 ----------
if (problems.length === 0) {
  const screenCount = screens ? screens.length : 0;
  console.log(`PASS — ${screenCount} 个 Screen、${flows.length} 个 Flow、${explorationEntries.length} 个探索入口、${actIndex.size} 条操作证据全部通过交叉校验`);
  process.exit(0);
}
console.error(`FAIL — ${problems.length} 个问题:`);
for (const p of problems) console.error(`  - ${p}`);
process.exit(1);
