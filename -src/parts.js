// A part belongs to a model, except engines: they fit every car, and their
// vehicle is only where they sit now. Only equipped copies affect the simulation.
(function(scope,physics){
 'use strict';
 const stages=[
  ['turboLevel','turbo','Turbo','turbo'],
  ['engineLevel','engine','Motor','tune'],
  ['transmissionLevel','transmission','Transmissão','shortGearing'],
  ['tireLevel','tires','Pneus','tires'],
  ['nitroLevel','nitro','Nitro','nitro']
 ];
 const extras=[
  ['exhaust','Escapamento',1800,2600,3400,4900],
  ['lowered','Suspensão',1200],
  ['backfire','Backfire',3000],
  // Engine computer: racing dash and the pressure, cut and launch settings that
  // the physics reads from the setup. Electronics do not wear.
  ['fueltech','Acessórios',4500]
 ];
 // A full rebuild, as a share of the catalog price. The server charges the same.
 const repairShare=50;
 // Engine life lost to the rev limiter in free drive: 1% per this many seconds.
 const strainSeconds=6,strainGuard=2;
 // Name on the shelf, by level.
 const names={
  turboLevel:['','Turbo Stage 1','Turbo Stage 2','Turbo Stage 3'],
  transmissionLevel:['','Transmissão de Rua','Transmissão Esportiva','Transmissão de Pista','Transmissão de Arrancada'],
  tireLevel:['','Pneu Esportivo','Pneu Semi-slick','Pneu Slick de Arrancada'],
  nitroLevel:['','Nitro NOS 5 lb','Nitro NOS 10 lb'],
  exhaust:['','Escape Esportivo','Escape Inox Ponta Dupla','Escape de Carbono','Escape de Titânio']
 };
 // Alternative swaps share the game's performance classes and duel protocol.
 // The first engine of each class represents pre-swap purchases of that level.
 // Columns: id, car it comes from, name shown to the player, technical code.
 const motors=[
  [],
  [['ap','gol','Gol','AP 2.0'],['tu5','peugeot206','Peugeot 206','TU5JP4'],['chevette','chevette','Chevette','1.6']],
  [['c20ne','kadett','Kadett','C20NE'],['c20xe','astra','Astra','C20XE'],['k20','civic','Civic','K20'],['opala','opala','Opala','250-S'],
   ['omega','omega','Omega','4.1 MPFI'],['maverick','maverick','Maverick','V8 302']],
  // No car in the game carries a 2JZ. Existing ones still work and trade.
  [['2jz',null,'2JZ (fora de linha)','2JZ-GTE'],['4b11t','lancer','Lancer','4B11T']]
 ];
 // One price per engine, from its own car, so that moving it to another car
 // or selling it never changes its worth. The server uses the same table.
 function motorPrice(origin,level){
  return physics.vehiclePrices[origin??'lancer'].engine.slice(1,level+1).reduce((sum,step)=>sum+step,0);
 }
 function matches(product,part){
  if(product.key!==part.key||product.level!==part.level)return false;
  const motor=part.key==='engineLevel'&&part.motor===undefined?motors[part.level]?.[0]?.[0]:part.motor;
  return product.motor===motor;
 }
 function catalog(model){
  if(!model||!Object.hasOwn(physics.vehiclePrices,model.id))throw Error('Modelo desconhecido.');
  // The shop sells for the car, not for the engine fitted now. The server charges the same way.
  const {factoryTurbo,turboAvailable}=model.motor?physics.vehiclePhysics[model.id]:model;
  const prices=physics.vehiclePrices[model.id];
  const result=[];
  for(const [key,kind,group] of stages){
   const turbo=kind==='turbo';
   if(turbo&&!factoryTurbo&&!turboAvailable)continue;
   // A single level replaces an entire chain of older upgrades.
   let price=0;
   for(let level=1;level<prices[kind].length;level++){
    if(turbo&&factoryTurbo&&level===1)continue;
    price+=prices[kind][level];
    if(kind==='engine'){
     for(const [motor,origin,name,code] of motors[level])result.push({key,level,label:'Motor '+name,
      price:motorPrice(origin,level),group,motor,art:motor,origin,code,...(origin?{}:{retired:true})});
     continue;
    }
    result.push({key,level,label:names[key][level],price,group});
   }
  }
  for(const [key,group,...prices] of extras)prices.forEach((price,index)=>
   result.push({key,level:index+1,group,price,label:names[key]?.[index+1]??{backfire:'Kit backfire',fueltech:'FuelTech FT'}[key]??group}));
  return result;
 }
 function ownedModel(data,vehicles,id){
  if(!data.ownedVehicles.includes(id)||!Object.hasOwn(vehicles,id)||vehicles[id]?.id!==id)
   throw Error('Você precisa ter esse carro na garagem.');
  return vehicles[id];
 }
 function setupFor(data,id){
  if(id==='gol')return data;
  return data[id==='peugeot206'?'peugeotSetup':id+'Setup']??={};
 }
 function newPart(vehicle,{key,level,motor},installed){
  const id=scope.crypto.randomUUID?.()??Array.from(scope.crypto.getRandomValues(new Uint8Array(16)),
   byte=>byte.toString(16).padStart(2,'0')).join('');
  return {id,vehicle,key,level,installed,condition:100,...(motor?{motor}:{})};
 }
 function init(data,vehicles){
  // Never infer ownership again after the first migration, even after selling every part.
  if(Array.isArray(data.parts))return data.parts;
  const parts=[];
  for(const id of new Set(data.ownedVehicles)){
   const model=ownedModel(data,vehicles,id);
   const {upgrades={},ownedUpgrades={}}=setupFor(data,id);
   const options=catalog(model);
   for(const [key,kind,,legacy] of stages){
    const factory=kind==='turbo'&&model.factoryTurbo;
    const paidLevel=factory?2:1;
    const numeric=Number.isInteger(upgrades[key]);
    const installed=numeric?upgrades[key]:(upgrades[legacy]===true?paidLevel:0);
    // An explicit factory turbo is standard equipment, not a second-hand kit.
    if(factory&&installed===1)continue;
    const level=installed||(ownedUpgrades[legacy]===true?paidLevel:0);
    const item=options.find(product=>matches(product,{key,level}));
    if(item)parts.push(newPart(id,item,installed>0));
   }
   for(const [key] of extras){
    if(upgrades[key]===true||ownedUpgrades[key]===true)
     parts.push(newPart(id,{key,level:1},upgrades[key]===true));
   }
  }
  data.parts=parts;
  return parts;
 }
 function restore(data,vehicles){
  // The old upgrade fields are migration input only. Once an inventory exists,
  // an empty inventory must clear obsolete upgrades instead of granting them again.
  const saved=Object.hasOwn(data,'parts')?(Array.isArray(data.parts)?data.parts:[]):init(data,vehicles);
  const ids=new Set(),slots=new Set(),options=new Map();
  const restored=[];
  for(const id of Object.keys(vehicles)){
   if(!Object.hasOwn(physics.vehiclePrices,id))continue;
   options.set(id,catalog(vehicles[id]));
   const setup=setupFor(data,id);
   setup.upgrades={};
   setup.ownedUpgrades={};
   for(const [key,,,legacy] of stages){
    setup.upgrades[key]=0;
    if(legacy!=='tires')setup.upgrades[legacy]=false;
   }
   for(const [key] of extras)setup.upgrades[key]=false;
   setup.upgrades.exhaustLevel=0;
   // The settings belong to the car. The physics only reads them with the part on.
   if(setup.ecu)setup.upgrades.ecu=setup.ecu;
  }
  for(const entry of saved){
   if(!entry||typeof entry!=='object')continue;
   const {id,vehicle,key,level,condition}=entry;
   if(typeof id!=='string'||!id.trim()||id.length>128||ids.has(id))continue;
   if(!Number.isFinite(condition)||condition<0||condition>100)continue;
   const product=options.get(vehicle)?.find(p=>matches(p,entry));
   if(!product)continue;
   ids.add(id);
   const slot=vehicle+'/'+key;
   const installed=entry.installed===true&&condition>0&&data.ownedVehicles.includes(vehicle)&&!slots.has(slot);
   const part={id,vehicle,key,level,condition,installed};
   if(product.motor)part.motor=product.motor;
   if(typeof entry.listing==='string'&&entry.listing)part.listing=entry.listing;
   if(installed){
    slots.add(slot);
    apply(data,part,true);
   }else{
    const flag=stages.find(row=>row[0]===key)?.[3]??key;
    if(flag!=='tires')setupFor(data,vehicle).ownedUpgrades[flag]=true;
   }
   restored.push(part);
  }
  data.parts=restored;
  return restored;
 }
 function buy(data,vehicles,vehicle,key,level,unlimitedCash=false,motor){
  const model=ownedModel(data,vehicles,vehicle);
  const item=catalog(model).find(entry=>matches(entry,{key,level,motor}));
  if(!item)throw Error('Peça incompatível com este carro.');
  if(item.retired)throw Error('Este motor saiu de linha.');
  if(unlimitedCash!==true&&(!Number.isSafeInteger(data.cash)||data.cash<item.price))throw Error('Saldo insuficiente.');
  const parts=init(data,vehicles);
  const part=newPart(vehicle,item,false);
  parts.push(part);
  if(unlimitedCash!==true)data.cash-=item.price;
  return part;
 }
 function apply(data,part,installed){
  const setup=setupFor(data,part.vehicle);
  const upgrades=setup.upgrades??={};
  const owned=setup.ownedUpgrades??={};
  const row=stages.find(([key])=>key===part.key);
  const flag=row?row[3]:part.key;
  part.installed=installed;
  if(part.key==='engineLevel'){
   if(installed)upgrades.motor=part.motor;
   else delete upgrades.motor;
  }
  if(row)upgrades[part.key]=installed?part.level:0;
  // The flag alone is what older builds and servers know.
  if(part.key==='exhaust')upgrades.exhaustLevel=installed?part.level:0;
  if(flag!=='tires'){
   upgrades[flag]=installed;
   owned[flag]=true;
  }
 }
 const fits=(part,vehicle)=>part.key==='engineLevel'||part.vehicle===vehicle;
 // What can be used on one car: its own parts plus every spare engine.
 const forCar=(parts,vehicle)=>parts.filter(part=>part.vehicle===vehicle||(!part.installed&&fits(part,vehicle)));
 const motorName=motor=>{
  const row=motors.flat().find(([id])=>id===motor);
  return row?'Motor '+row[2]:'';
 };
 // An engine can go straight to another car. The car it leaves returns to stock.
 function fit(data,vehicles,id,installed,vehicle){
  const parts=init(data,vehicles);
  const part=parts.find(item=>item.id===id);
  if(!part)throw Error('Peça ausente do inventário.');
  if(typeof installed!=='boolean')throw Error('Escolha instalar ou retirar.');
  if(part.listing)throw Error('Cancele o anúncio antes de alterar a peça.');
  if(!Number.isFinite(part.condition)||part.condition<=0||part.condition>100)
   throw Error('Peça sem condição de uso.');
  const target=installed&&vehicle!==undefined?vehicle:part.vehicle;
  const model=ownedModel(data,vehicles,target);
  if(!fits(part,target)||!catalog(model).some(item=>matches(item,part)))
   throw Error('Peça incompatível com este carro.');
  if(part.installed===installed&&target===part.vehicle)return part;
  if(installed){
   const old=parts.find(item=>item!==part&&item.vehicle===target&&item.key===part.key&&item.installed);
   if(old?.listing)throw Error('A peça instalada está à venda.');
   if(old)old.installed=false;
   if(part.installed)apply(data,part,false);
   part.vehicle=target;
  }
  apply(data,part,installed);
  return part;
 }
 const wears=part=>part.key!=='fueltech';
 function wear(data,vehicles,vehicle){
  ownedModel(data,vehicles,vehicle);
  const depleted=[];
  for(const part of init(data,vehicles)){
   if(!part.installed||part.vehicle!==vehicle||part.listing||!wears(part))continue;
   part.condition=Math.max(0,part.condition-1);
   if(!part.condition){
    apply(data,part,false);
    depleted.push(part);
   }
  }
  return depleted;
 }
 // Time on the rev limiter wears only the fitted engine. Returns the engine
 // when this was its last percent.
 function strain(data,vehicles,id,points){
  const part=init(data,vehicles).find(entry=>entry.id===id&&entry.key==='engineLevel'&&entry.installed);
  if(!part||part.listing||!Number.isInteger(points)||points<1)return null;
  part.condition=Math.max(0,part.condition-points);
  if(part.condition)return null;
  apply(data,part,false);
  return part;
 }
 function repairQuote(data,vehicles,id){
  const part=init(data,vehicles).find(entry=>entry.id===id);
  if(!part)throw Error('Peça ausente do inventário.');
  if(part.listing)throw Error('Cancele o anúncio antes de reparar a peça.');
  if(!Number.isFinite(part.condition)||part.condition<0||part.condition>100)
   throw Error('Condição da peça inválida.');
  // A spare engine can be repaired even after its last car was sold.
  const model=part.key==='engineLevel'?vehicles[part.vehicle]:ownedModel(data,vehicles,part.vehicle);
  const item=catalog(model).find(product=>matches(product,part));
  if(!item)throw Error('Peça incompatível com este carro.');
  // Round only the final bill.
  return {part,cost:Math.ceil(item.price*(100-part.condition)*repairShare/10000)};
 }
 function repairCost(data,vehicles,id){
  return repairQuote(data,vehicles,id).cost;
 }
 function repair(data,vehicles,id,unlimitedCash=false){
  const {part,cost}=repairQuote(data,vehicles,id);
  if(!cost)throw Error('A peça já está em perfeito estado.');
  if(unlimitedCash!==true){
   if(!Number.isSafeInteger(data.cash)||data.cash<cost)throw Error('Saldo insuficiente.');
   data.cash-=cost;
  }
  part.condition=100;
  return part;
 }
 // The power after the change comes from the simulation (enginePower), so the
 // shop never promises more than the track gives.
 function quote(product,cash,after,free=false){
  const balance=cash-(free===true?0:product.price);
  return {balance,affordable:Number.isSafeInteger(balance)&&balance>=0,after};
 }
 const api={quote,catalog,matches,fits,forCar,motorName,init,restore,buy,fit,wears,wear,strain,strainSeconds,strainGuard,repairCost,repair};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else scope.GearParts=api;
})(globalThis,typeof GearLineRacePhysics==='undefined'?require('./race-physics.js'):GearLineRacePhysics);
