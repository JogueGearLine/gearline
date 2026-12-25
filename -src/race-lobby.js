const GearLineRaceLobby=(()=>{
 const form=document.getElementById('inviteForm');
 const pilot=document.getElementById('invitePilot');
 const stake=document.getElementById('streetStake');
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
 let automaticId=null;

 async function enter(current,row){
  const color=current.prepare();
  const connection=await GearLineOnlineRace.join(current.api,row.id,color,version=>{
   current.checkedAtJoin=true;
   showVersion(current,version);
  });
  if(session===current)current.launch(connection,row.distance,row.track==='street'||row.street_course===true);
  else connection.close(true);
 }

 async function advance(current,rows){
  const row=rows.find(item=>item.id===automaticId&&item.status==='accepted');
  if(current.pending||document.hidden)return;
  if(!row){
   if(current.connecting){
    current.connecting=false;
    automaticId=null;
    status.textContent=current.notice='Convite encerrado.';
   }
   return;
  }
  current.connecting=true;
  current.pending=true;
  current.notice='Preparando a largada…';
  status.textContent=current.notice;
  try{
   if(!(row.outgoing?row.sender_ready:row.recipient_ready)){
    await current.api.actOnRaceInvite(row.id,'ready');
   }
   if(session!==current||automaticId!==row.id)return;
   if(row.outgoing?row.recipient_ready:row.sender_ready){
    automaticId=null;
    await enter(current,row);
   }else{
    current.notice='Aguardando conexão do rival…';
    status.textContent=current.notice;
   }
  }catch(error){
   if(session===current){
    automaticId=null;
    current.connecting=false;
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
   GL_INVALID_STAKE:'Informe um valor inteiro maior que zero.',
   GL_WAGER_INSUFFICIENT:'O saldo de um dos pilotos não cobre a aposta.',
   GL_WAGER_TEST_ACCOUNT:'Perfis de teste com saldo ilimitado não podem apostar.',
   GL_WAGER_STARTED:'A corrida já começou. A reserva está com o servidor.',
   GL_WAGER_UNAVAILABLE:'O servidor ainda não pode iniciar apostas de rua.',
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
   const wagered=row.track==='street';
   const street=wagered||row.street_course===true;
   const wager=wagered?formatCash(BigInt(row.stake_text??row.stake)):'';
   title.textContent=other+' · '+(street?'Rua':'Dragway')+' · '+row.distance+' m';
   description.append(title,detail);
   const addAction=(label,action)=>actions.append(button(label,event=>{
    const control=event.currentTarget;
    control.disabled=true;
    run(current,async()=>{
     await current.api.actOnRaceInvite(row.id,action);
     if(session!==current)return;
     if(action==='accept')automaticId=row.id;
     if(action==='cancel'&&automaticId===row.id){automaticId=null;current.connecting=false;}
    }).finally(()=>{control.disabled=false});
   }));
   if(row.status==='pending'){
    detail.textContent=wagered?'Aposta por piloto: '+wager:row.outgoing?'Convite enviado':'Convite recebido';
    if(row.outgoing)addAction('Cancelar','cancel');
    else{
     addAction(wagered?'Aceitar e reservar '+wager:'Aceitar','accept');
     addAction('Recusar','decline');
    }
   }else{
    const ready=row.outgoing?row.sender_ready:row.recipient_ready;
    const otherReady=row.outgoing?row.recipient_ready:row.sender_ready;
    detail.textContent=ready&&otherReady?'Ambos prontos'
     :'Você: '+(ready?'pronto':'aguardando')+' · Rival: '+(otherReady?'pronto':'aguardando');
    if(wagered)detail.textContent+=' · '+wager+' reservado por piloto';
    if(row.id!==automaticId&&ready&&otherReady)actions.append(button('Entrar na corrida',event=>{
     const control=event.currentTarget;
     control.disabled=true;
     run(current,()=>enter(current,row),'',true).finally(()=>{control.disabled=false});
    }));
    if(row.escrow_state!=='racing'){
     if(row.id!==automaticId)addAction(ready?'Voltar a aguardar':'Estou pronto',ready?'unready':'ready');
     addAction('Sair da sala','cancel');
    }
   }
   item.append(description,actions);
   list.append(item);
  }
 }

 async function refresh(current){
  if(session!==current||current.loading)return;
  current.loading=true;
  try{
   const rows=await current.api.raceInvites();
   if(session!==current)return;
   const changed=current.signature!==JSON.stringify(rows);
   render(rows,current);
   if(changed&&(current.wagers||rows.some(row=>row.track==='street')||current.hadWager))await current.syncWallet(true).catch(()=>{});
   current.hadWager=rows.some(row=>row.track==='street');
   if(session!==current)return;
   send.disabled=false;
   if(!current.notice)status.textContent=rows.length?'':'Nenhum convite ativo.';
   await advance(current,rows);
  }catch(error){
   if(session!==current)return;
   send.disabled=true;
   status.textContent=errorMessage(error);
  }finally{
   current.loading=false;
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
  }
 }

 form.addEventListener('submit',event=>{
  event.preventDefault();
  const current=session;
  const name=pilot.value.trim();
  if(!current||name.length<2)return;
  const amount=current.wagers?stake.value.trim():'';
  if(amount&&(!/^\d+$/.test(amount)||BigInt(amount)<=0n)){
   status.textContent='Informe um valor inteiro maior que zero.';
   return;
  }
  run(current,async()=>{
   const sent=await current.api.sendRaceInvite(name,current.distance,{street:current.street,stake:amount||undefined});
   if(session===current){automaticId=sent;pilot.value='';stake.value='';}
  },'Convite enviado.');
 });

 function close(){
  if(session){
   clearTimeout(session.timer);
   pilot.value='';stake.value='';
  }
  session=null;
 }

 return {
  arm(id){automaticId=id;},
  target(){return automaticId;},
  open(api,track,launch,prepare,syncWallet){
   const {distance,street}=track;
   const wagers=street&&window.GEARLINE_STREET_WAGERS_AVAILABLE!==false;
   close();
   list.replaceChildren();
   send.disabled=true;
   document.getElementById('inviteDistance').textContent=distance+' m';
   document.getElementById('raceLobbyTitle').textContent=street?'Convites da Rua':'Convites da Dragway';
   document.getElementById('streetStakeField').classList.toggle('hidden',!wagers);
   stake.disabled=!wagers;
   status.textContent='Carregando convites…';
   const current={api,distance,street,wagers,launch,prepare,syncWallet,signature:null,notice:''};
   session=current;
   versionNote.classList.add('hidden');
   GearLineOnlineRace.checkPhysics().catch(()=>({status:'offline'})).then(version=>{
    if(!current.checkedAtJoin)showVersion(current,version);
   });
   const schedule=()=>{
   if(session!==current)return;
   current.timer=setTimeout(async()=>{
    if(!document.hidden&&!current.pending)await refresh(current);
    schedule();
   },current.connecting?750:automaticId?1300:3000);
  };
  schedule();
   void refresh(current);
  },
  close
 };
})();
