function createGearLineAccounts() {
 const settings={url:'https://sonnspjdhkwyyjkyabxd.supabase.co',key:'sb_publishable_bLSv6pOdIEfGqN-lBzNCiQ_rViREjcb'};
 let remember=false;
 const storage={
  getItem(key){
   const transient=sessionStorage.getItem(key);
   if(transient!==null)return transient;
   const saved=localStorage.getItem(key);
   if(saved!==null)remember=true;
   return saved;
  },
  setItem(key,value){
   const target=remember?localStorage:sessionStorage;
   target.setItem(key,value);
   (remember?sessionStorage:localStorage).removeItem(key);
  },
  removeItem(key){
   sessionStorage.removeItem(key);
   localStorage.removeItem(key);
  }
 };
 const client=window.supabase.createClient(settings.url,settings.key,{auth:{storage,flowType:'pkce',detectSessionInUrl:false}});
 const table=()=>client.from('gearline_saves');
 let account=null;
 let raceInviteFields=null;
 let recoveryPending=location.hash.includes('type=recovery');

 function check({data,error}){
  if(error)throw error;
  return data;
 }

 function normalize(saved,fresh){
  const base=fresh(String(saved?.name||'Piloto').trim().slice(0,18)||'Piloto');
  const number=(value,min,max,fallback)=>Number.isFinite(Number(value))?Math.min(max,Math.max(min,Number(value))):fallback;
  base.portrait=Number.isInteger(saved?.portrait)&&saved.portrait>=0&&saved.portrait<9?saved.portrait:8;
  base.cash=number(saved?.cash,0,Number.MAX_VALUE,base.cash);
  base.campaignCompleted=Math.floor(number(saved?.campaignCompleted,0,1e6,0));
  base.races=Math.floor(number(saved?.races,0,1e6,0));
  base.tutorialCompleted=saved?.tutorialCompleted===true;
  base.tutorialSeen=saved?.tutorialSeen===true||base.tutorialCompleted;
  base.wins=Math.floor(number(saved?.wins,0,1e6,0));
  base.xp=number(saved?.xp,0,1e9,0);
  base.maxSpeed=number(saved?.maxSpeed,0,500,0);
  // 0..4 are the original finishes. Custom paints store 5 + 24-bit RGB.
  const validPaint=value=>Number.isInteger(value)&&value>=0&&value<=0xffffff+5;
  for(const key of ['color','peugeotColor','astraColor','chevetteColor','lancerColor','kadettColor','civicColor']){
   const value=saved?.[key];
   base[key]=validPaint(value)?value:0;
  }
  base.paintFavorites=Array.isArray(saved?.paintFavorites)
   ?[...new Set(saved.paintFavorites.filter(validPaint))].slice(0,6):[];
  const hasGarage=Object.hasOwn(saved??{},'ownedVehicles');
  base.usd=number(saved?.usd,0,1e9,hasGarage?base.usd:0);
  base.ownedVehicles=hasGarage
  ?['gol','peugeot206','astra','chevette','lancer','kadett','civic'].filter(id=>Array.isArray(saved.ownedVehicles)&&saved.ownedVehicles.includes(id))
  :['gol','peugeot206'];
  base.vehicleId=base.ownedVehicles.includes(saved?.vehicleId)?saved.vehicleId:base.ownedVehicles[0]??null;
  base.marketCars=Array.isArray(saved?.marketCars)?saved.marketCars.filter(id=>typeof id==='string'):[];
  // Absence means a legacy garage. An explicit empty array means no parts.
  if(Object.hasOwn(saved??{},'parts'))base.parts=Array.isArray(saved.parts)?structuredClone(saved.parts):[];
  base.caliperColors={};
  for(const id of base.ownedVehicles){
   const finish=saved?.caliperColors?.[id];
   if(Number.isInteger(finish)&&finish>=0&&finish<=5)base.caliperColors[id]=finish;
  }
  base.best=Number.isFinite(Number(saved?.best))&&Number(saved?.best)>0?Number(saved?.best):null;
  base.best600=Number.isFinite(Number(saved?.best600))&&Number(saved?.best600)>0?Number(saved?.best600):null;
  base.carBests={};
  for(const id of base.ownedVehicles){
   for(const meters of [402,600]){
    const time=saved?.carBests?.[id]?.[meters];
    if(Number.isFinite(time)&&time>0){
     (base.carBests[id]??={})[meters]=time;
    }
   }
  }
  const comparison=saved?.firstUpgrade402;
  if(base.ownedVehicles.includes(comparison?.vehicleId)
   &&typeof comparison.piece==='string'&&comparison.piece.trim()
   &&[comparison.before,comparison.after].every(time=>Number.isFinite(time)&&time>0&&time<=35)){
   base.firstUpgrade402={
    vehicleId:comparison.vehicleId,piece:comparison.piece.trim().slice(0,60),
    before:comparison.before,after:comparison.after
   };
  }
  normalizeSetup(base,saved);
  if(base.peugeotSetup)normalizeSetup(base.peugeotSetup,saved?.peugeotSetup);
  if(base.astraSetup)normalizeSetup(base.astraSetup,saved?.astraSetup);
  if(base.chevetteSetup)normalizeSetup(base.chevetteSetup,saved?.chevetteSetup);
  if(base.lancerSetup)normalizeSetup(base.lancerSetup,saved?.lancerSetup,{factoryTurbo:true});
  if(base.kadettSetup)normalizeSetup(base.kadettSetup,saved?.kadettSetup);
  if(base.civicSetup)normalizeSetup(base.civicSetup,saved?.civicSetup);
  return base;
 }

 function normalizeSetup(base,saved,options={}){
  base.ownedUpgrades={};
  for(const key of Object.keys(base.upgrades)){
   base.upgrades[key]=saved?.upgrades?.[key]===true;
   if(base.upgrades[key]||saved?.ownedUpgrades?.[key]===true)base.ownedUpgrades[key]=true;
  }
  const level=(key,max,legacy)=>{
   const value=saved?.upgrades?.[key];
   return Number.isFinite(value)?Math.max(0,Math.min(max,Math.floor(value))):
    (saved?.upgrades?.[legacy]===true||saved?.ownedUpgrades?.[legacy]===true?1:0);
  };
  base.upgrades.engineLevel=level('engineLevel',3,'tune');
  base.upgrades.transmissionLevel=level('transmissionLevel',4,'shortGearing');
  base.upgrades.tireLevel=level('tireLevel',3,'tires');
  // A flat turbo purchase becomes level 1. On a car with a factory turbo it becomes level 2,
  // so the paid kit is never lost and the player is never charged for it again.
  const turboValue=saved?.upgrades?.turboLevel;
  const legacyTurbo=saved?.upgrades?.turbo===true||saved?.ownedUpgrades?.turbo===true;
  base.upgrades.turboLevel=Number.isFinite(turboValue)
   ?Math.max(0,Math.min(3,Math.floor(turboValue)))
   :(legacyTurbo?(options.factoryTurbo?2:1):0);
  base.upgrades.nitroLevel=level('nitroLevel',2,'nitro');
  base.upgrades.tune=base.upgrades.engineLevel>0;
  base.upgrades.shortGearing=base.upgrades.transmissionLevel>0;
  // Legacy flat purchases become level 1 and are never charged again.
  if('turbo' in base.upgrades){
   base.upgrades.turbo=base.upgrades.turboLevel>0;
   if(base.upgrades.turbo)base.ownedUpgrades.turbo=true;
  }
  if('nitro' in base.upgrades){
   base.upgrades.nitro=base.upgrades.nitroLevel>0;
   if(base.upgrades.nitro)base.ownedUpgrades.nitro=true;
  }
  if(base.upgrades.tune)base.ownedUpgrades.tune=true;
  if(base.upgrades.shortGearing)base.ownedUpgrades.shortGearing=true;
  if(saved?.suspension){
   base.suspension={};
   for(const axis of ['front','rear']){
    const height=saved.suspension[axis];
    if([0,16,32,48].includes(height))base.suspension[axis]=height;
   }
  }
 }

 async function recoverStreetWagers(){
  // An older server can still serve official invites during deployment.
  const result=await client.rpc('gearline_recover_street_wagers');
  if(result.error?.code==='PGRST202')return 0;
  return Number(check(result))||0;
 }

 async function restoreGarage(profile,vehicles,saved){
  GearParts.restore(profile,vehicles);
  // Save engine identity for garages last saved before swap physics.
  const changed=profile.parts.some(p=>{
   if(!p.installed||!p.motor)return false;
   const setup=p.vehicle==='gol'?saved:saved?.[p.vehicle==='peugeot206'?'peugeotSetup':p.vehicle+'Setup'];
   return setup?.upgrades?.motor!==p.motor;
  });
  if(changed||!Array.isArray(saved?.parts))await save(profile);
 }

 async function load(user,fresh,vehicles){
  account=null;
  let row=check(await table().select('progress,revision,unlimited_cash').eq('user_id',user.id).maybeSingle());
  if(!row){
   const name=String(user.user_metadata?.pilot_name||'Piloto').trim().slice(0,18)||'Piloto';
   const inserted=await table().insert({user_id:user.id,progress:fresh(name)}).select('progress,revision,unlimited_cash').single();
   row=inserted.error?.code==='23505'
    ?check(await table().select('progress,revision,unlimited_cash').eq('user_id',user.id).single())
    :check(inserted);
  }
  // Only enable discovery on servers with the checkout migration. Never silently
  // downgrade an enrolled account when the protection check fails.
  let protectedShop=false;
  if(window.GEARLINE_SERVER_SHOP===true){
   const enrolled=check(await client.rpc('gearline_protected_profile'));
   if(typeof enrolled!=='boolean')throw Error('Não foi possível verificar a loja.');
   protectedShop=enrolled;
  }
  let verifiedSolo=protectedShop&&window.GEARLINE_SOLO_VERIFIED===true
   ?check(await client.rpc('gearline_replay_profile')):false;
  if(window.GEARLINE_REPLAY_DISCOVERY===true){
   const response=await client.rpc('gearline_replay_profile');
   // Before the initial rollout PostgREST has no discovery function.
   verifiedSolo=response.error?.code==='PGRST202'?false:check(response);
   protectedShop=verifiedSolo;
  }
  if(typeof verifiedSolo!=='boolean')throw Error('Não foi possível verificar as corridas.');
  account={id:user.id,verifiedSolo,protectedShop,revision:Number(row.revision),unlimitedCash:row.unlimited_cash===true,pending:null,queue:Promise.resolve(),conflict:false};
  const profile=normalize(row.progress,fresh);
  if(vehicles)await restoreGarage(profile,vehicles,row.progress);
  return profile;
 }

 function save(progress){
  const current=account;
  if(!current)return Promise.resolve();
  current.pending=structuredClone(progress);
  return flush();
 }

 function flush(){
  const current=account;
  if(!current)return Promise.resolve();
  current.queue=current.queue.catch(()=>{}).then(async()=>{
   if(!current.pending)return;
   if(current.conflict)throw new Error('O progresso foi alterado em outro aparelho. Entre novamente para carregar a versão atual.');
   const snapshot=current.pending;
   const revision=current.revision+1;
   const row=check(await table().update({progress:snapshot,revision}).eq('user_id',current.id)
    .eq('revision',current.revision).select('revision').maybeSingle());
   if(!row){
    current.conflict=true;
    throw new Error('O progresso foi alterado em outro aparelho. Entre novamente para carregar a versão atual.');
   }
   current.revision=Number(row.revision);
   if(current.pending===snapshot)current.pending=null;
  });
  return current.queue;
 }

 async function soloPost(route,body,current){
  const token=check(await client.auth.getSession()).session?.access_token;
  if(!token||current!==account)throw Error('Entre novamente para correr.');
  const endpoint=new URL('/duel/solo/'+route,window.GEARLINE_DUEL_ENDPOINT);
  const response=await fetch(endpoint,{method:'POST',redirect:'error',credentials:'omit',
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  if(!response.ok){
   if(response.status>=500)throw TypeError('Servidor indisponível.');
   throw Error('A corrida não foi confirmada pelo servidor.');
  }
  return response.json();
 }
 async function beginSolo(spec){
  const current=account;
  if(!current?.verifiedSolo)throw Error('Validação indisponível.');
  await flush();
  if(current!==account||current.pending||current.conflict||current.purchasing)throw Error('Aguarde a garagem.');
  const revision=current.revision;
  const session=await soloPost('start',{...spec,revision},current);
  if(!session?.id||current!==account||current.revision!==revision||current.pending)
   throw Error('O perfil mudou. Tente novamente.');
  return session;
 }
 async function transact(rpc,field,order,progress,fresh,vehicles){
  const current=account;
  if(!current?.protectedShop)throw Error('Loja online indisponível.');
  if(current.purchasing)throw Error('Aguarde o pedido anterior.');
  const request=crypto.randomUUID();
  const payload=structuredClone(order);
  const stale=()=>account!==current||current.conflict||current.pending;
  const reload=()=>Error('Reabra o perfil para conferir o saldo e o inventário.');
  current.purchasing=true;
  try{
   await flush();
   if(stale())throw reload();
   const task=async()=>{
    if(stale())throw reload();
    const args={p_request:request,[field]:payload,p_revision:current.revision};
    let receipt;
    for(let attempt=0;attempt<2;attempt++){
     try{
      if(rpc==='solo'){
       receipt=await soloPost('finish',payload,current);
       break;
      }
      const call=client.rpc(rpc,args);
      const timed=typeof call.abortSignal==='function'&&typeof AbortSignal!=='undefined'&&AbortSignal.timeout;
      receipt=check(await (timed?call.abortSignal(AbortSignal.timeout(10000)):call));
      break;
     }catch(error){
      const uncertain=['TypeError','TimeoutError','AbortError'].includes(error?.name)||error?.code===''||error?.status===0;
      if(uncertain&&!attempt&&!stale())continue;
      if(error?.code==='P0001'&&error.message!=='GL_STALE_PROFILE'&&!attempt)
       throw Error(error.message);
      current.conflict=true;
      throw reload();
     }
    }
    if(stale()||!receipt?.progress||Number(receipt.revision)!==current.revision+1||
       !Number.isSafeInteger(receipt.charged)||receipt.charged<0){
     current.conflict=true;
     throw reload();
    }
    // Keep saves blocked if the server committed but this build cannot parse its reply.
    current.conflict=true;
    const next=normalize(receipt.progress,fresh);
    GearParts.restore(next,vehicles);
    Object.assign(progress,next);
    current.revision=Number(receipt.revision);
    current.conflict=false;
    return receipt;
   };
   current.queue=current.queue.then(task);
   return await current.queue;
  }finally{current.purchasing=false}
 }

 // Pays the free-drive metres the server counted. It shares the save queue, so
 // a save made meanwhile waits and then carries the new balance.
 function claimFreeDrive(progress){
  const current=account;
  if(!current?.protectedShop)return Promise.resolve(0);
  const claim=current.queue=current.queue.catch(()=>{}).then(async()=>{
   if(account!==current||current.conflict)return 0;
   // An unanswered request keeps its ID, so the server never pays it twice.
   const request=current.freeRequest??=crypto.randomUUID();
   let receipt;
   for(let attempt=0;attempt<2&&!receipt;attempt++){
    try{
     const call=client.rpc('gearline_free_checkout',{p_request:request,p_revision:current.revision});
     receipt=check(await (typeof AbortSignal!=='undefined'&&AbortSignal.timeout?call.abortSignal(AbortSignal.timeout(8000)):call));
    }catch(error){
     const uncertain=['TypeError','TimeoutError','AbortError'].includes(error?.name)||error?.code===''||error?.status===0;
     if(!uncertain){current.freeRequest=null;return 0}
    }
   }
   if(!receipt)return 0;
   current.freeRequest=null;
   if(!receipt.reward)return 0;
   if(Number(receipt.revision)!==current.revision+1){current.conflict=true;return 0}
   current.revision=Number(receipt.revision);
   progress.cash=Number(receipt.cash);
   if(current.pending)current.pending.cash=progress.cash;
   return Number(receipt.reward);
  });
  return claim;
 }

 async function market(action,params,progress,fresh,vehicles){
  const current=account;
  if(!current)throw Error('GL_SIGN_IN');
  if(!['list','sell','buy','cancel'].includes(action))throw Error('GL_MARKET_ACTION');
  await flush();
  if(account!==current||current.conflict||current.pending)throw Error('GL_STALE_PROFILE');
  const task=async()=>{
   if(account!==current||current.conflict||current.pending)throw Error('GL_STALE_PROFILE');
   const args={p_revision:current.revision};
   if(action==='sell')Object.assign(args,{p_kind:params.kind,p_item:params.item,p_price:params.price});
   if(action==='buy'||action==='cancel')args.p_id=params.id;
   const rpc=action==='list'?'collect':action;
   const send=async()=>check(await client.rpc('gearline_market_'+rpc,args));
   let result;
   try{result=await send()}
   catch(error){
    // Only a purchase has an idempotent receipt. Reuse the original revision.
    const uncertain=error?.name==='TypeError'||error?.code===''||error?.status===0;
    if(action!=='buy'||!uncertain||account!==current||current.pending||current.conflict)throw error;
    result=await send();
   }
   if(result){
    // A newer local save must never overwrite a purchase we just committed.
    if(account!==current||current.pending||!result.progress||!(Number(result.revision)>current.revision)){
     current.conflict=true;
     throw Error('GL_STALE_PROFILE');
    }
    const next=normalize(result.progress,fresh);
    GearParts.restore(next,vehicles);
    Object.assign(progress,next);
    current.revision=Number(result.revision);
   }
   if(action==='list')return check(await client.rpc('gearline_market_list'))??[];
   return result?.id;
  };
  current.queue=current.queue.then(task);
  return current.queue;
 }

 async function socialPurchase(rpc,args,progress){
  const current=account;
  if(!current)throw new Error('GL_SIGN_IN');
  await flush();
  if(account!==current||current.conflict)throw new Error('GL_STALE_PROFILE');
  let result;
  try{result=check(await client.rpc(rpc,{...args,p_revision:current.revision}));}
  catch(error){if(error?.message==='GL_STALE_PROFILE')current.conflict=true;throw error;}
  current.revision=Number(result.revision);
  progress.cash=Number(result.cash);progress.usd=Number(result.usd);
  return result;
 }

 function finishRaceInvite(id){
  const current=account;
  if(!current)return Promise.resolve(false);
  const previous=current.raceInviteCleanup??Promise.resolve();
  const cleanup=previous.then(async()=>{
   for(let attempt=0;attempt<2&&account===current;attempt++){
    try{
     check(await client.rpc('gearline_race_invite_action',{p_invite:id,p_action:'cancel'})
      .abortSignal(AbortSignal.timeout(4000)));
     return true;
    }catch(error){
     // The other pilot may already have closed the shared invite.
     if(error?.message==='GL_INVITE_UNAVAILABLE')return true;
    }
   }
   return false;
  });
  current.raceInviteCleanup=cleanup;
  return cleanup;
 }

 async function waitForRaceInviteCleanup(){
  const current=account;
  if(!current)return;
  await current.raceInviteCleanup;
  if(account!==current)throw new Error('GL_SIGN_IN');
 }

 return {
  load,save,flush,market,claimFreeDrive,
  checkout(...args){return transact('gearline_shop_checkout','p_order',...args)},
  buyVehicle(...args){return transact('gearline_dealer_buy','p_vehicle',...args)},
  beginSolo,
  get verifiedSolo(){return account?.verifiedSolo===true},
  settleRace(result,...args){
   if(account?.verifiedSolo&&result.kind!=='duel'){
    if(!result.proof)throw Error('Faltam os dados da corrida.');
    return transact('solo',null,{...result.proof,time:result.time,won:result.won},...args);
   }
   return transact('gearline_race_checkout','p_result',result,...args);
  },
  get protectedShop(){return account?.protectedShop===true},
  recoverStreetWagers,
  async refreshDuelProfile(progress,fresh,vehicles){
   const current=account;
   if(!current)return;
   await flush();
   const row=check(await table().select('progress,revision').eq('user_id',current.id).single());
   if(account!==current||current.pending||current.revision>=Number(row.revision))return;
   const next=normalize(row.progress,fresh);

   current.revision=Number(row.revision);
   if(vehicles)await restoreGarage(next,vehicles,row.progress);
   Object.assign(progress,next);
  },
  exchange(lots,progress){return socialPurchase('gearline_exchange',{p_lots:lots},progress)},
  createCrew(name,tag,progress){return socialPurchase('gearline_crew_create',{p_name:name,p_tag:tag},progress)},
  async crewDirectory(search=''){return check(await client.rpc('gearline_crew_directory',{p_search:search}))},
  async joinCrew(id){return check(await client.rpc('gearline_crew_join',{p_crew:id}))},
  async leaveCrew(){return check(await client.rpc('gearline_crew_leave'))},
  async pilots(search='',scope='all'){return check(await client.rpc('gearline_pilot_directory',{p_search:search,p_scope:scope}))},
  async pilotPresence(ids){
   return check(await client.rpc('gearline_pilot_presence_tick',{p_pilots:ids}).abortSignal(AbortSignal.timeout(5000)));
  },
  async friendAction(id,action){return check(await client.rpc('gearline_friend_action',{p_pilot:id,p_action:action}))},
  finishRaceInvite,
  async invitePilot(id,distance){
   await waitForRaceInviteCleanup();
   return check(await client.rpc('gearline_invite_pilot',{p_pilot:id,p_distance:distance}));
  },
  async raceInvites(){
   await waitForRaceInviteCleanup();
   const fields='id,sender_id,sender_name,recipient_name,distance,status,sender_ready,recipient_ready';
   const getInvites=columns=>client.from('gearline_race_invites').select(columns)
    .in('status',['pending','accepted']).order('created_at',{ascending:false}).limit(30);
   const courseFields=fields+',street_course';
   const wagerFields=',track,stake_text,escrow_state';
   const candidates=window.GEARLINE_STREET_WAGERS_AVAILABLE===false
    ?[courseFields,fields]:[courseFields+wagerFields,courseFields,fields+wagerFields,fields];
   for(const columns of raceInviteFields?[raceInviteFields]:candidates){
    const result=await getInvites(columns);
    if(result.error?.code==='42703'&&columns!==fields&&!raceInviteFields)continue;
    const rows=check(result);
    raceInviteFields=columns;
    return rows.map(row=>({...row,outgoing:row.sender_id===account?.id}));
   }
  },
  async sendRaceInvite(pilot,distance,{street=false,stake}={}){
   await waitForRaceInviteCleanup();
   if(stake!==undefined){
    if(window.GEARLINE_STREET_WAGERS_AVAILABLE===false)throw new Error('GL_WAGER_UNAVAILABLE');
    await flush();
    return check(await client.rpc('gearline_create_street_wager',{p_pilot:pilot,p_distance:distance,p_stake:stake}));
   }
   const operation=street?'gearline_create_private_street_invite':'gearline_create_race_invite';
   const result=await client.rpc(operation,{p_pilot:pilot,p_distance:distance});
   if(street&&result.error?.code==='PGRST202')throw new Error('GL_STREET_INVITES_UNAVAILABLE');
   return check(result);
  },
  async actOnRaceInvite(id,action){
   await flush();
   check(await client.rpc('gearline_race_invite_action',{p_invite:id,p_action:action}));
  },
  async duelTicket(id){
   return check(await client.rpc('gearline_issue_duel_ticket',{p_invite:id}));
  },
  // The server decides the record, the reward and how far the campaign went.
  // The pilot sends the result of the race and the server answers with what
  // counts.
  async recordRace(result){
   return check(await client.rpc('gearline_record_race',{
    p_distance:result.distance,p_time:result.time,p_won:!!result.won,
    p_penalty:!!result.penalty,p_stage:result.stage??null
   }));
  },
  // The duel server checks who is asking. The browser cannot keep a secret,
  // so it sends the session it already holds.
  async duelAuthToken(){
   const {data}=await client.auth.getSession();
   return data.session?.access_token??null;
  },
 async syncFreeDrive(state){
   return check(await client.rpc('gearline_free_drive',state).abortSignal(AbortSignal.timeout(4500)));
 },
 async leaveFreeDrive(session){
   check(await client.rpc('gearline_free_leave',{p_session:session}));
 },
  get unlimitedCash(){return account?.unlimitedCash===true},
  get conflict(){return account?.conflict===true},
  async restore(){
   const code=new URLSearchParams(location.search).get('code');
   if(code){
    const result=check(await client.auth.exchangeCodeForSession(code));
    if(result?.redirectType==='recovery')recoveryPending=true;
   }
   const {data}=await client.auth.getSession();
   const user=data.session?.user??null;
   if(user&&(code||location.hash))history.replaceState(null,'',location.pathname);
   return user;
  },
  recoveryPending(){return recoveryPending},
  clearRecovery(){recoveryPending=false},
  async signIn(email,password,keep){
   remember=keep;
   return check(await client.auth.signInWithPassword({email,password})).user;
  },
  async register(email,password,name){
   remember=false;
   const result=check(await client.auth.signUp({email,password,options:{data:{pilot_name:name}}}));
   return result.session?.user??null;
  },
  async resetPassword(email){
   check(await client.auth.resetPasswordForEmail(email));
  },
  async updatePassword(password){
   remember=true;
   check(await client.auth.updateUser({password}));
  },
  async signOut(){
   await client.auth.signOut({scope:'local'});
   account=null;
  }
 };
}
