'use strict';
// The bet of a duel: nothing, cash or the key of each car. This only shows the
// terms and asks. The database reserves, and the race server decides.
const GearLineWager=(()=>{
 const el=id=>document.getElementById(id);
 const on=row=>row?.wager==='cash'||row?.wager==='key';
 const money=value=>formatCash(Number(value)||0);
 const car=id=>(vehicles[id]?.shortName??'carro').replace(/[A-Z]{3,}/g,word=>word==='GSI'?'GSi':word[0]+word.slice(1).toLowerCase());
 // Both pilots put the key in. The one who invited sees the rival's car first.
 const waiting=row=>row?.wager==='key'&&row.outgoing&&row.status==='accepted'&&!row.sender_confirmed;
 const own=()=>({vehicle:data.vehicleId,value:marketLimits('car',data.vehicleId).reference});
 const lastCar=()=>new Set(data?.ownedVehicles??[]).size<2;
 function terms(row){
  if(row.wager==='cash')return 'Aposta: '+money(row.stake)+' de cada um';
  const sender=car(row.sender_vehicle)+' ('+money(row.sender_value)+')';
  return 'Na chave: '+sender+(row.recipient_vehicle?' × '+car(row.recipient_vehicle)+' ('+money(row.recipient_value)+')':'');
 }
 const action=row=>row.wager==='cash'?'Apostar '+money(row.stake):'Ver aposta na chave';

 let drawing=0,answer=null;
 function paint(id,vehicleId,color){
  const canvas=el(id),model=vehicles[vehicleId];
  if(!model)return;
  ensureVehicleAssets(model);
  resizeDrawingBuffer(canvas,280,120,canvas.clientWidth/280);
  const ctx=drawingContext(canvas,280,120);
  ctx.clearRect(0,0,280,120);
  if(!ready(model.body)||!ready(model.wheels[0].image))return;
  vehicle(ctx,140,108,Math.min(262,102*model.width/(model.axleY+model.diameter/2)),0,0,false,{model,color,upgrades:{}});
 }
 function ask(mine,rival,name){
  const dialog=el('wagerDialog');
  answer?.(false);
  el('wagerMineName').textContent=car(mine.vehicle);el('wagerMineValue').textContent=money(mine.value);
  el('wagerRivalName').textContent=car(rival.vehicle);el('wagerRivalValue').textContent=money(rival.value);
  el('wagerRivalOwner').textContent='Carro de '+name;
  el('wagerLose').textContent='O '+car(mine.vehicle)+' sai da sua garagem com as peças montadas nele.';
  el('wagerWin').textContent='Você recebe '+money(rival.value)+' e mais o prêmio da corrida.';
  const draw=()=>{paint('wagerMineCar',mine.vehicle,data[vehicles[mine.vehicle].colorKey]??0);paint('wagerRivalCar',rival.vehicle,0)};
  return new Promise(resolve=>{
   answer=yes=>{answer=null;clearInterval(drawing);if(dialog.open)dialog.close();resolve(yes)};
   dialog.showModal();
   draw();clearInterval(drawing);drawing=setInterval(draw,400);
  });
 }
 function dismiss(){answer?.(false)}
 // Resolves to false when the pilot backs out. Nothing was sent in that case.
 async function confirm(row,api){
  if(row.wager==='cash'){await api.confirmWager(row.id,{stake:Number(row.stake)});return true}
  if(lastCar())throw Error('GL_WAGER_LAST_CAR');
  const mine=own(),rival=row.outgoing?{vehicle:row.recipient_vehicle,value:row.recipient_value}:{vehicle:row.sender_vehicle,value:row.sender_value};
  if(row.outgoing&&mine.vehicle!==row.sender_vehicle)throw Error('GL_WAGER_CHANGED');
  if(!await ask(mine,rival,row.outgoing?row.recipient_name:row.sender_name))return false;
  await api.confirmWager(row.id,{vehicle:mine.vehicle,rivalValue:Number(rival.value)});
  return true;
 }

 // The choice on the challenge screen.
 const options=el('inviteWager'),stake=el('wagerStake'),note=el('wagerNote');
 let kind='none';
 function select(next,available=true){
  kind=available?next:'none';
  el('wagerField').classList.toggle('hidden',!available);
  for(const option of options.children??[])option.setAttribute('aria-pressed',String(option.dataset.value===kind));
  stake.classList.toggle('hidden',kind!=='cash');
  stake.disabled=kind!=='cash';
  let text='';
  if(kind==='cash')text='Cada um coloca esse valor e quem vence leva tudo. Você tem '+money(data?.cash)+'.';
  if(kind==='key'){
   if(lastCar())text='Você precisa de outro carro na garagem para apostar a chave.';
   else try{const mine=own();text='Seu '+car(mine.vehicle)+' vale '+money(mine.value)+' com as peças. Quem perde fica sem o carro, quem vence recebe o valor dele.'}
   catch{text='Confira o carro e as peças na garagem antes de apostar a chave.'}
  }
  note.textContent=text;
 }
 options?.addEventListener('click',event=>{const option=event.target.closest('button');if(option){select(option.dataset.value);if(kind==='cash')stake.focus()}});
 // Throws the reason in words, or returns what goes with the invite.
 function offer(){
  if(kind==='none')return {};
  if(kind==='key'){if(lastCar())throw Error('GL_WAGER_LAST_CAR');return {wager:'key',vehicle:own().vehicle}}
  const text=stake.value.replace(/[.\s]|R\$/g,''),amount=Number(text);
  if(!/^\d{1,10}$/.test(text)||amount<1||amount>1e9)throw Error('GL_INVALID_STAKE');
  if(amount>data.cash)throw Error('GL_WAGER_INSUFFICIENT');
  return {wager:'cash',stake:amount};
 }
 const dialog=el('wagerDialog');
 dialog?.addEventListener('close',()=>answer?.(false));
 el('wagerYes').onclick=()=>answer?.(true);
 el('wagerNo').onclick=()=>answer?.(false);

 // What the result screen says, and whether the car raced is gone.
 function result(wager,won,reward){
  const lost=wager.kind==='key'&&!won&&!wager.refund&&!wager.pending;
  const text=wager.pending?'O acerto da aposta ainda está em andamento. Confira seu saldo e sua garagem daqui a pouco.'
   :wager.refund?(wager.kind==='key'?'Sem vencedor: cada um fica com o seu carro.':'Sem vencedor: sua aposta de '+money(wager.stake)+' voltou.')
   :wager.kind==='key'?(won?'Você levou '+money(wager.payout)+', o valor do '+car(wager.vehicle)+' do rival'+(reward?.prize?', e '+money(reward.prize)+' de prêmio.':'.')
     :'Você perdeu o '+car(wager.vehicle)+' na chave. Ele saiu da sua garagem.')
   :won?'Você levou as duas apostas, '+money(wager.payout)+(reward?.prize?', e '+money(reward.prize)+' de prêmio.':'.')
   :'Sua aposta de '+money(wager.stake)+' ficou com o rival.';
  const cash=wager.pending?'Pendente':wager.refund?(wager.kind==='cash'?'+'+money(wager.stake):'+'+money(0))
   :won?'+'+money(reward?.cash??wager.payout):wager.kind==='cash'?'−'+money(wager.stake):'−'+car(wager.vehicle);
  return {text,cash,skipWear:lost||(wager.kind==='key'&&wager.pending)};
 }
 return {on,waiting,terms,action,confirm,dismiss,select,offer,result};
})();
