// Workshop interface over the lift scene. Parts, prices and ownership come from
// GearParts and GearLineParts. This file only presents them.
const GearLineWorkshop=(()=>{
 const {element,action}=GearLineParts;
 const room=$('garage'),panel=$('wsPanel'),slots=$('wsSlots'),partsView=$('wsParts'),cars=$('wsCars');
 const order=['engineLevel','turboLevel','transmissionLevel','tireLevel','nitroLevel','exhaust','fueltech'];
 const styleKeys=['lowered','backfire'];
 let area='desempenho',part='engineLevel',style='paint',focusSent,carsDrawn;
 // The camera opens on the whole car and moves in once a category is chosen.
 let close=false;
 function pick(next,current,select){
  return ()=>{close=next!==current||!close;select();render()};
 }

 // Simulated pass with the current setup. The same one used for the first part.
 const passes=new Map();
 function referenceTime(){
  const model=selectedVehicle(),{upgrades}=activeSetup();
  const key=model.id+JSON.stringify(upgrades);
  if(!passes.has(key)){
   if(passes.size>60)passes.clear();
   passes.set(key,simulateReferencePass(model,upgrades).finishTime);
  }
  return passes.get(key);
 }
 // Ask the real rules what the car would be after a change, on a throwaway copy.
 function preview(item,installed){
  const profile=data,copy=structuredClone(profile);
  try{
   GearParts.fit(copy,vehicles,item.id,installed,data.vehicleId);
   data=copy;
   return {hp:power(),time:referenceTime()};
  }catch{return null}
  finally{data=profile}
 }
 function difference(item,installed){
  const next=preview(item,installed);
  if(!next)return '';
  const hp=next.hp-power(),now=referenceTime(),parts=[];
  if(hp)parts.push((hp>0?'+':'−')+Math.abs(hp)+' cv');
  if(Number.isFinite(next.time)&&Number.isFinite(now)){
   const gap=Math.round(next.time*100)-Math.round(now*100);
   if(gap)parts.push('402 m '+(gap>0?'+':'−')+raceSeconds(Math.abs(gap)/100));
  }
  return parts.join(' · ')||'Mesmo desempenho nos 402 m';
 }

 function inventory(){
  const model=selectedVehicle(),catalog=GearParts.catalog(model);
  const owned=GearParts.forCar(data.parts,model.id)
   .map(item=>({item,product:catalog.find(product=>GearParts.matches(product,item))})).filter(entry=>entry.product);
  return {model,catalog,owned};
 }
 function keysFor(catalog){
  const known=[...new Set(catalog.map(product=>product.key))].filter(key=>!styleKeys.includes(key));
  return known.sort((a,b)=>(order.indexOf(a)+1||99)-(order.indexOf(b)+1||99));
 }
 const titleOf=product=>product.key==='fueltech'?'FuelTech':product.group;
 // The tile already says which group it is.
 const shortName=label=>label.replace(/^(Transmissão|Pneu|Turbo|Nitro|Escape) (de )?/,'');
 function factoryName(key,model){
  if(key==='turboLevel'&&model.factoryTurbo)return 'Turbo de fábrica';
  if(key==='turboLevel'||key==='nitroLevel'||key==='backfire'||key==='fueltech')return 'Não instalado';
  return 'Original';
 }
 function meter(condition){
  const bar=element('meter','');
  Object.assign(bar,{min:0,max:100,low:25,high:50,optimum:100,value:condition});
  bar.setAttribute('aria-label','Vida útil '+condition+'%');
  return bar;
 }
 function slotButton(title,value,selected,select,extra){
  const button=action('',select,'wsSlot');
  button.setAttribute('aria-pressed',String(selected));
  if(extra)button.append(extra);
  button.append(element('b','',title),element('span','',value));
  return button;
 }
 function picture(product){
  const image=element('img','');
  image.alt='';image.src=GearLineParts.artOf(product);
  return image;
 }

 function partRow({item,product},model){
  const row=element('article','wsPart'+(item.installed?' on':''));
  const text=element('div','wsPartText');
  const state=item.listing?'Anunciada no mercado':item.installed?'Instalada':item.condition?'No estoque':'Desgastada';
  text.append(element('small','',state),element('h4','',product.label),element('p','',item.installed?GearLineParts.stats(product,model):
   item.listing||!item.condition?GearLineParts.stats(product,model):'Ao instalar: '+difference(item,true)));
  const wear=element('div','wsWear');
  if(GearParts.wears(item))wear.append(meter(item.condition),element('b','',item.condition+'%'));
  const buttons=element('div','wsButtons');
  if(GearParts.wears(item)&&item.condition<100&&!item.listing){
   const cost=accounts?.unlimitedCash===true?'':' · '+formatCash(GearParts.repairCost(data,vehicles,item.id));
   const repair=action('Reparar'+cost,()=>GearLineParts.repair(item,product),'wsRepair');
   repair.classList.toggle('soon',item.condition<=20);
   buttons.append(repair);
  }
  buttons.append(action(item.installed?'Retirar':'Instalar',item.listing||!item.condition?null:()=>GearLineParts.toggle(item,product,model),item.installed?'':'wsMain'));
  row.append(picture(product),text,wear,buttons);
  return row;
 }
 // More engine than tyre: the extra power only spins the wheels off the line.
 function tireTip(model){
  const {upgrades}=activeSetup(),best=upgrades.tireLevel>=3;
  if(best||GearLineRacePhysics.launchPower(upgrades,model).excess<1.3)return '';
  return 'Os pneus patinam na arrancada com esta potência. Pneus melhores fazem o carro sair mais rápido.';
 }
 // Everything owned for one slot: fitted part first, then the stock.
 function renderSlot(key,{model,catalog,owned}){
  const sample=catalog.find(product=>product.key===key);
  partsView.replaceChildren();
  if(!sample)return;
  const mine=owned.filter(entry=>entry.product.key===key).sort((a,b)=>b.item.installed-a.item.installed||b.item.level-a.item.level);
  partsView.append(element('h3','',titleOf(sample)));
  if(['engineLevel','turboLevel','tireLevel'].includes(key)){
   const tip=tireTip(model);
   if(tip)partsView.append(element('p','wsTip',tip));
  }
  const fitted=mine[0]?.item.installed?mine[0]:null;
  if(!fitted){
   const row=element('article','wsPart factory');
   const text=element('div','wsPartText');
   text.append(element('small','','De fábrica'),element('h4','',factoryName(key,model)),
    element('p','',mine.length?'Instale uma peça do estoque abaixo.':'Nenhuma peça desta categoria no estoque.'));
   row.append(text);
   partsView.append(row);
  }
  if(key==='fueltech'&&fitted)partsView.append(action('Ajustar FuelTech',()=>GearLineFuelTech.open(),'ftOpen'));
  for(const entry of mine)partsView.append(partRow(entry,model));
  const links=element('div','wsLinks');
  links.append(action('Ver '+sample.group+' na loja',()=>openParts('shop',sample.group)),action('Procurar no mercado',()=>openPlayerMarket()));
  partsView.append(links);
 }

 function focus(next){
  if(!close)next=null;
  const id=JSON.stringify(next);
  if(id===focusSent)return;
  // The suspension is judged on the ground. Everything else goes back up.
  const before=focusSent&&JSON.parse(focusSent)?.key;
  focusSent=id;
  if(next?.key==='lowered'&&before!=='lowered')GearLineLift.raise(false);
  else if(before==='lowered'&&next?.key!=='lowered')GearLineLift.raise(true);
  GearLineLift.focus(next);
  renderLiftButton();
 }
 function focusFor(key,{catalog,owned}){
  const fitted=owned.find(entry=>entry.item.key===key&&entry.item.installed);
  const sample=fitted?.product??catalog.find(product=>product.key===key);
  return {key,art:sample?GearLineParts.artOf(sample):null};
 }

 function renderPerformance(stock){
  const keys=keysFor(stock.catalog);
  if(!keys.includes(part))part=keys[0];
  slots.replaceChildren(...keys.map(key=>{
   const sample=stock.catalog.find(product=>product.key===key);
   const fitted=stock.owned.find(entry=>entry.item.key===key&&entry.item.installed);
   const button=slotButton(titleOf(sample),fitted?shortName(fitted.product.label):factoryName(key,stock.model),key===part,pick(key,part,()=>{part=key}),picture(fitted?.product??sample));
   if(fitted&&GearParts.wears(fitted.item))button.append(meter(fitted.item.condition));
   return button;
  }));
  renderSlot(part,stock);
  focus(focusFor(part,stock));
 }
 function renderStyle(stock){
  const color=paintHex(data[stock.model.colorKey]??0);
  const caliper=GearLineWheelArt.finishes[data.caliperColors?.[stock.model.id]??GearLineWheelArt.factoryFinish(stock.model.id)];
  const height=suspensionHeight(),lowered=activeSetup().upgrades.lowered;
  const level=value=>suspensionOptions[suspensionLevels.indexOf(value)];
  const colorName=data[stock.model.colorKey]?color.toUpperCase():'Prata original';
  const fittedBackfire=stock.owned.some(entry=>entry.item.key==='backfire'&&entry.item.installed);
  const options=[
   ['paint','Pintura',colorName,color],['calipers','Pinças',caliper.name,caliper.color],
   ['lowered','Suspensão',lowered?level(height.front)+' / '+level(height.rear):'Original'],
   ['backfire','Backfire',fittedBackfire?'Instalado':'Não instalado']
  ];
  slots.replaceChildren(...options.map(([key,title,value,swatch])=>{
   let extra;
   if(swatch){extra=element('i','wsSwatch');extra.style.background=swatch}
   else extra=picture(stock.catalog.find(product=>product.key===key));
   return slotButton(title,value,key===style,pick(key,style,()=>{style=key}),extra);
  }));
  $('wsPaintColor').style.background=color;
  $('wsPaintName').textContent=colorName;
  for(const section of $('garageStyle').children)
   section.classList.toggle('hidden',section.dataset.style!==style||(style==='lowered'&&!lowered));
  if(styleKeys.includes(style))renderSlot(style,stock);else partsView.replaceChildren();
  focus(styleKeys.includes(style)?focusFor(style,stock):{key:style});
 }

 function drawCard(canvas,id,tries=0){
  if(!canvas.isConnected||room.classList.contains('hidden'))return;
  const model=vehicles[id];
  ensureVehicleAssets(model);
  if(!ready(model.body)||!ready(model.wheels[0].image)){
   if(tries<60)setTimeout(()=>drawCard(canvas,id,tries+1),200);
   return;
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(canvas.width/320,0,0,canvas.height/145,0,0);
  ctx.clearRect(0,0,320,145);
  drawGarageShadow(ctx,model,160,130,300);
  GearLineLift.withCar(id,()=>vehicle(ctx,160,130,300,0,0));
 }
 function renderCars(){
  const ids=data.ownedVehicles.filter(id=>vehicles[id]&&(id!=='civic'||civicPublished()));
  const signature=JSON.stringify(ids.map(id=>GearLineLift.withCar(id,()=>[id,power(),data[vehicles[id].colorKey],data.caliperColors?.[id],suspensionHeight()])))+data.vehicleId;
  if(signature===carsDrawn&&cars.childElementCount)return;
  carsDrawn=signature;
  cars.replaceChildren(...ids.map(id=>{
   const active=id===data.vehicleId,model=vehicles[id];
   const button=action('',()=>selectGarageVehicle(id),'wsCar');
   button.setAttribute('aria-pressed',String(active));
   const canvas=element('canvas','');
   canvas.width=480;canvas.height=218;
   const hp=GearLineLift.withCar(id,power);
   button.append(element('small','',active?'No elevador':'Na garagem'),canvas,element('b','',model.shortName),element('span','',hp+' cv · '+(model.traction||'Dianteira')));
   requestAnimationFrame(()=>drawCard(canvas,id));
   return button;
  }),action('402 Motors',()=>show('dealer'),'wsCar wsDealer'));
  const active=cars.querySelector('[aria-pressed=true]');
  active?.scrollIntoView({block:'nearest',inline:'center'});
 }
 function renderLiftButton(){
  const up=GearLineLift.raised;
  $('wsLift').textContent=up?'↓ Baixar carro':'↑ Subir carro';
 }
 function render(){
  if(!data?.vehicleId)return;
  // Keep the keyboard position when a button is rebuilt.
  const active=document.activeElement,group=[slots,partsView,cars].find(node=>node.contains(active));
  const index=group?[...group.querySelectorAll('button')].indexOf(active):-1;
  const stock=inventory();
  room.dataset.area=area;
  for(const tab of panel.querySelectorAll('.wsTabs button'))tab.setAttribute('aria-pressed',String(tab.dataset.area===area));
  $('gtime').textContent=raceSeconds(referenceTime());
  $('garageStyle').classList.toggle('hidden',area!=='estetica');
  // The shop dialog shares this block and takes it back when it draws.
  partsView.after($('firstUpgrade402'));
  if(area==='desempenho')renderFirstUpgrade402(stock.model.id);
  else $('firstUpgrade402').classList.add('hidden');
  if(area==='desempenho')renderPerformance(stock);
  else if(area==='estetica')renderStyle(stock);
  else{renderCars();focus(null)}
  renderLiftButton();
  if(index>=0)group.querySelectorAll('button')[index]?.focus({preventScroll:true});
  layout();
 }
 // Measure only when the layout can change, never inside an animation frame.
 function layout(){
  if(room.classList.contains('hidden'))return;
  const stage=$('carcanvas').getBoundingClientRect();
  if(!stage.width)return;
  const side=panel.getBoundingClientRect(),info=$('wsInfo').getBoundingClientRect(),top=room.querySelector('.wsTop').getBoundingClientRect();
  const beside=side.left>stage.left+stage.width*.35;
  const right=beside?side.left:stage.right,bottom=Math.min(info.top,beside?stage.bottom:side.top,stage.bottom);
  const y=Math.max(0,top.bottom-stage.top);
  GearLineLift.frame({x:0,y,width:right-stage.left,height:Math.max(80,bottom-stage.top-y)});
 }
 const resize=new ResizeObserver(layout);
 for(const node of [$('carcanvas'),panel,$('wsInfo')])resize.observe(node);
 for(const tab of panel.querySelectorAll('.wsTabs button'))tab.onclick=()=>{
  area=tab.dataset.area;
  close=false;
  render();
  $('wsDetail').scrollTop=0;
 };
 $('wsLift').onclick=()=>{GearLineLift.raise(!GearLineLift.raised);renderLiftButton()};
 return {
  render,
  choose(next){if(['desempenho','estetica','carros'].includes(next)){area=next;close=false}}
 };
})();
