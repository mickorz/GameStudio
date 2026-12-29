// PSD Asset MCP Server
// HTTP(Streamable HTTP) 暴露 6 个工具，底层通过 stdio 连接 Kition MCP（photo kit）驱动 PSD 读写。
// 约定：assets/ 原始素材只读；修改产物统一另存到 out/，通过 GET /out/<file> 下载。
// 路径约定：工具入参 path 均为相对 PSD_ASSET_ROOT 的路径（如 assets/按钮/xx.psd、out/xx.png），
// Kition workspace 即 PSD_ASSET_ROOT，因此相对路径可直接透传。
import express from 'express';
import { createHash, randomUUID } from 'node:crypto';
import { cp, mkdir, readdir, readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { z } from 'zod';

const ROOT = process.env.PSD_ASSET_ROOT || '/root/psd-asset-mcp';
const ASSETS_DIR = path.join(ROOT, 'assets');
const OUT_DIR = path.join(ROOT, 'out');
const PORT = Number(process.env.PORT || 8808);

// ---------- 写操作互斥队列 ----------
// Kition 引擎单进程内有文档状态缓存，并发事务会交错污染；写操作（副本另存→修改→导出）必须事务级串行
let writeChain = Promise.resolve();
function serializedWrite(fn) {
  const p = writeChain.then(fn);
  writeChain = p.catch(() => {});
  return p;
}

// ---------- Kition stdio client（常驻，惰性连接） ----------
let kition = null;
async function kitionCall(name, args) {
  if (!kition) {
    const transport = new StdioClientTransport({
      command: 'npx',
      args: ['-y', '@kition/cli', 'mcp', '--workspace', ROOT],
      env: { ...process.env, KITION_NPM_REGISTRY: 'https://registry.npmmirror.com' },
    });
    kition = new Client({ name: 'psd-asset-mcp', version: '0.1.0' });
    await kition.connect(transport);
  }
  const r = await kition.callTool({ name, arguments: args });
  const texts = (r.content || []).filter(c => c.type === 'text').map(c => c.text);
  return { isError: !!r.isError, text: texts.join('\n'), raw: r };
}
function parseJson(text) {
  const m = text.match(/\{[\s\S]*\}/);
  return m ? JSON.parse(m[0]) : null;
}

// 一次性 kition 调用：独立进程，避免常驻实例的文档缓存影响（kition 会缓存首次打开的视图树）
async function kitionCallOnce(name, args) {
  const transport = new StdioClientTransport({
    command: 'npx',
    args: ['-y', '@kition/cli', 'mcp', '--workspace', ROOT],
    env: { ...process.env, KITION_NPM_REGISTRY: 'https://registry.npmmirror.com' },
  });
  const c = new Client({ name: 'psd-asset-mcp-once', version: '0.1.0' });
  await c.connect(transport);
  try {
    const r = await c.callTool({ name, arguments: args });
    const texts = (r.content || []).filter(x => x.type === 'text').map(x => x.text);
    return { isError: !!r.isError, text: texts.join('\n'), raw: r };
  } finally { await c.close().catch(() => {}); }
}

// ---------- 资源发现 ----------
async function listPsdFiles(dir = ASSETS_DIR, base = 'assets') {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = path.posix.join(base, entry.name);
    if (entry.isDirectory()) out.push(...(await listPsdFiles(path.join(dir, entry.name), rel)));
    else if (/\.(psd|psb)$/i.test(entry.name)) out.push(rel);
  }
  return out;
}
async function loadIndex() {
  const p = path.join(ASSETS_DIR, '素材索引.json');
  if (!existsSync(p)) return null;
  return JSON.parse(await readFile(p, 'utf8'));
}

