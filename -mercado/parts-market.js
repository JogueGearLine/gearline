// Mercado de demonstração em memória. Usar somente com cópias locais dos perfis.
((scope) => {
 'use strict';
 const legacy = {engineLevel:'tune',transmissionLevel:'shortGearing',tireLevel:'tires',turboLevel:'turbo',nitroLevel:'nitro'};
 function requireState(ok,message){
  if(!ok)throw new Error(message);
 }
 const setupKey = car => (car==='peugeot206'?'peugeot':car)+'Setup';
 const setup = (profile,car) => car==='gol'?profile:profile[setupKey(car)];
 function clearOwnership(profile,part){
  const owns = setup(profile,part.vehicle)?.ownedUpgrades;
  if(!owns || profile.parts.some(p=>p.vehicle===part.vehicle && p.key===part.key))return;
  delete owns[part.key];
  if(legacy[part.key])delete owns[legacy[part.key]];
 }
 function create(vehicles,profiles,prices,catalog){
  const offers=new Map();
  let next=0;
  function profile(id){
   requireState(typeof id==='string' && Object.hasOwn(profiles,id),'Piloto desconhecido.');
   const data=profiles[id];
   requireState(Array.isArray(data?.parts) && Array.isArray(data.ownedVehicles),'Inventário indisponível.');
   return data;
  }
  function get(id){
   const entry=offers.get(id);
   requireState(entry,'Este anúncio não está mais disponível.');
   return entry;
  }
  function inspect(owner,offer,locked){
   const {kind,item,id}=offer;
   const isCar=kind==='car';
   if(isCar){
    requireState(Object.hasOwn(vehicles,item) && owner.ownedVehicles.filter(v=>v===item).length===1,'Carro indisponível na garagem.');
   }
   const parts=owner.parts.filter(p=>isCar?p.vehicle===item && p.installed:p.id===item);
   if(!isCar){
    requireState(parts.length===1,'Peça indisponível no inventário.');
    requireState(!parts[0].installed,'Retire a peça do carro antes de vender.');
   }
   for(const p of parts){
    requireState(p.id && owner.parts.filter(other=>other.id===p.id).length===1,'Peça duplicada no inventário.');
    requireState(locked?p.listing===id:!p.listing,'A peça já foi anunciada ou mudou de estado.');
    requireState(Number.isFinite(p.condition) && p.condition>=0 && p.condition<=100,'Condição inválida.');
   }
   const state={parts:parts.map(p=>[p.id,p.vehicle,p.key,p.level,p.condition])};
   if(isCar){
    const config=setup(owner,item);
    state.upgrades=config?.upgrades||{};
    state.suspension=config?.suspension;
    state.color=owner[vehicles[item].colorKey]??0;
    state.calipers=owner.caliperColors?.[item];
   }
   return {parts,state};
  }
  function limits(seller,kind,item){
   const owner=profile(seller);
   function partValue(p){
    const product=catalog(vehicles[p.vehicle]).find(m=>m.key===p.key && m.level===p.level);
    requireState(product && p.condition>=0 && p.condition<=100,'Peça inválida.');
    return product.price*p.condition/100;
   }
   let value=0;
   if(kind==='car'){
    requireState(owner.ownedVehicles.includes(item) && Object.hasOwn(prices,item),'Carro indisponível.');
    const base=prices[item];
    // R$ 1.000 compram US$ 5 no câmbio do jogo.
    value=base.price*(base.currency==='usd'?200:1);
    for(const p of owner.parts)if(p.vehicle===item && p.installed)value+=partValue(p);
   }else{
    const p=owner.parts.find(p=>p.id===item);
    requireState(kind==='part' && p && !p.installed,'Peça indisponível.');
    value=partValue(p);
   }
   const reference=Math.round(value);
   requireState(Number.isSafeInteger(reference)&&reference>0,'Peça sem vida útil para venda.');
   return {reference,min:Math.ceil(reference*30/100),max:Math.floor(reference*150/100)};
  }
  function list(seller,kind,item,price){
   const owner=profile(seller);
   requireState(kind==='car'||kind==='part','Tipo de anúncio inválido.');
   requireState(typeof item==='string' && item,'Escolha um carro ou uma peça.');
   requireState(Number.isSafeInteger(price) && price>0,'Informe um preço inteiro positivo em reais.');
   for(const {offer} of offers.values()){
    requireState(offer.seller!==seller||offer.kind!==kind||offer.item!==item,'Item já anunciado.');
   }
   const offer=Object.freeze({id:'oferta-'+(++next),seller,kind,item,price});
   const {parts,state}=inspect(owner,offer,false);
   const {min,max}=limits(seller,kind,item);
   requireState(price>=min && price<=max,'Escolha um preço entre R$ '+min+' e R$ '+max+'.');
   const snapshot=JSON.stringify(state);
   offers.set(offer.id,{offer,snapshot,parts});
   for(const p of parts)p.listing=offer.id;
   return offer;
  }
  function cancel(seller,id){
   const {offer,parts}=get(id);
   requireState(seller===offer.seller,'Somente o vendedor pode cancelar.');
   for(const p of [...parts,...profile(seller).parts])if(p.listing===id)delete p.listing;
   offers.delete(id);
   return offer;
  }
  function buy(buyer,id){
   const {offer,snapshot}=get(id);
   const {seller,price,kind,item}=offer;
   const from=profile(seller),to=profile(buyer);
   requireState(from!==to,'Você não pode comprar seu próprio anúncio.');
   requireState(Number.isSafeInteger(to.cash) && to.cash>=price,'Saldo insuficiente.');
   requireState(Number.isSafeInteger(from.cash) && from.cash>=0 && Number.isSafeInteger(from.cash+price),'Saldo do vendedor inválido.');
   const {parts,state}=inspect(from,offer,true);
   requireState(JSON.stringify(state)===snapshot,'O item mudou. Cancele e refaça o anúncio.');
   requireState(!parts.some(p=>to.parts.some(other=>other.id===p.id)),'Peça duplicada no destino.');
   if(kind==='car'){
    requireState(!to.ownedVehicles.includes(item),'Você já tem esse modelo.');
    requireState(!to.parts.some(p=>p.installed && p.vehicle===item),'Verifique as peças instaladas na garagem.');
   }
   // Depois das validações, concluir sem espera nem chamadas externas.
   cancel(seller,id);
   from.parts=from.parts.filter(p=>!parts.includes(p));
   to.parts.push(...parts);
   if(kind==='car'){
    from.ownedVehicles.splice(from.ownedVehicles.indexOf(item),1);
    if(from.vehicleId===item)from.vehicleId=from.ownedVehicles[0]??null;
    to.ownedVehicles.push(item);
    to.vehicleId??=item;
    const original={upgrades:{},ownedUpgrades:{}};
    const purchased={upgrades:state.upgrades,ownedUpgrades:{},suspension:state.suspension};
    for(const p of parts)purchased.ownedUpgrades[legacy[p.key]||p.key]=true;
    if(item==='gol'){
     Object.assign(to,purchased);
     Object.assign(from,original);
     delete from.suspension;
    }else{
     to[setupKey(item)]=purchased;
     from[setupKey(item)]=original;
    }
    const colorKey=vehicles[item].colorKey;
    if(colorKey){to[colorKey]=state.color;from[colorKey]=0;}
    delete from.caliperColors?.[item];
    if(state.calipers==null)delete to.caliperColors?.[item];
    else (to.caliperColors??={})[item]=state.calipers;
   }else clearOwnership(from,parts[0]);
   from.cash+=price;
   to.cash-=price;
   return offer;
  }
  return {list,cancel,buy,limits,get listings(){return Array.from(offers.values(),e=>e.offer);}};
 }
 if(typeof module==='object' && module.exports)module.exports={create};
 else scope.GearMarket={create};
})(globalThis);
