const GearLineRaceLobby=(()=>{
 const form=document.getElementById('inviteForm');
 const pilot=document.getElementById('invitePilot');
 const stake=document.getElementById('wagerStake');
 const send=document.getElementById('inviteSend');
 const status=document.getElementById('inviteStatus');
 const list=document.getElementById('inviteList');
 const versionNote=document.createElement('p');
 versionNote.className='muted hidden';
 versionNote.setAttribute('role','status');
 status.after(versionNote);
 function showVersion(current,version){
  if(session!==current)return;
  const message={
   different:'A física do jogo e a do servidor são diferentes. Atualize a página antes de correr.',
   unknown:'Versão da física online não confirmada. O desempenho pode variar.',
   offline:'Não foi possível conferir a física online. Tentaremos de novo na entrada.'
  }[version.status]||'';
  versionNote.textContent=message;
  versionNote.classList.toggle('hidden',!message);
 }
 let session=null;
 /* The pilots to choose from: friends first, or whoever matches the typed name.
    Picking one only fills the name, the invite itself is unchanged. */
 const people=document.getElementById('invitePilots');
 const maps=document.getElementById('inviteMaps'),distances=document.getElementById('inviteDistances');
 function choose(row){
  const rival=document.getElementById('inviteRival'),name=row?.name??pilot.value.trim();
  rival.classList.toggle('chosen',!!row);
  document.getElementById('inviteRivalName').textContent=name||'Quem você desafia?';
  document.getElementById('inviteRivalNote').textContent=row?'Nível '+row.level+(row.crew?' · '+row.crew:''):name?'Convidar por este nome':'Escolha na lista ou digite um nome';
  if(row&&typeof GearLineFace!=='undefined')GearLineFace.paint(document.getElementById('inviteRivalFace'),GearLineFace.of(row.id));
  for(const open of people.querySelectorAll?.('.hubPilot')??[])open.setAttribute('aria-pressed',String(!!row&&open.dataset.pilot===row.id));
 }
 function showPeople(current,rows,searching){
  people.replaceChildren();
  current.people=rows;
  for(const row of rows){
   const item=document.createElement('li'),open=document.createElement('button'),face=document.createElement('i');
   const info=document.createElement('span'),name=document.createElement('b'),detail=document.createElement('small'),badge=document.createElement('small');
   open.type='button';open.className='hubPilot';open.dataset.pilot=row.id;open.setAttribute('aria-pressed','false');
   face.className='hubFace';GearLineFace.paint(face,GearLineFace.of(row.id));
   name.textContent=row.name+(row.tag?' ['+row.tag+']':'');
   detail.textContent='Nível '+row.level+(row.relationship==='friend'?' · Amigo':'');
   badge.className='pilot-presence';badge.hidden=true;badge.dataset.invitePresence=row.id;
   info.append(name,detail);open.append(face,info,badge);
   open.addEventListener('click',()=>{if(session===current){pilot.value=row.name;choose(row)}});
   item.append(open);people.append(item);
  }
  if(!rows.length){
   const empty=document.createElement('li');empty.className='inviteNone';
   empty.textContent=searching?'Ninguém com esse nome.':'Seus amigos aparecem aqui. Digite um nome para achar qualquer piloto.';
   people.append(empty);
  }
  choose(rows.find(row=>row.name.toLowerCase()===pilot.value.trim().toLowerCase())??null);
 }
 async function presence(current){
  if(session!==current||document.hidden||!current.people?.length||typeof current.api.pilotPresence!=='function')return;
  const rows=current.people;
  try{
   const online=new Set(await current.api.pilotPresence(rows.map(row=>row.id)));
   if(session!==current||current.people!==rows)return;
   for(const badge of people.querySelectorAll('[data-invite-presence]')){
    const on=online.has(badge.dataset.invitePresence);
    badge.hidden=false;badge.textContent=on?'Online':'Offline';badge.classList.toggle('is-online',on);
    // Whoever can answer now goes to the top.
    if(on)badge.closest('li').style.order='-1';
   }
  }catch{}
 }
 async function findPeople(current){
  if(typeof current.api.pilots!=='function')return;
  const text=pilot.value.trim(),request=current.search=(current.search??0)+1;
  const stale=()=>session!==current||current.search!==request;
  try{
   const rows=(await current.api.pilots(text,text?'all':'friends')).filter(row=>row.relationship!=='self');
   await GearLineFace.load(rows.map(row=>row.id));
   if(stale())return;
   showPeople(current,rows,!!text);
   void presence(current);
  }catch{if(!stale()&&!current.people)showPeople(current,[],false)}
 }
 pilot.addEventListener('input',()=>{
  const current=session;
  if(!current)return;
  choose(null);clearTimeout(current.typing);
  current.typing=setTimeout(()=>{if(session===current)void findPeople(current)},350);
 });
 function syncRace(current){
  for(const [group,value] of [[maps,current.street?'street':'dragway'],[distances,current.distance===600?'dusk':'night']])
   for(const option of group.children??[])option.setAttribute('aria-pressed',String(option.dataset.value===value));
  document.getElementById('inviteDistance').textContent=current.distance+' m';
 }
 // Same choice as the race screen, so going back shows what was picked here.
 for(const [group,field] of [[maps,'raceMapChoice'],[distances,'raceTrack']])group.addEventListener('click',event=>{
  const option=event.target.closest('button'),current=session;
  if(!option||!current||current.pending||current.connecting)return;
  const input=document.querySelector('input[name="'+field+'"][value="'+option.dataset.value+'"]');
  input.checked=true;input.dispatchEvent(new Event('change',{bubbles:true}));
  if(group===maps)current.street=option.dataset.value==='street';
  else current.distance=option.dataset.value==='dusk'?600:402;
  syncRace(current);
 });
 let automaticId=null;
 let opening=null;
 // Only invitations sent or accepted on this device may start a race here.
 // Sending a second invite must not disarm the first one.
 const armed=new Set();
 function arm(id,invite=null){
  opening=invite;
  if(!id)armed.clear();
  else armed.add(id);
  automaticId=id;
 }
 function disarm(id){
  if(opening?.id===id)opening=null;
  armed.delete(id);
  if(id===automaticId)automaticId=armed.values().next().value??null;
 }
 function accepted(rows){
  const valid=row=>row.status==='accepted'&&armed.has(row.id);
  return rows.find(row=>row.id===automaticId&&valid(row))||rows.find(valid);
 }
 function observe(rows,requested){
  // A response may predate a send issued while the request was in flight.
  for(const id of requested)if(!rows.some(r=>r.id===id))disarm(id);
  return accepted(rows);
 }
 function transition(current,row){
  current.connecting=row?.id??null;
  document.getElementById('raceLobby').classList.toggle('joining-race',!!row);
  send.disabled=!!row;
  if(row){
   status.textContent=current.notice='Indo para a pista…';
   document.getElementById('raceLobbyTitle').textContent=(row.street_course?'Rua':'Dragway')+' · '+row.distance+' m';
  }else document.getElementById('raceLobbyTitle').textContent='Desafiar piloto';
 }

 async function enter(current,row){
  const color=current.prepare();
  const connection=await GearLineOnlineRace.join(current.api,row.id,color,version=>{
   current.checkedAtJoin=true;
   showVersion(current,version);
  });
  if(session===current){
   arm(null);
   current.launch(connection,row.distance,row.street_course===true);
  }
  else connection.close(true);
 }

 // The rival answered with a car. Show both before this key goes in too.
 async function handshake(current,row){
  current.asking=row.id;
  if(current.connecting)transition(current,null);
  status.textContent=current.notice=row.recipient_name+' colocou a chave. Confira e confirme a sua.';
  let agreed=false;
  try{agreed=await GearLineWager.confirm(row,current.api)}
  catch(error){status.textContent=current.notice=errorMessage(error)}
  if(!agreed){
   disarm(row.id);
   // No key from this side means no race: let the rival go.
   await current.api.actOnRaceInvite(row.id,'cancel').catch(()=>{});
   if(current.notice.includes('colocou a chave'))status.textContent=current.notice='Aposta recusada. Convite encerrado.';
  }else status.textContent=current.notice='Chave na mesa. Preparando a largada…';
  await refresh(current);
  current.asking=null;
 }

 async function advance(current,rows){
  if(current.asking&&!rows.some(row=>row.id===current.asking))GearLineWager.dismiss();
  if(current.pending||document.hidden)return;
  const row=accepted(rows);
  if(row&&GearLineWager.waiting(row)){
   if(!current.asking)void handshake(current,row);
   return;
  }
  if(!row){
   if(current.connecting){
    disarm(current.connecting);
    transition(current,null);
    status.textContent=current.notice='Convite encerrado.';
   }
   return;
  }
  automaticId=row.id;
  transition(current,row);
  current.pending=true;
  current.notice='Preparando a largada…';
  status.textContent=current.notice;
  try{
   if(!(row.outgoing?row.sender_ready:row.recipient_ready)){
    await current.api.actOnRaceInvite(row.id,'ready');
   }
   if(session!==current||automaticId!==row.id)return;
   if(row.outgoing?row.recipient_ready:row.sender_ready){
    await enter(current,row);
   }else{
    current.notice=row.wager==='key'&&!row.sender_confirmed?'Esperando '+row.sender_name+' confirmar a chave…':'Aguardando conexão do rival…';
    status.textContent=current.notice;
   }
  }catch(error){
   if(session===current){
    disarm(row.id);
    transition(current,null);
    current.signature=null;
    render(rows,current);
    status.textContent=current.notice=errorMessage(error,true);
   }
  }finally{current.pending=false;}
 }

 function errorMessage(error,joining=false){
  if(error?.code==='PGRST301'||error?.status===401)return 'Sua sessão expirou. Entre novamente na conta.';
  if(error?.message?.startsWith('O progresso foi alterado em outro aparelho'))return 'O progresso mudou em outro aparelho. Entre novamente para carregar a garagem atual.';
  if(['PGRST205','PGRST202','42P01'].includes(error?.code)){
   return 'Os convites ainda precisam ser ativados no servidor.';
  }
  return ({
   GL_DUEL_ADDRESS:'A corrida online precisa ser aberta pelo servidor de teste.',
   GL_DUEL_CONNECTION:'Não foi possível se conectar ao servidor da corrida. Tente entrar novamente em instantes.',
   GL_DUEL_SESSION:'O servidor da corrida não conseguiu validar sua sessão. Entre de novo na sua conta.',
   GL_DUEL_BUSY:'Muitas tentativas de conexão. Aguarde um momento e tente de novo.',
   GL_DUEL_TICKET:'Entrada recusada. Confirme o carro na garagem e crie outro convite.',
   GL_DUEL_FULL:'A sala já está ocupada. Crie outro convite.',
   GL_STALE_PROFILE:'A garagem mudou. Entre novamente na conta antes de correr.',
   GL_STREET_INVITES_UNAVAILABLE:'Os convites da Rua ainda precisam ser ativados no servidor.',
   GL_SIGN_IN:'Entre na sua conta para usar convites.',
   GL_INVALID_INVITE:'Confira o nome do piloto e a distância.',
   GL_PILOT_NOT_FOUND:'Piloto não encontrado. Confira o nome usado no GearLine.',
   GL_AMBIGUOUS_PILOT:'Há mais de um piloto com esse nome.',
   GL_SELF_INVITE:'Escolha outro piloto.',
   GL_ALREADY_INVITED:'Já existe um convite ativo entre vocês.',
   GL_INVALID_STAKE:'Digite quanto vale a aposta, em reais inteiros.',
   GL_WAGER_INSUFFICIENT:'O saldo de um dos pilotos não cobre a aposta.',
   GL_WAGER_TEST_ACCOUNT:'Esta conta ainda não pode apostar.',
   GL_WAGER_CONFIRM:'Confira a aposta antes de aceitar.',
   GL_WAGER_CHANGED:'A aposta ou um dos carros mudou. Faça um novo convite.',
   GL_WAGER_CAR:'Selecione na garagem o carro que vai para a aposta.',
   GL_WAGER_LAST_CAR:'Para apostar a chave, cada piloto precisa ter outro carro na garagem.',
   GL_WAGER_BUSY:'Um dos carros já está valendo a chave em outra corrida.',
   GL_WAGER_STARTED:'A corrida já começou. A aposta está com o servidor.',
   GL_WAGER_UNAVAILABLE:'O servidor não conseguiu reservar a aposta. Tente entrar de novo.',
   GL_INVITE_LIMIT:'Aguarde um minuto antes de enviar mais convites.',
   GL_INVITE_UNAVAILABLE:'Este convite expirou ou mudou de status.',
   GL_PROFILE_REQUIRED:'Abra seu perfil antes de convidar.',
   GL_VEHICLE_ONLINE_PENDING:'Astra e Chevette ainda estão em teste local. Selecione Gol ou Peugeot para duelos online.'
  })[error?.message]||(joining?'Não foi possível entrar na corrida. Volte à garagem e tente um novo convite.':'Não foi possível acessar os convites. Tente novamente.');
 }

 function button(text,action){
  const el=document.createElement('button');
  el.type='button';
  el.className='btn secondary';
  el.textContent=text;
  el.addEventListener('click',action);
  return el;
 }

 function render(rows,current){
  const signature=JSON.stringify(rows);
  if(signature===current.signature)return;
  current.signature=signature;
  list.replaceChildren();
  for(const row of rows){
   const item=document.createElement('li');
   const description=document.createElement('div');
   const title=document.createElement('strong');
   const detail=document.createElement('small');
   const actions=document.createElement('div');
   actions.className='row';
   const other=row.outgoing?row.recipient_name:row.sender_name;
   const wagered=GearLineWager.on(row);
   const street=row.street_course===true;
   title.textContent=other+' · '+(street?'Rua':'Dragway')+' · '+row.distance+' m';
   description.append(title,detail);
   const addAction=(label,action)=>actions.append(button(label,event=>{
    const control=event.currentTarget;
    control.disabled=true;
    run(current,async()=>{
     if(action==='accept')current.prepare();
     if(action==='accept'&&wagered){if(!await GearLineWager.confirm(row,current.api))return}
     else await current.api.actOnRaceInvite(row.id,action);
     if(session!==current)return;
     if(action==='accept'){arm(row.id);transition(current,row);}
     if(action==='cancel'){
      disarm(row.id);
      if(current.connecting===row.id)transition(current,null);
     }
    }).finally(()=>{control.disabled=false});
   }));
   if(row.status==='pending'){
    detail.textContent=wagered?GearLineWager.terms(row):row.outgoing?'Convite enviado':'Convite recebido';
    if(row.outgoing)addAction('Cancelar','cancel');
    else{
     addAction(wagered?GearLineWager.action(row):'Aceitar','accept');
     addAction('Recusar','decline');
    }
   }else{
    const ready=row.outgoing?row.sender_ready:row.recipient_ready;
    const otherReady=row.outgoing?row.recipient_ready:row.sender_ready;
    detail.textContent=ready&&otherReady?'Ambos prontos'
     :'Você: '+(ready?'pronto':'aguardando')+' · Rival: '+(otherReady?'pronto':'aguardando');
    if(wagered)detail.textContent=GearLineWager.terms(row)+' · '+detail.textContent;
    if(!armed.has(row.id)&&ready&&otherReady)actions.append(button('Entrar na corrida',event=>{
     const control=event.currentTarget;
     control.disabled=true;
     run(current,()=>enter(current,row),'',true).finally(()=>{control.disabled=false});
    }));
    if(row.escrow_state!=='racing'){
     if(GearLineWager.waiting(row))actions.append(button('Ver aposta na chave',()=>{arm(row.id);void refresh(current)}));
     else if(!armed.has(row.id))addAction(ready?'Voltar a aguardar':'Estou pronto',ready?'unready':'ready');
     addAction('Sair da sala','cancel');
    }
   }
   item.append(description,actions);
   list.append(item);
  }
 }

 async function refresh(current){
  if(session!==current)return;
  if(current.loading){current.refreshAgain=true;return;}
  current.loading=true;
  try{
   const requested=[...armed];
   const rows=await current.api.raceInvites();
   if(session!==current)return;
   const next=!current.pending&&observe(rows,requested);
   if(next&&!document.hidden)transition(current,next);
   const changed=current.signature!==JSON.stringify(rows);
   render(rows,current);
   if(changed&&(rows.some(GearLineWager.on)||current.hadWager))await current.syncWallet(true).catch(()=>{});
   current.hadWager=rows.some(GearLineWager.on);
   if(current.canBet!==current.api.wagers)GearLineWager.select('none',current.canBet=current.api.wagers);
   if(session!==current)return;
   send.disabled=!!current.connecting;
   if(!current.notice)status.textContent='';
   await advance(current,rows);
  }catch(error){
   if(session!==current)return;
   send.disabled=true;
   status.textContent=errorMessage(error);
  }finally{
   current.loading=false;
   if(current.refreshAgain){current.refreshAgain=false;void refresh(current);}
  }
 }

 async function run(current,operation,success='',joining=false){
  if(session!==current||current.pending)return;
  current.pending=true;
  current.notice=success;
  try{
   await operation();
   if(session===current)status.textContent=success;
  }catch(error){
   if(session===current){
    current.notice=errorMessage(error,joining);
    status.textContent=current.notice;
    if(error?.message==='GL_DUEL_ADDRESS'){
     const link=document.createElement('a');
     link.href=GearLineOnlineRace.testUrl();
     link.textContent=' Abrir servidor da corrida.';
     link.style.color='var(--lime)';
     status.append(link);
    }
   }
  }finally{
   current.pending=false;
   await refresh(current);
   if(session===current&&automaticId)current.schedule();
  }
 }

 form.addEventListener('submit',event=>{
  event.preventDefault();
  const current=session;
  const name=pilot.value.trim();
  if(!current||current.connecting||name.length<2)return;
  let bet;
  try{bet=GearLineWager.offer()}
  catch(error){status.textContent=current.notice=errorMessage(error);return}
  run(current,async()=>{
   const sent=await current.api.sendRaceInvite(name,current.distance,{street:current.street,...bet});
   if(session===current){arm(sent);pilot.value='';stake.value='';choose(null);void findPeople(current);}
  },'Convite enviado.');
 });

 function close(){
  if(session){
   clearTimeout(session.timer);clearTimeout(session.typing);clearInterval(session.presenceTimer);
   if(session.connecting)disarm(session.connecting);
   transition(session,null);
   pilot.value='';stake.value='';
   GearLineWager.dismiss();
  }
  session=null;
 }

 return {
  arm,observe,explain:errorMessage,
  targets(){return [...armed];},
  joining(){return !!session?.connecting;},
  target(){return automaticId;},
  open(api,track,launch,prepare,syncWallet){
   const {distance,street}=track;
   close();
   list.replaceChildren();
   send.disabled=true;
   document.getElementById('raceLobbyTitle').textContent='Desafiar piloto';
   status.textContent='Carregando convites…';
   const current={api,distance,street,launch,prepare,syncWallet,signature:null,notice:''};
   session=current;
   GearLineWager.select('none',current.canBet=api.wagers);
   syncRace(current);people.replaceChildren();choose(null);
   void findPeople(current);
   current.presenceTimer=setInterval(()=>void presence(current),20000);
   if(opening){transition(current,opening);opening=null;}
   versionNote.classList.add('hidden');
   GearLineOnlineRace.checkPhysics().catch(()=>({status:'offline'})).then(version=>{
    if(!current.checkedAtJoin)showVersion(current,version);
   });
   current.schedule=()=>{
    if(session!==current)return;
    clearTimeout(current.timer);
    current.timer=setTimeout(async()=>{
     if(!document.hidden&&!current.pending)await refresh(current);
     current.schedule();
    },current.connecting?450:automaticId?750:3000);
   };
   current.schedule();
   void refresh(current);
  },
  close
 };
})();