async function resolvePsdMetadata(index, psdPath) {
  const assets = index?.assets || [];
  const normalize = value => String(value || '').replaceAll('\\', '/').replace(/^assets\//, '');
  const relativePsd = normalize(psdPath);
  const stem = path.posix.basename(relativePsd, path.posix.extname(relativePsd));
  // 优先使用素材索引明确维护的 mcp_path；旧索引才按与 PNG 同目录同名的 stem 兼容关联。
  const explicit = assets.find(asset => normalize(asset.psd?.mcp_path) === relativePsd);
  const legacy = assets.find(asset => path.posix.basename(normalize(asset.file), path.posix.extname(normalize(asset.file))) === stem);
  return explicit || legacy || null;
}

async function sha256Of(relativePath) {
  const content = await readFile(path.join(ROOT, relativePath));
  return createHash('sha256').update(content).digest('hex');
}

async function psdAssetView(psdPath, meta) {
  const psd = meta?.psd || {};
  const actual_sha256 = await sha256Of(psdPath);
  const expected_sha256 = psd.source_sha256 || null;
  const index_status = !meta || !psd.mcp_path
    ? 'unmapped'
    : !expected_sha256
      ? 'unverified'
      : expected_sha256 === actual_sha256
        ? 'mapped'
        : 'stale';
  const route_allowed = index_status === 'mapped';
  const reason = index_status === 'mapped'
    ? null
    : index_status === 'unmapped'
      ? 'PSD 未配置业务映射，需确认素材语义、facts 与可编辑能力。'
      : index_status === 'unverified'
        ? 'PSD 映射缺少 source_sha256，需 inspect_asset 后确认当前文件。'
        : 'PSD 源文件指纹已变化，需重新 inspect_asset 并确认图层映射。';
  return {
    path: psdPath,
    id: meta?.id ?? null,
    name: meta?.name ?? path.basename(psdPath),
    category: meta?.category ?? path.dirname(psdPath).replace('assets/', ''),
    linked_png: meta?.file ?? null,
    facts_path: psd.facts_path ?? null,
    semantic_tags: psd.semantic_tags ?? meta?.tags ?? [],
    editable_operations: psd.editable_operations ?? [],
    actual_sha256,
    expected_sha256,
    index_status,
    route_allowed,
    reason,
  };
}

// ---------- 图层查询：找文字层 ---------- ----------
// photo_query 的 text 字段返回 asset 引用而非内容；文字内容需用 photo_inspect target 展开 children 树获取
async function findTextLayers(psdPath) {
  const doc = parseJson((await kitionCall('photo_query', { path: psdPath })).text);
  const refs = (doc?.objects?.[0]?.fields?.layers || []).map(l => l.object);
  if (!refs.length) return [];
  const q = await kitionCall('photo_query', { path: psdPath, objects: refs, fields: ['name', 'kind'] });
  const d = parseJson(q.text);
  const textIds = (d?.objects || []).map(o => ({ id: o.id ?? o.object, ...o.fields })).filter(l => l.kind === 'text');
  const out = [];
  for (const t of textIds) {
    const ins = await kitionCallOnce('photo_inspect', { path: psdPath, target: t.id });
    const dd = parseJson(ins.text);
    let content = null;
    (function walk(n) { if (n.text && n.text.text !== undefined && !content) content = n.text; (n.children || []).forEach(walk); })(dd?.details?.layers?.[0] || {});
    out.push({ id: t.id, name: t.name, text: content?.text, font: content?.fontFamily, size: content?.fontSize });
  }
  return out;
}

// 全部 shape/raster 图层（id/kind/name/frame面积），用于选择换色目标层
// 基于 inspect target 根组：无 target 的 inspect 不含 children，group 展开才有子层 frame
async function listLayers(psdPath) {
  const doc = parseJson((await kitionCall('photo_inspect', { path: psdPath })).text);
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

// 递归把 rgbFloat 颜色转 rgb hex（inspect 读出的浮点颜色无法直接写回）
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

// 读图层完整 effects（inspect target 展开 children 找到节点）
async function readEffects(psdPath, layerId) {
  const ins = await kitionCallOnce('photo_inspect', { path: psdPath, target: layerId });
  if (ins.isError) throw new Error(`读取图层失败: ${ins.text.slice(0, 200)}`);
  const d = parseJson(ins.text);
  let node = null;
  (function walk(n) { if (n.id === layerId && !node) node = n; (n.children || []).forEach(walk); })(d?.details?.layers?.[0] || {});
  return fixColors(node?.effects || []);
}

// ---------- 公共：编辑并导出（原始 PSD 只读，副本另存 out/） ----------
async function editAndRender(psdPath, properties) {
  const base = path.basename(psdPath, path.extname(psdPath));
  const stamp = `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}_${randomUUID().slice(0, 6)}`;
  const relPsd = `out/${base}_${stamp}.psd`;
  await mkdir(OUT_DIR, { recursive: true });
  await cp(path.join(ROOT, psdPath), path.join(ROOT, relPsd));

  // 组装 steps：文字 / 文字颜色 / 效果与填充换色 / 画布尺寸
  const steps = [];
  if (properties.text != null) {
    let layerId = properties.layerId;
    if (!layerId) {
      const texts = await findTextLayers(psdPath);
      if (!texts.length) throw new Error(`未找到文字图层: ${psdPath}`);
      layerId = texts[0].id;
    }
    steps.push({ command: 'text.edit', params: { id: layerId, text: properties.text } });
  }
  if (properties.textColor != null) {
    let layerId = properties.layerId;
    if (!layerId) {
      const texts = await findTextLayers(psdPath);
      if (!texts.length) throw new Error(`未找到文字图层: ${psdPath}`);
      layerId = texts[0].id;
    }
    steps.push({ command: 'text.setStyle', params: { id: layerId, color: { rgb: properties.textColor } } });
  }
  if (properties.fillColor != null || properties.effectColor != null) {
    let layerId = properties.styleLayerId ?? properties.layerId;
    let effects;
    if (!layerId) {
      // 启发式：视觉主体 = 面积最大的可见 shape/raster 层（渐变质感常为位图层，colorOverlay 可保留明暗只换色相）
      const layers = await listLayers(psdPath);
      const candidates = layers.filter(l => ['shape', 'raster'].includes(l.kind)).sort((a, b) => b.area - a.area);
      if (properties.fillColor != null) {
        const target = candidates[0];
        if (!target) throw new Error(`未找到可换色的图层: ${psdPath}`);
        layerId = target.id;
        effects = await readEffects(psdPath, layerId);
        const overlay = effects.find(e => e.kind === 'colorOverlay');
        if (overlay) overlay.color = { rgb: properties.fillColor };
        else effects.push({ kind: 'colorOverlay', blend: 'normal', color: { rgb: properties.fillColor }, opacity: 1, hidden: false });
        steps.push({ command: 'layer.setStyle', params: { id: layerId, effects } });
      }
      if (properties.effectColor != null) {
        // 效果颜色：定位拥有该效果的层（默认 dropShadow）
        const kind = properties.effectKind ?? 'dropShadow';
        let effLayer = null, effs = null;
        for (const c of candidates) {
          const list = await readEffects(psdPath, c.id);
          const hit = list.find(e => e.kind === kind);
          if (hit) { effLayer = c.id; effs = list; hit.color = { rgb: properties.effectColor }; break; }
        }
        if (!effLayer) throw new Error(`没有图层拥有 ${kind} 效果，无法改效果颜色: ${psdPath}`);
        steps.push({ command: 'layer.setStyle', params: { id: effLayer, effects: effs } });
      }
    } else {
      effects = await readEffects(psdPath, layerId);
      if (properties.fillColor != null) {
        const overlay = effects.find(e => e.kind === 'colorOverlay');
        if (overlay) overlay.color = { rgb: properties.fillColor };
        else effects.push({ kind: 'colorOverlay', blend: 'normal', color: { rgb: properties.fillColor }, opacity: 1, hidden: false });
      }
      if (properties.effectColor != null) {
        const kind = properties.effectKind ?? 'dropShadow';
        const eff = effects.find(e => e.kind === kind);
        if (!eff) throw new Error(`图层 ${layerId} 无 ${kind} 效果，现有: ${effects.map(e => e.kind).join(',')}`);
        eff.color = { rgb: properties.effectColor };
      }
      steps.push({ command: 'layer.setStyle', params: { id: layerId, effects } });
    }
  }
  if (properties.width != null || properties.height != null) {
    const doc = parseJson((await kitionCall('photo_query', { path: psdPath, fields: ['width', 'height'] })).text);
    const f = doc?.objects?.[0]?.fields || {};
    steps.push({
      command: 'image.imageSize',
      params: { width: properties.width ?? f.width, height: properties.height ?? f.height },
    });
  }
  if (!steps.length) throw new Error('properties 为空：支持 text / textColor / fillColor / effectColor(+effectKind/styleLayerId) / width / height / layerId');

  const run = await kitionCall('photo_run', { path: relPsd, steps, save: true });
  if (run.isError) throw new Error(`编辑失败: ${run.text.slice(0, 300)}`);

  const relPng = `out/${base}_${stamp}.png`;
  const ex = await kitionCall('photo_export', { path: relPsd, format: 'png', to: relPng });
  if (ex.isError) throw new Error(`导出失败: ${ex.text.slice(0, 300)}`);
  const exInfo = parseJson(ex.text);

  return {
    psdPath: relPsd, pngPath: relPng,
    psdUrl: `http://localhost:${PORT}/${relPsd.split('/').map(encodeURIComponent).join('/')}`,
    pngUrl: `http://localhost:${PORT}/${relPng.split('/').map(encodeURIComponent).join('/')}`,
    bytes: exInfo?.bytes ?? null,
    changed: run.text.slice(0, 200),
  };
}

// ---------- MCP Server（工厂：无状态模式每请求新建） ----------
function createServer() {
  const server = new McpServer({ name: 'psd-asset-mcp', version: '0.1.0' });

  server.registerTool('list_assets', {
    description: '查询 PSD 资源库：返回所有 PSD 模板（含素材索引元数据）',
    inputSchema: {},
  }, async () => {
    const files = await listPsdFiles();
    const index = await loadIndex();
    const assets = await Promise.all(files.map(async file => psdAssetView(file, await resolvePsdMetadata(index, file))));
    return { content: [{ type: 'text', text: JSON.stringify({ total: assets.length, assets }, null, 2) }] };
  });

  server.registerTool('inspect_asset', {
    description: '获取 PSD 图层结构：图层树、文字层（内容/字体/字号）、画布尺寸',
    inputSchema: { path: z.string().describe('素材相对路径（相对服务根目录），来自 list_assets') },
  }, async ({ path: p }) => {
    // 顺序关键：先 findTextLayers（首次打开文档为展开视图，能拿到文字内容），再做无 target 的整体 inspect（会污染缓存）
    const texts = await findTextLayers(p);
    const ins = await kitionCall('photo_inspect', { path: p });
    if (ins.isError) return { content: [{ type: 'text', text: 'inspect 失败: ' + ins.text }], isError: true };
    const doc = parseJson(ins.text);
    const info = {
      path: p,
      width: doc?.details?.width, height: doc?.details?.height,
      layers: doc?.details?.layers?.map(l => ({ id: l.id, kind: l.kind, name: l.name, frame: l.frame })),
      textLayers: texts.map(t => ({ id: t.id, name: t.name, text: t.text, font: t.font, size: t.size })),
    };
    return { content: [{ type: 'text', text: JSON.stringify(info, null, 2) }] };
  });

  server.registerTool('preview_asset', {
    description: '返回原始资源预览 PNG（只读，不改原件）',
    inputSchema: { path: z.string().describe('素材相对路径') },
  }, async ({ path: p }) => {
    const base = path.basename(p, path.extname(p));
    await mkdir(OUT_DIR, { recursive: true });
    const relPng = `out/preview_${base}.png`;
    const ex = await kitionCall('photo_export', { path: p, format: 'png', to: relPng });
    if (ex.isError) return { content: [{ type: 'text', text: '预览失败: ' + ex.text }], isError: true };
    return { content: [{ type: 'text', text: JSON.stringify({ previewPath: relPng, previewUrl: `http://localhost:${PORT}/${relPng.split('/').map(encodeURIComponent).join('/')}` }) }] };
  });

  server.registerTool('edit_asset', {
    description: '修改 PSD（文字/文字颜色/主体换色/效果颜色/画布尺寸）并另存副本，返回副本 PSD 与 PNG 下载地址。原始素材只读。',
    inputSchema: {
      path: z.string().describe('素材相对路径'),
      properties: z.object({
        text: z.string().optional().describe('新文字内容'),
        layerId: z.string().optional().describe('文字图层 id（不传取第一个文字层）'),
        textColor: z.string().optional().describe('文字颜色，如 #FF0000'),
        fillColor: z.string().optional().describe('主体换色（colorOverlay 手法，如 #53AAFC）'),
        effectColor: z.string().optional().describe('效果颜色（配合 effectKind，默认改 dropShadow）'),
        effectKind: z.string().optional().describe('要改颜色的效果类型：dropShadow/innerShadow/outerGlow/stroke/colorOverlay/gradientOverlay 等'),
        styleLayerId: z.string().optional().describe('换色/改效果的目标图层（不传取第一个 shape 层）'),
        width: z.number().optional().describe('画布宽'),
        height: z.number().optional().describe('画布高'),
      }).describe('要修改的属性'),
    },
  }, async ({ path: p, properties }) => {
    const r = await serializedWrite(() => editAndRender(p, properties));
    return { content: [{ type: 'text', text: JSON.stringify(r, null, 2) }] };
  });

  server.registerTool('render_asset', {
    description: '修改 PSD 并渲染，直接返回 PNG 图片内容（base64）与下载地址',
    inputSchema: {
      path: z.string().describe('素材相对路径'),
      properties: z.object({
        text: z.string().optional(),
        layerId: z.string().optional(),
        textColor: z.string().optional(),
        fillColor: z.string().optional(),
        effectColor: z.string().optional(),
        effectKind: z.string().optional(),
        styleLayerId: z.string().optional(),
        width: z.number().optional(),
        height: z.number().optional(),
      }).describe('要修改的属性'),
    },
  }, async ({ path: p, properties }) => {
    const r = await serializedWrite(() => editAndRender(p, properties));
    const data = await readFile(path.join(ROOT, r.pngPath));
    return { content: [
      { type: 'image', data: data.toString('base64'), mimeType: 'image/png' },
      { type: 'text', text: JSON.stringify({ psdUrl: r.psdUrl, pngUrl: r.pngUrl, bytes: r.bytes }) },
    ] };
  });

  server.registerTool('export_asset', {
    description: '导出修改后的 PSD 与 PNG（副本另存），返回下载地址',
    inputSchema: { path: z.string().describe('产物 PSD 相对路径（out/ 下），来自 edit_asset 返回') },
  }, async ({ path: p }) => {
    const abs = path.join(ROOT, p);
    if (!existsSync(abs)) return { content: [{ type: 'text', text: `文件不存在: ${p}` }], isError: true };
    const st = await stat(abs);
    const png = p.replace(/\.psd$/i, '.png');
    return { content: [{ type: 'text', text: JSON.stringify({
      psdUrl: `http://localhost:${PORT}/${p.split('/').map(encodeURIComponent).join('/')}`,
      pngUrl: existsSync(path.join(ROOT, png)) ? `http://localhost:${PORT}/${png.split('/').map(encodeURIComponent).join('/')}` : null,
      bytes: st.size,
    }) }] };
  });

  return server;
}

// ---------- HTTP ----------
const app = express();
app.use(express.json());
app.use('/out', express.static(OUT_DIR));

// Streamable HTTP（无状态模式：每请求新建 server+transport）
app.post('/mcp', async (req, res) => {
  const server = createServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => { transport.close().catch(() => {}); server.close().catch(() => {}); });
  try { await server.connect(transport); await transport.handleRequest(req, res, req.body); }
  catch (e) { if (!res.headersSent) res.status(500).json({ error: String(e) }); }
});
app.get('/health', (_q, r) => r.json({ ok: true, root: ROOT }));

app.listen(PORT, '0.0.0.0', () => console.log(`psd-asset-mcp listening on :${PORT}`));
