'use strict';
// The client quotes a range for the form. The RPC recalculates it under lock.
function marketLimits(kind,item){
 const isCar=kind==='car';
 if(!isCar&&kind!=='part')throw Error('Tipo inválido.');
 const parts=data.parts.filter(p=>isCar?p.vehicle===item&&p.installed:p.id===item&&!p.installed);
 if(isCar?!data.ownedVehicles.includes(item):parts.length!==1)throw Error('Item indisponível.');
 const model=vehicles[isCar?item:parts[0].vehicle];
 const price=dealerPrices[model.id];
 const catalog=GearParts.catalog(model);
 let cents=isCar?price.price*(price.currency==='usd'?200:1)*100:0;
 for(const p of parts){
  const product=catalog.find(entry=>GearParts.matches(entry,p));
  if(!product||p.listing)throw Error('Peça indisponível.');
  cents+=product.price*p.condition;
 }
 const reference=Math.round(cents/100);
 if(!reference)throw Error('Repare a peça antes de anunciar.');
 return {reference,min:Math.ceil(reference*30/100),max:Math.floor(reference*150/100)};
}

let marketBusy=false;
async function marketAction(action,params={}){
 if(marketBusy)throw Error('Aguarde a operação anterior.');
 if(!data||running)throw Error('Volte à garagem para acessar o mercado.');
 const profile=data;
 marketBusy=true;
 try{
  const result=await accounts.market(action,params,profile,fresh,vehicles);
  if(data!==profile)throw Error('O perfil foi alterado.');
  renderProfile();drawHomeCar();
  return result;
 }catch(e){
  if(e.code==='PGRST202'||e.code==='42883')throw Error('Mercado indisponível neste servidor. Tente mais tarde.');
  if(e.message==='GL_STALE_PROFILE'||accounts.conflict)throw Error('O perfil mudou em outro aparelho. Entre novamente.');
  if(e.code==='P0001')throw Error(e.message);
  throw Error('Não foi possível confirmar a operação. Atualize o mercado antes de tentar novamente.');
 }finally{marketBusy=false}
}

// Capture the actual equipment used at the start. A late server response
// must never wear a replacement installed after crossing the line.
let raceEquipment=null;
function rememberEquipment(){
 raceEquipment=null;
 if(mode!=='race'||loanedTraining)return;
 const id=data.vehicleId;
 const ids=data.parts.filter(p=>p.vehicle===id&&p.installed).map(p=>p.id);
 if(ids.length)raceEquipment={profile:data,id,ids};
}
function takeEquipment(){
 const equipment=raceEquipment;
 raceEquipment=null;
 return equipment;
}
async function settleOnlineEquipment(valid,refreshWallet){
 const snapshot=takeEquipment();
 try{
  if(refreshWallet)await syncRaceWallet();
  if(finishEquipment(valid,snapshot))await accounts.save(data);
 }catch{
  toast('Confira o saldo e o inventário ao reabrir o perfil.');
 }
}
function finishEquipment(valid,snapshot=takeEquipment()){
 if(!valid||!snapshot||snapshot.profile!==data)return false;
 const {id,ids}=snapshot;
 const equipped=data.parts.filter(p=>p.vehicle===id&&p.installed);
 if(equipped.length!==ids.length||equipped.some(p=>!ids.includes(p.id)))return false;
 const broken=GearParts.wear(data,vehicles,id);
 const low=Math.min(...equipped.map(p=>p.condition));
 const message=broken.length
  ?broken.length+' '+(broken.length===1?'peça retirada':'peças retiradas')+' por desgaste. Repare na Oficina.'
  :'Desgaste −1% · Menor vida útil '+low+'%'+(low<=20?' · Confira a Oficina.':'');
 if(running&&raceEquipment)return true;
 const status=$('raceWear');
 status.textContent=message;
 status.classList.toggle('repairSoon',low<=20);
 status.classList.remove('hidden');
 return true;
}
