const GearLineAudio = (() => {
 const musicWorkerUrl=new URL('music-worker.js?v=20261213-synthpop',document.currentScript.src);
 const renderJobs=new Map();
 let musicWorker=null;
 const storageKey='gearline.audio.v1';
 const defaults={master:85,engine:72,effects:76,music:42,muted:false};
 const settings={...defaults};
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey));
  for(const bus of ['master','engine','effects','music']){
   if(Number.isFinite(saved?.[bus]))settings[bus]=Math.min(100,Math.max(0,saved[bus]));
  }
  settings.muted=saved?.muted===true;
 }catch{}

 const panels=[...document.querySelectorAll('[data-audio-panel]')];
 const buffers=new Map(),trackBuffers=new Map(),lastVariation=new Map(),shots=new Map();
 let context,buses,driveFx,popDrive,sessionGain,masterGain,desiredTrack=null,currentTrack=null,trackJob=0;
 let atmosphere=null,tire=null,wheelspin=null,scene='auth',resumePending=false;
 const level=value=>(value/100)**1.55;
 const busLevel=name=>name==='music'&&scene==='driving'?0:level(settings[name]);

 function buffer(channels){
  const output=context.createBuffer(channels.length,channels[0].length,GearLineSoundDesign.rate);
  channels.forEach((data,index)=>output.copyToChannel(data,index));
  return output;
 }
 function smoothed(param,value,time=.026){
  param.setTargetAtTime(value,context.currentTime,time);
 }
 function makeGain(value=1){
  const gain=context.createGain();
  gain.gain.value=value;
  return gain;
 }
 function applyVolumes(){
  if(!context)return;
  if(settings.muted||!settings.effects||!settings.master)setWheelspin(0);
  smoothed(masterGain.gain,settings.muted?0:level(settings.master));
  for(const bus of Object.keys(buses))smoothed(buses[bus].gain,busLevel(bus));
 }
 function render(){
  for(const panel of panels){
   for(const control of panel.querySelectorAll('[data-audio-setting]')){
    const value=settings[control.dataset.audioSetting];
    if(control.type==='checkbox')control.checked=value;
    else{
     control.value=value;
     control.parentElement.querySelector('output').value=value+'%';
    }
   }
  }
 }
 async function loadFile(path){
  const response=await fetch(path);
  if(!response.ok)throw new Error('Audio HTTP '+response.status);
  return context.decodeAudioData(await response.arrayBuffer());
 }
 function create(){
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(!AudioContext)return null;
  context=new AudioContext();
  buses={engine:makeGain(),effects:makeGain(),music:makeGain()};
  driveFx=makeGain();
  driveFx.connect(buses.effects);
  // The driver's backfire. The compressor swallows plain volume (double gives
  // 1.4 dB), so the shot is made denser first: about 4 dB louder, no clipping.
  popDrive=makeGain(.75);
  const dense=context.createWaveShaper();
  dense.curve=Float32Array.from({length:2049},(_,i)=>Math.tanh((i/1024-1)*4));
  dense.oversample='2x';
  popDrive.connect(dense).connect(makeGain(2.5)).connect(driveFx);
  masterGain=makeGain(settings.muted?0:level(settings.master));
  sessionGain=makeGain(document.hidden?0:1);
  const compressor=context.createDynamicsCompressor();
  compressor.threshold.value=-12;
  compressor.knee.value=9;
  compressor.ratio.value=5;
  compressor.attack.value=.003;
  compressor.release.value=.13;
  for(const [name,bus] of Object.entries(buses)){
   bus.gain.value=busLevel(name);
   bus.connect(compressor);
  }
  compressor.connect(masterGain).connect(sessionGain).connect(context.destination);
  for(const [name,versions] of Object.entries(GearLineSoundDesign.effects())){
   buffers.set(name,versions.map(samples=>buffer([samples])));
  }
  for(const [name,path] of Object.entries(GearLineSoundDesign.effectFiles)){
   const paths=Array.isArray(path)?path:[path];
   Promise.all(paths.map(url=>loadFile(url).catch(()=>null))).then(results=>{
    const decoded=results.filter(Boolean);
    if(decoded.length)buffers.set(name,decoded);
   });
  }
  return context;
 }
 function unlock(){
  if(document.hidden)return context??null;
  try{
   if(!context){
    if(!create())return null;
    setTrack(desiredTrack);
   }
   if(context.state==='running')return context;
   if(!resumePending){
    resumePending=true;
    context.resume().then(()=>setTrack(desiredTrack)).catch(()=>{}).finally(()=>{resumePending=false});
   }
   return context;
  }catch{return null}
 }
 function clip(name,output,volume,{loop=false,rate=1}={}){
  if(name==='burble'&&!buffers.has(name))name='pop';
  const variants=buffers.get(name);
  if(!context||!output||!variants?.length)return;
  const last=lastVariation.get(name)??-1;
  const index=variants.length===1?0:(last+1+Math.floor(Math.random()*(variants.length-1)))%variants.length;
  lastVariation.set(name,index);
  const source=context.createBufferSource(),gain=makeGain(volume);
  source.buffer=variants[index];
  source.loop=loop;
  source.playbackRate.value=rate;
  source.connect(gain).connect(output);
  source.onended=()=>{shots.delete(source);source.disconnect();gain.disconnect()};
  source.start();
  return {source,gain};
 }
 function play(name,{amount=1,rate=1,driving=false,output}={}){
  if(context?.state!=='running'||document.hidden||shots.size>=16)return;
  const pop=name==='pop'||name==='burble';
  const voice=clip(name,output??(driving?pop?popDrive:driveFx:buses.effects),amount,{rate});
  if(voice)shots.set(voice.source,driving||output?voice:null);
 }
 function fadeOut(voice,duration){
  if(!voice)return;
  smoothed(voice.gain.gain,0,duration/5);
  voice.source.stop(context.currentTime+duration);
 }
 async function renderTrack(name){
  if(!musicWorker&&typeof Worker==='function'){
   try{
    musicWorker=new Worker(musicWorkerUrl);
    musicWorker.onmessage=({data})=>{
     renderJobs.get(data.name)?.(data.channels);
     renderJobs.delete(data.name);
    };
    musicWorker.onerror=()=>{
     musicWorker.terminate();
     musicWorker=null;
     for(const resolve of renderJobs.values())resolve(null);
     renderJobs.clear();
    };
   }catch{}
  }
  if(!musicWorker)return GearLineSoundDesign.music(name);
  const channels=await new Promise(resolve=>{
   const previous=renderJobs.get(name);
   renderJobs.set(name,rendered=>{previous?.(rendered);resolve(rendered)});
   if(!previous)musicWorker.postMessage(name);
  });
  return channels??GearLineSoundDesign.music(name);
 }
 function setTrack(name){
  desiredTrack=name;
  if(!context||context.state!=='running'||document.hidden)return;
  const job=++trackJob;
  if(currentTrack?.name===name)return;
  if(!name){
   fadeOut(currentTrack,scene==='driving'?.06:.55);
   currentTrack=null;
   return;
  }
  const stillWanted=()=>job===trackJob&&context.state==='running'&&!document.hidden;
  const switchTrack=async ()=>{
   if(!stillWanted())return;
   if(!trackBuffers.has(name)){
    const path=GearLineSoundDesign.musicFiles[name];
    const decoded=path?await loadFile(path).catch(()=>null):null;
    if(!stillWanted())return;
    const track=decoded??buffer(await renderTrack(name));
    trackBuffers.set(name,track);
    if(!stillWanted())return;
   }
   const source=context.createBufferSource(),gain=makeGain(0);
   source.buffer=trackBuffers.get(name);
   source.loop=true;
   source.connect(gain).connect(buses.music);
   source.onended=()=>{source.disconnect();gain.disconnect()};
   source.start();
   smoothed(gain.gain,.62,.20);
   fadeOut(currentTrack,.90);
   currentTrack={name,source,gain};
  };
  if(trackBuffers.has(name))switchTrack();
  else setTimeout(switchTrack,0);
 }
 function setScene(next,outcome){
  scene=next;
  if(context){
   smoothed(driveFx.gain,next==='driving'?1:0,.018);
   smoothed(buses.music.gain,busLevel('music'),.012);
  }
  const track=next==='auth'||next==='driving'?null:'menu';
  setTrack(track);
  if(next==='result')play(outcome==='win'?'win':outcome==='loss'?'loss':'confirm');
  if(next!=='driving')road(0,0);
  for(const panel of panels){
   if(panel.id==='musicHeader')panel.classList.toggle('hidden',next==='auth'||next==='driving');
   if((next==='driving')!==panel.classList.contains('music-driving'))panel.open=false;
  }
 }
 // Shape the seamless friction noise into two moving tread resonances.
 // Pitch follows tire slip, including when the car is stationary.
 function setWheelspin(slip){
  const amount=Number.isFinite(slip)?Math.min(1,slip):0;
  if(amount<=.01||scene!=='driving'||document.hidden||settings.muted||
    !settings.master||!settings.effects||context?.state!=='running'){
   if(wheelspin)fadeOut(wheelspin,.09);
   wheelspin=null;
   return;
  }
  if(!wheelspin){
   const tread=context.createBiquadFilter(),edge=context.createBiquadFilter();
   tread.type=edge.type='peaking';
   tread.Q.value=2.2;
   edge.Q.value=3;
   tread.connect(edge).connect(driveFx);
   const voice=clip('squeal',tread,0,{loop:true});
   if(!voice){tread.disconnect();edge.disconnect();return}
   const cleanup=voice.source.onended;
   voice.source.onended=()=>{cleanup();tread.disconnect();edge.disconnect()};
   wheelspin={...voice,tread,edge};
  }
  const {source,gain,tread,edge}=wheelspin;
  const t=context.currentTime;
  const flutter=.021*Math.sin(23*t)+.016*Math.sin(37*t)+.03*Math.sin(7*t);
  smoothed(source.playbackRate,(.70+.36*amount)*(1+flutter*.4),.045);
  smoothed(tread.frequency,(635+475*amount)*(1+flutter),.016);
  smoothed(edge.frequency,(1300+530*amount)*(1-flutter*.6),.023);
  smoothed(tread.gain,1+5*amount,.025);
  smoothed(edge.gain,1+4*amount,.036);
  smoothed(gain.gain,.30*Math.pow(amount,.9),.022);
 }
 window.GearLineTireSound={set:setWheelspin};
 function road(city,slip,speed=0,paused=false){
  if(!context)return;
  if(paused||scene!=='driving')setWheelspin(0);
  smoothed(driveFx.gain,scene==='driving'&&!paused?1:0,.022);
  if(city>0&&!atmosphere)atmosphere=clip('city',driveFx,0,{loop:true});
  if(slip>0&&!tire)tire=clip('tire',driveFx,0,{loop:true});
  if(atmosphere)smoothed(atmosphere.gain.gain,city,.28);
  if(tire){
   smoothed(tire.gain.gain,slip*.30,.04);
   smoothed(tire.source.playbackRate,.78+Math.min(.39,speed/180),.07);
  }
 }
 function stopRoad(){
  if(!context)return;
  setWheelspin(0);
  fadeOut(atmosphere,.30);
  fadeOut(tire,.18);
  for(const [source,voice] of shots){
   if(!voice)continue;
   fadeOut(voice,.075);
   shots.delete(source);
  }
  atmosphere=tire=null;
  smoothed(driveFx.gain,0,.018);
 }
 function duckEngine(strength,delay=.12){
  if(context?.state!=='running'||!settings.effects)return;
  const now=context.currentTime,param=buses.engine.gain,normal=level(settings.engine);
  param.cancelScheduledValues(now);
  param.setTargetAtTime(normal*(1-.65*strength*Math.min(1,settings.effects/65)),now,.004);
  param.setTargetAtTime(normal,now+delay,.054);
 }
 for(const panel of panels){
  panel.addEventListener('input',event=>{
   const control=event.target;
   const key=control.dataset.audioSetting;
   if(!Object.hasOwn(settings,key))return;
   settings[key]=control.type==='checkbox'?control.checked:Number(control.value);
   if(context)for(const bus of [masterGain,...Object.values(buses)])bus.gain.cancelScheduledValues(context.currentTime);
   applyVolumes();
   render();
   try{localStorage.setItem(storageKey,JSON.stringify(settings))}catch{}
  });
 }
 render();

 // Mobile touch unlocks on pointerup. Click also covers assistive activation.
 for(const event of ['pointerdown','pointerup','click','keydown']){
  document.addEventListener(event,e=>{
   if(e.isTrusted&&(event!=='pointerdown'||e.pointerType==='mouse'))unlock();
  },{capture:true,passive:true});
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('button:not(:disabled), a[href], summary, [type=radio]')&&
    !e.target.closest('#throttle,#brake,#nitrobtn,#up,#down,#steerL,#steerR,[aria-disabled=true]'))play('click');
 },true);
 document.addEventListener('visibilitychange',()=>{
  if(!context)return;
  if(document.hidden)setWheelspin(0);
  smoothed(sessionGain.gain,document.hidden?0:1,.018);
  if(!document.hidden){
   unlock();
   setTrack(desiredTrack);
  }
 });
 return {unlock,play,setScene,road,stopRoad,duckEngine,
  channel:name=>buses?.[name],
  driveEffects:()=>driveFx,
  layer:(name,output)=>clip(name,output,0,{loop:true})};
})();
