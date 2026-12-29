// 探索 photo_query：查组内子图层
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
  for (const c of r.result?.content || []) if (c.type === 'text') out.push(c.text);
  return { isError: r.result?.isError, text: out.join('\n') };
}
const PSD = '按钮/选择弹窗_按钮_橙.psd';
async function main() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'poc', version: '0.1.0' } });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  // 先空参调用看 photo_query 的参数说明
  const q1 = await call('photo_query', { path: PSD });
  console.log('== query 空参 isError:', q1.isError);
  const jm = q1.text.match(/\{[\s\S]*\}/);
  let layerIds = [];
  if (jm) {
    const d = JSON.parse(jm[0]);
    const layers = d.objects?.[0]?.fields?.layers || [];
    layerIds = layers.map(l => l.object);
    console.log('图层引用:', JSON.stringify(layers));
  }
  // 用 objects + fields 查每个图层的 name/kind/text
  const q2 = await call('photo_query', { path: PSD, objects: layerIds, fields: ['name', 'kind', 'text'] });
  console.log('== query fields isError:', q2.isError);
  console.log(q2.text.slice(0, 1200));

  proc.kill(); process.exit(0);
}
main().catch(e => { console.error('FAIL', e); proc.kill(); process.exit(1); });
