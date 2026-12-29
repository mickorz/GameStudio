// MCP 链路演示：inspect -> text.edit 改文字 -> export PNG
// 目标：选择弹窗_按钮_橙.psd，文字改为「测试修改文本」，导出 PNG
const { spawn } = require('child_process');
const proc = spawn('npx', ['-y', '@kition/cli', 'mcp', '--workspace', '/root/psd-asset-mcp/assets'], { stdio: ['pipe','pipe','pipe'], shell: true });
let buf = ''; const pending = new Map(); let nextId = 1;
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
    } catch (e) {}
  }
});
proc.stderr.on('data', (d) => console.error('[stderr]', d.toString().trim().slice(0, 200)));
function rpc(method, params) {
  const id = nextId++;
  return new Promise(r => {
    pending.set(id, r);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
async function call(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  const out = [];
  for (const c of r.result?.content || []) {
    if (c.type === 'text') out.push(c.text);
    else out.push(`[${c.type}] ${(c.data || '').length} chars`);
  }
  return { isError: r.result?.isError, text: out.join('\n') };
}
const PSD = '按钮/选择弹窗_按钮_橙.psd';
async function main() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'psd-asset-mcp', version: '0.1.0' } });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  // 1. inspect：确认图层与文字（depth 展开组内图层）
  const ins = await call('photo_inspect', { path: PSD, target: 'layer:1' });
  console.log('== inspect isError:', ins.isError);
  if (ins.isError) { console.log(ins.text.slice(0, 400)); }
  const m = ins.text.match(/\{.*\}/s);
  if (m) {
    const d = JSON.parse(m[0]);
    console.log('  画布:', d.details.width, 'x', d.details.height);
    for (const l of d.details?.layers || []) {
      console.log('  图层:', l.id, l.kind, l.name, l.text ? (`文字="${l.text.text}" 字体=${l.text.fontFamily} 字号=${l.text.fontSize}`) : '');
    }
  }

  // 2. 改文字为「测试修改文本」（layer:3 为文字层，inspect 后确认）
  const run = await call('photo_run', { path: PSD, steps: [{ command: 'text.edit', params: { id: 'layer:3', text: '测试修改文本' } }], save: true });
  console.log('== text.edit isError:', run.isError);
  console.log(run.text.slice(0, 300));

  // 3. 导出 PNG
  const ex = await call('photo_export', { path: PSD, format: 'png', to: 'out/选择弹窗_按钮_橙_测试修改文本.png' });
  console.log('== export isError:', ex.isError, ex.text.slice(0, 250));

  proc.kill(); process.exit(0);
}
main().catch(e => { console.error('FAIL', e); proc.kill(); process.exit(1); });
