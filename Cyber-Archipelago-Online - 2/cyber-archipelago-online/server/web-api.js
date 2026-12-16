import {createGame,GameError} from './game.js';
import {timingSafeEqual} from 'node:crypto';
export function verifyTeacher(code,configured=process.env.TEACHER_CODE){
 if(!configured)throw new GameError('Acesso do professor por configurar.',503);
 const a=Buffer.from(String(code??'')),b=Buffer.from(configured);
 if(a.length!==b.length||!timingSafeEqual(a,b))throw new GameError('Código de professor incorreto.',403);
}
export function dispatch(game,path,method,url,b={},auth=''){
 if(method==='GET'){
  if(path==='health')return {ok:true};
  if(path==='state')return game.state(auth);
  if(path==='lobby')return game.lobby(url.searchParams.get('code'));
  if(path==='question')return game.question(auth,url.searchParams.get('island'));
 }else if(method==='POST'){
  if(path==='teacher'){verifyTeacher(b.teacherCode);return {ok:true};}
  if(path==='create'){verifyTeacher(b.teacherCode);return game.create(b.name);}
  if(path==='join')return game.join(b.code,b.team,b.nickname);
  if(path==='demo')return game.demo();
  if(path==='control'){game.change(auth,b.action);return {ok:true};}
  if(path==='answer')return game.answer(auth,b);
  if(path==='intro')return game.introduce(auth);
  if(path==='unlock')return game.unlock(auth,b.code);
 }
 throw new GameError('Rota desconhecida.',404);
}
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const response=(status,data)=>new Response(JSON.stringify(data),{status,headers});
async function dbRequest(query,options={}){
 const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key)throw new GameError('Base de dados online por configurar.',503);
 const result=await fetch(base.replace(/\/$/,'')+'/rest/v1/cyber_state?'+query,{...options,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',...options.headers}});
 if(!result.ok)throw new GameError('Base de dados temporariamente indisponível.',503);
 return result.json();
}
export async function handle(request){
 try{
 const url=new URL(request.url),path=url.searchParams.get('route')||url.pathname.split('/').filter(Boolean).at(-1),method=request.method;
 if(!['GET','POST'].includes(method))return response(405,{error:'Método inválido.'});
 const origin=request.headers.get('origin');
 if(method==='POST'&&origin&&new URL(origin).host!==url.host)return response(403,{error:'Origem não autorizada.'});
 let b={};if(method==='POST'){const raw=await request.text();if(raw.length>16000)return response(413,{error:'Pedido demasiado grande.'});try{b=JSON.parse(raw||'{}');}catch{return response(400,{error:'JSON inválido.'});}}
 const auth=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
 if(path==='teacher')return response(200,dispatch(null,path,method,url,b,auth));
 if(path==='health'){await dbRequest('id=eq.1&select=id');return response(200,{ok:true});}
 for(let attempt=0;attempt<8;attempt++){
  const [row]=await dbRequest('id=eq.1&select=version,document');
  if(!row)throw new GameError('Inicializa a tabela cyber_state.',503);
  const game=createGame(row.document);
  const result=dispatch(game,path,method,url,b,auth);
  if(method==='GET')return response(200,result);
  const updated=await dbRequest('id=eq.1&version=eq.'+row.version,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({version:row.version+1,document:game.db})});
  if(updated.length)return response(200,result);
  await new Promise(r=>setTimeout(r,20+Math.random()*80));
 }
 return response(409,{error:'Muitos pedidos em simultâneo. Tenta novamente.'});
 }catch(e){if(!e.status)console.error('API:',e.message);return response(e.status||500,{error:e.status?e.message:'Erro interno do servidor.'});}
}
