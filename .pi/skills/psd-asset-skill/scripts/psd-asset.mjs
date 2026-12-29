#!/usr/bin/env node
// psd-asset-skill：本地零依赖调用 Kition photo kit 操作 PSD 素材库
// 子命令：list / inspect / edit；产物写入 out 目录，原始素材只读（服务端同款副本另存逻辑）
// 依赖：仅 Node 20+ 与 npx（Kition CLI 由 npx 拉取，photo kit 首次使用自动安装）
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cp, mkdir, readdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// 完全自包含：素材库与产物都在 skill 目录内（assets/ 由素材库复制而来，可独立更新）
const SKILL_ROOT = path.resolve(HERE, '..');
const DEFAULT_WS = SKILL_ROOT; // workspace = skill 根，path 约定 assets/... 与 out/...（与 MCP 版一致）
const DEFAULT_OUT = path.join(SKILL_ROOT, 'out');

// ---------- 参数解析 ----------
function parseArgs(argv) {
  const cmd = argv[0];
  const opts = { _: [] };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) opts[a.slice(2)] = argv[i + 1] ?? '';
    else opts._.push(a);
  }
  return { cmd, opts };
}
const { cmd, opts } = parseArgs(process.argv.slice(2));
const WS = path.resolve(opts.workspace || process.env.PSD_ASSET_ROOT || DEFAULT_WS);
const OUT = path.resolve(opts.out || process.env.PSD_ASSET_OUT || DEFAULT_OUT);

// 引擎 workspace = 素材库与产物目录的公共父目录（支持两者分离部署；所有引擎调用路径相对它）
function commonParent(a, b) {
  const ra = path.resolve(a).split(/[\\/]/), rb = path.resolve(b).split(/[\\/]/);
  let i = 0;
  while (i < ra.length && i < rb.length && ra[i].toLowerCase() === rb[i].toLowerCase()) i++;
  return ra.slice(0, i).join('/') || '/';
}
const ENGINE_ROOT = commonParent(WS, OUT);
function toEngine(baseDir, rel) {
  return path.relative(ENGINE_ROOT, path.resolve(baseDir, rel)).split(path.sep).join('/');
}

// ---------- 环境准备：本地 → 全局（探测/自动安装）→ npx 回退 → 失败退出 ----------
const TARGET_CLI = '@kition/cli@0.2.2026122801';
const VERSION_PREFIX = '0.2.2026';
const LOCAL_CLI_JS = path.resolve(HERE, '../node_modules/@kition/cli/dist/cli.js');
const NPM_REGISTRY = 'https://registry.npmmirror.com';
const SHELL_WIN = process.platform === 'win32';
let CLI_MODE = existsSync(LOCAL_CLI_JS) ? 'local' : null; // local | globalJs | global | npx
let GLOBAL_CLI_JS = null;

function runCmd(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    let out = '', done = false;
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: SHELL_WIN,
      env: { ...process.env, KITION_NPM_REGISTRY: NPM_REGISTRY } });
    p.stdout.on('data', (d) => { out += d.toString(); });
    const timer = setTimeout(() => { if (!done) { done = true; p.kill(); resolve({ ok: false, out, timeout: true }); } }, timeoutMs);
    p.on('close', (code) => { if (!done) { done = true; clearTimeout(timer); resolve({ ok: code === 0, out }); } });
    p.on('error', () => { if (!done) { done = true; clearTimeout(timer); resolve({ ok: false, out }); } });
  });
}

