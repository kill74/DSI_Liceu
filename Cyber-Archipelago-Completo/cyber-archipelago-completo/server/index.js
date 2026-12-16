import http from 'node:http';
import https from 'node:https';
import {readFileSync,writeFileSync,mkdirSync,renameSync,existsSync} from 'node:fs';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGame,GameError} from './game.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../public');
const file=resolve(process.env.DATA_FILE||'data/state.json');
let db={sessions:{}};if(existsSync(file))db=JSON.parse(readFileSync(file,'utf8'));
const game=createGame(db),streams=new Set();
function persist(){mkdirSync(dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(db),{mode:0o600});renameSync(file+'.tmp',file);}
function emit(code){for(const client of streams){try{if(game.auth(client.token).s.code===code)client.res.write('data: '+JSON.stringify(game.state(client.token))+'\n\n');}catch{client.res.end();}}}
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary'};
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
async function body(req){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>16000)throw new GameError('Pedido demasiado grande.',413);chunks.push(chunk);}let parsed;try{parsed=JSON.parse(Buffer.concat(chunks,size).toString('utf8')||'{}');}catch{throw new GameError('JSON inválido.');}if(parsed===null||typeof parsed!=='object'||Array.isArray(parsed))throw new GameError('Pedido inválido.');return parsed;}
const mutationLimits=new Map();let limitsPruned=Date.now();
function limit(req,path){const key=req.socket.remoteAddress+':'+path;const t=Date.now();if(t-limitsPruned>60000){for(const [k,a] of mutationLimits)if(t-a.at>60000)mutationLimits.delete(k);limitsPruned=t;}const a=mutationLimits.get(key)||{at:t,count:0};if(t-a.at>60000){a.at=t;a.count=0;}a.count++;mutationLimits.set(key,a);if(a.count>(path==='/api/answer'?180:30))throw new GameError('Muitos pedidos. Aguarda um minuto.',429);}
const handler=async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=(), xr-spatial-tracking=(self)');
 try{
  let url;try{url=new URL(req.url,'http://localhost');}catch{throw new GameError('Pedido inválido.',400);}
  const path=url.pathname,auth=(req.headers.authorization||'').replace(/^Bearer /,'');
  if(path==='/api/events'&&req.method==='GET'){
    game.auth(auth);res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.write('data: '+JSON.stringify(game.state(auth))+'\n\n');const client={token:auth,res};streams.add(client);const timer=setInterval(()=>res.write(': heartbeat\n\n'),15000);res.on('close',()=>{clearInterval(timer);streams.delete(client);});return;
  }
  if(path.startsWith('/api/')){
    let result,changed;
    if(req.method==='GET'){
      if(path==='/api/health')result={ok:true};
      else if(path==='/api/state')result=game.state(auth);
      else if(path==='/api/lobby')result=game.lobby(url.searchParams.get('code'));
      else if(path==='/api/question')result=game.question(auth,url.searchParams.get('island'));
      else return json(res,404,{error:'Rota desconhecida.'});
    }else if(req.method==='POST'){
      if(req.headers.origin){let originHost;try{originHost=new URL(req.headers.origin).host;}catch{throw new GameError('Origem não autorizada.',403);}if(originHost!==req.headers.host)throw new GameError('Origem não autorizada.',403);}
      if(!['/api/create','/api/join','/api/demo','/api/control','/api/answer'].includes(path))return json(res,404,{error:'Rota desconhecida.'});
      limit(req,path);const b=await body(req);
      if(path==='/api/create'){result=game.create(b.name);changed=result.code;}
      else if(path==='/api/join'){result=game.join(b.code,b.team,b.nickname);changed=result.code;}
      else if(path==='/api/demo'){result=game.demo();changed=result.code;}
      else if(path==='/api/control'){changed=game.change(auth,b.action);result={ok:true};}
      else{result=game.answer(auth,b);changed=game.auth(auth).s.code;}
      persist();if(changed)emit(changed);
    }else return json(res,405,{error:'Método inválido.'});
    return json(res,200,result);
  }
  if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Método inválido.'});
  let decoded;try{decoded=decodeURIComponent(path==='/'?'/index.html':path);}catch{throw new GameError('Caminho inválido.',400);}
  const target=resolve(root,'.'+decoded);if(!target.startsWith(root+sep))return json(res,403,{error:'Acesso inválido.'});
  try{const data=readFileSync(target);res.writeHead(200,{'Content-Type':types[extname(target)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:data);}catch{return json(res,404,{error:'Ficheiro não encontrado.'});}
 }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Erro interno do servidor.'});else res.end();if(!e.status)console.error(e.message);}
};
const port=Number(process.env.PORT||3000);
const server=process.env.TLS_CERT&&process.env.TLS_KEY?https.createServer({cert:readFileSync(process.env.TLS_CERT),key:readFileSync(process.env.TLS_KEY)},handler):http.createServer(handler);
server.listen(port,'0.0.0.0',()=>console.log('Cyber Archipelago: '+(process.env.TLS_CERT&&process.env.TLS_KEY?'https':'http')+'://localhost:'+port));
