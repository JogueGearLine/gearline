const GearLineFreeOnline=(()=>{
 const syncIntervalMs=200;
 const maximumPredictionMs=180;
 const stalePositionMs=1200;
 const presentationDelayMs=420;

 function recordPosition(history,position){
  const previous=history.at(-1);
  if(previous&&position.at<=previous.at+8)return;
  history.push(position);
  while(history.length>2&&history[1].at<position.at-stalePositionMs)history.shift();
 }

 function samplePosition(history,at,predictionMs=0){
  if(!history.length||at<history[0].at)return null;
  for(let index=1;index<history.length;index++){
   const next=history[index];
   if(at>next.at)continue;
   const previous=history[index-1];
   const ratio=(at-previous.at)/(next.at-previous.at);
   return {
    distance:previous.distance+(next.distance-previous.distance)*ratio,
    lane:previous.lane+(next.lane-previous.lane)*ratio
   };
  }
  const latest=history.at(-1);
  const lead=Math.min(predictionMs,at-latest.at)/1000;
  return {distance:latest.distance+latest.speed/3.6*lead,lane:latest.lane};
 }

 function relativePosition(peer,localHistory,now){
  if(now-peer.history.at(-1).at>stalePositionMs)return null;
  const at=now-presentationDelayMs;
  const local=samplePosition(localHistory,at);
  const remote=samplePosition(peer.history,at,maximumPredictionMs);
  if(!local||!remote)return null;
  const separation=remote.distance-local.distance;
  const gap=Math.sign(separation)*Math.max(0,Math.abs(separation)-.65);
  return {gap,lane:remote.lane};
 }

 function connect(api,vehicle,readDrive,onStatus){
  const session=crypto.randomUUID();
  const drivers=new Map();
  const localHistory=[];
  let sharedColor=vehicle.color;
  const place=mapId;
  let offset=0, joined=false, closed=false, pending=false, timer;
  let oneWay=null;
  const leave=()=>api.leaveFreeDrive(session).catch(()=>{});

  async function sync(){
   const drive=readDrive();
   const sentAt=performance.now();
   let delay=900;
   pending=true;
   try{
    const result=await api.syncFreeDrive({
     p_session:session,p_join:!joined,p_vehicle:vehicle.id,p_color:sharedColor,p_exhaust:vehicle.exhaust,
     p_distance:offset+drive.dist,p_lane:drive.lane,p_speed:drive.speed,p_braking:drive.braking,...(place==='avenida'?{}:{p_map:place})
    });
    if(!joined){joined=true;offset=result.distance-drive.dist;}
    if(closed)return;
    const now=performance.now();
    const measuredOneWay=Math.min(250,(now-sentAt)/2);
    oneWay=oneWay===null?measuredOneWay:oneWay*.8+measuredOneWay*.2;
    delay=Math.max(0,syncIntervalMs-(now-sentAt));
    for(const peer of result.drivers){
     const previous=drivers.get(peer.id);
     const ageAtReceiptMs=(Number.isFinite(peer.ageMs)?Math.max(0,peer.ageMs):0)+oneWay;
     if(ageAtReceiptMs>stalePositionMs)continue;
     const last=previous?.history.at(-1);
     const reusable=last&&now-last.at<=stalePositionMs&&peer.distance>=last.distance-1;
     const history=reusable?previous.history:[];
     recordPosition(history,{...peer,at:now-ageAtReceiptMs});
     drivers.set(peer.id,{
      ...peer,history,shownGap:reusable?previous.shownGap:null,
      shownLane:reusable?previous.shownLane:peer.lane,
      wheelAngle:reusable?previous.wheelAngle:0
     });
    }
    for(const [id,peer] of drivers)if(now-peer.history.at(-1).at>stalePositionMs)drivers.delete(id);
    const count=result.player_count??drivers.size+1;
    onStatus(count===1?'1 piloto na pista':count+' pilotos na pista');
   }catch(error){
    if(closed)return;
    // Older Avenida servers validate only the five presets on join.
    if(!joined&&sharedColor>=5&&error.message?.includes('GL_VEHICLE_REQUIRED')){
     sharedColor=0;
     delay=0;
     return;
    }
    if(error.message?.includes('GL_DRIVE_SESSION_ENDED')){
     drivers.clear();
     closed=true;
     onStatus('Sessão online encerrada');
     return;
    }
    if(error.code==='PGRST202'){
     closed=true;
     onStatus('Online em preparação');
     return;
    }
    onStatus('Pista indisponível • reconectando');
   }finally{
    pending=false;
    if(closed){if(joined)void leave();}
    else timer=setTimeout(sync,delay);
   }
  }

  void sync();
  return {
   drivers,
   position(distance){return offset+distance;},
   sampleLocal(distance,lane,now){
    if(joined)recordPosition(localHistory,{at:now,distance:offset+distance,lane,speed:0});
   },
   relativePosition(peer,now){return relativePosition(peer,localHistory,now);},
   close(){
    closed=true;
    clearTimeout(timer);
    drivers.clear();
    if(!pending&&joined)void leave();
   }
  };
 }
 const ground=lane=>297+(lane-360)*1.26;
 const carWidth=lane=>242+(lane-360)*.19;
 const pixelsPerMeter=62;
 const spawnLane=580;
 // Each Blender strip covers 120 m. Use shared world distance, including the join offset.
 const avenidaFiles=[
  '-Assets/Texture/avenida-sp-0.webp',
  '-Assets/Texture/avenida-sp-1.webp',
  '-Assets/Texture/avenida-sp-2.webp',
  '-Assets/Texture/avenida-sp-3.webp',
  '-Assets/Texture/avenida-sp-4.webp',
  '-Assets/Texture/avenida-sp-5.webp',
  '-Assets/Texture/avenida-sp-6.webp',
  '-Assets/Texture/avenida-sp-7.webp',
 ];
 const marginalFiles=[
  '-Assets/Texture/marginal-tiete-0.webp','-Assets/Texture/marginal-tiete-1.webp',
  '-Assets/Texture/marginal-tiete-2.webp','-Assets/Texture/marginal-tiete-3.webp',
  '-Assets/Texture/marginal-tiete-4.webp','-Assets/Texture/marginal-tiete-5.webp'
 ];
 const blockWidth=2400;
 const lights=new Map();
 function glow(color){
  if(lights.has(color))return lights.get(color);
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const g=tile.getContext('2d'),fade=g.createRadialGradient(128,128,0,128,128,128);
  fade.addColorStop(0,color+'ff');
  fade.addColorStop(.16,color+'91');
  fade.addColorStop(.53,color+'37');
  fade.addColorStop(1,color+'00');
  g.fillStyle=fade;g.fillRect(0,0,256,256);
  lights.set(color,tile);
  return tile;
 }
 // Sign centres, colours and spill radii in the orthographic render.
 const signs=[
  [[600,'#47cfff',320],[2020,'#38baff',220]],
  [[1000,'#ff8541',225]],
  [[960,'#51eeab',155]],
  [[300,'#ff4245',275],[800,'#82baff',196],[2160,'#26cbef',206]],
  [[1640,'#2beca0',223]],
  [[640,'#ff6950',270]],
  [[1340,'#ffbb40',235]],
  [[1800,'#f196e6',207]]
 ];
 /* Lamps repeat every 600 px. Each map keeps its own pictures and signs. */
 const maps={
  avenida:{name:'Avenida',title:'AVENIDA <span style="color:var(--lime)">URBANA.</span>',sky:'-Assets/Texture/avenida-urbana-online.webp',
   files:avenidaFiles,signs,lamp:190,strips:[],skyline:null},
  marginal:{name:'Marginal Tietê',title:'MARGINAL <span style="color:var(--lime)">TIETÊ.</span>',sky:'-Assets/Texture/marginal-tiete-fundo.webp',
   files:marginalFiles,lamp:300,twin:true,strips:[],skyline:null,
   signs:[[[660,'#1fae74',230],[932,'#1fae74',230]],[],[[520,'#b9ef4a',260]],[[2080,'#1fae74',220]],[[600,'#ff9a2a',240]],[[440,'#3f8fe0',250],[1260,'#1fae74',220],[1532,'#1fae74',220]]],
   // Viaducts shade the lanes under them: strip, from, to.
   shade:[[1,320,2160],[3,240,1760]]}
 };
 let map=maps.avenida,mapId='avenida';
 function choose(id){mapId=Object.hasOwn(maps,id)?id:'avenida';map=maps[mapId];return map}

 function drawFrontage(ctx,width,scroll){
  const {strips,signs,lamp}=map;
  const offset=scroll*20/pixelsPerMeter+285;
  const scale=Math.abs(ctx.getTransform().a)||1;
  const first=Math.floor(offset/blockWidth);
  for(let n=first;n*blockWidth-offset<width;n++){
   const i=(n%strips.length+strips.length)%strips.length;
   const left=Math.round((n*blockWidth-offset)*scale)/scale;
   const right=Math.round(((n+1)*blockWidth-offset)*scale)/scale;
   if(strips[i].naturalWidth)ctx.drawImage(strips[i],left,0,right-left,228);
  }
  ctx.save();
  ctx.globalCompositeOperation='screen';
  const warm=glow('#ffb465');
  for(let n=first-1;n*blockWidth-offset<width+320;n++){
   const i=(n%strips.length+strips.length)%strips.length;
   if(!strips[i].naturalWidth)continue;
   const left=n*blockWidth-offset;
   for(let x=left+lamp;x<left+blockWidth;x+=600){
    if(x< -280||x>width+280)continue;
    ctx.globalAlpha=.72;
    if(map.twin)for(const side of [-44,44])ctx.drawImage(warm,x+side-44,-27,88,88);
    else{ctx.drawImage(warm,x-62,-10,124,124);ctx.drawImage(warm,x-42,46,84,12)}
    ctx.globalAlpha=.17;ctx.drawImage(warm,x-264,190,528,312);
   }
   for(const [center,color,r] of signs[i]){
    const x=left+center;
    if(x< -r||x>width+r)continue;
    const bloom=glow(color);
    ctx.globalAlpha=.13;ctx.drawImage(bloom,x-r,187,r*2,205);
    ctx.globalAlpha=.18;ctx.drawImage(bloom,x-r,85,r*2,68);
   }
  }
  ctx.restore();
 }


 function loadScenery(){
  if(map.skyline)return;
  for(const src of map.files){
   const section=new Image();
   section.src=src;map.strips.push(section);
  }
  map.skyline=new Image();
  map.skyline.src=map.sky;
 }

 // River Tietê, the far bank and the city, then the carriageway.
 function drawMarginal(ctx,width,scroll,asphalt){
  const {skyline,strips}=map;
  const sky=ctx.createLinearGradient(0,0,0,228);
  sky.addColorStop(0,'#070b18');sky.addColorStop(.5,'#22264a');sky.addColorStop(.78,'#7a4a3c');
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,228);
  if(skyline?.complete&&skyline.naturalWidth){
   const tile=2052,offset=scroll*.06,first=Math.floor(offset/tile);
   for(let i=first,x=i*tile-offset;x<width;i++,x+=tile){
    const reversed=i%2!==0;
    ctx.save();ctx.translate(x+(reversed?tile:0),0);ctx.scale(reversed?-1:1,1);
    ctx.drawImage(skyline,0,0,tile,228);ctx.restore();
   }
   const haze=ctx.createLinearGradient(0,40,0,160);
   haze.addColorStop(0,'#54405800');haze.addColorStop(1,'#a8684a30');
   ctx.fillStyle=haze;ctx.fillRect(0,40,width,120);
  }
  ctx.fillStyle='#2b3138';ctx.fillRect(0,228,width,372);
  if(asphalt.complete&&asphalt.naturalWidth){
   const step=372;
   for(let x=-(scroll%step);x<width;x+=step)ctx.drawImage(asphalt,x,228,step,step);
  }
  ctx.fillStyle='#101a2452';ctx.fillRect(0,228,width,372);
  ctx.fillStyle='#8a8f8f2e';ctx.fillRect(0,228,width,16);ctx.fillRect(0,557,width,43);
  ctx.fillStyle='#e9e6d8';ctx.fillRect(0,245,width,3);ctx.fillRect(0,554,width,3);
  // Motorway lanes: 4 m of paint, 8 m of gap, and a cat's eye in between.
  const gap=12*pixelsPerMeter;
  for(let x=-(scroll%gap)-gap;x<width;x+=gap)for(const y of [323,399,475]){
   ctx.fillStyle='#d7dbdcc4';ctx.fillRect(x,y,4*pixelsPerMeter,3);
   ctx.fillStyle='#ffc766';ctx.fillRect(x+8*pixelsPerMeter-4,y,8,3);
  }
  if(!strips.some(section=>section.naturalWidth))return;
  drawFrontage(ctx,width,scroll);
  const offset=scroll*20/pixelsPerMeter+285,size=blockWidth*strips.length;
  for(const [n,from,to] of map.shade)for(let x=Math.floor(offset/size)*size-offset;x<width;x+=size){
   const a=x+n*blockWidth+from,b=x+n*blockWidth+to;
   if(b<0||a>width)continue;
   const dark=ctx.createLinearGradient(0,228,0,372);
   dark.addColorStop(0,'#05080d30');dark.addColorStop(1,'#05080d00');
   // Stacked with shrinking sides, so the ends fade out.
   ctx.fillStyle=dark;for(let side=0;side<6;side++)ctx.fillRect(a+side*14,228,b-a-side*28,144);
  }
 }

 function drawScenery(ctx,width,scroll,asphalt){
  if(mapId==='marginal')return drawMarginal(ctx,width,scroll,asphalt);
  const {skyline,strips}=map;
  const sky=ctx.createLinearGradient(0,0,0,228);
  sky.addColorStop(0,'#071322');sky.addColorStop(1,'#28374e');
  ctx.fillStyle=sky;ctx.fillRect(0,0,width,228);
  if(skyline?.complete&&skyline.naturalWidth){
   const tile=950, offset=scroll*.045, first=Math.floor(offset/tile);
   for(let i=first, x=i*tile-offset;x<width;i++,x+=tile){
    const reversed=i%2!==0;
    ctx.save();ctx.translate(x+(reversed?tile:0),0);ctx.scale(reversed?-1:1,1);
    ctx.drawImage(skyline,0,0,tile,228);ctx.restore();
   }
  }
  ctx.fillStyle='#38413e';ctx.fillRect(0,216,width,12);
  ctx.fillStyle='#292f36';ctx.fillRect(0,228,width,372);
  if(asphalt.complete&&asphalt.naturalWidth){
   const step=372;
   for(let x=-(scroll%step);x<width;x+=step)ctx.drawImage(asphalt,x,228,step,step);
  }
  ctx.fillStyle='#0c162069';ctx.fillRect(0,228,width,372);
  ctx.fillStyle='#5f6b7544';ctx.fillRect(0,228,width,20);ctx.fillRect(0,555,width,45);
  ctx.fillStyle='#bba871';ctx.fillRect(0,246,width,2);
  ctx.fillStyle='#e6e3d4';ctx.fillRect(0,552,width,2);
  ctx.fillStyle='#adb6bdad';
  for(let x=-(scroll%177);x<width;x+=177){
   for(const y of [323,399,475])ctx.fillRect(x,y,74,2);
  }
  if(strips.length&&strips.some(section=>section.naturalWidth)){
   drawFrontage(ctx,width,scroll);
   return;
  }
  for(let x=72-scroll%360;x<width+110;x+=360){
   ctx.strokeStyle='#334450';ctx.lineWidth=3;
   ctx.beginPath();ctx.moveTo(x,228);ctx.lineTo(x,139);ctx.lineTo(x+30,132);ctx.stroke();
   ctx.fillStyle='#f8d9a4';ctx.fillRect(x+24,131,14,3);
   const glow=ctx.createRadialGradient(x+31,134,1,x+31,134,25);
   glow.addColorStop(0,'#ffc47c67');glow.addColorStop(1,'#ffc47c00');
   ctx.fillStyle=glow;ctx.fillRect(x+6,109,50,50);
  }
 }

 return {maps,choose,get map(){return map},connect,recordPosition,relativePosition,loadScenery,drawScenery,ground,carWidth,pixelsPerMeter,spawnLane};
})();
