const { spawn } = require('child_process');
const proc = spawn('npx', ['-y', '@kition/cli', 'mcp', '--workspace', './assets'], { stdio: ['pipe','pipe','pipe'], shell: true });
let buf=''; const pending=new Map(); let nextId=1;
proc.stdout.on('data',(d)=>{buf+=d.toString();let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!l)continue;try{const m=JSON.parse(l);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}}catch(e){}}});
function rpc(method,params){const id=nextId++;return new Promise(r=>{pending.set(id,r);proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});}
async function main(){
  await rpc('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'poc',version:'0.1.0'}});
  proc.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const r=await rpc('tools/call',{name:'photo_commands',arguments:{path:'photoshop-compound-text.psd'}});
  const t=(r.result?.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('');
  const ids=[...t.matchAll(/\{"id":"([a-z.]+)"/g)].map(m=>m[1]);
  console.log(ids.join('\n'));
  proc.kill();process.exit(0);
}
main();
