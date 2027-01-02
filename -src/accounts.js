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
 // Auth needs an address. This host has no mailbox and players never see it.
 // The nick_accounts migration checks the same host.
 const pilotHost='pilot.gearline.app.br';
 const nickFormat=/^[A-Za-z][A-Za-z0-9_]{2,15}$/;
 const pilotAddress=nick=>nick.toLowerCase()+'@'+pilotHost;
 const accountError=code=>Object.assign(Error(code),{code});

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
  for(const key of ['color','peugeotColor','astraColor','chevetteColor','lancerColor','kadettColor','civicColor','opalaColor','omegaColor','maverickColor']){
   const value=saved?.[key];
   base[key]=validPaint(value)?value:0;
  }
  base.paintFavorites=Array.isArray(saved?.paintFavorites)
   ?[...new Set(saved.paintFavorites.filter(validPaint))].slice(0,6):[];
  const hasGarage=Object.hasOwn(saved??{},'ownedVehicles');
  base.usd=number(saved?.usd,0,1e9,hasGarage?base.usd:0);
  base.ownedVehicles=hasGarage
  ?['gol','peugeot206','astra','chevette','lancer','kadett','civic','opala','omega','maverick'].filter(id=>Array.isArray(saved.ownedVehicles)&&saved.ownedVehicles.includes(id))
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
  if(base.opalaSetup)normalizeSetup(base.opalaSetup,saved?.opalaSetup);
  if(base.omegaSetup)normalizeSetup(base.omegaSetup,saved?.omegaSetup);
  if(base.maverickSetup)normalizeSetup(base.maverickSetup,saved?.maverickSetup);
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
  const ecu=saved?.ecu;
  if(ecu&&typeof ecu==='object'){
   base.ecu={};
   for(const key of ['boost','cut','launch','shift'])if(Number.isFinite(ecu[key]))base.ecu[key]=ecu[key];
  }
  if(saved?.suspension){
   base.suspension={};
   for(const axis of ['front','rear']){
    const height=saved.suspension[axis];
    if([0,16,32,48].includes(height))base.suspension[axis]=height;
   }
  }
 }

 async function nickAvailable(nick){
  if(!nickFormat.test(nick))return false;
  const call=client.rpc('gearline_nick_available',{p_nick:nick});
  return check(await (typeof AbortSignal!=='undefined'&&AbortSignal.timeout?call.abortSignal(AbortSignal.timeout(6000)):call))===true;
 }

 async function recoverWagers(){
  // An older server can still serve official invites during deployment.
  const result=await client.rpc('gearline_recover_wagers');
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
  const row=check(await table().select('progress,revision,unlimited_cash').eq('user_id',user.id).maybeSingle());
  // The database creates the profile together with the account. A session
  // without one belongs to a deleted account.
  if(!row){
   await client.auth.signOut({scope:'local'});
   throw accountError('profile_missing');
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
   if(!current.conflict&&!await settle(current))throw new TypeError('Sem resposta do servidor. Confira a internet.');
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

 // One order whose answer may be lost. It keeps its ID, so asking again never
 // counts twice. Null: still unanswered. False: the server refused it.
 async function ask(name,args){
  for(let attempt=0;attempt<2;attempt++){
   try{
    const call=client.rpc(name,args);
    return check(await (typeof AbortSignal!=='undefined'&&AbortSignal.timeout?call.abortSignal(AbortSignal.timeout(8000)):call));
   }catch(error){
    const uncertain=['TypeError','TimeoutError','AbortError'].includes(error?.name)||error?.code===''||error?.status===0;
    if(!uncertain)return false;
   }
  }
  return null;
 }

 async function sendFree(current){
  const order=current.freeOrder;
  const receipt=await ask('gearline_free_checkout',{p_request:order.request,p_revision:current.revision});
  if(receipt===null)return null;
  current.freeOrder=null;
  if(!receipt||!receipt.reward)return 0;
  if(Number(receipt.revision)!==current.revision+1){current.conflict=true;return 0}
  current.revision=Number(receipt.revision);
  order.progress.cash=Number(receipt.cash);
  if(current.pending)current.pending.cash=order.progress.cash;
  return Number(receipt.reward);
 }

 async function sendStrain(current){
  const order=current.strainOrder;
  const receipt=await ask('gearline_engine_strain',{...order.args,p_revision:current.revision});
  if(receipt===null)return null;
  current.strainOrder=null;
  if(!receipt)return false;
  if(Number(receipt.revision)!==current.revision+1){current.conflict=true;return false}
  current.revision=Number(receipt.revision);
  order.apply(order.args.p_part,order.args.p_points);
  if(current.pending)current.pending.parts=structuredClone(order.progress.parts);
  return true;
 }

 // Runs inside the queue. Until an unanswered order is settled the revision
 // here may be behind, and a save would be taken for another device's.
 async function settle(current){
  if(current.freeOrder&&await sendFree(current)===null)return false;
  if(current.strainOrder&&await sendStrain(current)===null)return false;
  return true;
 }

 // Pays the free-drive metres the server counted. It shares the save queue, so
 // a save made meanwhile waits and then carries the new balance.
 function claimFreeDrive(progress){
  const current=account;
  if(!current?.protectedShop)return Promise.resolve(0);
  const claim=current.queue=current.queue.catch(()=>{}).then(async()=>{
   if(account!==current||current.conflict)return 0;
   // The order before this one, if unanswered, is the one to ask about.
   current.freeOrder??={request:crypto.randomUUID(),progress};
   return await sendFree(current)??0;
  });
  return claim;
 }

 // Wears the fitted engine on the server, then lets the caller do the same here
 // before any waiting save can leave.
 function strainEngine(progress,part,points,apply){
  const current=account;
  if(!current?.protectedShop)return Promise.resolve(false);
  const wear=current.queue=current.queue.catch(()=>{}).then(async()=>{
   if(account!==current||current.conflict||!await settle(current)||current.conflict)return false;
   current.strainOrder={args:{p_request:crypto.randomUUID(),p_part:part,p_points:points},progress,apply};
   return await sendStrain(current)??false;
  });
  return wear;
 }

 // Auction calls share the save queue. An unanswered request keeps its ID and
 // is asked again before anything else, so the server never repeats it.
 async function market(action,params,progress,fresh,vehicles){
  const current=account;
  if(!current)throw Error('GL_SIGN_IN');
  const fields={sync:[],sell:['kind','item','minimum','hours'],bid:['id','amount'],accept:['id'],cancel:['id']}[action];
  if(!fields)throw Error('GL_MARKET_ACTION');
  await flush();
  const stale=()=>account!==current||current.conflict;
  async function send(call){
   current.marketCall=call;
   for(let attempt=0;;attempt++){
    try{
     const request=client.rpc('gearline_auction_'+call.action,call.args);
     const timed=typeof request.abortSignal==='function'&&typeof AbortSignal!=='undefined'&&AbortSignal.timeout;
     const reply=check(await (timed?request.abortSignal(AbortSignal.timeout(10000)):request));
     current.marketCall=null;
     return reply;
    }catch(error){
     const uncertain=['TypeError','TimeoutError','AbortError'].includes(error?.name)||error?.code===''||error?.status===0;
     if(!uncertain)current.marketCall=null;
     if(!uncertain||attempt||stale())throw error;
    }
   }
  }
  function apply(reply,before){
   if(!reply.progress)return;
   if(stale()||!(Number(reply.revision)>current.revision)){
    current.conflict=true;
    throw Error('GL_STALE_PROFILE');
   }
   const next=normalize(reply.progress,fresh);
   // Something painted or renamed while the server answered stays. Money and
   // stock always come from the server.
   const edited=Object.keys(progress).filter(key=>!['cash','usd','ownedVehicles','parts','marketCars'].includes(key)
    &&JSON.stringify(progress[key])!==JSON.stringify(before[key]));
   for(const key of edited)next[key]=progress[key];
   GearParts.restore(next,vehicles);
   Object.assign(progress,next);
   current.revision=Number(reply.revision);
   if(current.pending)current.pending=structuredClone(progress);
  }
  const task=async()=>{
   if(stale()||current.pending)throw Error('GL_STALE_PROFILE');
   let received=[];
   if(current.marketCall){
    const before=structuredClone(progress);
    // A refusal here means that the lost request never ran.
    const late=await send(current.marketCall).catch(error=>{if(error?.code==='P0001')return null;throw error});
    if(late){apply(late,before);received=late.received??[]}
   }
   const args={p_request:crypto.randomUUID(),p_revision:current.revision};
   for(const field of fields)args['p_'+field]=params[field];
   const before=structuredClone(progress);
   const reply=await send({action,args});
   apply(reply,before);
   if(action==='sync')progress.marketCars=[...(reply.reserved??[])];
   return {...reply,progress:undefined,received:[...received,...(reply.received??[])]};
  };
  current.queue=current.queue.catch(()=>{}).then(task);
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
  load,save,flush,market,claimFreeDrive,strainEngine,
  checkout(...args){return transact('gearline_shop_checkout','p_order',...args)},
  paint(...args){return transact('gearline_paint','p_order',...args)},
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
  recoverWagers,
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
  async ranking(distance,scope,vehicle){
   return check(await client.rpc('gearline_ranking',{p_distance:distance,p_scope:scope,p_vehicle:vehicle}).abortSignal(AbortSignal.timeout(8000)));
  },
  async pilotFaces(ids){return check(await client.rpc('gearline_pilot_faces',{p_pilots:ids}))},
  // Owner panel. The database refuses these calls from everybody else.
  async isAdmin(){return check(await client.rpc('gearline_is_admin'))},
  async adminPilots(search=''){return check(await client.rpc('gearline_admin_pilots',{p_search:search}))},
  async adminAdjust(request,pilot,field,amount){return check(await client.rpc('gearline_admin_adjust',{p_request:request,p_pilot:pilot,p_field:field,p_amount:amount}))},
  async adminDelete(request,pilot,nick){return check(await client.rpc('gearline_admin_delete',{p_request:request,p_pilot:pilot,p_nick:nick}))},
  async adminHistory(){return check(await client.rpc('gearline_admin_history'))},
  async setPhoto(image){check(await client.rpc('gearline_set_photo',{p_image:image}))},
  get id(){return account?.id??null},
  // Sign-in methods switched on in Supabase Auth. Google stays off until the
  // owner registers the game with Google.
  async signInMethods(){
   const response=await fetch(settings.url+'/auth/v1/settings',{headers:{apikey:settings.key},credentials:'omit',signal:AbortSignal.timeout(6000)});
   if(!response.ok)throw TypeError('Servidor indisponível.');
   return {google:(await response.json()).external?.google===true};
  },
  async googleLinked(){
   const {identities}=check(await client.auth.getUserIdentities());
   return identities.some(identity=>identity.provider==='google');
  },
  async linkGoogle(){
   check(await client.auth.linkIdentity({provider:'google',options:{redirectTo:location.origin+location.pathname}}));
  },
  async signInWithGoogle(keep){
   remember=keep;
   check(await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}}));
  },
  // Google sends the pilot back with a one-time code, or with a reason.
  async finishRedirect(){
   const query=new URLSearchParams(location.search),code=query.get('code'),failed=query.get('error_description')??query.get('error');
   if(!code&&!failed)return;
   history.replaceState(null,'',location.pathname);
   if(failed)throw accountError('google_refused');
   check(await client.auth.exchangeCodeForSession(code));
  },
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
   const wagerFields=',wager,stake,sender_vehicle,recipient_vehicle,sender_value,recipient_value,sender_confirmed,escrow_state';
   const candidates=[courseFields+wagerFields,courseFields,fields];
   for(const columns of raceInviteFields?[raceInviteFields]:candidates){
    const result=await getInvites(columns);
    if(result.error?.code==='42703'&&columns!==fields&&!raceInviteFields)continue;
    const rows=check(result);
    raceInviteFields=columns;
    return rows.map(row=>({...row,outgoing:row.sender_id===account?.id}));
   }
  },
  async sendRaceInvite(pilot,distance,{street=false,wager,stake,vehicle}={}){
   await waitForRaceInviteCleanup();
   if(wager){
    await flush();
    return check(await client.rpc('gearline_create_wager',{p_pilot:pilot,p_distance:distance,p_street:street,p_wager:wager,p_stake:stake??null,p_vehicle:vehicle??null}));
   }
   const operation=street?'gearline_create_private_street_invite':'gearline_create_race_invite';
   const result=await client.rpc(operation,{p_pilot:pilot,p_distance:distance});
   if(street&&result.error?.code==='PGRST202')throw new Error('GL_STREET_INVITES_UNAVAILABLE');
   return check(result);
  },
  // The terms the pilot saw go along. If they changed, the database refuses.
  async confirmWager(id,{stake,vehicle,rivalValue}){
   await flush();
   check(await client.rpc('gearline_confirm_wager',{p_invite:id,p_stake:stake??null,p_vehicle:vehicle??null,p_rival_value:rivalValue??null}));
  },
  get wagers(){return raceInviteFields?.includes('wager')===true},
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
   const {data}=await client.auth.getSession();
   return data.session?.user??null;
  },
  nickFormat,
  nickAvailable,
  async signIn(nick,password,keep){
   if(!nickFormat.test(nick))throw accountError('invalid_credentials');
   remember=keep;
   return check(await client.auth.signInWithPassword({email:pilotAddress(nick),password})).user;
  },
  async register(nick,password,portrait,keep){
   if(!nickFormat.test(nick))throw accountError('invalid_nick');
   remember=keep;
   const {data,error}=await client.auth.signUp({email:pilotAddress(nick),password,options:{data:{nick,portrait}}});
   if(error){
    // Auth hides database errors. Ask again whether the nick was the reason.
    if(error.status>=500&&await nickAvailable(nick).catch(()=>true)===false)throw accountError('user_already_exists');
    throw error;
   }
   if(data.session)return data.session.user;
   // Only happens while e-mail confirmation is still on in Supabase Auth.
   throw accountError(data.user?.identities?.length===0?'user_already_exists':'email_not_confirmed');
  },
  async signOut(){
   await client.auth.signOut({scope:'local'});
   account=null;
  }
 };
}
