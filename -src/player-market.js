// Auctions between pilots and the inventory. Only the authenticated account
// adapter moves stock and money: nothing here is applied before the server
// answers, and every clock on screen follows the server's.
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
 const check=dialog('marketCheck','Detalhes da negociação');
 const header=el('div','pmHead'),nav=el('nav','pmTabs'),body=el('div','pmBody');
 const wallet=el('div','pmWallet'),balance=el('b','pmCash'),held=el('small','pmHeld'),notice=el('div','pmNotice');
 notice.setAttribute('role','status');
 const close=button('←',()=>panel.close(),'pmIcon');
 close.setAttribute('aria-label','Voltar');
 const refresh=button('↻',()=>load(),'pmIcon');
 refresh.setAttribute('aria-label','Atualizar leilões');refresh.title='Atualizar leilões';
 wallet.append(balance,held);
 header.append(close,el('h2','','Mercado'),wallet,refresh);
 panel.append(header,nav,notice,body);

 const art={transmissionLevel:'cambio',nitroLevel:'nitro',lowered:'suspensao',exhaust:'escape',backfire:'backfire',turboLevel:'turbo',tireLevel:'pneus'};
 const MINUTE=60000,hours=[1,6,24];
 const emptyBoard=()=>({offers:[],results:[],held:0});
 const noFilters=()=>({car:'',type:'',state:'',life:'',order:'',eligible:false});
 const options=new Map(),pictures=new Map();
 let preview=true,view='part',filters=noFilters(),board=emptyBoard(),loaded=false,failed=false;
 let pending=false,epoch=0,clockOffset=0,lastSync=0,settleAt=0,shown='',changed=false,form=null,watched=null;

 const now=()=>Date.now()+clockOffset;
 function configureMarket(){
  preview=typeof accounts==='undefined'||accounts?.verifiedSolo!==true||accounts?.protectedShop!==true||accounts?.unlimitedCash===true;
  nav.replaceChildren();
  for(const [key,label] of Object.entries({part:'Peças',car:'Carros',bids:'Meus lances',sales:'Minhas vendas',stock:'Inventário'})){
   const b=button(label,()=>switchView(key),key==='stock'?'pmLime':'');
   b.dataset.tab=key;nav.append(b);
  }
 }
 function switchView(key){
  view=key;filters=noFilters();body.scrollTop=0;draw();
  nav.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 }

 // Items, names and the car each part belongs to.
 function itemName(part){
  if(!part||!Object.hasOwn(vehicles,part.vehicle))return;
  if(!options.has(part.vehicle))options.set(part.vehicle,GearParts.catalog(vehicles[part.vehicle]));
  return options.get(part.vehicle).find(item=>GearParts.matches(item,part));
 }
 const carName=id=>vehicles[id].shortName;
 const title=o=>o.kind==='car'?carName(o.vehicle):itemName(o.parts[0]).label;
 const isEngine=p=>p.key==='engineLevel';
 // An engine is from a car. Every other part is for a car.
 const carOf=p=>isEngine(p)?itemName(p).origin:p.vehicle;
 const belongs=(p,id)=>carOf(p)===id||(isEngine(p)&&p.installed&&p.vehicle===id);
 function origin(p){
  if(!isEngine(p))return 'Para '+carName(p.vehicle);
  return (carOf(p)?'Do '+carName(carOf(p)):'Sem carro de origem')+(p.installed&&p.vehicle!==carOf(p)?' · no '+carName(p.vehicle):'');
 }
 const partsText=o=>o.parts.length===0?'Original':o.parts.length===1?'1 peça instalada':o.parts.length+' peças instaladas';
 function sampleBoard(){
  const offers=[];
  for(const [i,vehicle] of Object.keys(dealerPrices).entries()){
   const model=vehicles[vehicle];
   if(!model)continue;
   const price=dealerPrices[vehicle];
   const items=GearParts.catalog(model).filter(p=>['turboLevel','tireLevel'].includes(p.key)||p.origin===vehicle);
   const kit=i%2?items.filter(p=>p.level===2).slice(0,2):[];
   const sample=(p,n)=>({vehicle,key:p.key,motor:p.motor,level:p.level,condition:96-(i*11+n*7)%48,installed:false});
   const add=(kind,parts,value,n)=>{
    const reference=Math.round(value),bids=(i+n)%4,bid=bids?Math.round(reference*(.6+bids*.15)):null;
    offers.push({id:'exemplo-'+offers.length,kind,vehicle,seller:'Exemplo',color:i%5,parts,reference,minimum:Math.ceil(reference*.5),
     bid,bids,next:bid?bid+Math.max(50,Math.ceil(bid*.05)):Math.ceil(reference*.5),ends:Date.now()+(7+(i*37+n*53)%900)*MINUTE});
   };
   const parts=kit.map(sample);
   add('car',parts,(price.currency==='usd'?200:1)*price.price*.9+kit.reduce((sum,p,n)=>sum+p.price*parts[n].condition/100,0),0);
   for(const [n,p] of items.entries()){const part=sample(p,n);add('part',[part],p.price*part.condition/100,n)}
  }
  return {...emptyBoard(),offers};
 }

 // Pictures. Tinting a car involves its full-size mask, so each picture is
 // drawn once and its node is reused while the auction stays on screen.
 function whenReady(model,canvas,paint){
  ensureVehicleAssets(model);
  const redraw=()=>{if(ready(model.body)&&ready(model.wheels[0].image))paint()};
  const images=[model.body,model.mask,model.details,...model.wheels.map(w=>w.image),refreshedCarSprites[model.id]?.driver].filter(Boolean);
  for(const img of new Set(images))if(!ready(img))img.addEventListener('load',redraw,{once:true});
  requestAnimationFrame(redraw);
  return canvas;
 }
 function carPicture(offer){
  const canvas=el('canvas');
  canvas.width=520;canvas.height=224;
  const m=vehicles[offer.vehicle];
  return whenReady(m,canvas,()=>{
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
  });
 }
 // One small drawing per model, copied into every card that mentions the car.
 const masters=new Map();
 function thumb(id){
  const canvas=el('canvas','pmThumb');
  canvas.width=132;canvas.height=56;
  canvas.setAttribute('aria-hidden','true');
  if(!id||!vehicles[id])return canvas;
  const m=vehicles[id];
  return whenReady(m,canvas,()=>{
   let master=masters.get(id);
   if(!master?.complete){
    master=el('canvas');master.width=132;master.height=56;
    vehicle(master.getContext('2d'),66,53,Math.min(128,50*m.width/(m.axleY+m.diameter/2)),0,0,false,{model:m,color:0,paint:{},upgrades:{}},0,0,null,true);
    master.complete=[m.body,...m.wheels.map(w=>w.image)].every(ready);
    masters.set(id,master);
   }
   const ctx=canvas.getContext('2d');
   ctx.clearRect(0,0,132,56);ctx.drawImage(master,0,0);
  });
 }
 function picture(offer,key=offer.id){
  if(key&&pictures.has(key))return pictures.get(key);
  const box=el('div','pmArt');
  if(offer.kind==='car')box.append(carPicture(offer));
  else{
   const product=itemName(offer.parts[0]),img=el('img');
   img.alt='';img.loading='lazy';
   img.src='-Assets/Texture/'+(product.art==='c20xe'?'motor':product.art||art[product.key])+'-loja.webp';
   if(product.key==='turboLevel')img.style.height=[0,66,83,100][product.level]+'%';
   box.append(img);
  }
  if(key)pictures.set(key,box);
  return box;
 }
 function carTag(id,text){
  const tag=el('div','pmCarTag');
  if(id)tag.append(thumb(id));
  tag.append(el('span','',text));
  return tag;
 }

 // Clock.
 function remaining(ends){
  const left=Math.max(0,Math.ceil((ends-now())/1000)),h=Math.floor(left/3600),m=Math.floor(left%3600/60),s=left%60;
  const two=n=>String(n).padStart(2,'0');
  return !left?'Encerrando…':h?h+' h '+two(m)+' min':m+':'+two(s);
 }
 function countdown(ends,cls=''){
  const t=el('time','pmClock '+cls,remaining(ends));
  t.dataset.ends=ends;t.classList.toggle('pmUrgent',ends-now()<2*MINUTE);
  return t;
 }
 const involved=()=>board.offers.filter(o=>o.mine||o.myBid);
 function tick(){
  if(panel.open){
   let over=false;
   for(const scope of [panel,check])for(const t of scope.querySelectorAll('[data-ends]')){
    const left=t.dataset.ends-now();
    t.textContent=remaining(Number(t.dataset.ends));
    t.classList.toggle('pmUrgent',left<2*MINUTE);
    if(left<=0)over=true;
   }
   if(over&&!settleAt)settleAt=Date.now()+1500;
  }
  poll();
 }
 // Modest on purpose: 15 s with the market open, 5 s only while one of my own
 // auctions is about to end, 90 s on the home screen and only with something
 // at stake. Nothing during races or in a hidden tab.
 function poll(){
  if(document.hidden||pending||typeof accounts==='undefined'||!data||running)return;
  const since=Date.now()-lastSync;
  if(panel.open){
   if(preview||!loaded||refresh.disabled)return;
   const close=involved().some(o=>o.ends-now()<2.5*MINUTE);
   if(since<(close?5000:15000)&&!(settleAt&&Date.now()>=settleAt))return;
   settleAt=0;
   void sync().then(news=>{
    if(news)message(news);
    // An unchanged board keeps focus, open selects and scroll in place.
    if(news||changed)draw();
   },e=>message(e.message,true));
  }else if(accounts?.protectedShop===true&&accounts.verifiedSolo===true&&accounts.unlimitedCash!==true
    &&!$('home').classList.contains('hidden')&&(watched!==data||(since>90000&&involved().length))){
   if(watched!==data)board=emptyBoard();
   watched=data;
   void sync().then(news=>{if(news)toast(news)},()=>{});
  }
 }

 // Reads the board and returns one line with what changed for this pilot.
 async function sync(){
  lastSync=Date.now();
  const before=new Map(board.offers.map(o=>[o.id,o])),profile=data;
  const reply=await marketAction('sync');
  if(profile!==data)return '';
  clockOffset=reply.now-Date.now();
  const valid=o=>Object.hasOwn(vehicles,o.vehicle)&&Array.isArray(o.parts)&&(o.kind==='car'||itemName(o.parts[0]));
  board={offers:reply.offers.filter(valid),results:reply.results.filter(valid),held:reply.held};
  const live=new Set([...board.offers,...board.results].map(o=>o.id));
  for(const key of pictures.keys())if(!live.has(key)&&!/^(part|car)-/.test(key))pictures.delete(key);
  const face=JSON.stringify(board);
  changed=face!==shown;shown=face;
  form?.update?.();
  const news=reply.received.map(describe);
  for(const o of board.offers)if(!o.leading&&before.get(o.id)?.leading&&!reply.received.some(r=>r.auction===o.id))news.push('Seu lance foi superado · '+title(o));
  return news.join(' · ');
 }
 function describe(r){
  const name=r.part?itemName(r.part)?.label:r.vehicle&&carName(r.vehicle);
  const offer=[...board.offers,...board.results].find(o=>o.id===r.auction);
  const about=name||(offer?title(offer):'');
  return {refund:'Lance superado, '+formatCash(r.cash)+' de volta',sale:'Venda recebida, +'+formatCash(r.cash),
   won:'Você ganhou',returned:'Item devolvido'}[r.reason]+(about?' · '+about:'');
 }
 function message(text='',error=false){
  notice.textContent=text;notice.classList.toggle('pmError',error);
 }
 async function load(success=''){
  const token=++epoch;
  failed=false;refresh.disabled=true;
  if(!loaded)message('Buscando leilões…');
  draw();
  try{
   let news='';
   if(preview){board=sampleBoard();clockOffset=0}else news=await sync();
   if(token!==epoch||!panel.open)return;
   loaded=true;
   message(preview?'Prévia · Leilões de exemplo, sem lances ou vendas reais.':[success,news].filter(Boolean).join(' · '));
  }catch(e){
   if(token!==epoch||!panel.open)return;
   failed=!loaded;
   message((success?success+' ':'')+(e.message||'Falha ao carregar leilões.'),true);
  }finally{
   if(token===epoch&&panel.open){refresh.disabled=false;draw()}
  }
 }
 // Runs one confirmed operation with the dialog locked until the answer.
 async function submit(run,success,confirm,status,after){
  if(pending)return;
  pending=true;confirm.disabled=true;check.setAttribute('aria-busy','true');
  const token=epoch;
  status.textContent='Confirmando…';
  try{await run()}
  catch(e){
   status.textContent=e.message||'Não foi possível confirmar. Atualize o mercado.';
   confirm.disabled=false;return;
  }finally{pending=false;check.removeAttribute('aria-busy')}
  if(token!==epoch||!panel.open)return;
  check.close();after?.();
  await (preview?(message(success),draw()):load(success));
 }
 check.addEventListener('cancel',event=>{if(pending)event.preventDefault()});
 check.addEventListener('close',()=>{form=null});
 panel.addEventListener('close',()=>{epoch++;loaded=false;check.close();body.replaceChildren();pictures.clear()});

 // Dialogs.
 function openCheck(offer,info,status,actions){
  const row=el('div','pmActions');
  row.append(...actions);
  // The card keeps its own picture, so the dialog draws another one.
  const side=el('div','pmSide');
  side.append(picture(offer,''));
  if(offer.kind==='part')side.append(carTag(carOf(offer.parts[0]),origin(offer.parts[0])));
  check.replaceChildren(side,info,status,row);
  if(!check.open)check.showModal();
  check.scrollTop=0;
 }
 const back=(label='Voltar',run=()=>check.close())=>button(label,()=>{if(!pending)run()});
 function alertLine(){
  const status=el('p','pmError');
  status.setAttribute('role','alert');return status;
 }
 function heading(kicker,o){
  const info=el('div','pmInfo');
  info.append(el('small','',kicker),el('h3','',title(o)));
  if(o.kind==='car')info.append(el('p','',partsText(o)));
  else{
   const p=o.parts[0],code=itemName(p).code;
   info.append(el('p','',(isEngine(p)?'Serve em todos os carros · '+code:carName(p.vehicle))+' · '+p.condition+'% de vida útil'));
  }
  if(o.kind==='car'&&o.parts.length){
   const ul=el('ul');
   for(const p of o.parts)ul.append(el('li','',(itemName(p)?.label||'Peça')+' · '+p.condition+'%'));
   info.append(ul);
  }
  return info;
 }
 // Accepts 100000, 100.000 and 100.000,00. Cents other than zero are refused.
 function moneyField(label,value,changed){
  const field=el('label','',label),box=el('span','pmMoney'),input=el('input');
  input.type='text';input.inputMode='numeric';input.autocomplete='off';
  const show=n=>n?Number(n).toLocaleString('pt-BR'):'';
  const read=()=>{
   const [whole,cents]=input.value.split(','),digits=whole.replace(/\D/g,'').slice(0,15);
   return {digits,cents,amount:digits&&!Number(cents||0)?Number(digits):NaN};
  };
  input.value=show(value);
  input.oninput=()=>{
   const {digits,cents}=read();
   input.value=show(digits)+(cents===undefined?'':','+cents.replace(/\D/g,'').slice(0,2));
   changed();
  };
  box.append(el('i','','R$'),input);field.append(box);
  return {field,input,get amount(){return read().amount},set(n){input.value=show(n);changed()}};
 }
 function presets(items,money){
  const row=el('div','pmPresets');
  for(const [name,value] of items)row.append(button(name,()=>{if(!pending)money.set(value())}));
  return row;
 }

 function bidForm(id){
  const current=()=>board.offers.find(o=>o.id===id);
  const o=current();
  if(!o)return;
  const block=reason(o),info=heading(preview?'Simulação · Sem transação':'Leilão de '+o.seller,o);
  const status=alertLine(),live=el('div','pmLive');
  info.append(live);
  const facts=()=>{
   const a=current();
   live.replaceChildren();
   if(!a){live.append(el('p','pmRange','Este leilão terminou.'));return}
   const cell=(name,value)=>{const c=el('div');c.append(el('small','',name),value);return c};
   live.append(cell(a.bid?'Lance atual':'Lance mínimo',el('b','pmPrice',formatCash(a.bid??a.minimum))),
    cell('Termina em',countdown(a.ends,'pmPrice')),cell('Lances',el('b','pmPrice',String(a.bids))));
   const state=stateOf(a);
   if(state)live.append(state);
  };
  facts();
  if(block||preview){
   info.append(el('p','',block?blockText(o,block):'Seu saldo e sua garagem não serão alterados.'));
   form={update:facts};
   return openCheck(o,info,status,[back()]);
  }
  const next=()=>current()?.next??o.next;
  const due=amount=>amount-(current()?.leading?current().bid:0);
  const confirm=button('Dar lance',()=>{if(valid())review(money.amount)},'pmLime');
  const hint=el('p','pmRange');
  function valid(){
   const amount=money.amount,cost=due(amount);
   const problem=!current()?'Este leilão terminou.':!Number.isSafeInteger(amount)?'Informe um valor inteiro em reais.':
    amount<next()?'O próximo lance é de pelo menos '+formatCash(next())+'.':cost>data.cash?'Faltam '+formatCash(cost-data.cash)+' para este lance.':'';
   status.textContent=problem;confirm.disabled=!!problem||pending;
   hint.textContent=problem?'Lance mínimo agora · '+formatCash(next()):
    (current().leading?'Você paga só a diferença · ':'Fica retido agora · ')+formatCash(cost)+' · Saldo após '+formatCash(data.cash-cost);
   return !problem;
  }
  const money=moneyField('Seu lance',o.next,valid);
  const edit=()=>{
   info.append(money.field,chips,hint);valid();
   openCheck(o,info,status,[back(),confirm]);
   form={update(){facts();valid()}};
  };
  const chips=presets([['Mínimo',next],['+10%',()=>Math.max(next(),Math.ceil((current()?.bid??o.minimum)*1.1))],
   ['+50%',()=>Math.max(next(),Math.ceil((current()?.bid??o.minimum)*1.5))],['Tudo',()=>data.cash+(current()?.leading?current().bid:0)]],money);
  // Second step. The amount no longer changes here.
  function review(amount){
   const a=current(),cost=due(amount),sheet=heading('Confirmar lance',a),alert=alertLine();
   sheet.append(el('b','pmPrice pmBig',formatCash(amount)));
   if(amount>=a.reference*3)sheet.append(el('p','pmWarn','Este lance é '+(amount/a.reference).toLocaleString('pt-BR',{maximumFractionDigits:1})+' vezes o valor de referência, '+formatCash(a.reference)+'.'));
   sheet.append(el('p','',(a.leading?'A diferença de ':'')+formatCash(cost)+(a.leading?' sai':' saem')+' do seu saldo agora e fica'+(a.leading?'':'m')+' com o servidor. Se alguém superar o lance, tudo volta para você.'),
    el('p','','O lance não pode ser retirado. Se ninguém cobrir até o fim, ou se o vendedor aceitar, o item é seu.'));
   const sure=button('Confirmar lance',()=>submit(()=>marketAction('bid',{id,amount}),'Lance registrado. Você está ganhando.',sure,alert),'pmLime');
   openCheck(a,sheet,alert,[back('Corrigir',edit),sure]);
   form={update(){
    if(pending)return;
    const problem=!current()?'Este leilão terminou.':amount<next()?'Outro piloto deu um lance. Corrija o valor.':due(amount)!==cost?'O leilão mudou. Corrija o valor.':'';
    alert.textContent=problem;sure.disabled=!!problem;
   }};
  }
  edit();
 }
 function manage(id){
  const o=board.offers.find(x=>x.id===id);
  if(!o)return;
  const info=heading('Meu leilão',o),status=alertLine(),has=o.bid!=null;
  info.append(el('b','pmPrice pmBig',formatCash(o.bid??o.minimum)),
   el('p','pmRange',has?o.bids+(o.bids===1?' lance':' lances')+' · maior lance':'Sem lances · mínimo'));
  const time=el('p','','Termina em ');
  time.append(countdown(o.ends));info.append(time);
  info.append(el('p','',has?'Aceite agora ou espere. No fim do tempo o maior lance vence. Um leilão com lances não pode ser cancelado.':
   'Sem lances até o fim, o item volta para você. Enquanto não houver lances, você pode cancelar.'));
  const act=has?button('Aceitar '+formatCash(o.bid),()=>{
    const sheet=heading('Confirmar venda',o),alert=alertLine();
    sheet.append(el('b','pmPrice pmBig',formatCash(o.bid)),el('p','','O leilão termina agora. O valor entra no seu saldo e o item vai para quem deu o lance.'));
    const sure=button('Vender agora',()=>submit(()=>marketAction('accept',{id}),'Venda concluída.',sure,alert),'pmLime');
    openCheck(o,sheet,alert,[back('Voltar',()=>manage(id)),sure]);
    form={};
   },'pmLime'):button('Cancelar leilão',()=>submit(()=>marketAction('cancel',{id}),'Leilão cancelado.',act,status));
  openCheck(o,info,status,[back(),act]);
  // A new bid changes what can be done here.
  form={update(){const a=board.offers.find(x=>x.id===id);if(!pending&&(a?.bid!==o.bid||!a)){if(a)manage(id);else check.close()}}};
 }
 function announce(o){
  let limits,span=6;
  try{limits=marketLimits(o.kind,o.item)}catch(e){message(e.message,true);return}
  const {min,max,reference}=limits,info=heading(preview?'Simulação · Sem transação':'Anunciar em leilão',o),status=alertLine();
  const confirm=button('Publicar leilão',()=>{
   if(valid())submit(()=>marketAction('sell',{kind:o.kind,item:o.item,minimum:money.amount,hours:span}),'Leilão publicado.',confirm,status,()=>{view='sales';filters=noFilters()});
  },'pmLime');
  const valid=()=>{
   const amount=money.amount,ok=Number.isSafeInteger(amount)&&amount>=min&&amount<=max;
   status.textContent=ok?'':'Informe um lance mínimo entre '+formatCash(min)+' e '+formatCash(max)+'.';
   confirm.disabled=!ok||pending;return ok;
  };
  const money=moneyField('Lance mínimo',Math.max(min,Math.round(reference/2)),valid);
  const duration=el('div','pmPresets');
  duration.setAttribute('role','group');duration.setAttribute('aria-label','Duração');
  for(const h of hours){
   const b=button(h+(h===1?' hora':' horas'),()=>{span=h;for(const n of duration.children)n.setAttribute('aria-pressed',String(n===b))});
   b.setAttribute('aria-pressed',String(h===span));duration.append(b);
  }
  info.append(money.field,presets([['Mínimo',()=>min],['Metade',()=>Math.max(min,Math.round(reference/2))],['Máximo',()=>max]],money),el('b','','Duração'),duration,
   el('p','',preview?'Simule um valor sem retirar o item da garagem.':(o.kind==='car'?'O carro e as peças instaladas saem':'A peça sai')+' da garagem até o fim do leilão. Não há teto para os lances.'));
  valid();
  openCheck(o,info,status,preview?[back()]:[back(),confirm]);
  form={};
 }

 // Inventory orders. Accounts outside the server shop keep their local garage.
 async function order(body,local){
  if(accounts?.protectedShop===true){
   const receipt=await accounts.checkout(body,data,fresh,vehicles);
   if(!receipt?.id)throw Error('A operação não foi confirmada. Confira o inventário.');
  }else{local();save()}
  renderProfile();drawHomeCar();
 }
 function stockAction(p,kind){
  const product=itemName(p),o={kind:'part',item:p.id,vehicle:p.vehicle,parts:[p]},status=alertLine();
  const info=heading({install:'Instalar peça',remove:'Retirar peça',repair:'Reparar peça'}[kind],o);
  let confirm;
  if(kind==='repair'){
   const cost=GearParts.repairCost(data,vehicles,p.id),free=accounts?.unlimitedCash===true,short=free?0:cost-data.cash;
   info.append(el('b','pmPrice pmBig',free?'Sem custo':formatCash(cost)),el('p','',p.condition+'% → 100% de vida útil'));
   if(short>0)info.append(el('p','pmWarn','Faltam '+formatCash(short)+' para o reparo.'));
   confirm=button('Reparar',()=>submit(()=>order({action:'repair',id:p.id},()=>GearParts.repair(data,vehicles,p.id,free)),'Peça reparada.',confirm,status),'pmLime');
   confirm.disabled=short>0;
  }else if(kind==='remove'){
   info.append(el('p','','A peça sai do '+carName(p.vehicle)+' e fica livre no inventário.'));
   confirm=button('Retirar',()=>submit(()=>order({action:'remove',id:p.id},()=>GearParts.fit(data,vehicles,p.id,false)),'Peça livre no inventário.',confirm,status),'pmLime');
  }else{
   const cars=data.ownedVehicles.filter(id=>vehicles[id]&&GearParts.fits(p,id)&&!(p.installed&&p.vehicle===id));
   let target=cars.includes(data.vehicleId)?data.vehicleId:cars[0];
   const effect=el('p','pmRange');
   const show=()=>{
    const old=data.parts.find(x=>x!==p&&x.installed&&x.vehicle===target&&x.key===p.key);
    effect.textContent=(old?'Substitui '+itemName(old).label+', que volta ao inventário.':'Instalação gratuita no '+carName(target)+'.')
     +(p.installed?' O '+carName(p.vehicle)+' volta ao motor original.':'');
   };
   if(cars.length>1){
    const row=el('div','pmCars');
    row.setAttribute('role','group');row.setAttribute('aria-label','Carro');
    for(const id of cars){
     const b=button('',()=>{target=id;for(const n of row.children)n.setAttribute('aria-pressed',String(n===b));show()});
     b.append(thumb(id),el('span','',carName(id)));b.setAttribute('aria-pressed',String(id===target));row.append(b);
    }
    info.append(el('b','','Em qual carro?'),row);
   }
   show();info.append(effect);
   confirm=button('Instalar',()=>submit(()=>order({action:'install',id:p.id,...(target===p.vehicle?{}:{vehicle:target})},
    ()=>GearParts.fit(data,vehicles,p.id,true,target)),product.label+' no '+carName(target)+'.',confirm,status),'pmLime');
  }
  openCheck(o,info,status,[back(),confirm]);
  form={};
 }

 // Cards.
 function reason(o){
  if(o.mine)return '';
  if(accounts?.unlimitedCash)return 'Saldo ilimitado';
  if(o.kind==='car'&&data.ownedVehicles.includes(o.vehicle))return 'Já está na garagem';
  if(o.kind==='car'&&!o.leading&&data.marketCars?.includes(o.vehicle))return 'Modelo em outro leilão';
  if(o.kind==='part'&&!isEngine(o.parts[0])&&!data.ownedVehicles.includes(o.vehicle))return 'Exige o carro';
  if(o.next-(o.leading?o.bid:0)>data.cash)return 'Saldo insuficiente';
  return '';
 }
 function blockText(o,block){
  return {'Saldo insuficiente':'Faltam '+formatCash(o.next-(o.leading?o.bid:0)-data.cash)+' para o próximo lance.',
   'Exige o carro':'Você precisa ter o '+carName(o.vehicle)+' na garagem.',
   'Modelo em outro leilão':'Você já anuncia, disputa ou vai receber um carro desse modelo.'}[block]||block+'.';
 }
 function stateOf(o){
  if(o.leading)return el('p','pmState pmWin','Você está ganhando');
  if(o.myBid)return el('p','pmState pmLost','Seu lance foi superado');
  return null;
 }
 function offerCard(o){
  const node=el('article','pmCard'),car=o.kind==='car',p=o.parts[0];
  const meta=el('div','pmMeta');
  meta.append(car?el('small','',partsText(o)):carTag(carOf(p),origin(p)),countdown(o.ends));
  node.append(meta,picture(o),el('h3','',title(o)));
  const line=el('div','pmLine');
  line.append(el('span','pmSeller',o.mine?'Meu leilão':o.seller+(car?'':isEngine(p)?' · serve em todos':'')));
  if(!car)line.append(el('span','pmHealth',p.condition+'%'));
  node.append(line);
  const state=stateOf(o),block=reason(o);
  if(state)node.append(state);
  if(block&&!o.leading)node.append(el('p','pmBlocked',block));
  const foot=el('div','pmFoot'),value=el('div','pmValue');
  value.append(el('small','',o.bid!=null?o.bids+(o.bids===1?' lance':' lances'):'Lance mínimo'),el('b','pmPrice',formatCash(o.bid??o.minimum)));
  foot.append(value,o.mine?button(o.bid!=null?'Ver lance':'Gerenciar',()=>manage(o.id),o.bid!=null?'pmLime':''):
   button(o.leading?'Aumentar':block||preview?'Detalhes':'Dar lance',()=>bidForm(o.id),block||o.leading?'':'pmLime'));
  node.append(foot);
  return node;
 }
 const outcomes={won:['Ganhou','pmWin'],lost:['Perdeu','pmLost'],sold:['Vendido','pmWin'],returned:['Sem lances','' ],cancelled:['Cancelado','']};
 function resultRow(o){
  const [label,cls]=outcomes[o.outcome],row=el('article','pmResult');
  const text=el('div');
  text.append(el('b','',title(o)),el('span','',(o.kind==='car'?partsText(o):origin({...o.parts[0],installed:false}))+' · '+
   new Date(o.closed).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})));
  const price=el('div','pmValue');
  price.append(el('small','',o.outcome==='lost'&&o.myBid?'Você deu '+formatCash(o.myBid):o.price!=null?'Valor final':'Item devolvido'),el('b','pmPrice',o.price!=null?formatCash(o.price):'—'));
  row.append(thumb(o.kind==='car'?o.vehicle:carOf(o.parts[0])),text,el('span','pmTag '+cls,label),price);
  return row;
 }
 function stockCard(entry){
  const node=el('article','pmCard'),{part:p}=entry;
  if(!p){
   const meta=el('div','pmMeta');
   meta.append(el('small','',partsText(entry)),el('span','pmTag',entry.vehicle===data.vehicleId?'Em uso':'Na garagem'));
   node.append(meta,picture(entry,'car-'+entry.vehicle+JSON.stringify([entry.color,entry.calipers,entry.suspension,entry.parts.map(x=>x.id)])),el('h3','',title(entry)));
   const foot=el('div','pmFoot'),alone=data.ownedVehicles.length<2;
   if(alone)node.append(el('p','pmBlocked','Mantenha pelo menos um carro na garagem.'));
   const sell=button('Anunciar',()=>announce(entry),alone?'':'pmLime');
   sell.disabled=alone;foot.append(sell);node.append(foot);
   return node;
  }
  const meta=el('div','pmMeta');
  meta.append(carTag(carOf(p),origin(p)),el('span','pmTag'+(p.installed?' pmWin':''),!p.condition?'Desgastada':p.installed?'Instalada':'Livre'));
  node.append(meta,picture(entry,'part-'+p.id),el('h3','',title(entry)));
  const life=el('div','pmLife'),bar=el('i');
  bar.style.width=p.condition+'%';life.classList.toggle('pmLow',p.condition<=20);
  life.append(bar);life.setAttribute('role','img');life.setAttribute('aria-label',p.condition+'% de vida útil');
  const line=el('div','pmLine');
  line.append(el('span','pmSeller',isEngine(p)?'Serve em todos os carros':itemName(p).group),el('span','pmHealth',p.condition+'%'));
  node.append(line,life);
  const foot=el('div','pmFoot'),can=data.ownedVehicles.some(id=>GearParts.fits(p,id));
  const canMove=p.installed&&isEngine(p)&&data.ownedVehicles.length>1;
  if(!can&&!p.installed)node.append(el('p','pmBlocked','Sem o '+carName(p.vehicle)+' na garagem.'));
  if(p.installed)foot.append(button('Retirar',()=>stockAction(p,'remove')));
  else if(can&&p.condition)foot.append(button('Instalar',()=>stockAction(p,'install'),'pmLime'));
  if(canMove)foot.append(button('Trocar de carro',()=>stockAction(p,'install')));
  if(p.condition<100&&(can||isEngine(p)))foot.append(button('Reparar',()=>stockAction(p,'repair'),p.condition<=20?'pmAlert':''));
  if(!p.installed&&p.condition)foot.append(button('Anunciar',()=>announce(entry)));
  node.append(foot);
  return node;
 }
 function stockItems(){
  const cars=data.ownedVehicles.filter(id=>vehicles[id]).map(vehicle=>({kind:'car',item:vehicle,vehicle,parts:data.parts.filter(p=>p.vehicle===vehicle&&p.installed),
   color:data[vehicles[vehicle].colorKey],calipers:data.caliperColors?.[vehicle],
   suspension:(vehicle==='gol'?data:data[vehicleSetupKeys[vehicle]])?.suspension}));
  const stock=data.parts.filter(p=>!p.listing&&itemName(p)).map(p=>({kind:'part',item:p.id,vehicle:p.vehicle,parts:[p],part:p})).reverse();
  return [...stock,...cars];
 }

 // Filters and screens.
 function select(name,all,items,key){
  const field=el('select');
  field.setAttribute('aria-label',name);field.append(new Option(all,''));
  for(const [v,t] of items)field.append(new Option(t,v));
  if(![...field.options].some(o=>o.value===filters[key]))filters[key]='';
  field.value=filters[key];field.classList.toggle('pmOn',!!filters[key]);
  field.onchange=()=>{filters[key]=field.value;body.scrollTop=0;draw()};
  return field;
 }
 function empty(title,copy,action,cta){
  const wrap=el('div','pmEmpty');
  wrap.append(el('h3','',title),el('p','',copy));
  if(action)wrap.append(button(cta,action,'pmLime'));
  body.append(wrap);
 }
 function grid(rows,make,cls='pmGrid'){
  const box=el('div',cls),more=button('Mostrar mais',page,'pmMore');
  let offset=0;
  function page(){
   const end=Math.min(rows.length,offset+12);
   while(offset<end)box.append(make(rows[offset++]));
   if(offset===rows.length)more.remove();
  }
  body.append(box,more);page();
 }
 const section=text=>body.append(el('h3','pmSection',text));
 const groupOf=o=>o.kind==='car'?'Carro':itemName(o.parts[0]).group;
 const carsIn=rows=>Object.keys(vehicles).filter(id=>rows.some(o=>o.kind==='car'?o.vehicle===id:belongs(o.parts[0],id)));
 const ofCar=(o,id)=>!id||(o.kind==='car'?o.vehicle===id:belongs(o.parts[0],id));
 function drawStock(){
  const all=stockItems();
  if(!all.length)return empty('Inventário vazio','Compre um carro na concessionária para começar sua garagem.',()=>{panel.close();show('dealer')},'Ir à concessionária');
  const bar=el('div','pmFilters');
  bar.append(select('Carro','Todos os carros',carsIn(all).map(id=>[id,carName(id)]),'car'),
   select('Tipo','Todos os tipos',[...new Set(all.map(groupOf))].map(g=>[g,g==='Carro'?'Carros':g]),'type'),
   select('Situação','Instaladas e livres',[['on','Instaladas'],['off','Livres']],'state'),
   select('Condição','Qualquer condição',[['high','Acima de 80%'],['mid','De 40% a 80%'],['low','Abaixo de 40%']],'life'),
   select('Ordenar','Mais recentes',[['car','Por carro'],['best','Melhor condição'],['worst','Pior condição']],'order'));
  body.append(bar);
  const {car,type,state,life,order}=filters;
  const rows=all.filter(o=>ofCar(o,car)&&(!type||groupOf(o)===type)&&(!state||(o.part&&o.part.installed===(state==='on')))
   &&(!life||(o.part&&(life==='high'?o.part.condition>80:life==='low'?o.part.condition<40:o.part.condition>=40&&o.part.condition<=80))));
  const condition=o=>o.part?o.part.condition:101;
  if(order==='car')rows.sort((a,b)=>String((a.part&&carOf(a.part))||a.vehicle).localeCompare(String((b.part&&carOf(b.part))||b.vehicle)));
  else if(order)rows.sort((a,b)=>order==='best'?(a.part?0:1)-(b.part?0:1)||condition(b)-condition(a):condition(a)-condition(b));
  if(!rows.length)return empty('Nada com esses filtros',car?'Você não tem itens do '+carName(car)+' nessa seleção.':'Tente outra seleção.',()=>{filters=noFilters();draw()},'Limpar filtros');
  const pieces=rows.filter(o=>o.part).length,loose=rows.filter(o=>o.part&&!o.part.installed).length;
  body.append(el('p','pmHint',pieces+(pieces===1?' peça':' peças')+' · '+loose+(loose===1?' livre':' livres')+' · '+(rows.length-pieces)+(rows.length-pieces===1?' carro':' carros')));
  grid(rows,stockCard);
  if(!all.some(o=>o.part))body.append(el('p','pmHint','Você ainda não tem peças. Compre na loja ou dispute um leilão.'));
 }
 function drawOffers(){
  const all=board.offers.filter(o=>!o.mine&&o.kind===view);
  if(!all.length)return empty(view==='part'?'Nenhuma peça em leilão':'Nenhum carro em leilão','Anuncie peças livres ou carros da sua garagem para outros pilotos.',()=>switchView('stock'),'Abrir inventário');
  const bar=el('div','pmFilters');
  bar.append(select('Carro','Todos os carros',carsIn(all).map(id=>[id,carName(id)]),'car'));
  if(view==='part')bar.append(select('Tipo','Todos os tipos',[...new Set(all.map(groupOf))].map(g=>[g,g]),'type'));
  const orders=[['asc','Menor lance'],['desc','Maior lance']];
  if(view==='part')orders.push(['life','Melhor condição']);
  const available=button('Posso disputar',()=>{filters.eligible=!filters.eligible;draw()});
  available.setAttribute('aria-pressed',String(filters.eligible));
  bar.append(select('Ordenar leilões','Terminam antes',orders,'order'),available);
  body.append(bar);
  const {car,type,order,eligible}=filters,value=o=>o.bid??o.minimum;
  const rows=all.filter(o=>ofCar(o,car)&&(!type||groupOf(o)===type)&&(!eligible||!reason(o))).sort((a,b)=>a.ends-b.ends);
  if(order==='life')rows.sort((a,b)=>b.parts[0].condition-a.parts[0].condition);
  else if(order)rows.sort((a,b)=>order==='asc'?value(a)-value(b):value(b)-value(a));
  if(!rows.length)return empty('Nenhum resultado','Tente outra seleção.',()=>{filters=noFilters();draw()},'Limpar filtros');
  grid(rows,offerCard);
 }
 function drawMine(){
  const bids=view==='bids';
  const open=board.offers.filter(o=>bids?o.myBid:o.mine),past=board.results.filter(o=>['won','lost'].includes(o.outcome)===bids);
  if(!open.length&&!past.length)return bids?
   empty('Você ainda não deu lances','Escolha uma peça ou um carro e dê o lance mínimo ou qualquer valor acima dele.',()=>switchView('part'),'Ver peças'):
   empty('Você ainda não anunciou','Escolha uma peça livre ou um carro do inventário e defina o lance mínimo.',()=>switchView('stock'),'Abrir inventário');
  if(bids&&board.held)body.append(el('p','pmHint',formatCash(board.held)+' retidos nos leilões que você está ganhando. Se um lance for superado, o valor volta inteiro.'));
  if(!bids&&open.length)body.append(el('p','pmHint','No fim do tempo o maior lance vence. Você também pode aceitar o maior lance a qualquer momento.'));
  if(open.length)grid(open,offerCard);
  if(past.length){section('Resultados dos últimos 7 dias');grid(past,resultRow,'pmResults')}
 }
 function draw(){
  if(!panel.open)return;
  balance.textContent=displayCash();
  held.textContent=board.held?formatCash(board.held)+' retidos':'';
  for(const b of nav.children){
   b.setAttribute('aria-pressed',String(b.dataset.tab===view));
   const count=b.dataset.tab==='bids'?board.offers.filter(o=>o.myBid).length:b.dataset.tab==='sales'?board.offers.filter(o=>o.mine).length:0;
   b.querySelector('.pmCount')?.remove();
   if(count)b.append(el('i','pmCount',String(count)));
  }
  const top=body.scrollTop;
  body.replaceChildren();
  // The inventory is local data and never waits for the auctions.
  if(view==='stock')drawStock();
  else if(!loaded&&!failed)return;
  else if(failed)empty('Mercado indisponível','Confira sua conexão e tente novamente.',()=>load(),'Tentar novamente');
  else if(view==='bids'||view==='sales')drawMine();
  else drawOffers();
  body.scrollTop=top;
 }
 setInterval(tick,1000);
 return function(tab='part'){
  if(panel.open||pending)return;
  for(const d of document.querySelectorAll('.bayDialog[open]'))d.close();
  configureMarket();
  if(watched!==data){board=emptyBoard();watched=data}
  loaded=false;view=['part','car','bids','sales','stock'].includes(tab)?tab:'part';filters=noFilters();
  panel.showModal();load();
 };
})();
