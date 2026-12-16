import {handle} from '../server/web-api.js';
export default async function handler(req,res){
 const protocol=req.headers['x-forwarded-proto']||'https';
 const url=new URL(req.url,protocol+'://'+req.headers.host);
 const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(','):v);
 let body;if(req.method==='POST'){if(req.body!==undefined)body=typeof req.body==='string'?req.body:JSON.stringify(req.body);else{const chunks=[];for await(const chunk of req)chunks.push(chunk);body=Buffer.concat(chunks).toString();}}
 const result=await handle(new Request(url,{method:req.method,headers,body}));
 for(const [k,v] of result.headers)res.setHeader(k,v);
 res.status(result.status).send(await result.text());
}
