/* Showroom: one car on stage, the whole range below. Prices and the purchase
   itself live in game.js; this file only shows them. */
const GearLineDealer=(()=>{
 const el=id=>document.getElementById(id);
 const facts={
  gol:['Volkswagen','Gol Quadrado','1.8 aspirado','Dianteira'],
  peugeot206:['Peugeot','Peugeot 206','1.6 16V aspirado','Dianteira'],
  astra:['Chevrolet','Astra 2.0','2.0 aspirado','Dianteira'],
  chevette:['Chevrolet','Chevette SL','1.6 aspirado','Traseira'],
  lancer:['Mitsubishi','Lancer Evolution X','2.0 turbo de fábrica','Integral'],
  kadett:['Chevrolet','Kadett GSi','2.0 aspirado','Dianteira'],
  civic:['Honda','Civic','2.0 aspirado','Dianteira'],
  opala:['Chevrolet','Opala Cupê','4.1 seis cilindros','Traseira'],
  omega:['Chevrolet','Omega CD','4.1 seis cilindros','Traseira'],
  maverick:['Ford','Maverick GT','4.9 V8','Traseira']
 };
 const width=640,height=260,ground=196;
 let picked=null,mirror=null;
 const times=new Map();
 // A clean stock run on the game's own physics, shifting near the limit.
 function stockTime(id){
  if(times.has(id))return times.get(id);
  const physics=GearLineRacePhysics,model={...physics.vehiclePhysics[id],id},run=physics.newRun();
  run.gear=1;
  let time=0;
  for(;run.dist<402&&time<60;time+=physics.PHYSICS_STEP){
   if(run.rpm>model.maxRpm*.95&&run.gear<5&&run.shiftLock<=0){run.gear++;run.shiftLock=.22}
   physics.advanceCar(run,model,{},true,false,false,physics.PHYSICS_STEP,{finishDistance:402});
  }
  times.set(id,time);
  return time;
 }
 // Top speed as it leaves the factory. speedCap belongs to the fully built car.
 const tops=new Map();
 function stockTop(id){
  if(tops.has(id))return tops.get(id);
  const physics=GearLineRacePhysics;
  const run={...physics.newRun(1),model:{...physics.vehiclePhysics[id],id},upgrades:{},reaction:0,shiftLimit:.985,shiftDelay:.22,launchRpm:0};
  for(let i=0;i<7500;i++)physics.stepRival(run,.02,1e9);
  const top=Math.round(run.speed);tops.set(id,top);
  return top;
 }
 function bar(name,text,share){
  el('dealer'+name).textContent=text;
  el('dealer'+name+'Bar').style.width=Math.round(Math.max(.06,Math.min(1,share))*100)+'%';
 }
 function paint(){
  const canvas=el('dealerStage');
  if(!picked||el('dealer').classList.contains('hidden')||!canvas.clientWidth)return;
  const model=vehicles[picked];
  ensureVehicleAssets(model);
  resizeDrawingBuffer(canvas,width,height,canvas.clientWidth/width);
  const ctx=drawingContext(canvas,width,height);
  ctx.clearRect(0,0,width,height);
  if(!ready(model.body)||!ready(model.wheels[0].image))return;
  const size=Math.min(590,(ground-8)*model.width/(model.axleY+model.diameter/2));
  const car=layer=>vehicle(layer,width/2,ground,size,0,0,false,{model,color:0,upgrades:{}});
  // The polished floor returns the car, fading away from the tyres.
  mirror??=document.createElement('canvas');
  mirror.width=canvas.width;mirror.height=canvas.height;
  const m=mirror.getContext('2d'),s=canvas.width/width;
  m.setTransform(s,0,0,-s,0,ground*2*s);car(m);
  m.setTransform(s,0,0,s,0,0);
  m.globalCompositeOperation='destination-in';
  const fade=m.createLinearGradient(0,ground,0,height);
  fade.addColorStop(0,'#0000005c');fade.addColorStop(1,'#0000');
  m.fillStyle=fade;m.fillRect(0,0,width,height);
  ctx.save();ctx.beginPath();ctx.rect(0,ground,width,height-ground);ctx.clip();
  ctx.drawImage(mirror,0,0,width,height);ctx.restore();
  drawGarageShadow(ctx,model,width/2,ground,size);
  car(ctx);
 }
 function pick(id){
  if(!Object.hasOwn(facts,id))return;
  picked=id;
  for(const tile of document.querySelectorAll('.dealerTile'))tile.setAttribute('aria-pressed',String(tile.dataset.car===id));
  const [brand,name,engine,traction]=facts[id],physics=GearLineRacePhysics.vehiclePhysics[id],power=physics.power,time=stockTime(id);
  el('dealerBrand').textContent=brand;
  el('dealerName').textContent=name;
  el('dealerFacts').textContent=engine+' · tração '+traction.toLowerCase();
  bar('Power',power+' cv',power/300);
  bar('Sprint',time.toFixed(1).replace('.',',')+' s',(23-time)/10);
  bar('Top',stockTop(id)+' km/h',(stockTop(id)-120)/140);
  renderOffer();paint();
  el('pick-'+id).scrollIntoView({block:'nearest',inline:'center'});
 }
 function renderOffer(){
  if(!picked)return;
  const offer=dealerOffer(picked),button=el('dealerBuy');
  el('dealer').dataset.state=offer.state;
  el('dealerPrice').textContent=offer.state==='owned'?'Já é seu':offer.price;
  el('dealerBalance').textContent=offer.note;
  button.textContent=offer.label;
  button.disabled=offer.state!=='available';
  button.setAttribute('aria-label',offer.label+' · '+facts[picked][1]);
 }
 // First visit opens on a car the player can still buy.
 function render(){
  const ids=Object.keys(facts).filter(id=>!el('pick-'+id).classList.contains('hidden'));
  for(const id of ids){
   const offer=dealerOffer(id);
   el('pick-'+id).dataset.state=offer.state;
   el('price-'+id).textContent=offer.state==='owned'?'Na garagem':offer.state==='listed'?'No mercado':offer.price;
  }
  if(!ids.includes(picked))picked=ids.find(id=>dealerOffer(id).state==='available')??ids.find(id=>dealerOffer(id).state!=='owned')??ids[0];
  pick(picked);
 }
 return {render,pick,paint,renderOffer,get picked(){return picked}};
})();
