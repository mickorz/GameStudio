// 探 text.setStyle 颜色参数 + colorOverlay 实测 + imageSize 实测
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
async function probe(steps, label) {
  const r = await call('photo_run', { path: 'out/probe.psd', steps, save: false });
  console.log(label, '=>', r.text.slice(0, 300).replace(/\n/g, ' '), '\n');
  return r;
}
async function main() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'p', version: '0' } });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const fs = require('fs');
  fs.copyFileSync('/data/assets/按钮/选择弹窗_按钮_橙.psd', '/data/out/probe.psd');
  // 1. text.setStyle 传非法参数探完整参数表
  await probe([{ command: 'text.setStyle', params: { id: 'layer:8', foo: 1 } }], 'text.setStyle 非法参数提示');
  // 2. 查各层 effects（找 colorOverlay 或空）
  for (const id of ['layer:3', 'layer:4', 'layer:8']) {
    const ins = await call('photo_inspect', { path: 'out/probe.psd', target: id });
    const d = JSON.parse(ins.text.match(/\{[\s\S]*\}/)[0]);
    const walk = (n) => {
      if (n.effects && n.effects.length) console.log(id, n.id || '', 'effects:', JSON.stringify(n.effects).slice(0, 400));
      (n.children || []).forEach(walk);
    };
    walk(d.details.layers[0]);
    const topHas = d.details.layers[0].effects;
    if (!topHas || !topHas.length) console.log(id, '顶层/children 无 effects（或已在上方输出）');
  }
  // 3. imageSize 实测
  await probe([{ command: 'image.imageSize', params: { width: 300, height: 180 } }], 'imageSize 300x180');
  proc.kill();
  process.exit(0);
}
main();
