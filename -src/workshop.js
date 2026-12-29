// The account owns the inventory. Race physics reads the equipped setup.
function openWorkshop(){
 if(!data?.vehicleId){show('dealer');return}
 for(const dialog of document.querySelectorAll('.bayDialog[open]'))dialog.close();
 $('workshop').showModal();
}

const openParts=(()=>{
 const panel=$('partsBay'),content=$('partsBody'),checkout=$('partsConfirm');
 const status=panel.querySelector('output');
 const productArt={transmissionLevel:'cambio',nitroLevel:'nitro',lowered:'suspensao',exhaust:'escape',backfire:'backfire',turboLevel:'turbo',tireLevel:'pneus'};
 const engines={ap:'VW',tu5:'Peugeot',chevette:'GM',c20ne:'GM',c20xe:'GM',k20:'Honda','2jz':'Toyota','4b11t':'Mitsubishi'};
 let mode,category,timeout,returnToWorkshop;
 function element(tag,cls,text){
  const node=document.createElement(tag);
  node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
 }
 function notify(text){
  clearTimeout(timeout);status.textContent=text;
  timeout=setTimeout(()=>status.textContent='',2700);
 }
 function action(text,fn,cls=''){
  const b=element('button',cls,text);
  b.type='button';b.disabled=!fn;
  b.onclick=()=>{try{fn()}catch(e){notify(e.message)}};
  return b;
 }
 function changeView(next,filter){
  mode=next;category=filter||(mode==='shop'?'Turbo':'Todas');
  content.scrollTop=0;notify('');draw();
 }
 function purchase(product){
  const id=data.vehicleId;
  const confirm=action('Comprar',()=>{
   checkout.close();
   if(id!==data.vehicleId)throw Error('O carro selecionado mudou.');
   purchasePart(product.key,product.level,product.motor);
   changeView('inventory');
   notify('Peça guardada. Toque em Instalar para usá-la.');
  },'lime');
  checkout.replaceChildren(element('small','','LOJA  /  '+selectedVehicle().shortName),
   element('h2','',product.label),element('p','',formatCash(product.price)+' · A peça vai para o inventário. A instalação é gratuita.'),
   action('Cancelar',()=>checkout.close()),confirm);
  checkout.showModal();
 }
 function stats(product,model){
  const hp=product.key==='turboLevel'?tuning.turboPower[product.level]-(model.factoryTurbo?tuning.turboPower[1]:0):
   product.key==='engineLevel'?[0,25,45,70][product.level]:product.key==='exhaust'?10:0;
  if(product.motor){
   const profile=GearLineRacePhysics.motorProfiles[product.motor];
   const cut=Math.round(audioRevLimit(profile,activeSetup().upgrades));
   return '+'+hp+' cv · Pico de torque a '+profile.torquePeak.toLocaleString('pt-BR')+' rpm · Corte a '+cut.toLocaleString('pt-BR')+' rpm';
  }
  if(hp)return '+'+hp+' cv sobre o original';
  return {transmissionLevel:'Trocas mais rápidas',nitroLevel:'Potência extra na arrancada',lowered:'Regulagem de altura',backfire:'Chama e som no escape',tireLevel:'Mais aderência na saída'}[product.key];
 }
 function card(product,model,owned,part){
  const node=element('article','partCard');
  const tag=part?(part.installed?'INSTALADA':part.condition?'NO ESTOQUE':'DESGASTADA'):'NÍVEL 0'+product.level;
  node.append(element('small','',product.motor?tag+' · '+engines[product.motor]:tag));
  const art=element('div','partArt');
  {
   const img=element('img','');img.alt='';
   img.src='-Assets/Texture/'+(product.art==='c20xe'?'motor':product.art||productArt[product.key])+'-loja.webp';
   img.style.height=(product.key==='turboLevel'?[0,62,81,100][product.level]:product.motor?98:88+4*product.level)+'%';art.append(img);
  }
  node.append(art,element('h3','',product.label),element('p','',stats(product,model)));
  const foot=element('footer','');
  if(part){
   const bar=element('meter','');
   bar.min=0;bar.max=100;bar.low=25;bar.high=50;bar.optimum=100;bar.value=part.condition;
   bar.setAttribute('aria-label','Vida útil');node.append(bar);
   foot.append(element('b','',part.condition+'%'));
   const toggle=()=>{
    const old=power();
    equipPart(part.id,!part.installed);
    draw();
    const delta=power()-old;
    notify((part.installed?'Instalada':'Retirada')+' · '+power()+' cv'+(delta?' ('+(delta>0?'+':'')+delta+' cv)':''));
   };
   foot.append(action(part.listing?'Anunciada':!part.condition?'Sem uso':part.installed?'Retirar':product.motor&&owned.some(p=>p.motor&&p.installed)?'Trocar':'Instalar',
    part.listing||!part.condition?null:toggle,part.installed?'':'lime'));
  }else{
   const has=owned.some(p=>GearParts.matches(product,p)&&p.condition>0);
   foot.append(element('b','',formatCash(product.price)),has?
    action('Ver peça',()=>changeView('inventory',product.group)):action('Comprar',()=>purchase(product),'lime'));
  }
  node.append(foot);return node;
 }
 function draw(){
  const model=selectedVehicle(),store=mode==='shop';
  const list=GearParts.catalog(model),owned=data.parts.filter(p=>p.vehicle===model.id);
  const keys=[...new Set(list.map(p=>p.group))];
  if(!store)keys.unshift('Todas');
  if(!keys.includes(category))category=keys[0];
  panel.querySelector('h2').textContent=store?'Loja':'Desempenho';
  $('partsCash').textContent=displayCash();
  $('partsCar').replaceChildren(...data.ownedVehicles.filter(id=>vehicles[id]&&(id!=='civic'||civicPublished())).map(id=>new Option(vehicles[id].shortName,id,false,id===model.id)));
  $('partsStore').classList.toggle('on',store);
  $('partsOwned').classList.toggle('on',!store);
  const filters=element('div','partFilters');
  for(const group of keys)filters.append(action(group,()=>changeView(mode,group),group===category?'on':''));
  const grid=element('div','partsGrid');
  if(store){
   for(const product of list.filter(p=>p.group===category))grid.append(card(product,model,owned));
  }else{
   for(const p of owned.reverse()){
    const product=list.find(entry=>GearParts.matches(entry,p));
    if(product&&(category==='Todas'||category===product.group))grid.append(card(product,model,owned,p));
   }
   if(!grid.childElementCount){
    const empty=element('div','noParts');
    empty.append(element('h3','','Nenhuma peça nesta seleção'),element('p','','Compre na loja e instale aqui no '+model.shortName+'.'),
     action('Ver peças compatíveis',()=>changeView('shop',category==='Todas'?null:category),'lime'));
    grid.append(empty);
   }
  }
  $('partsList').replaceChildren(filters,grid);
  if(store)$('firstUpgrade402').classList.add('hidden');
  else renderFirstUpgrade402(model.id);
  filters.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
  renderProfile();drawHomeCar();
  if(!$('garage').classList.contains('hidden')){renderGarage();drawCar()}
 }
 $('partsStore').onclick=()=>changeView('shop');
 $('partsOwned').onclick=()=>changeView('inventory');
 $('partsCar').onchange=e=>{
  const id=e.target.value;
  if(!data.ownedVehicles.includes(id))return;
  data.vehicleId=id;save();changeView(mode,mode==='shop'?category:null);
 };
 $('partsBack').onclick=()=>{panel.close();if(returnToWorkshop)openWorkshop()};
 return function(next,filter){
  if(!data?.vehicleId){show('dealer');return}
  returnToWorkshop=$('workshop').open;
  for(const dialog of document.querySelectorAll('.bayDialog[open]'))dialog.close();
  panel.showModal();changeView(next,filter);
 };
})();
