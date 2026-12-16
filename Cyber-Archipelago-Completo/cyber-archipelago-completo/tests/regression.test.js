import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import net from 'node:net';

const appDir=join(dirname(fileURLToPath(import.meta.url)),'..');
const freePort=()=>new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
async function bootServer(t){
 const port=await freePort();
 const dir=mkdtempSync(join(tmpdir(),'cyber-archipelago-'));
 const file=join(dir,'state.json');let child;
 const start=()=>{child=spawn(process.execPath,['server/index.js'],{cwd:appDir,env:{...process.env,PORT:String(port),DATA_FILE:file},stdio:['ignore','pipe','pipe']});return new Promise((resolve,reject)=>{let err='';const timeout=setTimeout(()=>reject(Error('Servidor não arrancou: '+err)),5000);child.stderr.on('data',d=>err+=d);child.stdout.on('data',()=>{clearTimeout(timeout);resolve();});child.once('error',reject);child.once('exit',code=>{clearTimeout(timeout);reject(Error('Servidor terminou: '+code+' '+err));});});};
 await start();
 t.after(async()=>{if(child&&child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}rmSync(dir,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+port;
 async function call(path,o={}){const {body,token,headers={}}=o;const res=await fetch(base+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined&&typeof body!=='string'?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})});const text=await res.text();let json=null;try{json=JSON.parse(text);}catch{}return {status:res.status,json,text};}
 return {base,port,file,start,call};
}
function rawStatus(port,line){return new Promise((resolve,reject)=>{const s=net.connect(port,'127.0.0.1');let out='';s.setTimeout(5000,()=>{s.destroy();reject(Error('timeout'));});s.on('data',d=>out+=d);s.on('end',()=>resolve(Number(out.split(' ')[1])));s.on('error',reject);s.on('connect',()=>s.write(line+'\r\nHost: 127.0.0.1:'+port+'\r\nConnection: close\r\n\r\n'));});}

test('corpos JSON null são rejeitados com 400 em todas as rotas POST',async t=>{
 const {call}=await bootServer(t);
 const h=(await call('create',{body:{name:'Sala'}})).json;
 const p=(await call('join',{body:{code:h.code,team:'T',nickname:'N'}})).json;
 for(const [path,token] of [['create',undefined],['join',undefined],['demo',undefined],['control',h.token],['answer',p.token]]){
  const r=await call(path,{body:'null',token});
  assert.equal(r.status,400,`POST /api/${path} body=null devolveu ${r.status}: ${r.text}`);
 }
 assert.equal((await call('create',{body:{name:'Válido'}})).status,200);
});

test('cabeçalho Origin inválido ou opaco é rejeitado com 403',async t=>{
 const {base,call}=await bootServer(t);
 for(const origin of ['null','not a url','http://[','http://evil.example']){
  const r=await call('create',{body:{name:'Origem'},headers:{Origin:origin}});
  assert.equal(r.status,403,`Origin ${origin} devolveu ${r.status}: ${r.text}`);
 }
 assert.equal((await call('create',{body:{name:'Mesma origem'},headers:{Origin:base}})).status,200);
});

test('alvos HTTP malformados devolvem 400 em vez de 500',async t=>{
 const {call,port}=await bootServer(t);
 for(const target of ['//[','/%E0%A4%A','/%ZZ']){
  const status=await rawStatus(port,`GET ${target} HTTP/1.1`);
  assert.equal(status,400,`GET ${target} devolveu ${status}`);
 }
 assert.equal(await rawStatus(port,'GET /..%2fserver/index.js HTTP/1.1'),403);
 assert.equal((await call('health')).status,200);
});

test('caracteres UTF-8 divididos entre chunks não são corrompidos',async t=>{
 const {call,port}=await bootServer(t);
 const h=(await call('create',{body:{name:'Sala'}})).json;
 const payload=Buffer.from(JSON.stringify({code:h.code,team:'Equipa',nickname:'João'}),'utf8');
 const idx=payload.indexOf(0xc3);assert.ok(idx>0);
 const a=payload.subarray(0,idx+1),b=payload.subarray(idx+1);
 const status=await new Promise((resolve,reject)=>{
  const s=net.connect(port,'127.0.0.1');let out='';
  s.setTimeout(5000,()=>{s.destroy();reject(Error('timeout'));});
  s.on('data',d=>out+=d);s.on('end',()=>resolve(Number(out.split(' ')[1])));s.on('error',reject);
  s.on('connect',()=>{s.write(`POST /api/join HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n`);s.write(a.length.toString(16)+'\r\n');s.write(a);s.write('\r\n');setTimeout(()=>{s.write(b.length.toString(16)+'\r\n');s.write(b);s.write('\r\n0\r\n\r\n');},80);});
 });
 assert.equal(status,200);
 const state=(await call('state',{token:h.token})).json;
 assert.deepEqual(state.teams[0].players,['João']);
});

test('rotas POST desconhecidas devolvem 404 sem serem limitadas nem lidas',async t=>{
 const {call}=await bootServer(t);
 const big='{"x":"'+'a'.repeat(17000)+'"}';
 assert.equal((await call('rota-desconhecida',{body:big})).status,404);
 assert.equal((await call('rota-desconhecida',{body:{}})).status,404);
 for(let i=0;i<35;i++)assert.equal((await call('rota-desconhecida-'+i,{body:{}})).status,404);
 let last;
 for(let i=0;i<31;i++)last=await call('create',{body:{name:'Sala '+i}});
 assert.equal(last.status,429);
});

test('iniciar-mac-linux.sh é executável e anuncia a PORT configurada',async t=>{
 if(process.platform==='win32')return t.skip('script POSIX');
 const script=join(appDir,'iniciar-mac-linux.sh');
 assert.ok(statSync(script).mode&0o111,'iniciar-mac-linux.sh sem permissão de execução');
 const port=await freePort(),dir=mkdtempSync(join(tmpdir(),'cyber-archipelago-cli-'));
 const child=spawn(script,[],{cwd:appDir,env:{...process.env,PORT:String(port),DATA_FILE:join(dir,'state.json')},stdio:['ignore','pipe','pipe']});
 t.after(async()=>{if(child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}rmSync(dir,{recursive:true,force:true});});
 const out=await new Promise((resolve,reject)=>{let o='';const timeout=setTimeout(()=>reject(Error('Sem arranque: '+o)),5000);child.stdout.on('data',d=>{o+=d;if(o.includes('Abre http://localhost:')){clearTimeout(timeout);resolve(o);}});child.once('error',reject);child.once('exit',code=>{clearTimeout(timeout);reject(Error('Script terminou: '+code+' '+o));});});
 assert.match(out,new RegExp('http://localhost:'+port+'\\b'));
 let health;
 for(let i=0;i<40&&health?.status!==200;i++){try{health=await fetch('http://127.0.0.1:'+port+'/api/health');}catch{}if(health?.status!==200)await new Promise(r=>setTimeout(r,50));}
 assert.equal(health?.status,200,'servidor não respondeu na PORT anunciada');
});
