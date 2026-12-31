// Only the authenticated account adapter moves stock and cash. The dialog
// previews the proposed transaction and never applies an optimistic debit.
const openPlayerMarket=(()=>{
 'use strict';
 const el=(tag,cls='',text)=>{
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text!==undefined)n.textContent=text;
  return n;
 };
 function button(label,run,cls=''){
  const b=el('button',cls,label);
  b.type='button';b.onclick=run;return b;
 }
 function dialog(id,name){
  const d=el('dialog','bayDialog pm');
  d.id=id;d.setAttribute('aria-label',name);
  document.body.append(d);return d;
 }
 const panel=dialog('playerMarket','Mercado entre jogadores');
 const check=dialog('marketCheck','Confirmar negociação');
 const header=el('div','pmHead'),nav=el('nav','pmTabs'),body=el('div','pmBody');
 const balance=el('b','pmCash'),notice=el('div','pmNotice');
 notice.setAttribute('role','status');
 const close=button('←',()=>panel.close(),'pmIcon');
 close.setAttribute('aria-label','Voltar');
 const refresh=button('↻',()=>load(),'pmIcon');
 refresh.setAttribute('aria-label','Atualizar anúncios');refresh.title='Atualizar anúncios';
 header.append(close,el('h2','','Mercado'),balance,refresh);
 panel.append(header,nav,notice,body);
 let preview=true;
 function sampleOffers(){
  const rows=[];
  for(const [i,vehicle] of Object.keys(dealerPrices).entries()){
   const model=vehicles[vehicle];
   if(!model)continue;
   const price=dealerPrices[vehicle];
   const items=GearParts.catalog(model).filter(p=>['turboLevel','engineLevel','tireLevel'].includes(p.key));
   const kit=i%2?items.filter(p=>p.level===2).slice(0,2):[];
   const sample=(p,n)=>({vehicle,key:p.key,motor:p.motor,level:p.level,condition:96-(i*11+n*7)%48});
   const parts=kit.map(sample);
   rows.push({kind:'car',vehicle,seller:'Exemplo',color:i%5,parts,
    price:Math.round((price.currency==='usd'?200:1)*price.price*.9+kit.reduce((sum,p,n)=>sum+p.price*parts[n].condition/100,0))});
   for(const [n,p] of items.entries()){
    const part=sample(p,n);
    rows.push({kind:'part',vehicle,seller:'Exemplo',parts:[part],price:Math.round(p.price*part.condition/125)});
   }
  }
  return rows;
 }
 const art={transmissionLevel:'cambio',nitroLevel:'nitro',lowered:'suspensao',exhaust:'escape',backfire:'backfire',turboLevel:'turbo',tireLevel:'pneus'};
 const options=new Map();
 let view='part',model='',group='',order='',eligible=false,offers=[],pending=false,failed=false,epoch=0;
 function configureMarket(){
  preview=typeof accounts==='undefined'||accounts?.verifiedSolo!==true||accounts?.protectedShop!==true||accounts?.unlimitedCash===true;
  nav.replaceChildren();
  const tabs=preview?{part:'Peças',car:'Carros',sell:'Simular venda'}:{part:'Peças',car:'Carros',mine:'Meus anúncios',sell:'+ Anunciar'};
  for(const [key,label] of Object.entries(tabs)){
   const b=button(label,()=>switchView(key),key==='sell'?'pmLime':'');
   b.dataset.tab=key;nav.append(b);
  }
 }
 function switchView(key){
  view=key;model='';group='';order='';eligible=false;body.scrollTop=0;draw();
 }
 function itemName(part){
  if(!part||!Object.hasOwn(vehicles,part.vehicle))return;
  if(!options.has(part.vehicle))options.set(part.vehicle,GearParts.catalog(vehicles[part.vehicle]));
  return options.get(part.vehicle).find(item=>GearParts.matches(item,part));
 }
 function carPicture(offer){
  const canvas=el('canvas');
  canvas.width=520;canvas.height=224;
  const m=vehicles[offer.vehicle];
  ensureVehicleAssets(m);
  const redraw=()=>{
   if(!canvas.isConnected||!ready(m.body)||!ready(m.wheels[0].image))return;
   const ctx=canvas.getContext('2d');
   ctx.clearRect(0,0,520,224);
   const width=Math.min(502,201*m.width/(m.axleY+m.diameter/2));
   let suspension=null;
   if(offer.parts.some(p=>p.key==='lowered')){
    const height=side=>suspensionLevels.includes(offer.suspension?.[side])?offer.suspension[side]:32;
    const front=height('front'),rear=height('rear'),[a,b]=m.wheels;
    const drop=front+(rear-front)*(m.width/2-a.axle)/(b.axle-a.axle);
    suspension={axles:[{wheel:0},{wheel:0}],heave:drop*width/m.width,pitch:Math.atan2(rear-front,b.axle-a.axle)};
   }
   vehicle(ctx,260,214,width,0,0,false,{model:m,color:offer.color??0,paint:{},caliperColor:offer.calipers??undefined,
    upgrades:{exhaust:offer.parts.some(p=>p.key==='exhaust')}},0,0,suspension,true);
  };
  const images=[m.body,m.mask,m.details,...m.wheels.map(w=>w.image),refreshedCarSprites[m.id]?.driver].filter(Boolean);
  for(const img of new Set(images))if(!ready(img))img.addEventListener('load',redraw,{once:true});
  requestAnimationFrame(redraw);
  return canvas;
 }
 function picture(offer){
  const box=el('div','pmArt');
  if(offer.kind==='car')box.append(carPicture(offer));
  else{
   const product=itemName(offer.parts[0]);
   const img=el('img');
   img.alt='';img.loading='lazy';
   const id=product.art==='c20xe'?'motor':product.art||art[product.key];
   img.src='-Assets/Texture/'+id+'-loja.webp';
   if(product.key==='turboLevel')img.style.height=[0,66,83,100][product.level]+'%';
   box.append(img);
  }
  return box;
 }
 function ownedItems(){
  const stock=data.parts.filter(p=>!p.installed&&!p.listing&&p.condition>0&&itemName(p))
   .map(p=>({kind:'part',item:p.id,vehicle:p.vehicle,parts:[p]}));
  if(data.ownedVehicles.length>1)for(const vehicle of data.ownedVehicles){
   stock.push({kind:'car',item:vehicle,vehicle,parts:data.parts.filter(p=>p.vehicle===vehicle&&p.installed),
    color:data[vehicles[vehicle].colorKey],calipers:data.caliperColors?.[vehicle],
    suspension:(vehicle==='gol'?data:data[vehicleSetupKeys[vehicle]])?.suspension});
  }
  return stock;
 }
 const title=o=>o.kind==='car'?vehicles[o.vehicle].shortName:itemName(o.parts[0]).label;
 const partsText=o=>o.parts.length===0?'Original':o.parts.length===1?'1 peça instalada':o.parts.length+' peças instaladas';
 function reason(o){
  if(o.mine)return '';
  if(accounts?.unlimitedCash)return 'Saldo ilimitado';
  if(o.kind==='car'&&data.ownedVehicles.includes(o.vehicle))return 'Já está na garagem';
  if(o.kind==='car'&&data.marketCars?.includes(o.vehicle))return 'Já anunciado';
  if(o.kind==='part'&&!data.ownedVehicles.includes(o.vehicle))return 'Exige o carro';
  if(o.price>data.cash)return 'Saldo insuficiente';
  return '';
 }
 function message(text='',error=false){
  notice.textContent=text;notice.classList.toggle('pmError',error);
 }
 async function load(success=''){
  const token=++epoch;
  failed=false;offers=[];refresh.disabled=true;
  message('Buscando anúncios…');draw();
  try{
   const previous=data.cash;
   const rows=preview?sampleOffers():await marketAction('list');
   if(token!==epoch||!panel.open)return;
   offers=rows.filter(o=>Object.hasOwn(vehicles,o.vehicle)&&Array.isArray(o.parts)&&(o.kind==='car'||itemName(o.parts[0])));
   const received=data.cash-previous;
   message(preview?'Prévia · Anúncios de exemplo, sem compras ou vendas reais.':[success,received>0?'Vendas recebidas · +'+formatCash(received):''].filter(Boolean).join(' · '));
  }catch(e){
   if(token!==epoch||!panel.open)return;
   failed=true;
   message((success?success+' ':'')+(e.message||'Falha ao carregar anúncios.'),true);
  }finally{
   if(token===epoch&&panel.open){refresh.disabled=false;draw()}
  }
 }
 async function submit(action,args,confirm,status){
  if(preview||pending)return;
  pending=true;confirm.disabled=true;
  const token=epoch;
  status.textContent='Confirmando…';
  try{
   await marketAction(action,args);
  }catch(e){
   status.textContent=e.message||'Não foi possível confirmar. Atualize o mercado.';
   confirm.disabled=false;return;
  }finally{pending=false}
  if(token!==epoch||!panel.open)return;
  check.close();
  if(action==='sell'){view='mine';model='';group=''}
  await load(action==='sell'?'Anúncio publicado.':action==='buy'?'Compra concluída.':'Anúncio retirado. Item devolvido.');
 }
 check.addEventListener('cancel',event=>{if(pending)event.preventDefault()});
 panel.addEventListener('close',()=>{epoch++;check.close();body.replaceChildren()});
 function detail(o){
  const selling=view==='sell',action=selling?'sell':o.mine?'cancel':'buy';
  const car=o.kind==='car';
  const block=action==='buy'?reason(o):'';
  const label=selling?'Publicar anúncio':o.mine?'Retirar anúncio':'Comprar';
  const info=el('div','pmInfo');
  info.append(el('small','',preview?'Simulação · Sem transação':selling?'Novo anúncio':o.mine?'Meu anúncio':'Vendido por '+o.seller),
   el('h3','',title(o)),el('p','',car?partsText(o):vehicles[o.vehicle].shortName+' · '+o.parts[0].condition+'% de vida útil'));
  if(car&&o.parts.length){
   const ul=el('ul');
   for(const p of o.parts)ul.append(el('li','',(itemName(p)?.label||'Peça')+' · '+p.condition+'%'));
   info.append(ul);
  }
  const status=el('p','pmError');
  status.setAttribute('role','alert');
  const buttons=el('div','pmActions'),cancel=button('Voltar',()=>{if(!pending)check.close()});
  const confirm=button(label,()=>{},'pmLime');
  if(selling){
   let limits;
   try{limits=marketLimits(o.kind,o.item)}catch(e){message(e.message,true);return}
   const {min,max,reference}=limits;
   const field=el('label','','Seu preço em reais');
   const input=el('input');
   input.type='number';input.inputMode='numeric';input.required=true;input.step='1';
   input.min=min;input.max=max;input.value=reference;
   field.append(input);
   const validate=()=>{
    const valid=input.validity.valid&&Number.isSafeInteger(input.valueAsNumber);
    confirm.disabled=!valid||pending;
    status.textContent=valid?'':'Informe um valor inteiro dentro da faixa.';
   };
   input.oninput=validate;validate();
   confirm.onclick=()=>{
    validate();
    if(!confirm.disabled)submit('sell',{kind:o.kind,item:o.item,price:input.valueAsNumber},confirm,status);
   };
   const presets=el('div','pmPresets');
   for(const [name,value] of [['Mínimo',min],['Sugerido',reference],['Máximo',max]]){
    presets.append(button(name,()=>{if(!pending){input.value=value;validate()}}));
   }
   info.append(field,presets,el('p','pmRange',formatCash(min)+' a '+formatCash(max)),
    el('p','',car?'O carro e as peças instaladas saem da garagem até a venda ou a retirada do anúncio.':'A peça sai do inventário até a venda ou a retirada do anúncio.'));
  }else{
   info.append(el('b','pmPrice',formatCash(o.price)));
   if(block){
    status.textContent=block==='Saldo insuficiente'?'Faltam '+formatCash(o.price-data.cash)+' para comprar.':block==='Exige o carro'?'Você precisa ter o '+vehicles[o.vehicle].shortName+' na garagem.':block;
   }else{
    if(!o.mine)info.append(el('p','pmRange','Saldo após a compra · '+formatCash(data.cash-o.price)));
    info.append(el('p','',o.mine?'O item voltará para você.':car?'O carro irá para sua garagem.':'A peça irá para seu inventário.'));
    confirm.onclick=()=>submit(action,{id:o.id},confirm,status);
   }
  }
  buttons.append(cancel);
  if(preview){
   const description=info.querySelector('p:last-child');
   if(description&&!block)description.textContent=selling?'Simule um preço sem retirar o item da garagem.':'Seu saldo e sua garagem não serão alterados.';
  }else if(!block)buttons.append(confirm);
  check.replaceChildren(picture(o),info,status,buttons);
  check.showModal();check.scrollTop=0;
 }
 function card(o){
  const node=el('article','pmCard'),car=o.kind==='car',selling=view==='sell';
  const badge=car?partsText(o):vehicles[o.vehicle].shortName;
  const meta=el('div','pmMeta');
  meta.append(el('small','',badge));
  if(!car)meta.append(el('span','pmHealth',o.parts[0].condition+'%'));
  node.append(meta,picture(o),el('h3','',title(o)));
  const summary=selling?(car?'Inclui as peças instaladas':'Disponível no inventário'):o.mine?'À venda':o.seller;
  node.append(el('p','pmSeller',summary));
  const footer=el('div','pmFoot');
  const block=selling?'':reason(o);
  const cta=button(selling?'Definir preço':o.mine?'Gerenciar':'Detalhes',()=>detail(o),o.mine||block?'':'pmLime');
  if(block)node.append(el('p','pmBlocked',block));
  if(!selling)footer.append(el('b','pmPrice',formatCash(o.price)));
  footer.append(cta);node.append(footer);
  return node;
 }
 function filter(name,all,items,value,select){
  const field=el('select');
  field.setAttribute('aria-label',name);field.append(new Option(all,''));
  for(const [v,t] of items)field.append(new Option(t,v));
  field.value=value;field.onchange=()=>{select(field.value);draw()};
  return field;
 }
 function empty(title,copy,action,cta){
  const wrap=el('div','pmEmpty');
  wrap.append(el('h3','',title),el('p','',copy));
  if(action)wrap.append(button(cta,action,'pmLime'));
  body.append(wrap);
 }
 function draw(){
  balance.textContent=displayCash();
  for(const b of nav.children){
   b.setAttribute('aria-pressed',String(b.dataset.tab===view));
   b.disabled=refresh.disabled;
  }
  body.replaceChildren();
  if(refresh.disabled)return;
  if(failed)return empty('Mercado indisponível','Confira sua conexão e tente novamente.',()=>load(),'Tentar novamente');
  if(view==='mine')body.append(el('p','pmHint','O valor das vendas entra no saldo ao abrir ou atualizar o mercado.'));
  const selling=view==='sell';
  if(selling&&accounts?.unlimitedCash)return empty('Conta de testes','Contas com saldo ilimitado não podem negociar.');
  let rows=selling?ownedItems():offers.filter(o=>view==='mine'?o.mine:!o.mine&&o.kind===view);
  if(!rows.length){
   if(selling)return empty('Nenhum item disponível','Retire peças na Oficina ou tenha pelo menos dois carros para anunciar.',()=>{panel.close();openWorkshop()},'Ir à oficina');
   return empty(view==='mine'?'Você ainda não anunciou':view==='part'?'Nenhuma peça à venda':'Nenhum carro à venda',
    'Ofereça peças do inventário ou carros da garagem para outros pilotos.',()=>switchView('sell'),'Criar anúncio');
  }
  const filters=el('div','pmFilters');
  const buying=view==='part'||view==='car';
  if(buying){
   filters.append(filter('Modelo','Todos os carros',Object.keys(vehicles).map(id=>[id,vehicles[id].shortName]),model,v=>model=v));
  }
  if(view==='part'){
   const groups=[...new Set(rows.map(o=>itemName(o.parts[0]).group))];
   if(!groups.includes(group))group='';
   filters.append(filter('Categoria','Todas as peças',groups.map(g=>[g,g]),group,v=>group=v));
   if(group)rows=rows.filter(o=>itemName(o.parts[0]).group===group);
  }else if(selling){
   filters.append(filter('Tipo','Todos os itens',[['part','Peças'],['car','Carros']],group,v=>group=v));
   if(group)rows=rows.filter(o=>o.kind===group);
   filters.append(el('p','',data.ownedVehicles.length>1?'Para vender o carro original, retire as peças na Oficina.':'Mantenha pelo menos um carro na garagem.'));
  }
  if(buying){
   const orders=[['asc','Menor preço'],['desc','Maior preço']];
   if(view==='part')orders.push(['life','Maior vida útil']);
   const available=button('Posso comprar',()=>{eligible=!eligible;draw()});
   available.setAttribute('aria-pressed',String(eligible));
   filters.append(filter('Ordenar anúncios','Ordem padrão',orders,order,v=>order=v),available);
   rows=rows.filter(o=>(!model||model===o.vehicle)&&(!eligible||!reason(o)));
   if(order==='life')rows.sort((a,b)=>b.parts[0].condition-a.parts[0].condition||a.price-b.price);
   else if(order)rows.sort((a,b)=>order==='asc'?a.price-b.price:b.price-a.price);
  }
  if(filters.childElementCount)body.append(filters);
  if(!rows.length)return empty('Nenhum resultado','Tente outra seleção.',()=>switchView(view),'Limpar filtros');
  // Tinting a car involves its full-size mask. Avoid rendering the whole
  // vehicle directory before the first screen becomes interactive.
  const grid=el('div','pmGrid'),more=button('Mostrar mais',page,'pmMore');
  let offset=0;
  function page(){
   const end=Math.min(rows.length,offset+12);
   while(offset<end)grid.append(card(rows[offset++]));
   if(offset===rows.length)more.remove();
  }
  body.append(grid,more);page();body.scrollTop=0;
 }
 return function(){
  if(panel.open||pending)return;
  for(const d of document.querySelectorAll('.bayDialog[open]'))d.close();
  configureMarket();
  offers=[];view='part';model='';group='';order='';eligible=false;
  panel.showModal();load();
 };
})();
