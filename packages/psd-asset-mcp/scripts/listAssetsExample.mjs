// list_assets 自检：验证实际 PSD 指纹与索引映射一致，供素材更新后部署验收使用。
// 使用 JSON-RPC 直连，避免本机为自检额外安装 MCP SDK。
const url = process.env.PSD_ASSET_MCP_URL || 'http://127.0.0.1:8808/mcp';

async function rpc(method, params, id) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  if (!response.ok) throw new Error(`MCP HTTP ${response.status}: ${await response.text()}`);
  const text = await response.text();
  const payload = text.startsWith('event:')
    ? JSON.parse(text.match(/^data:\s*(.+)$/m)?.[1] || '{}')
    : JSON.parse(text);
  if (payload.error) throw new Error(payload.error.message || JSON.stringify(payload.error));
  return payload.result;
}

await rpc('initialize', {
  protocolVersion: '2025-03-26',
  capabilities: {},
  clientInfo: { name: 'psd-asset-list-assets-example', version: '1.0.0' },
}, 1);
const response = await rpc('tools/call', { name: 'list_assets', arguments: {} }, 2);
if (response.isError) throw new Error(response.content?.map(item => item.text || '').join('\n'));
const text = response.content?.filter(item => item.type === 'text').map(item => item.text).join('\n') || '';
const result = JSON.parse(text);
const invalid = (result.assets || []).filter(asset => !asset.path || !asset.actual_sha256 || !['mapped', 'unmapped', 'unverified', 'stale'].includes(asset.index_status));
if (invalid.length) throw new Error(`list_assets 返回了无效映射状态：${invalid.map(asset => asset.path).join('、')}`);
const stale = (result.assets || []).filter(asset => asset.index_status === 'stale');
const unmapped = (result.assets || []).filter(asset => asset.index_status === 'unmapped' || asset.index_status === 'unverified');
console.log(JSON.stringify({ ok: stale.length === 0 && unmapped.length === 0, total: result.total, mapped: result.assets.length - stale.length - unmapped.length,
  stale: stale.map(asset => asset.path), unmapped: unmapped.map(asset => asset.path) }, null, 2));
if (stale.length || unmapped.length) process.exitCode = 2;
