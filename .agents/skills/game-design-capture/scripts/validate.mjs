#!/usr/bin/env node
/**
 * 资料包结构校验（game-design-capture skill）
 * 用法：node validate.mjs <game-research-dir>
 * 全部通过输出 PASS，否则逐条列出问题并以非零码退出。
 *
 * 校验采用两遍扫描：第一遍收集全部 Screen ID，第二遍检查所有引用关系，
 * 避免前向引用（SCR-001 -> SCR-003）被误判为无效目标。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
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
check(existsSync(join(dir, 'evidence', 'snapshots')), '缺少 DOM 观测目录: evidence/snapshots/');

// ---------- 2. screens.json 类型与 Screen ID 收集（第一遍） ----------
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

const flows = [];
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

const PNG_MAGIC = '89504e47';

// ---------- 3. Screen 字段与文件（第二遍：逐 Screen 检查） ----------
const validStates = ['default', 'disabled', 'warning', 'empty', 'special', 'success', 'failure'];
if (screens) {
  for (const s of screens) {
    if (!s || typeof s.id !== 'string') continue;
    const sid = s.id;
    check(typeof s.name === 'string' && s.name.length > 0, `Screen ${sid} 缺 name`);
    check(typeof s.type === 'string' && s.type.length > 0, `Screen ${sid} 缺 type`);
    check(typeof s.screenshot === 'string' && s.screenshot.length > 0, `Screen ${sid} 缺 screenshot`);

    // 截图文件：存在、类型为 PNG、路径不越界
    if (typeof s.screenshot === 'string' && s.screenshot.length > 0) {
      const shotPath = resolve(join(dir, 'screens', s.screenshot));
      check(shotPath.startsWith(root), `Screen ${sid} 截图路径越界: ${s.screenshot}`);
      if (existsSync(shotPath)) {
        const head = readFileSync(shotPath).subarray(0, 4).toString('hex');
        check(head === PNG_MAGIC, `Screen ${sid} 截图不是 PNG: ${s.screenshot}`);
      } else {
        check(false, `Screen ${sid} 截图不存在: ${s.screenshot}`);
      }
    }

    // overlayOf 引用合法
    if (s.overlayOf !== undefined && s.overlayOf !== null) {
      check(ids.has(s.overlayOf), `Screen ${sid} 的 overlayOf 指向不存在的 Screen: ${s.overlayOf}`);
    }

    // states 变体
    if (Array.isArray(s.states)) {
      for (const st of s.states) {
        check(typeof st.state === 'string' && validStates.includes(st.state),
          `Screen ${sid} 的 state 名不在枚举内: ${st.state}`);
        check(typeof st.screenshot === 'string', `Screen ${sid} 的 state 缺 screenshot`);
        if (typeof st.screenshot === 'string' && st.screenshot.length > 0) {
          const stPath = resolve(join(dir, 'screens', st.screenshot));
          check(stPath.startsWith(root), `Screen ${sid} state 截图路径越界: ${st.screenshot}`);
          if (existsSync(stPath)) {
            const head = readFileSync(stPath).subarray(0, 4).toString('hex');
            check(head === PNG_MAGIC, `Screen ${sid} state 截图不是 PNG: ${st.screenshot}`);
          } else {
            check(false, `Screen ${sid} state 截图不存在: ${st.screenshot}`);
          }
        }
      }
    }

    // transitions：target 合法 + UNKNOWN 必须标记未验证
    if (Array.isArray(s.transitions)) {
      for (const tr of s.transitions) {
        check(typeof tr.trigger === 'string' && tr.trigger.length > 0, `Screen ${sid} 的 transition 缺 trigger`);
        const okTarget = tr.target === 'UNKNOWN' || ids.has(tr.target);
        check(okTarget, `Screen ${sid} 的 transition target 不存在: ${tr.target}`);
        if (tr.target === 'UNKNOWN') {
          check(tr.verified === false, `Screen ${sid} 的 transition target=UNKNOWN 必须标记 verified: false`);
        }
        // evidence 引用存在性（actions.jsonl 行号/ID）
        if (tr.verified === true && Array.isArray(tr.evidence)) {
          for (const ev of tr.evidence) {
            check(typeof ev === 'string' && ev.length > 0, `Screen ${sid} 的 transition evidence 引用为空`);
          }
        }
      }
    }

    // colors HEX
    if (s.colors && typeof s.colors === 'object') {
      for (const [k, v] of Object.entries(s.colors)) {
        check(/^#[0-9a-fA-F]{6}$/.test(v), `Screen ${sid} colors.${k} 不是 6 位 HEX: ${v}`);
      }
    }

    // elements：bounds 相对坐标范围
    if (Array.isArray(s.elements)) {
      for (const el of s.elements) {
        check(typeof el.id === 'string' && /^ELM-\d{3}$/.test(el.id), `Screen ${sid} 的 element id 非法: ${JSON.stringify(el.id)}`);
        if (el.bounds && typeof el.bounds === 'object') {
          for (const k of ['x', 'y', 'width', 'height']) {
            const v = el.bounds[k];
            check(typeof v === 'number' && v >= 0 && v <= 1,
              `Screen ${sid} 的 element ${el.id} bounds.${k} 应为 0~1 相对坐标: ${v}`);
          }
        }
        if (el.source !== undefined) {
          check(['visual', 'dom', 'estimated'].includes(el.source), `Screen ${sid} 的 element ${el.id} source 枚举非法: ${el.source}`);
        }
      }
    }
  }
}

// ---------- 4. exploration.json ----------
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
      if (e.status === 'explored') {
        check(typeof e.result === 'string' && (e.result === 'UNKNOWN' || ids.has(e.result)),
          `exploration entry ${e.element} 的 result 指向不存在的 Screen`);
      }
      if (e.status === 'blocked') {
        check(typeof e.reason === 'string' && e.reason.length > 0, `exploration entry ${e.element} blocked 缺 reason`);
      }
      if (e.screen !== undefined) check(ids.has(e.screen) || e.screen === null, `exploration entry 的 screen 不存在: ${e.screen}`);
      explorationEntries.push(e);
    }
  } catch (e) {
    problems.push(`exploration.json 解析失败: ${e.message}`);
  }
}

// ---------- 5. flows.json ----------
const flowIds = new Set();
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

// ---------- 6. manifest 一致性 ----------
const manifestPath = join(dir, 'manifest.json');
if (existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    for (const id of manifest.screens ?? []) {
      check(ids.has(id), `manifest 引用了不存在的 Screen: ${id}`);
    }
    for (const s of screens ?? []) {
      check((manifest.screens ?? []).includes(s.id), `Screen ${s.id} 未登记到 manifest.screens`);
    }
    for (const fid of manifest.flows ?? []) {
      check(flowIds.has(fid), `manifest 引用了不存在的 Flow: ${fid}`);
    }
    check((manifest.flows ?? []).length === flowIds.size, 'manifest.flows 数量与 flows.json 不一致');
    check(manifest.tool === 'ego-browser', `manifest.tool 应为 ego-browser: ${manifest.tool}`);
    check(Array.isArray(manifest.unexplored), 'manifest 缺 unexplored 数组');
  } catch (e) {
    problems.push(`manifest.json 解析失败: ${e.message}`);
  }
}

// ---------- 输出 ----------
if (problems.length === 0) {
  const screenCount = screens ? screens.length : 0;
  console.log(`PASS — ${screenCount} 个 Screen、${flows.length} 个 Flow、${explorationEntries.length} 个探索入口全部通过校验`);
  process.exit(0);
}
console.error(`FAIL — ${problems.length} 个问题:`);
for (const p of problems) console.error(`  - ${p}`);
process.exit(1);
