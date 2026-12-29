// 实测：文字颜色 + colorOverlay 效果色（读-改-写回）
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

  // 1. 文字颜色：text.setStyle color
  let r = await call('photo_run', { path: 'out/probe.psd', steps: [{ command: 'text.setStyle', params: { id: 'layer:8', color: { rgb: '#00FF00' } } }], save: false });
  console.log('1.文字颜色 =>', r.isError ? 'FAIL ' + r.text.slice(0, 250) : 'OK ' + r.text.slice(0, 150).replace(/\n/g, ' '), '\n');

  // 2. 读 shape 层(圆角矩形)完整 effects
  const ins = await call('photo_inspect', { path: 'out/probe.psd', target: 'layer:4' });
  const d = JSON.parse(ins.text.match(/\{[\s\S]*\}/)[0]);
  let shapeNode = null;
  const walk = (n) => { if (n.id === 'layer:4') shapeNode = n; (n.children || []).forEach(walk); };
  walk(d.details.layers[0]);
  const effects = shapeNode.effects || [];
  console.log('2.shape层 effects kinds:', effects.map(e => e.kind).join(','), '\n');

  // 3. colorOverlay 换色：现有效果里找 colorOverlay 改色；没有则新增一个
  let newEffects;
  const overlay = effects.find(e => e.kind === 'colorOverlay');
  if (overlay) {
    overlay.color = { rgb: '#53AAFC' };
    newEffects = effects;
  } else {
    newEffects = [...effects, { kind: 'colorOverlay', blend: 'normal', color: { rgb: '#53AAFC' }, opacity: 1, hidden: false }];
  }
  r = await call('photo_run', { path: 'out/probe.psd', steps: [{ command: 'layer.setStyle', params: { id: 'layer:4', effects: newEffects } }], save: false });
  console.log('3.colorOverlay换色 =>', r.isError ? 'FAIL ' + r.text.slice(0, 350) : 'OK ' + r.text.slice(0, 180).replace(/\n/g, ' '), '\n');

  // 4. 导出 PNG 验证视觉效果
  r = await call('photo_export', { path: 'out/probe.psd', format: 'png', to: 'out/probe-color-test.png' });
  console.log('4.导出 =>', r.isError ? 'FAIL' : r.text.slice(0, 150).replace(/\n/g, ' '));
  proc.kill();
  process.exit(0);
}
main();
