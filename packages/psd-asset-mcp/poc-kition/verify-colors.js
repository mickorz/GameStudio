// 验证产物：文字颜色 + colorOverlay + dropShadow 颜色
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
function rpc(method, params) {
  const id = nextId++;
  return new Promise(r => {
    pending.set(id, r);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
async function call(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  return { isError: r.result?.isError, text: (r.result?.content || []).filter(c => c.type === 'text').map(c => c.text).join('') };
}
function rgbToHex(c) {
  if (!c) return null;
  if (c.rgb) return c.rgb;
  if (Array.isArray(c.rgbFloat)) return '#' + c.rgbFloat.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, '0').toUpperCase()).join('');
  return JSON.stringify(c);
}
async function main() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'p', version: '0' } });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const target = process.argv[2] || 'out/选择弹窗_按钮_橙_20261229073851.psd';
  const ins = await call('photo_inspect', { path: target, target: 'layer:8' });
  const d = JSON.parse(ins.text.match(/\{[\s\S]*\}/)[0]);
  let textNode = null, shapeNode = null;
  const walk = (n) => {
    if (n.id === 'layer:8' && !textNode) textNode = n;
    if (n.id === 'layer:4' && !shapeNode) shapeNode = n;
    (n.children || []).forEach(walk);
  };
  walk(d.details.layers[0]);
  const out = {
    文字: textNode?.text?.text,
    文字颜色: rgbToHex(textNode?.text?.color),
    shape效果: (shapeNode?.effects || []).map(e => ({ kind: e.kind, color: rgbToHex(e.color), hidden: e.hidden })),
  };
  console.log(JSON.stringify(out, null, 1));
  proc.kill();
  process.exit(0);
}
main();
