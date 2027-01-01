/* Worldwide ranking. Times come from the races the server simulated itself. */
const GearLineRanking=(()=>{
 const el=id=>document.getElementById(id);
 const node=(tag,cls='',value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n};
 const dialog=el('bayTimes'),body=el('rankBody'),status=el('rankStatus'),car=el('rankCar');
 const view={distance:402,scope:'all',vehicle:''};
 let ticket=0;
 const carName=id=>vehicles[id]?.shortName??'Carro não informado';
 function picture(row,width,height){
  const canvas=node('canvas','rankCarArt'),model=vehicles[row.vehicle];
  canvas.width=width*2;canvas.height=height*2;canvas.setAttribute('aria-hidden','true');
  if(!model)return canvas;
  const remote={model,color:row.color??0,upgrades:{},paint:{}};
  const draw=(tries=0)=>{
   if(!canvas.isConnected&&tries)return;
   ensureVehicleAssets(model);
   if(!ready(model.body)||!ready(model.mask)||!ready(model.wheels[0].image)){if(tries<60)setTimeout(()=>draw(tries+1),200);return}
   const ctx=canvas.getContext('2d');
   ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,width,height);
   drawGarageShadow(ctx,model,width/2,height*.9,width*.94);
   vehicle(ctx,width/2,height*.9,width*.94,0,0,false,remote,0,0,null,true);
  };
  requestAnimationFrame(()=>draw());
  return canvas;
 }
 function who(row){
  const face=node('i','rankFace');
  GearLineFace.paint(face,GearLineFace.of(row.id)??{portrait:row.portrait});
  return face;
 }
 const label=row=>row.name+(row.tag?' ['+row.tag+']':'');
 function podium(rows){
  const stand=node('ol','rankPodium');
  for(const row of rows){
   const item=node('li','rankStep place'+row.place+(row.self?' self':''));
   const pilot=node('div','rankPilot'),name=node('div');
   name.append(node('b','',label(row)),node('small','','Nível '+row.level));
   pilot.append(who(row),name);
   item.append(node('span','rankPlace',row.place+'º'),picture(row,240,104),node('strong','rankTime',raceSeconds(Number(row.time))),node('span','rankModel',carName(row.vehicle)),pilot);
   stand.append(item);
  }
  return stand;
 }
 function line(row){
  const item=node('li','rankRow'+(row.self?' self':'')),name=node('div','rankName');
  name.append(node('b','',label(row)),node('small','',carName(row.vehicle)+' · Nível '+row.level));
  item.append(node('span','rankPlace',row.place+'º'),who(row),name,node('strong','rankTime',raceSeconds(Number(row.time))));
  return item;
 }
 function empty(title,text,action,run){
  const box=node('div','rankEmpty');
  box.append(node('h3','',title),node('p','',text));
  if(action){const b=node('button','',action);b.type='button';b.onclick=run;box.append(b)}
  return box;
 }
 const race=()=>{dialog.close();show('raceChoice')};
 function render(rows){
  body.replaceChildren();
  const mine=rows.find(row=>row.self),listed=rows.filter(row=>row.place<=100);
  if(!listed.length){
   body.append(view.scope==='friends'?empty('Nenhum tempo entre amigos','Os tempos dos seus amigos nos '+view.distance+' m aparecem aqui.','Encontrar pilotos',()=>{dialog.close();show('pilots','all')})
    :empty('Ninguém marcou tempo ainda','Seja o primeiro nos '+view.distance+' m'+(view.vehicle?' com o '+carName(view.vehicle):'')+'.','Correr agora',race));
   return;
  }
  // Ties share a place, so the podium is cut by position in the list.
  const list=node('ol','rankList');
  for(const row of listed.slice(3))list.append(line(row));
  const side=node('div','rankSide');
  side.append(list.childElementCount?list:empty('Pista aberta','O quarto lugar ainda está vago.','Correr agora',race));
  const own=node('div','rankOwn');
  if(mine)own.append(node('small','','Sua posição'),node('b','',mine.place+'º de '+(mine.total??rows.length)),node('span','',carName(mine.vehicle)),node('strong','rankTime',raceSeconds(Number(mine.time))));
  else own.append(node('small','','Sua posição'),node('span','','Você ainda não marcou tempo aqui.'));
  side.append(own);
  body.append(podium(listed.slice(0,3)),side);
 }
 function renderMine(){
  const times=Object.entries(data.carBests||{}).filter(([id])=>vehicles[id]&&(!view.vehicle||id===view.vehicle)).map(([id,best])=>[id,best?.[view.distance]])
   .filter(([,time])=>Number.isFinite(time)&&time>0).sort((a,b)=>a[1]-b[1]);
  body.replaceChildren();
  if(!times.length){body.append(empty('Sem tempos nos '+view.distance+' m','Corra contra o relógio ou contra um bot para marcar o primeiro.','Correr agora',race));return}
  const grid=node('ol','rankGarage');
  times.forEach(([id,time],index)=>{
   const item=node('li','rankStep place'+(index+1)),model=vehicles[id];
   item.append(node('span','rankPlace',(index+1)+'º'),picture({vehicle:id,color:data[model.colorKey]??0},240,104),node('strong','rankTime',raceSeconds(time)),node('span','rankModel',model.shortName));
   grid.append(item);
  });
  body.append(grid);
 }
 // A server without the worldwide ranking still knows each pilot's best time.
 async function directory(){
  const key=view.distance===402?'best':'best600';
  const rows=(await accounts.pilots('',view.scope)).filter(p=>Number(p[key])>0).sort((a,b)=>p2(a)-p2(b));
  function p2(p){return Number(p[key])}
  return rows.map((p,index)=>({id:p.id,name:p.name,level:p.level,tag:p.tag,time:p2(p),place:index+1,total:rows.length,self:p.relationship==='self'}));
 }
 async function load(){
  const turn=++ticket;
  for(const button of dialog.querySelectorAll('[data-rank-distance]'))button.setAttribute('aria-pressed',String(Number(button.dataset.rankDistance)===view.distance));
  for(const button of dialog.querySelectorAll('[data-rank-scope]'))button.setAttribute('aria-pressed',String(button.dataset.rankScope===view.scope));
  body.scrollTop=0;status.textContent='';
  if(view.scope==='mine'){renderMine();return}
  body.replaceChildren(node('p','rankLoading','Carregando tempos…'));
  try{
   let rows;
   try{rows=await accounts.ranking(view.distance,view.scope,view.vehicle||null)}
   catch(error){if(error?.code!=='PGRST202')throw error;rows=await directory()}
   if(turn!==ticket||!dialog.open)return;
   await GearLineFace.load(rows.map(row=>row.id));
   if(turn===ticket&&dialog.open)render(rows);
  }catch{
   if(turn===ticket)body.replaceChildren(empty('Não deu para carregar','Confira a conexão e tente de novo.','Tentar de novo',load));
  }
 }
 for(const button of dialog.querySelectorAll('[data-rank-distance]'))button.onclick=()=>{view.distance=Number(button.dataset.rankDistance);load()};
 for(const button of dialog.querySelectorAll('[data-rank-scope]'))button.onclick=()=>{view.scope=button.dataset.rankScope;load()};
 car.onchange=()=>{view.vehicle=car.value;load()};
 el('rankBack').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{ticket++});
 return {open(){
  car.replaceChildren(new Option('Todos os carros',''),...Object.values(vehicles).filter(model=>model.id!=='civic'||civicPublished()).map(model=>new Option(model.shortName,model.id)));
  car.value=view.vehicle;
  openBay('bayTimes');load();
 }};
})();
