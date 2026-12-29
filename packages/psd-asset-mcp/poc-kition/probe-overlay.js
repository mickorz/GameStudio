// colorOverlay 写入策略：完整错误分析 + 最小化字段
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
  const effects = shapeNode.effects || [];

  // 策略 A：全部效果最小化字段（剔除 contour 等），加 colorOverlay
  const minimal = effects.map(e => {
    const core = { kind: e.kind, blend: e.blend || 'normal', color: e.color, opacity: e.opacity, hidden: e.hidden };
    if (e.kind === 'bevelEmboss') {
      return { kind: e.kind, blend: e.blend || 'normal', opacity: e.opacity, hidden: e.hidden,
        angle: e.angle, altitude: e.altitude, depth: e.depth,
        highlight: e.highlight, shadow: e.shadow, highlightColor: e.highlightColor, shadowColor: e.shadowColor };
    }
    if (e.distance != null) core.distance = e.distance;
    return core;
  });
  minimal.push({ kind: 'colorOverlay', blend: 'normal', color: { rgb: '#53AAFC' }, opacity: 1, hidden: false });

  let r = await call('photo_run', { path: 'out/probe.psd', steps: [{ command: 'layer.setStyle', params: { id: 'layer:4', effects: minimal } }], save: false });
  console.log('A.最小化字段+colorOverlay =>', r.isError ? 'FAIL ' + r.text.slice(0, 600).replace(/\n/g, ' ') : 'OK ' + r.text.slice(0, 150).replace(/\n/g, ' '), '\n');

  // 策略 B（A 失败时）：只有 colorOverlay 一个效果
  if (r.isError) {
    r = await call('photo_run', { path: 'out/probe.psd', steps: [{ command: 'layer.setStyle', params: { id: 'layer:4', effects: [{ kind: 'colorOverlay', blend: 'normal', color: { rgb: '#53AAFC' }, opacity: 1, hidden: false }] } }], save: false });
    console.log('B.仅colorOverlay =>', r.isError ? 'FAIL ' + r.text.slice(0, 500).replace(/\n/g, ' ') : 'OK ' + r.text.slice(0, 150).replace(/\n/g, ' '), '\n');
  }

  // 导出看效果
  r = await call('photo_export', { path: 'out/probe.psd', format: 'png', to: 'out/probe-overlay.png' });
  console.log('导出 =>', r.isError ? 'FAIL' : r.text.slice(0, 130).replace(/\n/g, ' '));
  proc.kill();
  process.exit(0);
}
main();
