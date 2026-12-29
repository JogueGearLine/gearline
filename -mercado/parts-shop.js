// Offline shop preview only. The live build must use server-side ownership and checkout.
(()=>{
 'use strict';
 if(!location.pathname.endsWith('/Loja.html'))return;
 const box=document.createElement('dialog');
 box.id='partsBay';
 box.innerHTML='<header><button id="partsBack" aria-label="Voltar à garagem">←</button><h2>Loja</h2><select id="partsCar" aria-label="Carro"></select><b id="partsCash"></b><button id="switchPilot" title="Trocar perfil de teste"></button></header><nav></nav><div id="partsBody"></div><output aria-live="polite"></output>';
 const confirmBox=document.createElement('dialog');
 confirmBox.id='partsConfirm';
 document.body.append(box,confirmBox);
 const el=(tag,cls,text)=>{
  const node=document.createElement(tag);
  node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
 };
 const button=(text,click,cls='')=>{
  const b=el('button',cls,text);b.type='button';
  b.onclick=()=>{try{click()}catch(e){notify(e.message)}};
  return b;
 };
 let market,profiles,who='me',tab=0,group='Turbo',timeout;
 const labels=['Loja de peças','Inventário','Mercado','Anunciar','Concessionária'];
 const body=$('partsBody');
 function notify(text){
  clearTimeout(timeout);
  const out=box.querySelector('output');out.textContent=text;
  timeout=setTimeout(()=>out.textContent='',3100);
 }
 const carSale=id=>market.listings.find(x=>x.kind==='car'&&x.item===id&&x.seller===who);
 const meta=p=>GearParts.catalog(vehicles[p.vehicle]).find(m=>m.level===p.level&&m.key===p.key);
 function confirmTrade(title,info,action,done,price){
  const form=el('form','');
  form.append(el('small','','GEARLINE   /   PRÉVIA LOCAL'),el('h2','',title),el('p','',info));
  const input=el('input','');
  if(price!=null){
   input.type='number';input.required=true;input.min=price.min;input.max=price.max;input.value=price.reference;
   input.setAttribute('aria-label','Preço em reais');
   form.append(el('label','','Seu preço em R$'),input,
    el('p','', 'Mínimo '+formatCash(price.min)+'   ·   Máximo '+formatCash(price.max)));
  }
  const ok=el('button','lime',action);
  form.append(button('Cancelar',()=>confirmBox.close()),ok);
  form.onsubmit=e=>{
   e.preventDefault();confirmBox.close();
   try{done(input.valueAsNumber);draw()}catch(error){notify(error.message)}
  };
  confirmBox.replaceChildren(form);confirmBox.showModal();
 }
 function art(card,id,p,owner=data){
  const frame=el('div','partArt');
  if(!p){
   const c=el('canvas','');c.width=560;c.height=240;frame.append(c);
   const m=vehicles[id];ensureVehicleAssets(m);
   const drawCarArt=()=>{
    if(!c.isConnected||!ready(m.body)||!ready(m.wheels[0].image))return;
    const ctx=c.getContext('2d');ctx.clearRect(0,0,560,240);
    const setup=id==='gol'?owner:owner[vehicleSetupKeys[id]];
    vehicle(ctx,280,214,506,0,0,false,{model:m,color:owner[m.colorKey]||0,upgrades:setup?.upgrades||{}});
   };
   for(const img of [m.body,m.wheels[0].image])if(!ready(img))img.addEventListener('load',drawCarArt,{once:true});
   requestAnimationFrame(drawCarArt);
  }else if(['turboLevel','engineLevel','tireLevel'].includes(p.key)){
   const img=el('img','');img.alt='';img.src='-mercado/'+({turboLevel:'turbo',engineLevel:'motor',tireLevel:'pneus'})[p.key]+'-loja.webp';
   img.style.height=(65+10*p.level)+'%';frame.append(img);
  }else{
   const icon=el('span','partGlyph',({engineLevel:'CV',transmissionLevel:'⚙',tireLevel:'◎',nitroLevel:'N₂O',lowered:'⇣',backfire:'✦',exhaust:'➠'})[p.key]);
   frame.append(icon);
  }
  card.append(frame);
 }
 function item(title,tag,desc,id,p,owner){
  const card=el('article','partCard');
  card.append(el('small','',tag));art(card,id,p,owner);
  card.append(el('h3','',title),el('p','',desc));
  if(p?.condition!=null){
   const bar=el('meter','');bar.min=0;bar.max=100;bar.low=25;bar.high=50;bar.optimum=100;bar.value=p.condition;
   card.append(bar);
  }
  return card;
 }
 function row(card,price,label,fn,muted=false){
  const foot=el('footer','');if(price)foot.append(el('b','',formatCash(price)));
  const b=button(label,fn,muted?'':'lime');if(!fn)b.disabled=true;
  foot.append(b);card.append(foot);
 }
 function shop(grid){
  if(!data.vehicleId)return;
  const model=selectedVehicle(),items=GearParts.catalog(model);
  const filters=el('div','partFilters');
  if(!items.some(p=>p.group===group))group=items[0].group;
  for(const k of new Set(items.map(x=>x.group)))filters.append(button(k,()=>{group=k;draw()},k===group?'on':''));
  body.prepend(filters);
  for(const m of items.filter(m=>m.group===group)){
   const gain=m.key==='turboLevel'?tuning.turboPower[m.level]-(model.factoryTurbo?tuning.turboPower[1]:0):m.key==='engineLevel'?[0,25,45,70][m.level]:m.key==='exhaust'?10:0;
   const card=item(m.label,'NÍVEL 0'+m.level,gain?'+'+gain+' cv em relação ao original':model.shortName+' · Nova',model.id,m);
   row(card,m.price,'Comprar',()=>confirmTrade(m.label,model.shortName+' · '+formatCash(m.price)+' · A peça vai para o inventário.','Comprar',()=>{
    GearParts.buy(data,vehicles,model.id,m.key,m.level);
    tab=1;notify('Peça comprada. Toque em Instalar para usar.');
   }));
   grid.append(card);
  }
 }
 function inventory(grid,selling){
  if(selling)for(const id of data.ownedVehicles){
   if(carSale(id))continue;
   const count=data.parts.filter(p=>p.vehicle===id&&p.installed).length;
   const card=item(vehicles[id].shortName,'CARRO',count?count===1?'1 peça incluída':count+' peças incluídas':'Original',id);
   row(card,0,'Anunciar carro',()=>sell('car',id,vehicles[id].shortName));
   grid.append(card);
  }
  for(const p of [...data.parts].reverse()){
   if(selling&&(p.installed||p.listing||!p.condition))continue;
   const m=meta(p);
   const card=item(m.label,p.listing?'ANUNCIADA':p.installed?'INSTALADA':'NO ESTOQUE',vehicles[p.vehicle].shortName+' · '+p.condition+'% de vida',p.vehicle,p);
   if(selling)row(card,0,'Anunciar peça',()=>sell('part',p.id,m.label));
   else if(p.listing)row(card,0,'Ver anúncio',()=>open(2),true);
   else if(carSale(p.vehicle)||!data.ownedVehicles.includes(p.vehicle)||!p.condition)row(card,0,!p.condition?'Desgastada':carSale(p.vehicle)?'Carro anunciado':'Sem o carro',null,true);
   else row(card,0,p.installed?'Retirar':'Instalar',()=>{
    GearParts.fit(data,vehicles,p.id,!p.installed);
    notify(p.installed?'Instalada no '+vehicles[p.vehicle].shortName:'Peça guardada no inventário.');draw();
   },p.installed);
   grid.append(card);
  }
 }
 function sell(kind,id,title){
  confirmTrade(title,kind==='car'?'O carro leva as peças instaladas e fica reservado até a venda ou o cancelamento.':'A peça fica reservada até a venda ou o cancelamento.','Anunciar',n=>{
   market.list(who,kind,id,n);tab=2;notify('Anúncio criado.');
  },market.limits(who,kind,id));
 }
 function offers(grid){
  for(const offer of market.listings.slice().reverse()){
   const owner=profiles[offer.seller],mine=owner===data;
   const p=offer.kind==='part'?owner.parts.find(p=>p.id===offer.item):null;
   const id=p?p.vehicle:offer.item;
   const parts=owner.parts.filter(x=>x.vehicle===id&&x.installed);
   const title=p?meta(p).label:vehicles[id].shortName;
   const desc=p?vehicles[id].shortName+' · '+p.condition+'% de vida':parts.length?parts.length===1?'1 peça instalada':parts.length+' peças instaladas':'Original';
   const card=item(title,mine?'MEU ANÚNCIO':(p?'PEÇA':'CARRO')+'   /   '+owner.name,desc,id,p,owner);
   row(card,offer.price,mine?'Cancelar':'Comprar',()=>{
    if(mine){market.cancel(who,offer.id);draw();return}
    const info=[desc,...(p?[]:parts.map(x=>meta(x).label+' ('+x.condition+'%)')),formatCash(offer.price)].join(' · ');
    confirmTrade(title,info,'Comprar',()=>{
     market.buy(who,offer.id);
     notify(p?'Peça recebida no inventário.':'Carro recebido na garagem.');
    });
   },mine);grid.append(card);
  }
 }
 function draw(){
  box.querySelector('nav').replaceChildren(...labels.map((name,index)=>button(name,()=>open(index),tab===index?'on':'')));
  const picker=$('partsCar');
  picker.replaceChildren(...data.ownedVehicles.map(id=>new Option(vehicles[id].shortName,id,false,id===data.vehicleId)));
  picker.hidden=!data.ownedVehicles.length;
  $('partsCash').textContent=formatCash(data.cash);
  $('switchPilot').textContent=data.name+' ⇄';
  box.querySelector('h2').textContent=tab===1?'Oficina':tab>=2?'Mercado':'Loja';
  const grid=el('div','partsGrid');body.replaceChildren(grid);
  if(tab===0)shop(grid);
  else if(tab===2)offers(grid);
  else inventory(grid,tab===3);
  if(!grid.childElementCount)grid.append(el('p','noParts',tab===1?'Inventário vazio. Compre uma peça na loja.':tab===2?'Nenhum anúncio disponível.':tab===3?'Nenhum item disponível para venda.':'Escolha seu primeiro carro na concessionária.'));
  renderProfile();drawHomeCar();
 }
 function open(index){
  notify('');
  if(index===4){box.close();show('dealer');return}
  tab=index;draw();if(!box.open)box.showModal();body.scrollTop=0;
 }
 $('partsBack').onclick=()=>box.close();
 $('partsCar').onchange=e=>{data.vehicleId=e.target.value;draw()};
 $('switchPilot').onclick=()=>{
  who=who==='me'?'rival':'me';data=profiles[who];draw();notify('Perfil de teste · '+data.name);
 };
 const wait=setInterval(()=>{
  if(!data?.vehicleId||$('home').classList.contains('hidden'))return;
  clearInterval(wait);
  const me=Object.assign(fresh('Gustavo'),{cash:68000,ownedVehicles:['gol','astra'],vehicleId:'gol',tutorialSeen:true,xp:5630});
  const rival=Object.assign(fresh('Rafa'),{cash:92000,ownedVehicles:['civic','chevette','gol'],vehicleId:'civic',tutorialSeen:true});
  profiles={me,rival};data=me;
  for(const profile of [me,rival])GearParts.init(profile,vehicles);
  const add=(profile,vehicle,key,level,condition,fit)=>{
   const p=GearParts.buy(profile,vehicles,vehicle,key,level);
   p.condition=condition;if(fit)GearParts.fit(profile,vehicles,p.id,true);return p;
  };
  add(me,'gol','tireLevel',1,84,true);add(me,'gol','engineLevel',2,72,true);
  add(rival,'civic','turboLevel',3,91,true);add(rival,'civic','engineLevel',2,88,true);
  const turbo=add(rival,'gol','turboLevel',2,76,false);
  market=GearMarket.create(vehicles,profiles,dealerPrices,GearParts.catalog);
  market.list('rival','car','chevette',11400);market.list('rival','part',turbo.id,3150);market.list('rival','car','civic',43900);
  const nav=document.querySelectorAll('.bayNav button');
  nav[3].onclick=()=>open(0);nav[1].onclick=()=>open(1);
  $('profileGarage').onclick=()=>{$('bayStats').close();open(1)};
  $('garageMotorTab').onclick=()=>{show('home');open(1)};
  $('garageMotorTab').textContent='Inventário';
  for(const key of ['buylower','buybackfire','buyexhaust'])if($(key))$(key).onclick=()=>{show('home');open(1)};
  const originalStart=startGame,originalFinish=finishRace;
  startGame=function(...args){
   if(carSale(data.vehicleId)){toast('Cancele o anúncio para usar este carro.');return}
   return originalStart(...args);
  };
  finishRace=function(){
   if(running&&!loanedTraining&&!penalty&&Number.isFinite(car.finishTime))GearParts.wear(data,vehicles,data.vehicleId);
   return originalFinish();
  };
  save=()=>{};
  
  draw();open(0);
 },100);
})();