async function ensureEnvironment() {
  if (CLI_MODE === 'local') { console.error('[环境] 使用 skill 自带 Kition CLI'); return; }
  // 全局探测：kition --version 包含目标版本前缀即认为可用
  const g = await runCmd('kition', ['--version'], 15000);
  if (g.ok && g.out.includes(VERSION_PREFIX)) {
    // 解析 kition.cmd 背后的真实 cli.js：批处理中转会截断大 JSON stdin，必须 node 直跑
    const w = await runCmd('where', ['kition'], 10000);
    for (const line of w.out.split('\n')) {
      const cmdFile = line.trim();
      if (!cmdFile || !cmdFile.toLowerCase().endsWith('.cmd')) continue;
      try {
        const content = readFileSync(cmdFile, 'utf8');
        const m = content.match(/%dp0%[\\/]+node_modules[\\/]+@kition[\\/]cli[\\/]dist[\\/]cli\.js/i);
        if (m) {
          const js = path.resolve(path.dirname(cmdFile), m[0].replace(/%dp0%[\\/]+/i, ''));
          if (existsSync(js)) { GLOBAL_CLI_JS = js; break; }
        }
      } catch {}
    }
    if (GLOBAL_CLI_JS) { CLI_MODE = 'globalJs'; console.error('[环境] 使用全局 Kition CLI（node 直跑）'); return; }
    CLI_MODE = 'global'; console.error('[环境] 使用全局 Kition CLI（shell 模式，大任务可能不稳定）'); return;
  }
  // 全局自动安装（最长 3 分钟）
  console.error(`[环境] 未检测到 @kition/cli（${VERSION_PREFIX}），正在全局安装，最长等待 3 分钟...`);
  const inst = await runCmd('npm', ['install', '-g', TARGET_CLI, '--registry', NPM_REGISTRY], 180000);
  const g2 = await runCmd('kition', ['--version'], 15000);
  if (inst.ok && g2.ok && g2.out.includes(VERSION_PREFIX)) { CLI_MODE = 'global'; console.error('[环境] 全局安装完成'); return; }
  console.error(inst.timeout ? '[环境] 全局安装超时（3 分钟），回退 npx 模式...' : '[环境] 全局安装失败，回退 npx 模式...');
  CLI_MODE = 'npx';
}

function spawnKition() {
  if (CLI_MODE === 'local') return spawn(process.execPath, [LOCAL_CLI_JS, 'mcp', '--workspace', ENGINE_ROOT], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, KITION_NPM_REGISTRY: NPM_REGISTRY } });
  if (CLI_MODE === 'globalJs') return spawn(process.execPath, [GLOBAL_CLI_JS, 'mcp', '--workspace', ENGINE_ROOT], { stdio: ['pipe', 'pipe', 'pipe'] });
  if (CLI_MODE === 'global') return spawn('kition', ['mcp', '--workspace', ENGINE_ROOT], { stdio: ['pipe', 'pipe', 'pipe'], shell: SHELL_WIN });
  return spawn('npx', ['-y', TARGET_CLI, 'mcp', '--workspace', ENGINE_ROOT], { stdio: ['pipe', 'pipe', 'pipe'], shell: SHELL_WIN, env: { ...process.env, KITION_NPM_REGISTRY: NPM_REGISTRY } });
}

// ---------- 裸 JSON-RPC stdio 客户端（单次会话） ----------
await ensureEnvironment();
const proc = spawnKition();
// npx 模式首次可能需下载，初始化握手最长等待 60 秒，失败视为环境启动失败
const INIT_TIMEOUT_MS = 60000;
let buf = '';
const pending = new Map();
let nextId = 1;
proc.stdout.on('data', (d) => {
  buf += d.toString();
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const l = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!l) continue;
    try {
      const m = JSON.parse(l);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    } catch {}
  }
});
proc.stderr.on('data', (d) => process.env.PSD_ASSET_DEBUG && console.error('[kition]', d.toString().trim().slice(0, 200)));
proc.on('close', (code) => { if (pending.size) { console.error('[失败] kition 进程提前退出 code=' + code + '，还有 ' + pending.size + ' 个未响应请求'); process.exit(1); } });
function rpc(method, params) {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
async function call(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  return { isError: !!r.result?.isError, text: (r.result?.content || []).filter(c => c.type === 'text').map(c => c.text).join('') };
}
function parseJson(text) {
  const m = text.match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : null;
}
function die(msg) { console.error('[失败]', msg); proc.kill(); process.exit(1); }

async function init() {
  const handshake = rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'psd-asset-skill', version: '0.1.0' } });
  const timer = setTimeout(() => { console.error('[失败] 环境启动失败：Kition MCP 初始化超时（60 秒无响应）'); proc.kill(); process.exit(1); }, 60000);
  await handshake;
  clearTimeout(timer);
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
}

