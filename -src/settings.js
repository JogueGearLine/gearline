const GearLineSettings=(()=>{
 const key='gearline.graphics.v1';
 const limits={low:480000,medium:900000,high:2400000};
 const hints={
  low:'Menor resolução, sem rastros de velocidade e com menos movimento.',
  medium:'Resolução intermediária e desfoque só no cenário.',
  high:'Maior resolução disponível, com rastros e desfoque de velocidade.'
 };
 const levels=['off','low','high'],levelNames={off:'desligado',low:'baixo',high:'alto'};
 const presets={
  shadows:{low:'low',medium:'low',high:'high'},
  reflections:{low:'off',medium:'low',high:'high'},
  particles:{low:'off',medium:'low',high:'high'}
 };
 // Segmented choices. The first value is the default.
 const choices={
  shadows:['auto',...levels],reflections:['auto',...levels],particles:['auto',...levels],
  fps:['max','60','30'],scale:['100','75','50'],
  motion:['auto','on','off'],
  touchSize:['normal','large','max'],touchOpacity:['100','75','50']
 };
 const switches={showFps:false,vibration:true,clutch:true,experimental:false};
 // One switch for every optional pass of the WebGL compositor.
 const passes=['tone','bloom','noise','rim','shadow','vapor','materials','refraction','caustics'];
 const touchZoom={normal:1,large:1.12,max:1.25};
 // The race code reads the canonical names on the right. Each slot keeps its
 // own name so releasing one key does not cancel the other.
 const actions={
  throttle:{label:'Acelerar',keys:['w','arrowup'],game:['w','arrowup']},
  brake:{label:'Frear',keys:['s','arrowdown'],game:['s','arrowdown']},
  shiftUp:{label:'Subir marcha',keys:['e',''],game:['e','e']},
  shiftDown:{label:'Reduzir marcha',keys:['q',''],game:['q','q']},
  nitro:{label:'Nitro',keys:['n',''],game:['n','n']},
  clutch:{label:'Embreagem da largada',keys:['c',''],game:['c','clutch2']},
  left:{label:'Faixa de cima',keys:['a','arrowleft'],game:['a','arrowleft']},
  right:{label:'Faixa de baixo',keys:['d','arrowright'],game:['d','arrowright']}
 };
 const keyNames={arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→',escape:'Esc',' ':'Espaço',
  control:'Ctrl',enter:'Enter',backspace:'Backspace',tab:'Tab',shift:'Shift',alt:'Alt','':'—'};
 const keyName=value=>keyNames[value]??(value.length===1?value.toUpperCase():value[0].toUpperCase()+value.slice(1));
 const root=document.documentElement;
 const byId=id=>document.getElementById(id);
 const dialog=byId('gameSettings');
 const trigger=byId('musicHeader');
 const toggle=byId('reduceShake');
 const system=matchMedia('(prefers-reduced-motion: reduce)');
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 let quality=Object.hasOwn(limits,saved?.quality)?saved.quality:'high';
 toggle.checked=saved?.reduceShake===true;
 const values={};
 for(const [name,list] of Object.entries(choices))values[name]=list.includes(saved?.[name])?saved[name]:list[0];
 for(const [name,initial] of Object.entries(switches))values[name]=typeof saved?.[name]==='boolean'?saved[name]:initial;
 // Before this choice existed, a switch could only turn the animations off.
 if(saved?.calmUi===true&&!choices.motion.includes(saved.motion))values.motion='off';
 const defaultKeys=()=>Object.fromEntries(Object.entries(actions).map(([name,action])=>[name,[...action.keys]]));
 // A saved map is used only when complete: unique keys and one key per action.
 function validKeys(map){
  const used=[];
  for(const name of Object.keys(actions)){
   const pair=map?.[name];
   if(!Array.isArray(pair)||pair.length!==2||!pair.every(k=>typeof k==='string'&&k.length<24)||!pair.some(Boolean))return false;
   used.push(...pair.filter(Boolean));
  }
  return new Set(used).size===used.length;
 }
 // A map saved before the clutch existed gets the first free key for it.
 if(saved?.keys&&typeof saved.keys==='object'&&!saved.keys.clutch){
  const used=Object.values(saved.keys).flat();
  saved.keys.clutch=[[...'cvxzbfgrthjklyuiopm1234567890'].find(k=>!used.includes(k))??'',''];
 }
 let bindings=validKeys(saved?.keys)?Object.fromEntries(Object.keys(actions).map(name=>[name,[...saved.keys[name]]])):defaultKeys();
 let lookup=new Map();
 function indexKeys(){
  lookup=new Map();
  for(const [name,pair] of Object.entries(bindings))pair.forEach((k,slot)=>{if(k)lookup.set(k,actions[name].game[slot])});
 }
 // Older versions had one switch per effect. Anyone using one keeps them on.
 if(typeof saved?.experimental!=='boolean'&&passes.some(name=>saved?.effects?.[name]===true))values.experimental=true;
 const statusLine=byId('effectsStatus');
 const graphics={on:Object.freeze(Object.fromEntries(passes.map(name=>[name,true]))),off:Object.freeze({})};
 window.GearLineGraphics={
  current:()=>values.experimental?graphics.on:graphics.off,
  status(text=''){
   if(statusLine.textContent!==text)statusLine.textContent=text;
  }
 };
 const level=name=>values[name]==='auto'?presets[name][quality]:values[name];
 const api={
  get pixels(){return limits[quality]},
  get blur(){return quality==='high'},
  // The scenery smear is cheap enough for the medium preset. It adds no movement
  // of its own, so only the player's choice turns it off, not the system one.
  get motionBlur(){return quality!=='low'&&values.motion!=='off'},
  get scale(){return Number(values.scale)/100},
  get fps(){return values.fps},
  // 'off' | 'low' | 'high'. Automatic values follow the quality preset.
  get shadows(){return level('shadows')},
  get reflections(){return level('reflections')},
  get particles(){return level('particles')},
  // The player's own choice wins over the system preference.
  get reduceMotion(){return values.motion==='off'||quality==='low'||values.motion==='auto'&&system.matches},
  get clutch(){return values.clutch},
  get steadyCamera(){return this.reduceMotion||toggle.checked},
  // Canonical game key for a physical key, or '' when it is not bound.
  // Name of the main key bound to an action, for on-screen hints.
  keyLabel:name=>keyName(bindings[name].find(Boolean)??''),
  key:raw=>lookup.get(raw.toLowerCase())||'',
  frame,
  vibrate(ms=12){if(values.vibration)navigator.vibrate?.(ms)}
 };

 // Frame pacing and counter. Returns false when this frame must be skipped.
 let mark=0,frames=0,since=0;
 const counter=document.createElement('output');
 counter.id='fpsCounter';
 counter.setAttribute('aria-hidden','true');
 byId('driving')?.append(counter);
 function frame(t){
  if(values.fps!=='max'){
   const gap=1000/values.fps,elapsed=t-mark;
   if(elapsed>-gap&&elapsed<gap-1.5)return false;
   // Keep the phase, so displays that are not a multiple still average the cap.
   mark=elapsed<-gap||elapsed>gap*3?t:mark+gap;
  }
  if(values.showFps){
   frames++;
   if(t-since>=500){
    if(t-since<2000)counter.value=Math.round(frames*1000/(t-since))+' FPS';
    since=t;frames=0;
   }
  }
  return true;
 }

 // The driving labels name the keys, so they follow a custom map.
 const keyLabels=[['steerL','left',k=>'↑ '+k+' / ESQUERDA'],['steerR','right',k=>'↓ '+k+' / DIREITA'],
  ['brake','brake',k=>'Freio '+k],['throttle','throttle',k=>'Acelerar '+k],
  ['down','shiftDown',k=>'− '+k],['up','shiftUp',k=>'+ '+k],['clutch','clutch',k=>'EMBREAGEM • '+k],['nitrobtn','nitro',k=>'NITRO • '+k]];
 const both=name=>bindings[name].filter(Boolean).map(keyName).join(' / ');
 const help=document.querySelector('#driving .help');
 const originals=new Map();
 function labelKeys(){
  const custom=JSON.stringify(bindings)!==JSON.stringify(defaultKeys());
  const put=(node,text)=>{
   if(!node)return;
   if(!originals.has(node))originals.set(node,node.innerHTML);
   if(custom)node.textContent=text;else node.innerHTML=originals.get(node);
  };
  for(const [id,name,text] of keyLabels)put(byId(id)?.querySelector('.desktop-control'),text(both(name)));
  put(help,'Engate a 1ª com '+both('shiftUp')+' antes de sair. TECLADO: '+both('throttle')+' acelerar · '+both('brake')
   +' frear · '+both('shiftDown')+' e '+both('shiftUp')+' marchas · segure '+both('nitro')+' com o acelerador para usar nitro · segure '+both('clutch')+' na largada e solte no verde · '
   +both('left')+' e '+both('right')+' direção no modo livre.');
 }

 const keyTable=byId('keyBindings');
 let capture=null;
 for(const [name,action] of Object.entries(actions)){
  const row=document.createElement('div');
  row.className='key-row';
  const label=document.createElement('span');
  label.textContent=action.label;
  row.append(label);
  for(const slot of [0,1]){
   const button=document.createElement('button');
   button.type='button';
   button.dataset.action=name;
   button.dataset.slot=slot;
   button.onclick=()=>{capture=capture?.button===button?null:{name,slot,button};render()};
   button.onblur=()=>{if(capture?.button===button){capture=null;render()}};
   row.append(button);
  }
  keyTable?.append(row);
 }
 const note=byId('settingsStatus');
 const say=text=>{if(note)note.textContent=text};
 function bind(name,slot,value){
  const previous=bindings[name][slot];
  if(value===previous)return;
  if(!value){
   if(!bindings[name][1-slot]){say(actions[name].label+' precisa de uma tecla.');return}
   bindings[name][slot]='';
   say('Tecla removida de '+actions[name].label+'.');
  }else{
   const next=structuredClone(bindings);
   let swapped='';
   for(const [other,pair] of Object.entries(next)){
    const at=pair.indexOf(value);
    if(at<0)continue;
    pair[at]=previous;
    swapped=other;
   }
   next[name][slot]=value;
   if(!validKeys(next)){say(keyName(value)+' é a única tecla de '+actions[swapped].label+'.');return}
   bindings=next;
   say(swapped&&swapped!==name?keyName(value)+' trocada com '+actions[swapped].label+'.':actions[name].label+': '+keyName(value)+'.');
  }
  indexKeys();labelKeys();
 }

 function render(){
  for(const button of dialog.querySelectorAll('[data-quality]')){
   button.setAttribute('aria-pressed',String(button.dataset.quality===quality));
  }
  byId('qualityHint').textContent=hints[quality];
  for(const button of dialog.querySelectorAll('[data-setting]')){
   button.setAttribute('aria-pressed',String(values[button.dataset.setting]===button.dataset.value));
  }
  for(const line of dialog.querySelectorAll('[data-resolved]')){
   const name=line.dataset.resolved;
   line.textContent=values[name]==='auto'?'Segue a qualidade: '+levelNames[level(name)]:'Ajuste manual';
  }
  for(const input of dialog.querySelectorAll('[data-switch]'))input.checked=values[input.dataset.switch];
  for(const button of keyTable?.querySelectorAll('button')??[]){
   const {action,slot}=button.dataset,listening=capture?.button===button;
   const text=listening?'Aperte…':keyName(bindings[action][slot]);
   if(button.textContent!==text)button.textContent=text;
   button.classList.toggle('listening',listening);
   button.setAttribute('aria-label',actions[action].label+(slot==='0'?', tecla principal: ':', tecla alternativa: ')+(listening?'aguardando tecla':bindings[action][slot]?keyName(bindings[action][slot]):'nenhuma'));
  }
  const motionHint=byId('motionHint');
  if(motionHint)motionHint.textContent=quality==='low'?'A qualidade baixa mantém as animações reduzidas.'
   :values.motion==='auto'?system.matches?'O sistema deste aparelho pede menos movimento, então elas estão reduzidas.':'Segue o sistema deste aparelho: ligadas.'
   :values.motion==='on'?'Sempre ligadas, mesmo que o sistema peça menos movimento.':'Interface e cenário parados, sem brilhos piscando nem garoa.';
  root.dataset.motion=api.reduceMotion?'off':'on';
  root.dataset.particles=api.particles;
  root.dataset.reflections=api.reflections;
  root.style.setProperty('--touch-zoom',touchZoom[values.touchSize]);
  root.style.setProperty('--touch-opacity',values.touchOpacity/100);
  root.dataset.touchSize=values.touchSize;
  root.dataset.glass=quality==='low'?'off':'on';
  counter.hidden=!values.showFps;
 }
 function save(){
  render();
  try{localStorage.setItem(key,JSON.stringify({quality,reduceShake:toggle.checked,...values,keys:bindings}))}catch{}
  window.dispatchEvent(new Event('gearline-graphics'));
 }
 for(const button of dialog.querySelectorAll('[data-quality]')){
  button.onclick=()=>{quality=button.dataset.quality;save()};
 }
 for(const button of dialog.querySelectorAll('[data-setting]')){
  button.onclick=()=>{values[button.dataset.setting]=button.dataset.value;save()};
 }
 for(const input of dialog.querySelectorAll('[data-switch]')){
  input.onchange=()=>{
   values[input.dataset.switch]=input.checked;
   save();
   if(input.dataset.switch==='vibration')api.vibrate(30);
  };
 }
 const vibration=dialog.querySelector('[data-switch=vibration]');
 if(vibration&&!navigator.vibrate){
  vibration.disabled=true;
  byId('vibrationHint').textContent='Este aparelho ou navegador não oferece vibração.';
 }
 toggle.onchange=save;
 system.addEventListener?.('change',()=>{render();window.dispatchEvent(new Event('gearline-graphics'))});

 // Tabs
 const tabs=[...dialog.querySelectorAll('[role=tab]')];
 const resetButton=byId('resetSettings');
 const shown=()=>tabs.find(tab=>tab.getAttribute('aria-selected')==='true');
 function select(tab,focus){
  for(const item of tabs){
   const active=item===tab;
   item.setAttribute('aria-selected',String(active));
   item.tabIndex=active?0:-1;
   byId(item.getAttribute('aria-controls')).hidden=!active;
  }
  capture=null;say('');
  resetButton.hidden=tab.dataset.tab==='account';
  byId('settingsPanels').scrollTop=0;
  tab.scrollIntoView?.({block:'nearest',inline:'nearest'});
  if(focus)tab.focus();
 }
 const turn=(by,focus)=>select(tabs[(tabs.indexOf(shown())+by+tabs.length)%tabs.length],focus);
 for(const tab of tabs)tab.onclick=()=>select(tab);
 resetButton.onclick=()=>{
  const tab=shown().dataset.tab;
  const clear=(...names)=>{for(const name of names)values[name]=choices[name]?.[0]??switches[name]};
  if(tab==='graphics'){
   quality='high';
   clear('shadows','reflections','particles','fps','scale','experimental');
  }else if(tab==='audio'){
   for(const input of dialog.querySelectorAll('[data-audio-setting]')){
    if(input.type==='checkbox')input.checked=input.defaultChecked;else input.value=input.defaultValue;
    input.dispatchEvent(new Event('input',{bubbles:true}));
   }
  }else if(tab==='controls'){
   bindings=defaultKeys();
   indexKeys();labelKeys();
   clear('touchSize','touchOpacity','vibration','clutch');
  }else{
   toggle.checked=false;
   clear('showFps','motion');
  }
  save();
  say(shown().textContent.trim()+': padrão restaurado.');
 };

 // Arrow keys walk the panel like a console menu. Q and E change tabs.
 const reachable=()=>[...byId(shown().getAttribute('aria-controls')).querySelectorAll('button,input,a[href]')]
  .filter(node=>!node.disabled&&node.offsetParent);
 dialog.addEventListener('keydown',event=>{
  const pressed=event.key.toLowerCase();
  if(capture){
   event.preventDefault();event.stopPropagation();
   if(event.repeat||['dead','unidentified','process','meta','os','capslock'].includes(pressed))return;
   const {name,slot,button}=capture;
   capture=null;
   if(pressed==='escape')say('Troca cancelada.');
   else bind(name,slot,pressed==='delete'?'':pressed);
   save();button.focus();
   return;
  }
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  const target=event.target,tab=target.closest('[role=tab]'),range=target.type==='range';
  const stop=()=>event.preventDefault();
  if(pressed==='q'||pressed==='pageup'){stop();return turn(-1,true)}
  if(pressed==='e'||pressed==='pagedown'){stop();return turn(1,true)}
  if(tab){
   if(pressed==='home'||pressed==='end'){stop();return select(tabs.at(pressed==='home'?0:-1),true)}
   const vertical=matchMedia('(orientation:landscape)').matches;
   if(vertical&&pressed==='arrowright'||!vertical&&pressed==='arrowdown'){stop();return reachable()[0]?.focus()}
   const by={arrowup:-1,arrowleft:-1,arrowdown:1,arrowright:1}[pressed];
   if(by){stop();turn(by,true)}
   return;
  }
  if(!target.closest('[role=tabpanel]')||!pressed.startsWith('arrow'))return;
  const nodes=reachable(),group=target.closest('.segment,.key-row');
  const side=pressed==='arrowleft'||pressed==='arrowright';
  if(side){
   if(range)return;
   stop();
   const peers=group?nodes.filter(node=>group.contains(node)):nodes;
   const next=peers[peers.indexOf(target)+(pressed==='arrowleft'?-1:1)];
   if(next&&group)next.focus();
   else if(pressed==='arrowleft')shown().focus();
   return;
  }
  stop();
  const down=pressed==='arrowdown';
  const rest=down?nodes.slice(nodes.indexOf(target)+1):nodes.slice(0,nodes.indexOf(target)).reverse();
  const next=rest.find(node=>!group||!group.contains(node));
  if(!next)return down?resetButton.focus():shown().focus();
  // Enter a segmented row at its chosen option.
  const entry=next.closest('.segment')?.querySelector('[aria-pressed=true]')??(next.closest('.key-row')?.querySelector('button'))??next;
  entry.focus();
  entry.scrollIntoView({block:'nearest'});
 });
 dialog.addEventListener('cancel',event=>{if(capture)event.preventDefault()});

 function account(){
  const name=byId('settingsPilot'),detail=byId('settingsPilotDetail');
  const pilot=typeof data==='undefined'?null:data;
  if(!name)return;
  name.textContent=pilot?.name||'Sem piloto conectado';
  void linking(Boolean(pilot));
  void GearLineAdmin.offer();
  detail.textContent=pilot?'Nível '+(1+Math.floor(pilot.xp/500))+' · '+pilot.races+' corridas · '+pilot.wins+' vitórias':'';
 }

 // Account recovery. Both ways need a service switched on by the owner of the
 // game, so the buttons say so instead of collecting an address for nothing.
 const googleButton=byId('linkGoogle'),emailButton=byId('linkEmail'),linkStatus=byId('linkStatus');
 const inApp=()=>Boolean(window.Capacitor?.isNativePlatform?.());
 const linkSay=text=>{linkStatus.textContent=text;linkStatus.scrollIntoView({block:'nearest'})};
 let googleReady=false;
 async function linking(signedIn){
  if(!googleButton)return;
  googleButton.disabled=emailButton.disabled=!signedIn;
  googleButton.textContent='Vincular Google';
  linkStatus.textContent='';
  if(!signedIn)return;
  try{
   googleReady=(await accounts.signInMethods()).google;
   if(googleReady&&await accounts.googleLinked()){googleButton.textContent='Vinculado';googleButton.disabled=true}
  }catch{googleReady=false}
 }
 if(googleButton)googleButton.onclick=async()=>{
  if(!googleReady){linkSay('O login com Google ainda não foi ligado neste servidor. Por enquanto, guarde bem a sua senha.');return}
  if(inApp()){linkSay('O Google não aceita este login dentro do aplicativo. Abra gearline.app.br no navegador e vincule por lá.');return}
  googleButton.disabled=true;linkSay('Abrindo o Google…');
  try{await accounts.linkGoogle()}
  catch{googleButton.disabled=false;linkSay('Não foi possível abrir o Google agora. Tente de novo.')}
 };
 if(emailButton)emailButton.onclick=()=>{linkSay('O envio de e-mails ainda não foi ligado neste servidor. Por enquanto, guarde bem a sua senha.')};
 trigger.onclick=()=>{account();say('');render();dialog.showModal();shown().focus({focusVisible:false})};
 byId('closeSettings').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{capture=null});
 byId('logout').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const box=dialog.getBoundingClientRect();
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();
 });
 new MutationObserver(()=>{
  if(trigger.classList.contains('hidden')&&dialog.open){
   document.querySelector('.gl-install[open]')?.close();
   dialog.close();
  }
 }).observe(trigger,{attributes:true,attributeFilter:['class']});
 indexKeys();
 labelKeys();
 render();
 return api;
})();
