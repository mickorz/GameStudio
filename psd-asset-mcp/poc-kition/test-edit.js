// 测试 photo_commands + photo_run(改文字) + photo_export(PNG)
const { spawn } = require('child_process');
const fs = require('fs');

const proc = spawn('npx', ['-y', '@kition/cli', 'mcp', '--workspace', './assets'], {
  stdio: ['pipe', 'pipe', 'pipe'], shell: true,
});
let buf = '';
const pending = new Map();
let nextId = 1;
proc.stdout.on('data', (d) => {
  buf += d.toString();
  let idx;
  while ((idx = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    try {
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    } catch (e) {}
  }
});
proc.stderr.on('data', (d) => console.error('[stderr]', d.toString().trim().slice(0, 300)));

function rpc(method, params) {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
async function call(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  const out = [];
  for (const c of r.result?.content || []) {
    if (c.type === 'text') out.push(c.text);
    else out.push(`[${c.type}] ${String(c.data || '').slice(0, 60)}...`);
  }
  return { isError: r.result?.isError, text: out.join('\n') };
}

async function main() {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'poc', version: '0.1.0' } });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  // 1. 看可用命令
  const cmds = await call('photo_commands', { path: 'photoshop-compound-text.psd' });
  console.log('== commands isError:', cmds.isError);
  console.log(cmds.text.slice(0, 800));

  proc.kill(); process.exit(0);
}
main().catch((e) => { console.error('FAIL', e); proc.kill(); process.exit(1); });
