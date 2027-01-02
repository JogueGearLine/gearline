const GearLinePilots=(()=>{
 const el=id=>document.getElementById(id);
 const node=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n};
 const button=(label,action,cls='btn secondary')=>{const b=node('button',label,cls);b.type='button';b.onclick=action;return b};
 const message=error=>({GL_SIGN_IN:'Entre na sua conta.',GL_PILOT_NOT_FOUND:'Piloto não encontrado.',GL_INVALID_PILOT:'Selecione outro piloto.',GL_FRIEND_UNAVAILABLE:'Este pedido já mudou. Atualize a lista.',GL_FRIEND_LIMIT:'Você tem muitos pedidos pendentes.',GL_ALREADY_INVITED:'Já existe um convite ativo entre vocês.',GL_INVITE_LIMIT:'Aguarde um minuto para convidar novamente.',GL_INVITE_UNAVAILABLE:'O convite expirou ou foi cancelado.',GL_PROFILE_REQUIRED:'Abra seu perfil antes de convidar.'})[error?.message]||(error?.message?.startsWith('GL_WAGER')&&GearLineRaceLobby.explain(error))||(['PGRST202','PGRST205','42P01'].includes(error?.code)?'Este sistema ainda precisa ser ativado no servidor.':'Não foi possível concluir. Confira a conexão.');
 const relation={self:'Seu perfil',friend:'Amigo',outgoing:'Pedido enviado',incoming:'Pedido recebido',none:''};
 const time=value=>Number.isFinite(Number(value))&&Number(value)>0?Number(value).toFixed(2)+'s':'—';
 let session=null,notifications=null,screen='auth';
 const presenceIntervalMs=25000;
 function presenceBadge(current,id){
  const badge=node('small','','pilot-presence');
  badge.dataset.pilotPresence=id;
  setPresenceBadge(badge,current.online);
  return badge;
 }
 function setPresenceBadge(badge,online){
  const status=online===null?'':online.has(badge.dataset.pilotPresence)?'Online':'Offline';
  if(badge.textContent!==status)badge.textContent=status;
  badge.hidden=!status;
  badge.classList.toggle('is-online',status==='Online');
 }
 async function syncPresence(current){
  if(notifications!==current||current.presencePending||document.hidden||!current.presenceTimer)return;
  const directory=session,ids=directory?.ids;
  current.presencePending=true;
  try{
   const online=new Set(await current.api.pilotPresence(ids??[]));
   if(directory&&notifications===current&&session===directory&&directory.ids===ids)directory.online=online;
  }catch{
   if(directory&&notifications===current&&session===directory&&directory.ids===ids)directory.online=null;
  }finally{
   current.presencePending=false;
   if(notifications!==current)return;
   if(session&&(session!==directory||session.ids!==ids)){void syncPresence(current);return}
   if(directory)document.querySelectorAll('[data-pilot-presence]').forEach(badge=>setPresenceBadge(badge,directory.online));
  }
 }
 function renderCard(current,pilot){
  current.selected=pilot?.id??null;
  for(const open of document.querySelectorAll('#pilotDirectory .hubPilot'))open.setAttribute('aria-pressed',String(open.dataset.pilot===current.selected));
  const content=el('pilotPublicContent');content.replaceChildren();
  if(!pilot){content.append(node('h2','Escolha um piloto'),node('p','Veja os resultados e adicione amigos.','muted'));return}
  const identity=node('div','','hubIdentity'),badge=node('i','','hubFace'),info=node('div');
  GearLineFace.paint(badge,GearLineFace.of(pilot.id));
  info.append(node('h2',pilot.name),node('p',GearLineLevel.text(pilot.level)+(relation[pilot.relationship]?' · '+relation[pilot.relationship]:''),'muted'),node('p',pilot.crew?`[${pilot.tag}] ${pilot.crew}`:'Sem Crew','hubCrew'),presenceBadge(current,pilot.id));
  identity.append(badge,info);content.append(identity);
  const stats=node('div','','stats public-stats');
  for(const [label,value] of [['Corridas',pilot.races],['Vitórias',pilot.wins],['Melhor 402 m',time(pilot.best)],['Melhor 600 m',time(pilot.best600)]]){
   const stat=node('div','','stat');stat.append(node('strong',String(value)),node('span',label));stats.append(stat);
  }
  content.append(stats);
  if(pilot.relationship==='self')return;
  const actions=node('div','','pilot-actions');
  const add=(label,action,success,cls)=>actions.append(button(label,()=>operate(current,()=>current.api.friendAction(pilot.id,action),success),cls));
  if(pilot.relationship==='none')add('Adicionar amigo','request','Pedido de amizade enviado.','btn');
  if(pilot.relationship==='outgoing')add('Cancelar pedido','cancel','Pedido cancelado.','btn ghost');
  if(pilot.relationship==='incoming'){add('Aceitar amizade','accept','Vocês agora são amigos!','btn');add('Recusar','decline','Pedido recusado.','btn ghost')}
  if(pilot.relationship==='friend')add('Remover amigo','remove','Amizade removida.','btn ghost');
  content.append(actions,node('div','Convidar para arrancada','eyebrow pilot-invite-heading'));
  const invites=node('div','','pilot-actions');
  for(const distance of [402,600])invites.append(button(distance+' m',()=>operate(current,async()=>{const sent=await current.api.invitePilot(pilot.id,distance);if(session===current)GearLineRaceLobby.arm(sent);document.querySelector(`input[name="raceTrack"][value="${distance===600?'dusk':'night'}"]`).checked=true},'Convite de '+distance+' m enviado.')));
  invites.append(button('Abrir convites',()=>show('raceLobby'),'btn ghost'));content.append(invites);
 }
 function renderList(current,rows){
  if(session!==current)return;
  const list=el('pilotDirectory');list.replaceChildren();
  current.ids=rows.map(p=>p.id);
  current.online=null;
  for(const p of rows){
   const item=node('li'),open=node('button','','hubPilot'),face=node('i','','hubFace'),info=node('span');
   open.type='button';open.dataset.pilot=p.id;
   GearLineFace.paint(face,GearLineFace.of(p.id));
   info.append(node('b',p.name+(p.tag?' ['+p.tag+']':'')),node('small',`Nível ${p.level}${relation[p.relationship]?' · '+relation[p.relationship]:''}`));
   open.append(face,info,presenceBadge(current,p.id));
   open.onclick=()=>{if(session!==current)return;renderCard(current,p);if(innerWidth<innerHeight)el('pilotPublicCard').scrollIntoView({behavior:GearLineSettings.reduceMotion?'auto':'smooth',block:'start'})};
   item.append(open);list.append(item);
  }
  if(!rows.length){
   const searching=el('pilotSearch').value.trim(),item=node('li','','hubEmpty');
   item.append(node('b',searching?'Nenhum piloto com esse nome':current.scope==='friends'?'Você ainda não tem amigos aqui':current.scope==='requests'?'Nenhum pedido no momento':'Nenhum piloto encontrado'));
   if(current.scope==='friends'&&!searching)item.append(button('Encontrar pilotos',()=>{if(session===current&&!current.busy){selectScope(current,'all');operate(current,async()=>{})}}));
   list.append(item);
  }
  renderCard(current,rows.find(p=>p.id===current.selected)??rows[0]);
  if(notifications)void syncPresence(notifications);
 }
 async function refresh(current){
  const rows=await current.api.pilots(el('pilotSearch').value.trim(),current.scope);
  await GearLineFace.load(rows.map(p=>p.id));
  renderList(current,rows);
 }
 async function operate(current,action,success=''){
  if(session!==current||current.busy)return;
  current.busy=true;el('pilotsStatus').textContent='Aguarde…';
  try{await action();if(session!==current)return;try{await refresh(current)}catch(error){if(success){el('pilotsStatus').textContent=success+' Atualize a lista para conferir.';return}throw error}el('pilotsStatus').textContent=success}
  catch(error){if(session===current)el('pilotsStatus').textContent=message(error)}finally{current.busy=false}
 }
 function selectScope(current,scope){
  current.scope=scope;current.selected=null;el('pilotSearch').value='';
  el('pilotScopes').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scope===scope)));
 }
 el('pilotScopes').addEventListener('click',event=>{const b=event.target.closest('button[data-scope]'),current=session;if(!b||!current||current.busy)return;selectScope(current,b.dataset.scope);operate(current,async()=>{})});
 el('pilotSearchForm').onsubmit=event=>{event.preventDefault();if(session)operate(session,async()=>{})};

 // Poll the authenticated invite inbox even outside its screen. No race controls are interrupted.
 function openLobby(invite){
  GearLineRaceLobby.arm(invite.id,invite);
  const map=invite.street_course?'street':'dragway';
  document.querySelector('input[name="raceMapChoice"][value="'+map+'"]').checked=true;
  document.querySelector('input[name="raceTrack"][value="'+(invite.distance===600?'dusk':'night')+'"]').checked=true;
  show('raceLobby');
 }
 const notice=el('raceNotice');
 notice.addEventListener('cancel',event=>{
  event.preventDefault();
  const current=notifications;
  if(!current?.invite||current.busy)return;
  current.dismissed.add(current.invite.id);
  renderNotice(current);
 });
 // Picture and level of whoever invited. The invite shows at once and fills in.
 async function meet(current,invite){
  const id=invite.sender_id;
  if(!id||current.senders.has(id)||current.meeting===id)return;
  current.meeting=id;
  try{
   const [rows]=await Promise.all([current.api.pilots(invite.sender_name,'all'),GearLineFace.load([id])]);
   current.senders.set(id,rows.find(row=>row.id===id)??null);
  }catch{current.senders.set(id,null)}
  finally{current.meeting=null}
  if(notifications===current&&current.senders.get(id))renderNotice(current);
 }
 function renderNotice(current){
  if(notifications!==current)return;
  const invite=current.rows.find(r=>!r.outgoing&&r.status==='pending'&&!current.dismissed.has(r.id));
  if(current.invite?.id!==invite?.id)el('raceNoticeStatus').textContent='';
  current.invite=invite??null;
  const driving=screen==='driving',visible=!!invite&&screen!=='auth'&&!GearLineRaceLobby.joining();
  el('raceNotice').classList.toggle('hidden',!visible);el('raceNotice').classList.toggle('passive',driving);
  if(notice.open&&(!visible||driving!==current.passive))notice.close();
  current.passive=driving;
  if(!visible)return;
  const bet=GearLineWager.on(invite);
  const detail=invite.street_course?'Rua · '+invite.distance+' m':'Dragway · '+invite.distance+' m',more=current.rows.filter(r=>!r.outgoing&&r.status==='pending').length>1;
  const face=GearLineFace.of(invite.sender_id),sender=current.senders.get(invite.sender_id);
  const tail=driving?' · Responda ao sair da pista':more?' · Há mais convites':'';
  GearLineFace.paint(el('raceNoticeFace'),face);
  el('raceNoticeLevel').textContent=sender?GearLineLevel.text(sender.level):'';
  el('raceNoticeBet').textContent=bet?GearLineWager.terms(invite):'';
  if(sender===undefined)void meet(current,invite);
  if(el('raceNoticePilot').textContent!==invite.sender_name)el('raceNoticePilot').textContent=invite.sender_name;
  if(el('raceNoticeDetail').textContent!==detail+tail)el('raceNoticeDetail').textContent=detail+tail;
  el('raceNoticeActions').classList.toggle('hidden',driving);
  el('raceNoticeAccept').textContent=bet?GearLineWager.action(invite):'Aceitar e correr';
  if(!notice.open){if(driving)notice.show();else notice.showModal();}
  el('raceNoticeAccept').disabled=current.busy;el('raceNoticeDecline').disabled=current.busy;
 }
 async function poll(current){
  if(notifications!==current||current.loading||document.hidden)return;
  current.lastPoll=Date.now();
  current.loading=true;
  const requested=GearLineRaceLobby.targets();
  try{const rows=await current.api.raceInvites();if(notifications===current&&!current.busy){
   const wagers=JSON.stringify(rows.filter(GearLineWager.on));
   if(current.wagers!==wagers){
    if(screen!=='driving'&&(wagers!=='[]'||current.wagers))void current.syncWallet?.(true).catch(()=>{});
    current.wagers=wagers==='[]'?null:wagers;
   }
   if(screen!=='driving'&&Date.now()-current.lastRecovery>=30000){
    current.lastRecovery=Date.now();
    void current.syncWallet?.(true).catch(()=>{});
   }
   current.rows=rows;
   for(const id of current.dismissed)if(!rows.some(r=>r.id===id))current.dismissed.delete(id);
   const accepted=screen!=='raceLobby'&&GearLineRaceLobby.observe(rows,requested);
   if(accepted&&screen!=='driving'&&screen!=='auth'&&screen!=='raceLobby'&&!GearLineCommunity.busy)openLobby(accepted);
   renderNotice(current);
  }}catch{/* Existing lobby displays connection errors. */}finally{current.loading=false}
 }
 async function answer(action){
  const current=notifications,invite=current?.invite;
  if(!invite||current.busy||screen==='driving'||GearLineCommunity.busy)return;
  if(action==='accept'){
   try{prepareOnlineRace()}catch(error){el('raceNoticeStatus').textContent='Selecione um carro disponível na garagem.';return;}
  }
  current.busy=true;renderNotice(current);el('raceNoticeStatus').textContent='';
  try{
   if(action==='accept'&&GearLineWager.on(invite)){if(!await GearLineWager.confirm(invite,current.api))return}
   else await current.api.actOnRaceInvite(invite.id,action);
   if(notifications!==current)return;
   current.dismissed.add(invite.id);
   current.rows=current.rows.filter(r=>r.id!==invite.id);renderNotice(current);
   if(action==='accept'){
    GearLineRaceLobby.arm(invite.id);
    if(screen!=='driving'&&!GearLineCommunity.busy)openLobby(invite);
   }
  }catch(error){if(notifications===current)el('raceNoticeStatus').textContent=message(error)}
  finally{current.busy=false;if(notifications===current){renderNotice(current);void poll(current)}}
 }
 el('raceNoticeAccept').onclick=()=>answer('accept');el('raceNoticeDecline').onclick=()=>answer('decline');
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&notifications){void poll(notifications);void syncPresence(notifications)}
 });
 return {
  open(api,scope='friends'){const current={api,scope,selected:null,busy:false,ids:[],online:null};session=current;window.scrollTo(0,0);selectScope(current,scope);el('pilotDirectory').replaceChildren();renderCard(current,null);operate(current,async()=>{})},
  close(){session=null},
  screen(id){screen=id;const parent=id==='driving'?el('driving'):document.body;if(el('raceNotice').parentElement!==parent)parent.append(el('raceNotice'));if(notifications)renderNotice(notifications)},
  start(api,syncWallet){
   this.stop();
   if(typeof api.raceInvites!=='function')return;
   const current={api,syncWallet,dismissed:new Set(),senders:new Map(),rows:[],loading:false,busy:false,wagers:null,lastRecovery:Date.now()};
   notifications=current;
   current.timer=setInterval(()=>{
    const waiting=screen!=='raceLobby'&&screen!=='driving'&&GearLineRaceLobby.target();
    if(waiting||Date.now()-current.lastPoll>=2900)void poll(current);
   },750);
   if(typeof api.pilotPresence==='function'){
    current.presenceTimer=setInterval(()=>void syncPresence(current),presenceIntervalMs);
    void syncPresence(current);
   }
   void poll(current);
  },
  stop(){
   if(notifications){clearInterval(notifications.timer);clearInterval(notifications.presenceTimer)}
   notifications=null;
   GearLineRaceLobby.arm(null);
   if(notice.open)notice.close();
   el('raceNotice').classList.add('hidden');
   el('raceNoticeStatus').textContent='';
  }
 };
})();
