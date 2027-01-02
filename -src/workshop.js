// The account owns the inventory. Race physics reads the equipped setup.
function openWorkshop(area='desempenho'){
 if(!data?.vehicleId){show('dealer');return}
 GearLineWorkshop.choose(area);
 if($('garage').classList.contains('hidden')){show('garage');return}
 for(const dialog of document.querySelectorAll('.bayDialog[open]'))dialog.close();
 renderGarage();
}

// Shop dialog and the part orders shared with the workshop screen.
const GearLineParts=(()=>{
 const panel=$('partsBay'),content=$('partsBody'),checkout=$('partsConfirm');
 const status=panel.querySelector('output');
 const productArt={fueltech:'fueltech',lowered:'suspensao',backfire:'backfire'};
 // One picture per level.
 const levelArt={transmissionLevel:'cambio-',turboLevel:'turbo-stage-',tireLevel:'pneu-',nitroLevel:'nitro-',exhaust:'escape-'};
 let mode,category,timeout;
 let pending=false;
 panel.addEventListener('cancel',event=>{if(pending)event.preventDefault()});
 async function sendOrder(order){
  const profile=data,vehicle=data.vehicleId;
  const inShop=panel.open,host=inShop?panel:$('wsPanel'),output=inShop?status:$('wsStatus');
  const away=()=>inShop?!panel.open:$('garage').classList.contains('hidden');
  pending=true;
  host.inert=true;
  host.setAttribute('aria-busy','true');
  clearTimeout(timeout);
  output.textContent='Confirmando com o servidor…';
  try{
   const receipt=await accounts.checkout(order,profile,fresh,vehicles);
   if(profile!==data||vehicle!==data.vehicleId||away())return false;
   if(!receipt?.id)throw Error('A operação não foi confirmada. Confira o inventário.');
   return true;
  }finally{
   pending=false;
   host.inert=false;
   host.removeAttribute('aria-busy');
   output.textContent='';
  }
 }
 function element(tag,cls,text){
  const node=document.createElement(tag);
  node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
 }
 function notify(text){
  const output=panel.open?status:$('wsStatus');
  clearTimeout(timeout);output.textContent=text;
  timeout=setTimeout(()=>output.textContent='',2700);
 }
 function action(text,fn,cls=''){
  const b=element('button',cls,text);
  b.type='button';b.disabled=!fn;
  b.onclick=async()=>{
   if(pending||!fn||!b.isConnected)return;
   try{await fn()}catch(e){notify(e?.message||'Não foi possível confirmar a operação.')}
  };
  return b;
 }
 function changeView(next,filter){
  mode=next;category=filter||(mode==='shop'?'Turbo':'Todas');
  content.scrollTop=0;notify('');draw();
 }
 function purchase(product){
  const profile=data,id=data.vehicleId,model=selectedVehicle(),cash=data.cash;
  const equipped=()=>data.parts.find(p=>p.vehicle===id&&p.installed&&p.key===product.key);
  const current=equipped(),hp=power(),free=accounts?.unlimitedCash===true;
  const previous=GearParts.catalog(model).find(p=>current&&GearParts.matches(p,current));
  const q=GearParts.quote(product,cash,powerWith(product),free);
  const confirm=action('Comprar',q.affordable?async()=>{
   checkout.close();
   if(profile!==data||id!==data.vehicleId||cash!==data.cash||current!==equipped()||hp!==power()||free!==(accounts?.unlimitedCash===true))
    throw Error('A garagem mudou. Confira o orçamento novamente.');
   if(accounts?.protectedShop===true){
    const order={action:'buy',vehicle:id,key:product.key,level:product.level};
    if(product.motor)order.motor=product.motor;
    if(!await sendOrder(order))return;
   }else purchasePart(product.key,product.level,product.motor);
   changeView('inventory',product.group);
   notify('Peça guardada. Toque em Instalar para usá-la.');
  }:null,'lime');
  checkout.replaceChildren(element('small','','LOJA  /  '+model.shortName),
   element('h2','',product.label),
   element('p','',previous?'Substitui '+previous.label+' ao instalar. A peça atual volta ao estoque.':'A peça vai para o inventário. Instalação gratuita.'),
   element('p','quotePower',hp===q.after?stats(product,model):'Após instalar · '+hp+' → '+q.after+' cv'),
   free?'':element('p','quoteHint','Na loja a peça é nova e sai mais cara. Entre pilotos ela começa abaixo desse preço.'),
   element('p','',free?'Sem custo':formatCash(product.price)+' · '+(q.affordable?'Saldo após compra '+formatCash(q.balance):'Faltam '+formatCash(-q.balance))),
   free?'':action('Ver entre pilotos',()=>{checkout.close();openPlayerMarket()},'quoteMarket'),
   action('Cancelar',()=>checkout.close()),confirm);
  checkout.showModal();
 }
 function repair(part,product){
  const profile=data;
  const cost=GearParts.repairCost(profile,vehicles,part.id);
  const free=accounts?.unlimitedCash===true;
  const affordable=free||data.cash>=cost;
  const charge=free?'Sem custo':formatCash(cost);
  const confirm=action('Reparar',affordable?async()=>{
   checkout.close();
   // Wear still on its way from the avenue would change the bill.
   if(accounts?.protectedShop===true)await accounts.flush();
   if(data!==profile||!data.parts.includes(part)||GearParts.repairCost(data,vehicles,part.id)!==cost)
    throw Error('O inventário mudou. Confira o orçamento novamente.');
   if(accounts?.protectedShop===true){
    if(!await sendOrder({action:'repair',id:part.id}))return;
   }else{
    GearParts.repair(data,vehicles,part.id,free);
    save();
   }
   changed();
   notify(part.installed?'Reparada · Vida útil 100%':'Reparada · Disponível para instalar');
  }:null,'lime');
  checkout.replaceChildren(element('small','','OFICINA  /  MANUTENÇÃO'),
   element('h2','',product.label),element('p','',part.condition+'% → 100% · '+charge),
   element('p','',affordable?(part.installed?'A peça continua instalada.':'A peça fica no estoque após o reparo.'):'Faltam '+formatCash(cost-data.cash)+' para o reparo.'),
   action('Cancelar',()=>checkout.close()),confirm);
  checkout.showModal();
 }
 function stats(product,model){
  if(product.motor){
   const profile=GearLineRacePhysics.motorProfiles[product.motor];
   const cut=Math.round(audioRevLimit(profile,activeSetup().upgrades));
   return profile.power+' cv de fábrica'+(profile.turbo?' com turbo':'')+' · Corte a '+cut.toLocaleString('pt-BR')+' rpm';
  }
  if(product.key==='turboLevel'||product.key==='exhaust'){
   const hp=powerWith(product)-powerWith(product,false);
   return hp>0?'+'+hp+' cv com o motor atual':'O motor atual já tem turbo igual';
  }
  if(product.key==='nitroLevel')return (product.level>1?'Garrafa grande':'Garrafa pequena')+' · '+Math.round(100/GearLineRacePhysics.tuning.nitroDrain[product.level])+' s de uso';
  return {transmissionLevel:'Trocas mais rápidas',lowered:'Regulagem de altura',backfire:'Chama e som no escape',fueltech:'Ajuste de pressão, corte e largada · Painel digital · Não desgasta',tireLevel:'Mais aderência na saída'}[product.key];
 }
 function artOf(product){
  if(levelArt[product.key])return '-Assets/Texture/'+levelArt[product.key]+product.level+'-loja.webp';
  return '-Assets/Texture/'+(product.art==='c20xe'?'motor':product.art||productArt[product.key])+'-loja.webp';
 }
 // Install or remove through the same protected path from both screens.
 async function toggle(part,product,model){
  const old=power(),install=!part.installed;
  // Everything but an engine stays with its own car, whichever is selected.
  const target=install&&part.key==='engineLevel'?data.vehicleId:part.vehicle,here=target===data.vehicleId;
  if(accounts?.protectedShop===true){
   if(!data.parts.includes(part))throw Error('O inventário mudou. Confira a peça novamente.');
   const before=install&&here?firstUpgradeReference(model):null;
   if(!await sendOrder({action:install?'install':'remove',id:part.id,
     // Engines fit every car, so the order names the one receiving it.
     ...(install&&part.vehicle!==target?{vehicle:target}:{})}))return;
   if(install&&here)recordFirstUpgrade402(model,product.group,before);
  }else if(here)equipPart(part.id,install);
  else{GearParts.fit(data,vehicles,part.id,install,target);save()}
  changed();
  if(!here){notify((install?'Instalada':'Retirada')+' · '+vehicles[target].shortName);return}
  const delta=power()-old;
  notify((install?'Instalada':'Retirada')+' · '+power()+' cv'+(delta?' ('+(delta>0?'+':'')+delta+' cv)':''));
 }
 function changed(){
  if(panel.open)draw();
  else{renderProfile();renderGarage();drawCar()}
 }
 function card(product,model,owned,part){
  const node=element('article','partCard');
  const engine=part?.key==='engineLevel',home=part&&vehicles[part.vehicle].shortName;
  const orphan=part&&!engine&&!data.ownedVehicles.includes(part.vehicle);
  const tag=part?(part.installed?'INSTALADA':part.condition?'NO ESTOQUE':'DESGASTADA'):'NÍVEL 0'+product.level;
  node.append(element('small','',tag+(product.code?' · '+product.code:'')));
  if(part){
   node.classList.toggle('isFitted',part.installed);
   node.append(element('b','partPlace',part.installed?'No '+home:engine?'Instala no '+selectedVehicle().shortName:'Para o '+home+(orphan?' · fora da garagem':'')));
  }
  const art=element('div','partArt');
  {
   const img=element('img','');img.alt='';
   img.src=artOf(product);
   img.style.height=(product.motor?98:levelArt[product.key]?100:92)+'%';art.append(img);
  }
  node.append(art,element('h3','',product.label),element('p','',stats(product,model)));
  const foot=element('footer','');
  if(part){
   const wears=GearParts.wears(part);
   const bar=element('meter','');
   bar.min=0;bar.max=100;bar.low=25;bar.high=50;bar.optimum=100;bar.value=part.condition;
   bar.setAttribute('aria-label','Vida útil');if(wears)node.append(bar);
   if(wears&&part.condition<100&&!part.listing&&!orphan){
    const fix=action('Reparar · '+part.condition+'%',()=>repair(part,product),'repairPart');
    fix.classList.toggle('repairSoon',part.condition<=20);
    foot.append(fix);
   }else foot.append(element('b','',wears?part.condition+'%':'Não desgasta'));
   foot.append(action(part.listing?'Anunciada':!part.condition?'Inativa':part.installed?'Retirar':'Instalar',
    part.listing||!part.condition||orphan?null:()=>toggle(part,product,model),part.installed?'':'lime'));
  }else{
   const has=owned.some(p=>GearParts.matches(product,p)&&p.condition>0);
   foot.append(element('b','',formatCash(product.price)),has?
    action('Ver peça',()=>changeView('inventory',product.group)):action('Comprar',()=>purchase(product),'lime'));
  }
  node.append(foot);return node;
 }
 // Showcase only. Nothing here sells, charges or asks for payment details.
 const packs=[['Troco',50,1],['Maço',150,2],['Maleta',400,4],['Cofre',1000,6],['Carro-forte',2500,9]];
 function billStack(count){
  const bill=(x,y)=>'<g transform="translate('+x+' '+y+')"><path d="M0 14 46 0 96 13 50 29Z" fill="#7fc27a"/><path d="M0 14v9l50 16V29Z" fill="#3f7d46"/><path d="M96 13v9L50 39V29Z" fill="#2f6237"/><path d="m20 15 27-8 29 7-27 9Z" fill="none" stroke="#dff5d5" stroke-width="1.6"/><ellipse cx="48" cy="15" rx="8" ry="4" fill="#dff5d5"/><path d="m21 8 11-3 50 13v9l-9 4v-9Z" fill="#f2e6bf" opacity=".9"/></g>';
  let drawn='';
  const columns=Math.min(3,Math.ceil(count/3)),rows=Math.ceil(count/columns);
  for(let column=0;column<columns;column++)for(let row=0;row<Math.min(rows,count-column*rows);row++)
   drawn+=bill(110-columns*36+column*58+(row%2)*3,92+(column%2)*8-row*13);
  const art=element('div','partArt');
  art.innerHTML='<svg viewBox="0 0 290 150" aria-hidden="true">'+drawn+'</svg>';
  return art;
 }
 function drawDollars(){
  const grid=element('div','partsGrid dollarGrid');
  for(const [name,amount,stacks] of packs){
   const node=element('article','partCard dollarCard');
   node.append(element('small','',name),billStack(stacks),element('h3','','US$ '+amount.toLocaleString('pt-BR')));
   const foot=element('footer','');
   foot.append(action('Em breve',null));
   node.append(foot);grid.append(node);
  }
  $('partsList').replaceChildren(element('p','dollarNote','Os pacotes ainda não estão à venda. Por enquanto, troque reais do jogo por dólares no câmbio.'),grid,
   action('Abrir câmbio',()=>{panel.close();show('exchange')},'lime dollarExchange'));
  $('firstUpgrade402').classList.add('hidden');
 }
 function draw(){
  const dollars=mode==='dollars';
  $('partsDollars').classList.toggle('on',dollars);
  $('partsCar').hidden=mode!=='shop';
  $('partsCash').textContent=dollars?'US$ '+data.usd.toLocaleString('pt-BR'):displayCash();
  if(dollars){
   panel.querySelector('h2').textContent='Dólares';
   $('partsStore').classList.remove('on');$('partsOwned').classList.remove('on');
   drawDollars();return;
  }
  const model=selectedVehicle(),store=mode==='shop';
  const list=GearParts.catalog(model),owned=GearParts.forCar(data.parts,model.id);
  // The stock covers every car, so each part is read from its own catalog.
  const catalogs=new Map(),order=p=>p.installed?(p.vehicle===model.id?0:1):2;
  const productOf=p=>{
   if(!vehicles[p.vehicle])return;
   if(!catalogs.has(p.vehicle))catalogs.set(p.vehicle,GearParts.catalog(vehicles[p.vehicle]));
   return catalogs.get(p.vehicle).find(entry=>GearParts.matches(entry,p));
  };
  const stock=store?[]:[...data.parts].reverse().map(part=>({part,product:productOf(part)})).filter(entry=>entry.product)
   .sort((a,b)=>order(a.part)-order(b.part)||(a.part.installed?a.part.vehicle.localeCompare(b.part.vehicle):0));
  const keys=[...new Set((store?list:stock.map(entry=>entry.product)).map(p=>p.group))];
  if(!store)keys.unshift('Todas');
  if(!keys.includes(category))category=keys[0];
  panel.querySelector('h2').textContent=store?'Loja':'Inventário';
  $('partsCar').replaceChildren(...data.ownedVehicles.filter(id=>vehicles[id]&&(id!=='civic'||civicPublished())).map(id=>new Option(vehicles[id].shortName,id,false,id===model.id)));
  $('partsStore').classList.toggle('on',store);
  $('partsOwned').classList.toggle('on',!store);
  const filters=element('div','partFilters');
  for(const group of keys)filters.append(action(group,()=>changeView(mode,group),group===category?'on':''));
  const grid=element('div','partsGrid');
  if(store){
   for(const product of list.filter(p=>p.group===category&&!p.retired))grid.append(card(product,model,owned));
  }else{
   for(const {part,product} of stock)if(category==='Todas'||category===product.group)
    // A part is described on the car that carries it.
    grid.append(data.ownedVehicles.includes(part.vehicle)&&part.vehicle!==model.id&&!(part.key==='engineLevel'&&!part.installed)?
     GearLineLift.withCar(part.vehicle,()=>card(product,selectedVehicle(),owned,part)):card(product,model,owned,part));
   if(!grid.childElementCount){
    const empty=element('div','noParts');
    empty.append(element('h3','','Nenhuma peça nesta seleção'),element('p','','Compre na loja ou dispute um leilão.'),
     action('Ver peças compatíveis',()=>changeView('shop',category==='Todas'?null:category),'lime'));
    grid.append(empty);
   }
  }
  $('partsList').replaceChildren(filters,grid);
  if(!store&&stock.length)$('partsList').append(element('p','wearHint','Cada corrida concluída consome 1% das peças instaladas. No modo livre, segurar o giro no corte desgasta o motor. Ao chegar a 0%, a peça volta ao estoque para reparo.'));
  content.append($('firstUpgrade402'));
  if(store)$('firstUpgrade402').classList.add('hidden');
  else renderFirstUpgrade402(model.id);
  filters.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
  renderProfile();drawHomeCar();
  if(!$('garage').classList.contains('hidden')){renderGarage();drawCar()}
 }
 $('partsStore').onclick=()=>changeView('shop');
 $('partsDollars').onclick=()=>changeView('dollars');
 $('partsOwned').onclick=()=>changeView('inventory');
 $('partsCar').onchange=e=>{
  const id=e.target.value;
  if(!data.ownedVehicles.includes(id))return;
  data.vehicleId=id;save();changeView(mode,mode==='shop'?category:null);
 };
 $('partsBack').onclick=()=>panel.close();
 panel.addEventListener('close',()=>{if(!$('garage').classList.contains('hidden'))renderGarage()});
 function open(next,filter){
  if(!data?.vehicleId){show('dealer');return}
  for(const dialog of document.querySelectorAll('.bayDialog[open]'))dialog.close();
  panel.showModal();changeView(next,filter);
 }
 return {open,toggle,repair,stats,artOf,element,action};
})();
const openParts=GearLineParts.open;
