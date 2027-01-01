'use strict';
/* Owner panel. The button only shows up for the owner, but that is comfort and
   not security: the database checks who is asking on every single call. Names
   typed by players are always written as text. */
const GearLineAdmin=(()=>{
 const byId=id=>document.getElementById(id);
 const messages={
  GL_NOT_ADMIN:'Esta conta não tem acesso ao painel.',GL_ADMIN_MISSING:'Essa conta não existe mais.',
  GL_ADMIN_AMOUNT:'Esse valor é alto demais ou inválido.',GL_ADMIN_NICK:'O nick digitado não confere.',
  GL_ADMIN_SELF:'Uma conta de administrador não pode ser apagada por aqui.',
  GL_ADMIN_UNLIMITED:'Essa conta tem dinheiro ilimitado.',GL_ADMIN_INVALID:'Pedido inválido. Abra o painel de novo.',
  GL_ADMIN_WAGER:'Esse piloto está com uma aposta aberta. Espere a corrida terminar e tente de novo.'
 };
 const fields=[['cash','Dinheiro','R$'],['usd','Dólar','US$'],['xp','XP','XP'],['level','Nível','níveis']];
 const number=value=>Number(value||0).toLocaleString('pt-BR');
 const money=value=>'R$ '+number(value);
 let pending=null;
 let dialog,list,detail,status,search,chosen=null,pilots=[],turn=0,busy=false;

 function node(tag,className,text){
  const item=document.createElement(tag);
  if(className)item.className=className;
  if(text!==undefined)item.textContent=text;
  return item;
 }
 function button(text,className,action){
  const item=node('button',className,text);item.type='button';item.onclick=action;return item;
 }
 function say(text,bad=false){status.textContent=text;status.classList.toggle('bad',bad)}
 const explain=error=>messages[error?.message]??'Sem resposta do servidor. Confira a internet e tente de novo.';

 function build(){
  dialog=node('dialog');dialog.id='adminPanel';dialog.setAttribute('aria-labelledby','adminTitle');
  const head=node('div','admin-head'),title=node('h2','','Painel do dono');title.id='adminTitle';
  const close=button('×','admin-close',()=>dialog.close());close.setAttribute('aria-label','Fechar painel');
  head.append(title,button('Histórico','',history),close);
  const body=node('div','admin-body'),side=node('div','admin-side');
  search=node('input');search.type='search';search.placeholder='Buscar nick';search.maxLength=32;search.autocomplete='off';
  search.setAttribute('aria-label','Buscar nick');
  let timer;
  search.oninput=()=>{clearTimeout(timer);timer=setTimeout(refresh,250)};
  list=node('div','admin-list');detail=node('div','admin-detail');
  side.append(search,list);body.append(side,detail);
  status=node('p','admin-status');status.setAttribute('role','status');
  dialog.append(head,body,status);
  // The game listens to keys for driving.
  dialog.addEventListener('keydown',event=>{if(event.key!=='Escape')event.stopPropagation()});
  document.body.append(dialog);
 }

 async function refresh(){
  const mine=++turn;
  try{
   const reply=await accounts.adminPilots(search.value);
   if(mine!==turn)return;
   pilots=reply.pilots;
   if(chosen&&!pilots.some(p=>p.id===chosen))chosen=null;
   drawList(reply.total);drawDetail();
  }catch(error){if(mine===turn){pilots=[];chosen=null;drawList(0);drawDetail();say(explain(error),true)}}
 }
 function drawList(total){
  list.replaceChildren();
  for(const pilot of pilots){
   const row=button('','admin-row',()=>{chosen=pilot.id;say('');drawList(total);drawDetail()});
   row.setAttribute('aria-pressed',String(pilot.id===chosen));
   row.append(node('b','',pilot.nick),node('small','','Nível '+number(pilot.level)+' · '+money(pilot.cash)));
   list.append(row);
  }
  list.append(node('p','admin-empty',!pilots.length?(search.value?'Nenhum piloto com esse nick.':'Nenhum piloto cadastrado.')
   :pilots.length<total&&!search.value?'Mostrando '+pilots.length+' de '+total+'. Busque pelo nick.':total===1?'1 conta cadastrada':total+' contas cadastradas'));
 }
 function drawDetail(){
  detail.replaceChildren();
  const pilot=pilots.find(p=>p.id===chosen);
  if(!pilot){detail.append(node('p','admin-hint','Escolha um piloto na lista.'));return}
  const top=node('div','admin-pilot');
  top.append(node('h3','',pilot.nick),node('p','',(pilot.admin?'Administrador · ':'')+number(pilot.cars)+(pilot.cars===1?' carro · ':' carros · ')+number(pilot.races)+(pilot.races===1?' corrida':' corridas')));
  detail.append(top);
  for(const [field,label,unit] of fields)detail.append(line(pilot,field,label,unit));
  if(!pilot.admin)detail.append(danger(pilot));
 }
 function line(pilot,field,label,unit){
  const row=node('div','admin-line'),info=node('div'),input=node('input');
  const shown=field==='cash'?(pilot.unlimited?'Ilimitado':money(pilot.cash)):field==='usd'?'US$ '+number(pilot.usd):number(pilot[field]);
  info.append(node('small','',label),node('b','',shown));
  input.type='text';input.inputMode='numeric';input.autocomplete='off';input.maxLength=13;input.placeholder='Quantidade';
  input.setAttribute('aria-label',label+', quantidade em '+unit);
  input.oninput=()=>{const digits=input.value.replace(/\D/g,'').slice(0,10);input.value=digits?number(digits):''};
  const apply=sign=>{
   const amount=Number(input.value.replace(/\D/g,''));
   if(!amount){say('Digite a quantidade primeiro.',true);input.focus();return}
   void change(pilot,field,label,sign*amount);
  };
  const take=button('Tirar','admin-take',()=>apply(-1)),give=button('Dar','admin-give',()=>apply(1));
  take.setAttribute('aria-label','Tirar '+label);give.setAttribute('aria-label','Dar '+label);
  for(const item of [input,take,give])item.disabled=field==='cash'&&pilot.unlimited;
  input.onkeydown=event=>{if(event.key==='Enter')apply(1)};
  row.append(info,input,take,give);
  return row;
 }
 async function change(pilot,field,label,amount){
  await work(async()=>{
   const key=[pilot.id,field,amount].join();
   if(pending?.key!==key)pending={key,id:crypto.randomUUID()};
   let row;
   try{row=await accounts.adminAdjust(pending.id,pilot.id,field,amount)}
   // A refusal changed nothing. No answer may have gone through, so the same
   // order keeps its number until it is answered.
   catch(error){if(error?.code)pending=null;throw error}
   pending=null;
   pilots=pilots.map(p=>p.id===row.id?row:p);
   const mine=pilot.id===accounts.id;
   // The owner's own game picks up the new balance without signing in again.
   let synced=true;
   if(mine){await syncRaceWallet().catch(()=>{});synced=Number(data?.[field==='level'?'xp':field])===Number(row[field==='level'?'xp':field])}
   drawList(pilots.length);drawDetail();
   const now=field==='cash'?money(row.cash):field==='usd'?'US$ '+number(row.usd):label+' '+number(row[field]);
   say(pilot.nick+' agora está com '+now+'.'+(mine?(synced?'':' Recarregue o jogo antes de continuar.'):' Se estiver jogando, precisa entrar de novo para ver.'));
  });
 }
 function danger(pilot){
  const box=node('details','admin-danger'),input=node('input');
  box.append(node('summary','','Apagar conta'),node('p','','Apaga o login, os carros, as peças e os recordes. Não dá para desfazer, e o nick fica livre. Para confirmar, digite '+pilot.nick+'.'));
  input.type='text';input.autocomplete='off';input.spellcheck=false;input.maxLength=32;input.setAttribute('autocapitalize','none');
  input.setAttribute('aria-label','Digite o nick para confirmar');
  const erase=button('Apagar para sempre','admin-erase',()=>work(async()=>{
   await accounts.adminDelete(crypto.randomUUID(),pilot.id,input.value.trim());
   chosen=null;await refresh();
   say('A conta '+pilot.nick+' foi apagada.');
  }));
  erase.disabled=true;
  input.oninput=()=>{erase.disabled=input.value.trim().toLowerCase()!==String(pilot.nick).toLowerCase()};
  const row=node('div','admin-confirm');row.append(input,erase);box.append(row);
  return box;
 }
 async function work(task){
  if(busy)return;
  busy=true;dialog.classList.add('busy');say('Salvando…');
  try{await task()}
  catch(error){say(explain(error),true)}
  finally{busy=false;dialog.classList.remove('busy')}
 }
 async function history(){
  chosen=null;say('');
  for(const row of list.querySelectorAll('[aria-pressed=true]'))row.setAttribute('aria-pressed','false');
  detail.replaceChildren(node('p','admin-hint','Carregando…'));
  try{
   const rows=await accounts.adminHistory();
   const units={cash:'R$',usd:'US$',xp:'XP',level:'nível'};
   detail.replaceChildren(node('h3','','Últimas mudanças'));
   if(!rows.length)detail.append(node('p','admin-hint','Nada foi alterado ainda.'));
   for(const row of rows){
    // What really changed: taking more than the pilot had stops at zero.
    const moved=row.action==='level'?row.amount:row.after-row.before;
    const item=node('p','admin-past');
    item.append(node('b','',row.nick||'Piloto'),node('span','',row.action==='delete'?'Conta apagada':(moved<0?'−':'+')+number(Math.abs(moved))+' '+units[row.action]),
     node('small','',new Date(row.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})));
    detail.append(item);
   }
  }catch(error){detail.replaceChildren();say(explain(error),true)}
 }
 function open(){
  if(!dialog)build();
  byId('gameSettings')?.close();
  search.value='';chosen=null;pilots=[];say('');
  list.replaceChildren();drawDetail();
  dialog.showModal();
  void refresh();
 }
 // Called each time the account settings are drawn. The answer is kept per account.
 let known=null;
 async function offer(){
  const entry=byId('adminEntry');
  if(!entry)return;
  const id=typeof accounts==='undefined'?null:accounts?.id??null;
  entry.hidden=true;
  if(!id||typeof data==='undefined'||!data)return;
  try{
   if(known?.id!==id)known={id,admin:await accounts.isAdmin()===true};
   entry.hidden=!(known.admin&&accounts.id===id);
  }catch{}
 }
 return {open,offer};
})();
