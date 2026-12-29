// 测试 Kition MCP stdio server：initialize -> tools/list -> photo_inspect
const { spawn } = require('child_process');

const proc = spawn('npx', ['-y', '@kition/cli', 'mcp', '--workspace', './assets'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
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
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    } catch (e) { /* 忽略非 JSON 行 */ }
  }
});

proc.stderr.on('data', (d) => console.error('[stderr]', d.toString().trim().slice(0, 200)));

function rpc(method, params) {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

async function main() {
  // 1. initialize
  const init = await rpc('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'poc-test', version: '0.1.0' },
  });
  console.log('== initialize:', JSON.stringify(init.result?.serverInfo));
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  // 2. tools/list
  const tools = await rpc('tools/list', {});
  console.log('== tools:', (tools.result?.tools || []).map(t => t.name).join(', '));

  // 3. photo_inspect PSD
  const ins = await rpc('tools/call', {
    name: 'photo_inspect',
    arguments: { path: 'photoshop-compound-text.psd' },
  });
  const content = ins.result?.content || [];
  console.log('== inspect isError:', ins.result?.isError);
  for (const c of content) {
    if (c.type === 'text') console.log('== inspect text:', c.text.slice(0, 500));
  }

  proc.kill();
  process.exit(0);
}

main().catch((e) => { console.error('FAIL', e); proc.kill(); process.exit(1); });
