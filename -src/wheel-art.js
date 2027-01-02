const GearLineWheelArt=(()=>{
 const wheels=new Image(),brakes=new Image();
 const rows=['gol','peugeot206','astra','chevette','lancer','kadett','civic','opala','omega','maverick'];
 const finishes=[
  {name:'Grafite',color:'#494f55'},
  {name:'Vermelho',color:'#d72b23'},
  {name:'Azul',color:'#1b70d1'},
  {name:'Amarelo',color:'#e7ac23'},
  {name:'Verde',color:'#44a14d'},
  {name:'Prata',color:'#babdbf'}
 ];
 const factoryFinish=id=>id==='lancer'?1:0;

 function load(redraw){
  for(const image of [wheels,brakes])image.addEventListener('load',()=>{
   if(wheels.naturalWidth&&brakes.naturalWidth)redraw();
  });
  wheels.src='-Assets/Veículos/-Atualizados/rodas-encaixe-v2.webp';
  brakes.src='-Assets/Veículos/-Atualizados/freios-compartilhados.webp';
 }

 // Dark inner barrel, so the road never shows between the spokes. It follows the
 // hub. The arch itself is filled by GearLineWheelWells, which follows the body.
 function drawWheelWell(ctx,id,diameter){
  ctx.save();
  ctx.fillStyle='#08090a';
  ctx.beginPath();
  ctx.arc(0,0,diameter*.45,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
 }

 const coloredCalipers=new WeakMap();
 function caliperArt(image,finish){
  if(!finish||!finishes[finish])return image;
  if(!coloredCalipers.has(image))coloredCalipers.set(image,new Map());
  const cache=coloredCalipers.get(image);
  if(!cache.has(finish)){
   const layer=document.createElement('canvas');
   layer.width=image.naturalWidth;layer.height=image.naturalHeight;
   const paint=layer.getContext('2d');
   paint.drawImage(image,0,0);
   paint.globalCompositeOperation='source-atop';
   paint.globalAlpha=.72;
   paint.fillStyle=finishes[finish].color;
   paint.fillRect(0,0,layer.width,layer.height);
   cache.set(finish,layer);
  }
  return cache.get(finish);
 }
 function drawPart(ctx,image,size,angle,flip){
  ctx.save();
  if(angle)ctx.rotate(-angle);
  if(flip)ctx.scale(-1,1);
  if(image.getContext){
   // Tinted or blurred layers: a copy near the screen size and the cheap filter.
   const m=ctx.getTransform();
   image=GearLineBodyArt.drawable(image,1,size*Math.hypot(m.a,m.b));
   ctx.imageSmoothingQuality='low';
  }
  ctx.drawImage(image,-size/2,-size/2,size,size);
  ctx.restore();
 }
 // Measured in the 512px layers: repeating spoke groups, swept rotor radii,
 // then where the rubber starts and ends.
 const wheelGeometry={
  gol:[5,64,104,178,246],peugeot206:[5,59,104,189,246],astra:[8,64,104,179,246],
  chevette:[10,82,121,164,222],lancer:[5,84,131,197,242],kadett:[6,70,117,174,234],civic:[5,72,121,187,246],opala:[5,82,121,153,224],omega:[5,82,121,153,224],maverick:[5,82,121,153,224]
 };
 // Cache angular exposures across one spoke interval, never the caliper.
 // Each pass averages two turned copies of the last one: five passes make 32
 // samples. Adding 32 faint copies instead rounds dark rubber to gray and
 // leaves a jagged edge around the rim.
 const exposures=new WeakMap();
 const exposureSize=256,exposurePasses=5;
 function turnedPair(image,turn){
  const layer=document.createElement('canvas');
  layer.width=layer.height=exposureSize;
  const paint=layer.getContext('2d');
  paint.imageSmoothingQuality='high';
  paint.globalCompositeOperation='lighter';
  paint.globalAlpha=.5;
  paint.translate(exposureSize/2,exposureSize/2);
  for(const side of [-1,1]){
   paint.save();
   paint.rotate(side*turn);
   paint.drawImage(image,-exposureSize/2,-exposureSize/2,exposureSize,exposureSize);
   paint.restore();
  }
  return layer;
 }
 // Blurring spreads the dark tread edge and the rubber reads as see-through
 // gray against the road. Give the tyre its weight and outline back.
 function darkenTyre(layer,start,end,strength){
  const paint=layer.getContext('2d'),k=exposureSize/512,half=exposureSize/2;
  const shade=paint.createRadialGradient(half,half,start*k,half,half,(end+2)*k);
  const at=(stop,alpha)=>shade.addColorStop(stop,'rgba(6,7,8,'+alpha*strength+')');
  at(0,0);at(.1,.34);at(.72,.38);at(.9,.66);at(1,.9);
  paint.setTransform(1,0,0,1,0,0);
  paint.globalAlpha=1;
  paint.globalCompositeOperation='source-atop';
  paint.fillStyle=shade;
  paint.beginPath();
  paint.arc(half,half,half,0,Math.PI*2);
  paint.arc(half,half,start*k,0,Math.PI*2,true);
  paint.fill();
 }
 function spinningRim(rim,kmh,[groups,,,tyreStart,tyreEnd]){
  const step=Math.min(10,Math.round(Math.abs(kmh)/15));
  if(!step)return rim;
  if(!exposures.has(rim))exposures.set(rim,[]);
  const cache=exposures.get(rim);
  if(cache[step])return cache[step];
  const arc=(Math.PI*2/groups)*step/10;
  let layer=rim;
  for(let pass=0;pass<exposurePasses;pass++)layer=turnedPair(layer,arc/2**(pass+2));
  darkenTyre(layer,tyreStart,tyreEnd,Math.min(1,step/3));
  cache[step]=layer;
  return layer;
 }
 const hotRotors=new Map();
 function drawRotorHeat(ctx,size,heat,geometry){
  if(!(heat>.15))return;
  let hotRotor=hotRotors.get(geometry);
  if(!hotRotor){
   hotRotor=document.createElement('canvas');
   hotRotor.width=hotRotor.height=128;
   const paint=hotRotor.getContext('2d');
   const [,inner,outer]=geometry;
   const ring=paint.createRadialGradient(64,64,inner/4,64,64,outer/4);
   ring.addColorStop(0,'#99090000');
   ring.addColorStop(.18,'#ef2406');
   ring.addColorStop(.62,'#ff6811');
   ring.addColorStop(.9,'#ff3508');
   ring.addColorStop(1,'#c8180000');
   paint.fillStyle=ring;
   paint.fillRect(0,0,128,128);
   hotRotors.set(geometry,hotRotor);
  }
  ctx.save();
  ctx.globalAlpha*=Math.min(1,(heat-.15)/.85);
  ctx.drawImage(hotRotor,-size/2,-size/2,size,size);
  ctx.restore();
 }
 function draw(ctx,id,index,diameter,angle,finish,wheelSpeedKmh=0,brakeHeat=0){
  const row=rows.indexOf(id);
  const modelArt=refreshedCarSprites[id];
  const layered=Boolean(modelArt?.brake);
  const rim=layered?modelArt.frontWheel:wheels;
  const brakeArt=modelArt?.brake??brakes;
  if(row<0||!rim.naturalWidth||!brakeArt.naturalWidth)return false;
  const spec=refreshedCarSpecs[id];
  if(spec?.wheelCanvas){
   const size=diameter*spec.wheelCanvas/spec.diameter;
   drawWheelWell(ctx,id,diameter);
   const drum=index===1&&modelArt.drum;
   if(drum&&!drum.naturalWidth)return false;
   drawPart(ctx,drum||brakeArt,size,angle,true);
   const geometry=wheelGeometry[id];
   if(geometry&&!drum)drawRotorHeat(ctx,size,brakeHeat*(index===0?1:.58),geometry);
   if(!drum&&modelArt.caliper.naturalWidth)drawPart(ctx,caliperArt(modelArt.caliper,finish??factoryFinish(id)),size,0,index===1);
   drawPart(ctx,geometry?spinningRim(rim,wheelSpeedKmh,geometry):rim,size,angle,true);
   return true;
  }
  const drumX=index===1?spec?.rearDrumX:undefined;
  const defaultBrakeRatio=layered?(index===0?.48:.43):(index===0?.636:.581);
  const brakeRatio=(index===0?spec?.frontDiscRatio:spec?.rearBrakeRatio)??defaultBrakeRatio;
  const brakeDiameter=diameter*brakeRatio;
  drawWheelWell(ctx,id,diameter);
  ctx.save();
  ctx.rotate(-angle);
  ctx.drawImage(brakeArt,drumX??0,0,144,144,-brakeDiameter/2,-brakeDiameter/2,brakeDiameter,brakeDiameter);
  ctx.restore();
  if(drumX===undefined){
   const color=finishes[finish]?finish:factoryFinish(id);
   const caliperHeight=brakeDiameter*(layered ? .56 : .47);
   const caliperWidth=caliperHeight*34/66;
   ctx.drawImage(brakeArt,144+color*44,0,34,66,
    -brakeDiameter*(layered ? .56 : .46),-caliperHeight*.57,caliperWidth,caliperHeight);
  }
  ctx.rotate(-angle);
  if(layered)ctx.drawImage(rim,-diameter/2,-diameter/2,diameter,diameter);
  else ctx.drawImage(rim,index*256+4,row*256+4,248,248,-diameter/2,-diameter/2,diameter,diameter);
  return true;
 }

 return {load,draw,drawWheelWell,finishes,factoryFinish};
})();
