const params=new URLSearchParams(location.search),mode=params.get('mode')||'3d',notice=document.querySelector('#notice');
let latest=null,created=false;
function send(message){parent.postMessage(message,location.origin);}
function status(msg){notice.hidden=false;notice.textContent=msg;}
const load=src=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Biblioteca indisponível. Verifica a ligação à Internet.'));document.head.append(s);});
function node(parent,tag,attrs){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{}))n.setAttribute(k,v);parent.append(n);return n;}
function shape(parent,tag,pos,color,other={}){return node(parent,tag,{position:pos,color,...other});}
let scene,map;
function build(){
 if(created||!latest||!map)return;created=true;
 const {catalogue,progress}=latest;
 shape(map,'a-cylinder','0 -0.07 0','#176276',{radius:3.9,height:.12,'segments-radial':48});
 shape(map,'a-cylinder','0 0.02 0','#e3c88a',{radius:.56,height:.12,'segments-radial':7});
 shape(map,'a-cone','0 .45 0','#eee4bb',{'radius-bottom':.24,'radius-top':.08,height:.8,'segments-radial':6});
 catalogue.forEach((i,n)=>{
   const a=n*Math.PI*2/11-Math.PI/2,x=3*Math.cos(a),z=3*Math.sin(a),g=node(map,'a-entity',{position:x+' 0 '+z,id:'i-'+i.id});
   const base=shape(g,'a-cylinder','0 .1 0','#755a48',{radius:.62,height:.32,'segments-radial':7});
   shape(g,'a-cylinder','0 .28 0',i.color,{id:'terrain-'+i.id,radius:.64,height:.12,'segments-radial':7,class:'selectable'});
   const upper=node(g,'a-entity',{position:'0 .35 0'});
   // Estruturas distintas, construídas com geometria 3D original.
   if(i.id===1){for(const x of [-.25,.25]){shape(upper,'a-box',x+' .23 0','#e8d4a9',{width:.2,height:.46,depth:.3});shape(upper,'a-cone',x+' .53 0','#477568',{'radius-bottom':.16,'radius-top':0,height:.18,'segments-radial':4});}shape(upper,'a-box','0 .32 0','#c8ac83',{width:.4,height:.12,depth:.15});}
   else if(i.id===2){shape(upper,'a-cylinder','0 .30 0','#e7e5d1',{radius:.16,height:.6});shape(upper,'a-cylinder','0 .62 0','#db8268',{radius:.21,height:.14});shape(upper,'a-cone','0 .78 0','#96534d',{'radius-bottom':.23,'radius-top':0,height:.18});}
   else if(i.id===3){for(let j=0;j<3;j++){shape(upper,'a-box',(-.3+j*.3)+' .25 0','#294a68',{height:.5,width:.18,depth:.27});for(let k=0;k<3;k++)shape(upper,'a-box',(-.3+j*.3)+' '+(.1+k*.11)+' .14','#8be7dd',{width:.10,height:.035,depth:.02});}}
   else if(i.id===4){shape(upper,'a-box','0 .22 0','#687b6b',{width:.62,height:.44,depth:.38});shape(upper,'a-torus','0 .22 .205','#e9ca82',{radius:.12,'radius-tubular':.03});}
   else if(i.id===5){shape(upper,'a-box','0 .22 0','#e8c994',{width:.7,height:.44,depth:.4});shape(upper,'a-cone','0 .53 0','#a76e48',{'radius-bottom':.46,'radius-top':0,height:.25,'segments-radial':4,rotation:'0 45 0'});for(let j=0;j<3;j++)shape(upper,'a-cylinder',(-.25+j*.25)+' .21 .23','#fbedd8',{height:.4,radius:.035});}
   else if(i.id===6){shape(upper,'a-dodecahedron','0 .34 0','#6c59ae',{radius:.36});shape(upper,'a-octahedron','0 .67 0','#d3c4fe',{radius:.17,animation:'property: rotation; to: 0 360 0; dur: 7000; loop: true; easing: linear'});}
   else if(i.id===7){for(const x of [-.26,.26])shape(upper,'a-torus',x+' .26 0','#e9cd7e',{radius:.21,'radius-tubular':.045,rotation:'0 0 30'});}
   else if(i.id===8){for(let j=0;j<3;j++)shape(upper,'a-box',(-.22+j*.22)+' '+(j===1?.36:.15)+' 0','#b47a54',{width:.23,height:.28,depth:.26});}
   else if(i.id===9){shape(upper,'a-box','0 .27 0','#284d56',{width:.6,height:.38,depth:.1});shape(upper,'a-box','0 .27 .061','#8ef1db',{width:.48,height:.27,depth:.02});shape(upper,'a-box','0 .08 0','#eee4bb',{width:.24,height:.16,depth:.3});}
   else if(i.id===10){shape(upper,'a-cylinder','0 .14 0','#e8c6b7',{radius:.23,height:.26});shape(upper,'a-sphere','0 .45 0','#edc7b1',{radius:.18});}
   else{shape(upper,'a-box','0 .24 0','#d3e2e8',{width:.66,height:.45,depth:.42});shape(upper,'a-cylinder','0 .62 0','#516f81',{radius:.035,height:.36});shape(upper,'a-torus','0 .75 0','#9cdae9',{radius:.16,'radius-tubular':.02});}
   for(const p of [-.35,.35]){shape(g,'a-cylinder',p+' .23 .32','#76583c',{radius:.025,height:.14});shape(g,'a-cone',p+' .36 .32','#397b5c',{'radius-bottom':.11,'radius-top':0,height:.24,'segments-radial':5});}
   node(g,'a-text',{value:String(i.id).padStart(2,'0'),align:'center',color:'#ffffff',width:2.1,position:'0 .13 .74',rotation:'-45 0 0'});
   g.addEventListener('click',()=>send({type:'select',id:i.id}));
   base.classList.add('selectable');for(const child of upper.children)child.classList.add('selectable');
 });paint();
}
// Cor de conquista na cena 3D — tom saturado derivado de --mint (style.css) para ler sobre o terreno.
const DONE_COLOR='#36e594';
function paint(){if(!map||!latest)return;for(const i of latest.catalogue){const el=document.getElementById('terrain-'+i.id);if(el)el.setAttribute('color',latest.progress[i.id]?.completedAt?DONE_COLOR:i.color);}}
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.type==='state'){latest=e.data;build();paint();}});
try{
 await load('https://aframe.io/releases/1.6.0/aframe.min.js');
 if(mode==='marker')await load('https://raw.githack.com/AR-js-org/AR.js/3.4.7/aframe/build/aframe-ar.js');
 const attrs={embedded:'',renderer:'alpha: true; antialias: true', 'vr-mode-ui':'enabled: '+(mode==='webxr'),'loading-screen':'enabled: false'};
 if(mode==='marker')attrs.arjs='sourceType: webcam; debugUIEnabled: false';
 if(mode==='webxr'){attrs.webxr='requiredFeatures: hit-test';attrs['ar-hit-test']='target: #archipelago';}
 if(mode==='badge'||mode==='3d'||mode==='webxr')attrs.background='color: #081b24';
 scene=node(document.body,'a-scene',attrs);
 if(mode==='badge'){
   const id=Number(params.get('id'));
   const g=node(scene,'a-entity',{position:'0 0 -3',animation:'property: rotation; to: 0 360 0; dur: 5500; loop: true; easing: linear'});
   if(Number.isInteger(id)&&id>=1&&id<=11)node(g,'a-entity',{'gltf-model':'/models/badges/badge-'+String(id).padStart(2,'0')+'.glb'});
   else shape(g,'a-octahedron','0 0 0','#e9c47d',{radius:.55});

 }else{
   map=node(scene,mode==='marker'?'a-marker':'a-entity',{id:'archipelago',...(mode==='marker'?{preset:'hiro',smooth:'true',scale:'.25 .25 .25'}:mode==='webxr'?{scale:'.18 .18 .18',position:'0 0 -2','hide-on-enter-ar':''}:{})});
   if(mode==='marker'){map.addEventListener('markerFound',()=>notice.hidden=true);map.addEventListener('markerLost',()=>status('Aponta para o marcador Hiro.'));}
   if(mode==='webxr'){scene.addEventListener('ar-hit-test-select',()=>{scene.setAttribute('ar-hit-test','enabled',false);status('Mapa posicionado. Sai de AR para responder na lista.');});scene.addEventListener('exit-vr',()=>{scene.setAttribute('ar-hit-test','enabled',true);map.setAttribute('visible',true);});}
 }
 node(scene,'a-entity',{light:'type: ambient; color: #e4f7ed; intensity: 1.15'});
 node(scene,'a-entity',{light:'type: directional; color: #fff1c8; intensity: 2',position:'-3 7 4'});
 const cam=node(scene,'a-entity',{camera:'',cursor:'rayOrigin: mouse',raycaster:'objects: .selectable',...(mode==='3d'?{position:'0 10 8',rotation:'-51 0 0','look-controls':'enabled: false'}:{})});
 scene.addEventListener('loaded',()=>{if(mode==='marker')status('Permite a câmara e aponta para o marcador Hiro.');else if(mode==='webxr')status('Entra em AR num dispositivo compatível; toca na superfície para colocar o mapa.');else notice.hidden=true;build();send({type:'ready'});});
 if(scene.hasLoaded){build();send({type:'ready'});}
 if(mode==='webxr'&&(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-ar').catch(()=>false)))status('WebXR indisponível neste dispositivo. Usa o modo AR com marcador ou o mapa.');
}catch(e){status(e.message+' Podes continuar através do mapa.');send({type:'error',message:e.message});}
