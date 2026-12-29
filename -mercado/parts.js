// Preview inventory. Each part fits one model and has its own condition and ID.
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
  ['exhaust','Escapamento',1800],
  ['lowered','Suspensão',1200],
  ['backfire','Backfire',3000]
 ];
 const turboSizes=['','Pequeno','Mediano','Grande'];
 function catalog(model){
  if(!model||!Object.hasOwn(physics.vehiclePrices,model.id))throw Error('Modelo desconhecido.');
  const prices=physics.vehiclePrices[model.id];
  const result=[];
  for(const [key,kind,group] of stages){
   const turbo=kind==='turbo';
   if(turbo&&!model.factoryTurbo&&!model.turboAvailable)continue;
   // A single level replaces an entire chain of older upgrades.
   let price=0;
   for(let level=1;level<prices[kind].length;level++){
    if(turbo&&model.factoryTurbo&&level===1)continue;
    price+=prices[kind][level];
    const label=group+' '+level+(turbo?' · '+turboSizes[level]:'');
    result.push({key,level,label,price,group});
   }
  }
  for(const [key,group,price] of extras){
   result.push({key,level:1,group,price,label:group==='backfire'?'Kit backfire':group});
  }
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
 function newPart(vehicle,key,level,installed){
  const id=scope.crypto.randomUUID?.()??Array.from(scope.crypto.getRandomValues(new Uint8Array(16)),
   byte=>byte.toString(16).padStart(2,'0')).join('');
  return {id,vehicle,key,level,installed,condition:100};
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
    if(options.some(item=>item.key===key&&item.level===level))
     parts.push(newPart(id,key,level,installed>0));
   }
   for(const [key] of extras){
    if(upgrades[key]===true||ownedUpgrades[key]===true)
     parts.push(newPart(id,key,1,upgrades[key]===true));
   }
  }
  data.parts=parts;
  return parts;
 }
 function buy(data,vehicles,vehicle,key,level){
  const model=ownedModel(data,vehicles,vehicle);
  const item=catalog(model).find(entry=>entry.key===key&&entry.level===level);
  if(!item)throw Error('Peça incompatível com este carro.');
  if(!Number.isSafeInteger(data.cash)||data.cash<item.price)throw Error('Saldo insuficiente.');
  const parts=init(data,vehicles);
  const part=newPart(vehicle,key,level,false);
  parts.push(part);
  data.cash-=item.price;
  return part;
 }
 function apply(data,part,installed){
  const setup=setupFor(data,part.vehicle);
  const upgrades=setup.upgrades??={};
  const owned=setup.ownedUpgrades??={};
  const row=stages.find(([key])=>key===part.key);
  const flag=row?row[3]:part.key;
  part.installed=installed;
  if(row)upgrades[part.key]=installed?part.level:0;
  upgrades[flag]=installed;
  owned[flag]=true;
 }
 function fit(data,vehicles,id,installed){
  const parts=init(data,vehicles);
  const part=parts.find(item=>item.id===id);
  if(!part)throw Error('Peça ausente do inventário.');
  if(typeof installed!=='boolean')throw Error('Escolha instalar ou retirar.');
  if(part.listing)throw Error('Cancele o anúncio antes de alterar a peça.');
  if(!Number.isFinite(part.condition)||part.condition<=0||part.condition>100)
   throw Error('Peça sem condição de uso.');
  const model=ownedModel(data,vehicles,part.vehicle);
  if(!catalog(model).some(item=>item.key===part.key&&item.level===part.level))
   throw Error('Peça incompatível com este carro.');
  if(part.installed===installed)return part;
  if(installed){
   const old=parts.find(item=>item.vehicle===part.vehicle&&item.key===part.key&&item.installed);
   if(old?.listing)throw Error('A peça instalada está à venda.');
   if(old)old.installed=false;
  }
  apply(data,part,installed);
  return part;
 }
 function wear(data,vehicles,vehicle){
  ownedModel(data,vehicles,vehicle);
  const depleted=[];
  for(const part of init(data,vehicles)){
   if(!part.installed||part.vehicle!==vehicle||part.listing)continue;
   part.condition=Math.max(0,part.condition-1);
   if(!part.condition){
    apply(data,part,false);
    depleted.push(part);
   }
  }
  return depleted;
 }
 const api={catalog,init,buy,fit,wear};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else scope.GearParts=api;
})(globalThis,typeof GearLineRacePhysics==='undefined'?require('./race-physics.js'):GearLineRacePhysics);
