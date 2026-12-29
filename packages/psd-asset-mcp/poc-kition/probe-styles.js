// 探索 styles 字段与全部命令清单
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
  for (const id of ['layer:8', 'layer:4']) {
    const r = await call('photo_query', { path: 'out/probe.psd', objects: [id], fields: ['styles', 'styleSettings', 'kind'] });
    console.log(id, 'styles =>', r.text.slice(0, 600).replace(/\n/g, ' '), '\n');
  }
  const r = await call('photo_commands', { path: 'out/probe.psd' });
  const ids = [...r.text.matchAll(/"id":"((?:layer|text|image|edit|filter)\.[a-zA-Z]+)"/g)].map(m => m[1]);
  console.log('全部命令:', ids.join(' '));
  proc.kill();
  process.exit(0);
}
main();
