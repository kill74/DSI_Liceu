import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdirSync,rmSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {islands} from '../server/content.js';
test('API real: duas pessoas, SSE, ranking e persistência', async t=>{
 const port=19000+Math.floor(Math.random()*2000),dir='data/test-'+randomUUID();mkdirSync(dir,{recursive:true});
 const file=dir+'/state.json';let child;
 async function boot(){child=spawn(process.execPath,['server/index.js'],{env:{...process.env,PORT:String(port),DATA_FILE:file,TEACHER_CODE:'test-only'},stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Servidor não arrancou')),5000);child.stdout.on('data',()=>{clearTimeout(timeout);resolve();});child.once('error',reject);child.once('exit',code=>{clearTimeout(timeout);reject(Error('Servidor terminou: '+code));});});}
 async function stop(){if(child&&child.exitCode===null){child.kill();await new Promise(resolve=>child.once('exit',resolve));}}
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true});});
 await boot();const base='http://127.0.0.1:'+port;
 async function call(path,body,token){const res=await fetch(base+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const data=await res.json();assert.ok(res.ok,JSON.stringify(data));return data;}
 const h=await call('create',{name:'Teste HTTP',teacherCode:'test-only'});const a=await call('join',{code:h.code,team:'Azul',nickname:'Ana'});const b=await call('join',{code:h.code,team:'Azul',nickname:'Bruno'});await call('control',{action:'start'},h.token);await call('intro',{},a.token);const hostState=await call('state',undefined,h.token);await call('unlock',{code:hostState.islandCodes[1]},a.token);
 const abort=new AbortController();t.after(()=>abort.abort());
 const feed=await fetch(base+'/api/events',{headers:{Authorization:'Bearer '+b.token},signal:abort.signal});assert.equal(feed.status,200);const reader=feed.body.getReader(),decoder=new TextDecoder();let buffer='';
 const initial=await reader.read();assert.match(decoder.decode(initial.value),/Azul/);
 const q=await call('question?island=1',undefined,a.token);assert.equal('correct' in q,false);
 await call('answer',{questionId:q.id,option:islands[0].questions[0].correct,attemptId:randomUUID()},a.token);
 while(!buffer.includes('\n\n')){const chunk=await reader.read();buffer+=decoder.decode(chunk.value);}
 assert.equal(JSON.parse(buffer.split('\n\n')[0].slice(6)).team.correct,1);
 for(const q of islands[0].questions.slice(1))await call('answer',{questionId:q.id,option:q.correct,attemptId:randomUUID()},b.token);
 assert.equal((await call('state',undefined,h.token)).teams[0].points,100);
 assert.equal((await call('state',undefined,a.token)).team.completed,1);
 const unauthorized=await fetch(base+'/api/state');assert.equal(unauthorized.status,401);
 const source=await fetch(base+'/server/content.js');assert.equal(source.status,404);
 abort.abort();await stop();await boot();assert.equal((await call('state',undefined,h.token)).teams[0].points,100);
});
