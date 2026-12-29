// 策略 C：完整写回 + rgbFloat 颜色转 hex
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
// 递归把 rgbFloat 转 rgb hex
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
async function main() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'p', version: '0' } });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const fs = require('fs');
  fs.copyFileSync('/data/assets/按钮/选择弹窗_按钮_橙.psd', '/data/out/probe.psd');

  const ins = await call('photo_inspect', { path: 'out/probe.psd', target: 'layer:4' });
  const d = JSON.parse(ins.text.match(/\{[\s\S]*\}/)[0]);
  let shapeNode = null;
  const walk = (n) => { if (n.id === 'layer:4') shapeNode = n; (n.children || []).forEach(walk); };
  walk(d.details.layers[0]);
  const effects = fixColors(shapeNode.effects || []);

  // 改 colorOverlay（无则新增）
  const overlay = effects.find(e => e.kind === 'colorOverlay');
  if (overlay) overlay.color = { rgb: '#53AAFC' };
  else effects.push({ kind: 'colorOverlay', blend: 'normal', color: { rgb: '#53AAFC' }, opacity: 1, hidden: false });

  let r = await call('photo_run', { path: 'out/probe.psd', steps: [{ command: 'layer.setStyle', params: { id: 'layer:4', effects } }], save: true });
  console.log('C.完整写回+hex颜色+colorOverlay =>', r.isError ? 'FAIL ' + r.text.slice(0, 500).replace(/\n/g, ' ') : 'OK ' + r.text.slice(0, 160).replace(/\n/g, ' '), '\n');

  r = await call('photo_export', { path: 'out/probe.psd', format: 'png', to: 'out/probe-overlay-c.png' });
  console.log('导出 =>', r.isError ? 'FAIL' : r.text.slice(0, 140).replace(/\n/g, ' '));
  proc.kill();
  process.exit(0);
}
main();
