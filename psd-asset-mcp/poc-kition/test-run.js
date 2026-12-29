// 完整链路：text.edit 改中文 -> photo_export 导出 PNG
const { spawn } = require('child_process');
const proc = spawn('npx', ['-y', '@kition/cli', 'mcp', '--workspace', './assets'], { stdio: ['pipe','pipe','pipe'], shell: true });
let buf=''; const pending=new Map(); let nextId=1;
proc.stdout.on('data',(d)=>{buf+=d.toString();let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!l)continue;try{const m=JSON.parse(l);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}}catch(e){}}});
proc.stderr.on('data',(d)=>console.error('[stderr]',d.toString().trim().slice(0,300)));
function rpc(method,params){const id=nextId++;return new Promise(r=>{pending.set(id,r);proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});}
async function call(name,args){
  const r=await rpc('tools/call',{name,arguments:args});
  const out=[];
  for(const c of r.result?.content||[]){
    if(c.type==='text')out.push(c.text);
    else out.push(`[${c.type}] ${(c.data||'').length} bytes`);
  }
  return {isError:r.result?.isError,text:out.join('\n')};
}
async function main(){
  await rpc('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'poc',version:'0.1.0'}});
  proc.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');

  // 1. 改文字：先试直接 photo_run text.edit
  const run=await call('photo_run',{path:'photoshop-compound-text.psd',steps:[{command:"text.edit",params:{id:"layer:5",text:"继续挑战"}}]});
  console.log('== text.edit isError:',run.isError);
  console.log(run.text.slice(0,600));
  proc.kill();process.exit(0);
}
main().catch(e=>{console.error('FAIL',e);proc.kill();process.exit(1);});
