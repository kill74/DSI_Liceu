import {islands} from "./islands.js";
const $=s=>document.querySelector(s);
const storageKey="cyber-archipelago-v1";
let progress={};
try { progress=JSON.parse(localStorage.getItem(storageKey)||"{}"); } catch {}
let mode=null, started=Date.now();
function render(){
  const completed=Object.values(progress).filter(p=>p.completed).length;
  $("#score").textContent=completed+" / 11 ilhas · "+completed*100+" pts";
  $("#islands").replaceChildren(...islands.map(island=>{
    const button=document.createElement("button");
    button.textContent=island.id+". "+island.name+(progress[island.id]?.completed?" ✓":"");
    button.onclick=()=>openIsland(island); return button;
  }));
  for (const island of islands){
    const node=document.getElementById("island-"+island.id);
    if(node) node.setAttribute("color",progress[island.id]?.completed?"#22c55e":"#d4a756");
  }
  localStorage.setItem(storageKey,JSON.stringify(progress));
}
function openIsland(island){
  const panel=$("#panel");panel.hidden=false;panel.replaceChildren();
  const heading=document.createElement("h2");heading.textContent=island.name;panel.append(heading);
  const close=document.createElement("button");close.textContent="Fechar";close.onclick=()=>panel.hidden=true;panel.append(close);
  if(progress[island.id]?.completed){const p=document.createElement("p");p.textContent="Badge conquistado: "+island.badge;panel.append(p);return;}
  const question=document.createElement("p");question.textContent=island.question;panel.append(question);
  island.options.forEach((option,i)=>{
    const button=document.createElement("button");button.textContent=option;button.onclick=()=>{
      const record=progress[island.id]??{attempts:0,correct:0,completed:false};record.attempts++;
      if(i===island.correct){record.correct++;record.completed=true;}
      progress[island.id]=record;render();
      if(record.completed){openIsland(island);}else{feedback.textContent="Resposta incorreta. Analisa as opções e tenta novamente.";}
    };panel.append(button);
  });
  const feedback=document.createElement("p");feedback.setAttribute("role","status");panel.append(feedback);
}
function start(ar){
  if(mode!==null){location.reload();return;}
  mode=ar?"ar":"3d";$("#welcome").hidden=true;$("#islands").hidden=false;
  const scene=document.createElement("a-scene");scene.setAttribute("embedded","");scene.setAttribute("vr-mode-ui","enabled: false");
  scene.setAttribute("renderer","alpha: true; antialias: true");
  if(ar) scene.setAttribute("arjs","sourceType: webcam; debugUIEnabled: false");
  const map=document.createElement(ar?"a-marker":"a-entity");
  if(ar){map.setAttribute("preset","hiro");map.setAttribute("scale","0.35 0.35 0.35");}
  const ocean=document.createElement("a-cylinder");ocean.setAttribute("radius","4");ocean.setAttribute("height","0.08");ocean.setAttribute("color","#0b7494");map.append(ocean);
  islands.forEach((island,index)=>{
    const angle=index/islands.length*Math.PI*2;
    const entity=document.createElement("a-cylinder");entity.id="island-"+island.id;
    entity.setAttribute("class","selectable");entity.setAttribute("position",Math.cos(angle)*3+" 0.2 "+Math.sin(angle)*3);
    entity.setAttribute("radius","0.55");entity.setAttribute("height","0.45");entity.setAttribute("color","#d4a756");
    entity.addEventListener("click",()=>openIsland(island));map.append(entity);
    const label=document.createElement("a-text");label.setAttribute("value",String(island.id));label.setAttribute("position","0 0.72 0");label.setAttribute("align","center");label.setAttribute("width","3");label.setAttribute("color","#fff");entity.append(label);
  }); scene.append(map);
  const camera=document.createElement("a-entity");camera.setAttribute("camera","");
  camera.setAttribute("cursor","rayOrigin: mouse");camera.setAttribute("raycaster","objects: .selectable");
  if(!ar){camera.setAttribute("position","0 8 7");camera.setAttribute("rotation","-48 0 0");scene.setAttribute("background","color: #092c3d");}
  scene.append(camera);$("#scene").append(scene);render();
}
function dashboard(){
  const stats=$("#stats");stats.hidden=false;stats.replaceChildren();
  const h=document.createElement("h2");h.textContent="Dashboard local";stats.append(h);
  for(const island of islands){const p=progress[island.id];const row=document.createElement("p");
    row.textContent=island.name+" · "+(p?.completed?island.badge:"Por concluir")+" · "+(p?.attempts?Math.round(p.correct/p.attempts*100)+"%":"Sem dados");stats.append(row);}
  const t=document.createElement("p");t.textContent="Tempo nesta sessão local: "+Math.round((Date.now()-started)/1000)+" s";stats.append(t);
}
$("#mode3d").onclick=()=>start(false);$("#modear").onclick=()=>start(true);$("#dashboard").onclick=dashboard;render();