// ---------- 业务：图层与效果 ----------
async function findTextLayers(psdPath, eng) {
  eng = eng ?? toEngine(WS, psdPath);
  const doc = parseJson((await call('photo_query', { path: eng })).text);
  const refs = (doc?.objects?.[0]?.fields?.layers || []).map(l => l.object);
  if (!refs.length) { console.error(`[探测] refs 为空 (eng=${eng})`); return []; }
  const q = await call('photo_query', { path: eng, objects: refs, fields: ['name', 'kind'] });
  if (q.isError) { console.error(`[探测] 二次 query 失败: ${q.text.slice(0, 200).replace(/\n/g, ' ')}`); return []; }
  const d = parseJson(q.text);
  const textIds = (d?.objects || []).map(o => ({ id: o.id ?? o.object, ...o.fields })).filter(l => l.kind === 'text');
  const out = [];
  for (const t of textIds) {
    // 独立 inspect 展开 children 取文字内容（避开常驻实例的缓存视图问题）
    const probe = spawnKition();
    const one = makeOneShot(probe);
    const ins = await one('photo_inspect', { path: eng, target: t.id });
    probe.kill();
    if (ins.isError) { console.error(`[探测失败] ${t.id}: ${ins.text.slice(0, 200).replace(/\n/g, ' ')}`); continue; }
    const dd = parseJson(ins.text);
    let content = null;
    (function walk(n) { if (n.text && n.text.text !== undefined && !content) content = n.text; (n.children || []).forEach(walk); })(dd?.details?.layers?.[0] || {});
    console.error(`[探测] ${t.id} content=${JSON.stringify(content)}`);
    out.push({ id: t.id, name: t.name, text: content?.text, font: content?.fontFamily, size: content?.fontSize });
  }
  return out;
}
function makeOneShot(probe) {
  let b = ''; const p = new Map(); let n = 1;
  probe.stdout.on('data', (d) => {
    b += d.toString();
    let i;
    while ((i = b.indexOf('\n')) >= 0) {
      const l = b.slice(0, i).trim(); b = b.slice(i + 1);
      if (!l) continue;
      try { const m = JSON.parse(l); if (m.id && p.has(m.id)) { p.get(m.id)(m); p.delete(m.id); } } catch {}
    }
  });
  const rpc1 = (method, params) => {
    const id = n++;
    return new Promise(r => { p.set(id, r); probe.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  };
  return async (name, args) => {
    await rpc1('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'once', version: '0' } });
    probe.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const r = await rpc1('tools/call', { name, arguments: args });
    return { isError: !!r.result?.isError, text: (r.result?.content || []).filter(c => c.type === 'text').map(c => c.text).join('') };
  };
}
// 素材路径智能解析：兼容带/不带 assets/ 前缀两种入参（按文件存在性判定），返回相对 workspace 的实际路径
function resolveAssetRel(psdPath) {
  const clean = String(psdPath).replace(/\\/g, '/').replace(/^assets\//, '');
  if (existsSync(path.join(WS, clean))) return clean;
  const withPrefix = 'assets/' + clean;
  if (existsSync(path.join(WS, withPrefix))) return withPrefix;
  return clean;
}

function fixColors(obj) {
  if (Array.isArray(obj)) return obj.map(fixColors);
  if (obj && typeof obj === 'object') {
    if (Array.isArray(obj.rgbFloat)) {
      const hex = '#' + obj.rgbFloat.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, '0').toUpperCase()).join('');
      const out = { ...obj };
      delete out.rgbFloat;
      out.rgb = hex;
      return fixColors(out);
    }
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = fixColors(v);
    return out;
  }
  return obj;
}
async function readEffects(psdPath, layerId, eng) {
  eng = eng ?? toEngine(WS, psdPath);
  const probe = spawnKition();
  const one = makeOneShot(probe);
  const ins = await one('photo_inspect', { path: eng, target: layerId });
  probe.kill();
  if (ins.isError) throw new Error(`读取图层失败: ${ins.text.slice(0, 200)}`);
  const d = parseJson(ins.text);
  let node = null;
  (function walk(n) { if (n.id === layerId && !node) node = n; (n.children || []).forEach(walk); })(d?.details?.layers?.[0] || {});
  return fixColors(node?.effects || []);
}
async function listShapeRaster(psdPath, eng) {
  eng = eng ?? toEngine(WS, psdPath);
  const doc = parseJson((await call('photo_inspect', { path: eng })).text);
  const top = doc?.details?.layers?.[0];
  if (!top) return [];
  const rows = [];
  (function walk(n) {
    if (['shape', 'raster'].includes(n.kind)) {
      rows.push({ id: n.id, name: n.name, kind: n.kind, area: Math.round(n.frame?.width || 0) * Math.round(n.frame?.height || 0) });
    }
    (n.children || []).forEach(walk);
  })(top);
  return rows;
}

// ---------- 业务：编辑并导出 ----------
async function editAndRender(psdPathRaw, p) {
  const psdPath = resolveAssetRel(psdPathRaw);
  const base = path.basename(psdPath, path.extname(psdPath));
  const stamp = `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}_${randomUUID().slice(0, 6)}`;
  const relPsd = `out/${base}_${stamp}.psd`;
  mkdir(OUT, { recursive: true });
  await cp(path.join(WS, psdPath), path.join(OUT, `${base}_${stamp}.psd`));

  const engSrc = toEngine(WS, psdPath);
  const steps = [];
  let textColorLayer = null;
  if (p.text != null || p['text-color'] != null) {
    let layerId = p['layer-id'];
    if (!layerId) {
      const texts = await findTextLayers(psdPath);
      if (!texts.length) die(`未找到文字图层: ${psdPath}`);
      layerId = texts[0].id;
      if (p.text != null) console.error(`[自动] 文字层: ${layerId} (${texts[0].name}) 原文: ${texts[0].text} 字体: ${texts[0].font}`);
    }
    if (p.text != null) steps.push({ command: 'text.edit', params: { id: layerId, text: p.text } });
    if (p['text-color'] != null) { textColorLayer = layerId; steps.push({ command: 'text.setStyle', params: { id: layerId, color: { rgb: p['text-color'] } } }); }
  }
  if (p['fill-color'] != null || p['effect-color'] != null) {
    let layerId = p['style-layer-id'];
    let effects;
    if (!layerId) {
      const candidates = (await listShapeRaster(psdPath)).sort((a, b) => b.area - a.area);
      if (p['fill-color'] != null) {
        const t = candidates[0];
        if (!t) die(`未找到可换色图层: ${psdPath}`);
        layerId = t.id;
        effects = await readEffects(psdPath, layerId);
        console.error(`[自动] 主体层: ${layerId} (${t.name})`);
        const overlay = effects.find(e => e.kind === 'colorOverlay');
        if (overlay) overlay.color = { rgb: p['fill-color'] };
        else effects.push({ kind: 'colorOverlay', blend: 'normal', color: { rgb: p['fill-color'] }, opacity: 1, hidden: false });
        steps.push({ command: 'layer.setStyle', params: { id: layerId, effects } });
      }
      if (p['effect-color'] != null) {
        const kind = p['effect-kind'] ?? 'dropShadow';
        let hit = null, effs = null;
        for (const c of candidates) {
          const list = await readEffects(psdPath, c.id);
          const f = list.find(e => e.kind === kind);
          if (f) { hit = c.id; effs = list; f.color = { rgb: p['effect-color'] }; break; }
        }
        if (!hit) die(`没有图层拥有 ${kind} 效果`);
        console.error(`[自动] 效果层: ${hit}`);
        steps.push({ command: 'layer.setStyle', params: { id: hit, effects: effs } });
      }
    } else {
      effects = await readEffects(psdPath, layerId);
      if (p['fill-color'] != null) {
        const overlay = effects.find(e => e.kind === 'colorOverlay');
        if (overlay) overlay.color = { rgb: p['fill-color'] };
        else effects.push({ kind: 'colorOverlay', blend: 'normal', color: { rgb: p['fill-color'] }, opacity: 1, hidden: false });
      }
      if (p['effect-color'] != null) {
        const kind = p['effect-kind'] ?? 'dropShadow';
        const eff = effects.find(e => e.kind === kind);
        if (!eff) die(`图层 ${layerId} 无 ${kind} 效果，现有: ${effects.map(e => e.kind).join(',')}`);
        eff.color = { rgb: p['effect-color'] };
      }
      steps.push({ command: 'layer.setStyle', params: { id: layerId, effects } });
    }
  }
  if (p.width != null || p.height != null) {
    const doc = parseJson((await call('photo_query', { path: engSrc, fields: ['width', 'height'] })).text);
    const f = doc?.objects?.[0]?.fields || {};
    steps.push({ command: 'image.imageSize', params: { width: p.width ?? f.width, height: p.height ?? f.height } });
  }
  if (!steps.length) die('未提供修改参数：--text / --text-color / --fill-color / --effect-color / --width / --height');

  // 产物 eng 路径：OUT 相对引擎根的目录 + 文件名（relPsd 已含 out/ 前缀，勿再叠加）
  const OUT_ENG = path.relative(ENGINE_ROOT, OUT).split(path.sep).join('/');
  const engPsd = `${OUT_ENG}/${base}_${stamp}.psd`;
  const run = await call('photo_run', { path: engPsd, steps, save: true });
  if (run.isError) die(`编辑失败: ${run.text.slice(0, 300)}`);
  const relPng = `out/${base}_${stamp}.png`;
  const ex = await call('photo_export', { path: engPsd, format: 'png', to: `${OUT_ENG}/${base}_${stamp}.png` });
  if (ex.isError) die(`导出失败: ${ex.text.slice(0, 300)}`);
  const info = parseJson(ex.text);
  console.log(JSON.stringify({ psd: path.join(OUT, `${base}_${stamp}.psd`), png: path.join(OUT, `${base}_${stamp}.png`), bytes: info?.bytes ?? null }));
}

// ---------- 子命令 ----------
async function cmdList() {
  const rows = [];
  await (async function walk(dir, base) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const rel = base ? `${base}/${e.name}` : e.name;
      if (e.isDirectory()) { if (e.name === 'out' || e.name === 'node_modules') continue; await walk(path.join(dir, e.name), rel); }
      else if (/\.(psd|psb)$/i.test(e.name)) rows.push(rel);
    }
  })(WS, '');
  for (const r of rows) console.log(r);
}
async function cmdInspect(psdPathRaw) {
  const psdPath = resolveAssetRel(psdPathRaw);
  const eng = toEngine(WS, psdPath);
  const texts = await findTextLayers(psdPath, eng);
  const doc = parseJson((await call('photo_inspect', { path: eng })).text);
  const layers = [];
  (function walk(n, depth) {
    layers.push({ id: n.id, kind: n.kind, name: n.name, depth,
      frame: n.frame ? { x: n.frame.x, y: n.frame.y, width: n.frame.width, height: n.frame.height } : null,
      text: n.text ? { text: n.text.text, font: n.text.fontFamily, size: n.text.fontSize } : undefined });
    (n.children || []).forEach(c => walk(c, depth + 1));
  })(doc?.details?.layers?.[0] || {}, 0);
  console.log(JSON.stringify({
    path: psdPath,
    width: doc?.details?.width, height: doc?.details?.height,
    layers, textLayers: texts,
  }, null, 2));
}

await init();
if (cmd === 'list') await cmdList();
else if (cmd === 'inspect') {
  if (!opts._[0]) die('用法: psd-asset.mjs inspect <assets/相对路径>');
  await cmdInspect(opts._[0]);
} else if (cmd === 'edit') {
  if (!opts._[0]) die('用法: psd-asset.mjs edit <assets/相对路径> --text 文字 [--text-color #hex] [--fill-color #hex] [--effect-color #hex] [--effect-kind dropShadow] [--layer-id layer:N] [--style-layer-id layer:N] [--width N] [--height N]');
  await editAndRender(opts._[0], opts);
} else {
  console.error('子命令: list | inspect <path> | edit <path> [options]');
  console.error('选项: --workspace <目录> --out <目录> --text --text-color --fill-color --effect-color --effect-kind --layer-id --style-layer-id --width --height');
}
proc.kill();
process.exit(0);
