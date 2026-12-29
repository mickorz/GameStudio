// 全层扫描：每层的 kind/可见效果/颜色，定位视觉主体
const { spawn } = require('child_process');
const proc = spawn('npx', ['-y', '@kition/cli', 'mcp', '--workspace', '/data'], { stdio: ['pipe','pipe','pipe'] });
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
function rgbToHex(c) {
  if (!c) return null;
  if (c.rgb) return c.rgb;
  if (Array.isArray(c.rgbFloat)) return '#' + c.rgbFloat.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, '0').toUpperCase()).join('');
  return null;
}
async function call(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  return { isError: r.result?.isError, text: (r.result?.content || []).filter(c => c.type === 'text').map(c => c.text).join('') };
}
function rpc(method, params) {
  const id = nextId++;
  return new Promise(r => {
    pending.set(id, r);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
async function main() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'p', version: '0' } });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const target = process.argv[2] || 'out/选择弹窗_按钮_橙_20261229074059.psd';
  const ins = await call('photo_inspect', { path: target, target: 'layer:1' });
  const d = JSON.parse(ins.text.match(/\{[\s\S]*\}/)[0]);
  const rows = [];
  const walk = (n, depth) => {
    rows.push({
      id: n.id, depth, kind: n.kind, name: n.name,
      frame: n.frame ? `${Math.round(n.frame.width)}x${Math.round(n.frame.height)}@${Math.round(n.frame.x)},${Math.round(n.frame.y)}` : '',
      hidden: n.hidden,
      effects: (n.effects || []).filter(e => !e.hidden).map(e => `${e.kind}:${rgbToHex(e.color)}`).join(' ') || '-',
    });
    (n.children || []).forEach(c => walk(c, depth + 1));
  };
  walk(d.details.layers[0], 0);
  for (const r of rows) console.log(`${'  '.repeat(r.depth)}${r.id} [${r.kind}] ${r.name} ${r.frame} hidden=${r.hidden} 效果: ${r.effects}`);
  proc.kill();
  process.exit(0);
}
main();
