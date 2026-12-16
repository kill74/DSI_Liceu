import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,randomUUID} from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import {islands} from '../server/content.js';

const appDir=join(dirname(fileURLToPath(import.meta.url)),'..');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const freePort=()=>new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
const chromium=[process.env.CHROMIUM,'/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].filter(Boolean).find(p=>existsSync(p));

// Minimal RFC 6455 client so the optional browser tests also run on Node 20 (no global WebSocket).
function connectWs(url){
 return new Promise((resolve,reject)=>{
  const u=new URL(url),key=randomBytes(16).toString('base64');
  const req=http.request({host:u.hostname,port:u.port,path:u.pathname+u.search,headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Key':key,'Sec-WebSocket-Version':'13'}});
  req.once('error',reject);
  req.once('upgrade',(res,socket,head)=>{
   const ws={onmessage:null,onclose:null};
   let buf=head?.length?Buffer.from(head):Buffer.alloc(0),frag=[],closed=false;
   const frame=(opcode,payload)=>{const len=payload.length,mask=randomBytes(4),h=len<126?Buffer.from([0x80|opcode,0x80|len]):len<65536?(()=>{const b=Buffer.alloc(4);b[0]=0x80|opcode;b[1]=0x80|126;b.writeUInt16BE(len,2);return b;})():(()=>{const b=Buffer.alloc(10);b[0]=0x80|opcode;b[1]=0x80|127;b.writeBigUInt64BE(BigInt(len),2);return b;})();const masked=Buffer.allocUnsafe(len);for(let i=0;i<len;i++)masked[i]=payload[i]^mask[i&3];return Buffer.concat([h,mask,masked]);};
   const parse=()=>{for(;;){if(buf.length<2)return;const fin=(buf[0]&0x80)!==0,op=buf[0]&0x0f;let len=buf[1]&0x7f,off=2;if(len===126){if(buf.length<4)return;len=buf.readUInt16BE(2);off=4;}else if(len===127){if(buf.length<10)return;len=Number(buf.readBigUInt64BE(2));off=10;}const masked=(buf[1]&0x80)!==0;let mask;if(masked){if(buf.length<off+4)return;mask=buf.subarray(off,off+4);off+=4;}if(buf.length<off+len)return;let payload=buf.subarray(off,off+len);if(masked){payload=Buffer.from(payload);for(let i=0;i<payload.length;i++)payload[i]^=mask[i&3];}buf=buf.subarray(off+len);if(op===8){closed=true;socket.end();ws.onclose?.();return;}if(op===9){socket.write(frame(10,payload));continue;}if(op===10)continue;if(op===1)frag=[];if(op===1||op===0){frag.push(payload);if(fin){const text=Buffer.concat(frag).toString('utf8');frag=[];ws.onmessage?.({data:text});}}else if(op===2){ws.onmessage?.({data:payload});}}};
   ws.send=text=>{if(!closed)socket.write(frame(1,Buffer.from(text,'utf8')));};
   ws.close=()=>{if(closed)return;closed=true;try{socket.end();}catch{}};
   socket.on('data',d=>{buf=Buffer.concat([buf,d]);parse();});
   socket.on('close',()=>{if(!closed){closed=true;ws.onclose?.();}});
   socket.on('error',()=>{if(!closed){closed=true;ws.onclose?.();}});
   resolve(ws);
   parse();
  });
  req.end();
 });
}

async function stopChild(child){if(child&&child.exitCode===null){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),sleep(2000)]);if(child.exitCode===null)child.kill('SIGKILL');}}

async function bootUi(t){
 const port=await freePort(),cdpPort=await freePort(),dir=mkdtempSync(join(tmpdir(),'cyber-archipelago-ui-')),stateFile=join(dir,'state.json'),profile=join(dir,'profile'),base='http://127.0.0.1:'+port;
 let server,browser,ws;
 const startServer=async()=>{server=spawn(process.execPath,['server/index.js'],{cwd:appDir,env:{...process.env,PORT:String(port),DATA_FILE:stateFile},stdio:['ignore','pipe','pipe']});for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('Servidor terminou');try{if((await fetch(base+'/api/health')).ok)return;}catch{}await sleep(50);}throw Error('Servidor não arrancou');};
 t.after(async()=>{try{ws?.close();}catch{}await stopChild(browser);await stopChild(server);try{rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}catch{}});
 await startServer();
 browser=spawn(chromium,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port='+cdpPort,'--user-data-dir='+profile,'--window-size=1280,900','about:blank'],{stdio:['ignore','ignore','pipe']});
 let target;
 for(let i=0;i<100;i++){try{const list=await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();target=list.find(x=>x.type==='page');if(target)break;}catch{}await sleep(50);}
 if(!target)throw Error('Chromium/DevTools não iniciou');
 ws=await connectWs(target.webSocketDebuggerUrl);
 let id=0;const pending=new Map();
 ws.onmessage=ev=>{const msg=JSON.parse(ev.data);if(msg.id&&pending.has(msg.id)){const {resolve,reject}=pending.get(msg.id);pending.delete(msg.id);msg.error?reject(Error(JSON.stringify(msg.error))):resolve(msg.result);}};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const mid=++id;pending.set(mid,{resolve,reject});ws.send(JSON.stringify({id:mid,method,params}));});
 const evaluate=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error('Avaliação falhou: '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value;};
 const waitFor=async(expr,timeout=6000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await evaluate(expr))return true;await sleep(50);}throw Error('Tempo esgotado à espera de: '+expr);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__msgListeners=0;const __origAdd=EventTarget.prototype.addEventListener;EventTarget.prototype.addEventListener=function(type,fn,opt){if(this===window&&type==='message')window.__msgListeners++;return __origAdd.call(this,type,fn,opt);};`});
 await send('Page.navigate',{url:base+'/'});
 await waitFor(`!!document.querySelector('#demo')`);
 const loginDemo=async()=>{await evaluate(`document.querySelector('#demo').click()`);await waitFor(`!!document.querySelector('#player-session')`);};
 const restartEmpty=async()=>{await stopChild(server);rmSync(stateFile,{force:true});await startServer();};
 return {base,stateFile,evaluate,waitFor,loginDemo,restartEmpty};
}

test('cronómetro do jogador mantém o tempo final da equipa após concluir as ilhas',async t=>{
 if(!chromium)return t.skip('Chromium não disponível');
 const ui=await bootUi(t);
 await ui.loginDemo();
 const token=await ui.evaluate(`sessionStorage.getItem('access')`);
 for(const island of islands)for(const q of island.questions){const res=await fetch(ui.base+'/api/answer',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({questionId:q.id,option:q.correct,attemptId:randomUUID()})});assert.equal(res.status,200);}
 await ui.waitFor(`document.querySelector('#points')?.innerText==='1100'`);
 const a=await ui.evaluate(`document.querySelector('#clock')?.innerText`);
 await sleep(1800);
 const b=await ui.evaluate(`document.querySelector('#clock')?.innerText`);
 assert.equal(b,a,`o cronómetro mudou de ${a} para ${b} depois de a equipa terminar`);
 assert.equal(await ui.evaluate(`document.querySelector('#player-status')?.innerText`),'Missão concluída! Todas as ilhas conquistadas.');
});

test('feedback de resposta errada não passa para a pergunta seguinte',async t=>{
 if(!chromium)return t.skip('Chromium não disponível');
 const ui=await bootUi(t);
 await ui.loginDemo();
 await ui.evaluate(`document.querySelector('#island-list [data-island="1"]').click()`);
 await ui.waitFor(`document.querySelector('#challenge')?.open&&!!document.querySelector('#answer-form')`);
 await ui.evaluate(`(()=>{const r=document.querySelectorAll('input[name=option]')[0];r.checked=true;document.querySelector('#answer-form').requestSubmit();})()`);
 await ui.waitFor(`document.querySelector('.feedback')?.innerText.includes('incorreta')`);
 await ui.evaluate(`(()=>{const r=document.querySelectorAll('input[name=option]')[1];r.checked=true;document.querySelector('#answer-form').requestSubmit();})()`);
 await ui.waitFor(`document.querySelector('#challenge-body')?.innerText.includes('RESPOSTA CORRETA')`);
 await ui.evaluate(`document.querySelector('#next-q').click()`);
 await ui.waitFor(`!!document.querySelector('#answer-form')`);
 assert.equal(await ui.evaluate(`document.querySelector('.feedback')?.innerText??''`),'','feedback antigo visível na pergunta seguinte');
});

test('relogin não acumula listeners de mensagens da cena',async t=>{
 if(!chromium)return t.skip('Chromium não disponível');
 const ui=await bootUi(t);
 await ui.loginDemo();
 assert.equal(await ui.evaluate(`window.__msgListeners`),1);
 await ui.evaluate(`document.querySelector('#logout').click()`);
 await ui.waitFor(`!!document.querySelector('#demo')`);
 await ui.loginDemo();
 assert.equal(await ui.evaluate(`window.__msgListeners`),1,'listeners de message acumulados após novo login');
});

test('token inválido no SSE limpa a sessão e volta ao ecrã inicial',async t=>{
 if(!chromium)return t.skip('Chromium não disponível');
 const ui=await bootUi(t);
 await ui.loginDemo();
 await sleep(250);
 await ui.restartEmpty();
 await ui.waitFor(`!!document.querySelector('#demo')`,5000);
 assert.equal(await ui.evaluate(`sessionStorage.getItem('access')`),null);
 assert.match(await ui.evaluate(`document.querySelector('#toast')?.textContent??''`),/Sessão inválida/);
});

test('atributos de geometria do A-Frame usam kebab-case',()=>{
 const scene=readFileSync(join(appDir,'public/scene.js'),'utf8');
 assert.doesNotMatch(scene,/\bradius(Bottom|Top|Tubular)\s*:/,'atributo camelCase ignorado pelo A-Frame');
 for(const attr of ['radius-bottom','radius-top','radius-tubular'])assert.ok(scene.includes("'"+attr+"':"),'falta o atributo '+attr);
});
