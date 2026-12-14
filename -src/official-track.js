const GearLineOfficialTrack=(()=>{
 const vergeY=250,roadY=270;
 const panorama=new Image(),stand=new Image(),spectators=new Image();
 let skyPlate=null,skyDusk=null,tintedStand=null,busierStand=null;
 const cloudPlates={},lightPools={};
 const loaded=image=>image.naturalWidth>0;
 const modulo=(value,period)=>((value%period)+period)%period;

 function load(dusk){
  if(!panorama.src)panorama.src='-Assets/Texture/arrancada-cidade.webp';
  if(!stand.src)stand.src='-Assets/Texture/arrancada-arquibancada.webp';
  if(dusk&&!spectators.src)spectators.src='-Assets/Texture/arrancada-torcida.webp';
 }

 function sky(width,dusk){
  if(skyPlate?.width===width&&skyDusk===dusk)return skyPlate;
  skyPlate=document.createElement('canvas');
  skyPlate.width=width;
  skyPlate.height=roadY;
  skyDusk=dusk;
  const ctx=skyPlate.getContext('2d');
  const horizon=ctx.createLinearGradient(0,0,0,roadY);
  const colors=dusk?['#222642','#635275','#d6816e','#e2a67d']:['#081121','#182b44','#36536c','#547187'];
  colors.forEach((color,index)=>horizon.addColorStop(index/3,color));
  ctx.fillStyle=horizon;
  ctx.fillRect(0,0,width,roadY);

  const orbX=width*(dusk?.80:.76),orbY=dusk?133:66,radius=dusk?34:20;
  const halo=ctx.createRadialGradient(orbX,orbY,radius*.45,orbX,orbY,dusk?175:92);
  halo.addColorStop(0,dusk?'#ffc689cc':'#b5d8ff80');
  halo.addColorStop(.45,dusk?'#f6a36b55':'#91bafa20');
  halo.addColorStop(1,'#0000');
  ctx.fillStyle=halo;
  ctx.fillRect(0,0,width,roadY);
  ctx.fillStyle=dusk?'#ffe0a9':'#f0f6ff';
  ctx.beginPath();
  ctx.arc(orbX,orbY,radius,0,Math.PI*2);
  ctx.fill();
  if(!dusk){
   ctx.fillStyle='#acbed5';
   ctx.globalAlpha=.36;
   for(let i=0;i<28;i++)ctx.fillRect((37+i*137)%width,(17+i*47)%137,i%5===0?2:1,1);
  }
  return skyPlate;
 }

 function standPosition(width,scroll,repeat=1){
  const standWidth=Math.max(660,width*.74);
  const left=-modulo(standWidth*.22+scroll*.16,standWidth*repeat);
  return {left,standWidth};
 }

 function cloudLayer(dusk){
  const variant=dusk?'dusk':'night';
  if(cloudPlates[variant])return cloudPlates[variant];
  const cloudPlate=document.createElement('canvas');
  cloudPlate.width=1200;
  cloudPlate.height=215;
  const ctx=cloudPlate.getContext('2d');
  const banks=[[5,25,425,99,.69],[298,70,440,111,.79],[652,10,430,98,.64],[861,78,336,103,.80],
   [68,103,470,103,.76],[470,107,420,96,.62]];
  for(const [x,y,width,height,opacity] of banks){
   ctx.save();
   ctx.translate(x,y);
   ctx.scale(width,height);
   const tint=ctx.createLinearGradient(0,0,0,1);
   tint.addColorStop(0,dusk?'#876984':'#50617f');
   tint.addColorStop(.30,dusk?'#5b4666':'#32425f');
   tint.addColorStop(.73,dusk?'#3c324c':'#1b2740');
   tint.addColorStop(1,dusk?'#3c324c00':'#1b274000');
   ctx.globalAlpha=opacity;
   ctx.fillStyle=tint;
   ctx.beginPath();
   ctx.moveTo(0,.81);
   ctx.bezierCurveTo(.02,.59,.08,.51,.13,.57);
   ctx.bezierCurveTo(.14,.37,.20,.32,.25,.39);
   ctx.bezierCurveTo(.27,.18,.33,.11,.39,.26);
   ctx.bezierCurveTo(.41,.01,.52,-.04,.56,.19);
   ctx.bezierCurveTo(.62,.06,.68,.19,.70,.37);
   ctx.bezierCurveTo(.77,.23,.84,.39,.85,.54);
   ctx.bezierCurveTo(.93,.48,.98,.66,1,.82);
   ctx.bezierCurveTo(.84,.98,.18,1.04,0,.81);
   ctx.closePath();
   ctx.fill();
   ctx.restore();
  }
  return cloudPlates[variant]=cloudPlate;
 }

 function toneGrandstand(){
  if(tintedStand)return tintedStand;
  tintedStand=document.createElement('canvas');
  const width=tintedStand.width=stand.naturalWidth;
  const height=tintedStand.height=stand.naturalHeight;
  const ctx=tintedStand.getContext('2d');
  // Treat the roof trim and seating independently of the amber lamps.
  const roofTop=Math.round(height*222/469);
  const roofBottom=Math.round(height*234/469);
  const seatTop=Math.round(height*322/469);
  const bands=[
   [0,roofTop,'none'],
   [roofTop,roofBottom,'saturate(.32) brightness(.65)'],
   [roofBottom,seatTop,'none'],
   [seatTop,height,'saturate(.62)']
  ];
  for(const [top,bottom,filter] of bands){
   ctx.filter=filter;
   const length=bottom-top;
   ctx.drawImage(stand,0,top,width,length,0,top,width,length);
  }
  return tintedStand;
 }

 function standWithCrowd(dusk){
  const base=toneGrandstand();
  if(!dusk||!loaded(spectators))return base;
  if(busierStand)return busierStand;
  busierStand=document.createElement('canvas');
  busierStand.width=stand.naturalWidth;
  busierStand.height=stand.naturalHeight;
  const ctx=busierStand.getContext('2d');
  ctx.drawImage(base,0,0);
  const cell=spectators.naturalWidth/4;
  const seats=[[211,599],[299,624],[382,574],[585,594],[616,626],[742,628],[930,631],[1075,572],[1157,615],[1350,609],[1480,623],[1657,599],[1791,627],[1868,599],[2018,625]];
  seats.forEach(([seatX,seatY],i)=>{
   // Seat coordinates are on the original grandstand, before its transparent border was trimmed.
   const x=(seatX-21)*stand.naturalWidth/2137;
   const y=(seatY-34)*stand.naturalHeight/653;
   const height=i%3===0?37:42;
   const width=height*cell/spectators.naturalHeight;
   ctx.drawImage(spectators,(i%4)*cell,0,cell,spectators.naturalHeight,x-width/2,y-height,width,height);
  });
  return busierStand;
 }

 function drawBackdrop(ctx,width,scroll,dusk,reduceMotion){
  ctx.drawImage(sky(width,dusk),0,0);
  const cloudWidth=width*1.18;
  const cloudLeft=-modulo(reduceMotion?0:scroll*.012,cloudWidth);
  for(let x=cloudLeft;x<width;x+=cloudWidth)ctx.drawImage(cloudLayer(dusk),x,-4,cloudWidth,215);
  if(loaded(panorama)){
   // Fixed to the viewport. The distant city has no track-scroll offset.
   ctx.drawImage(panorama,0,76,width,vergeY-76);
  }
  const verge=ctx.createLinearGradient(0,vergeY-17,0,roadY);
  verge.addColorStop(0,'#1d303000');
  verge.addColorStop(.52,dusk?'#3a4542':'#293d3d');
  verge.addColorStop(1,dusk?'#293437':'#172730');
  ctx.fillStyle=verge;
  ctx.fillRect(0,vergeY-17,width,roadY-vergeY+17);
  if(loaded(stand)){
   const {left,standWidth}=standPosition(width,scroll,2);
   // Trim the end platforms so the roof and seating meet when panels repeat.
   const inset=Math.round(stand.naturalWidth*.055);
   const section=stand.naturalWidth-2*inset;
   const standHeight=Math.min(197,standWidth*stand.naturalHeight/section);
   const standImage=standWithCrowd(dusk);
   for(let x=left,panel=0;x<width;x+=standWidth,panel++){
    if(x+standWidth<=0)continue;
    ctx.drawImage(standImage,inset,0,section,stand.naturalHeight,x,vergeY+10-standHeight,standWidth,standHeight);
    if(panel%2===0)drawGrandstandSign(ctx,x+standWidth*.45);
   }
  }
 }

 function drawGrandstandSign(ctx,center){
  ctx.save();
  ctx.translate(center,158);
  ctx.fillStyle='#151e23';
  ctx.fillRect(-103,-13,206,26);
  ctx.strokeStyle='#68736e';
  ctx.strokeRect(-102.5,-12.5,205,25);
  ctx.fillStyle='#bb9a58';
  ctx.fillRect(-99,9,198,2);
  ctx.font='bold 15px Arial';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle='#e6e3d6';
  ctx.fillText('AUTÓDROMO GEARLINE',0,0);
  ctx.restore();
 }

 function drawTrackSigns(ctx,width,finishX,distance,pixelsPerMeter){
  const startX=finishX-distance*pixelsPerMeter;
  const boxEntryX=startX+10*pixelsPerMeter;
  ctx.save();
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font='bold 19px Arial';
  const markers=[[startX,'LARGADA'],[boxEntryX,'BOXES →'],[finishX,distance+' m']];
  for(let mark=100;mark<=distance-10;mark+=100){
   markers.push([startX+mark*pixelsPerMeter,mark+' m']);
  }
  for(const [center,label] of markers){
   if(center<-65||center>width+65)continue;
   const boardWidth=label==='LARGADA'?106:98;
   const left=center-boardWidth/2;
   if(center===boxEntryX){
    ctx.fillStyle='#b49353';
    for(let offset=-62;offset<63;offset+=25)ctx.fillRect(center+offset,264,16,3);
   }
   ctx.fillStyle='#263039';
   ctx.fillRect(center-2,259,4,9);
   ctx.fillStyle='#172229';
   ctx.fillRect(left,229,boardWidth,33);
   ctx.strokeStyle='#969c89';
   ctx.strokeRect(left+.5,229.5,boardWidth-1,32);
   ctx.fillStyle='#b49353';
   ctx.fillRect(left+4,257,boardWidth-8,2);
   ctx.fillStyle='#f3efe2';
   ctx.fillText(label,center,245);
  }
  ctx.restore();
 }

 function lightPool(dusk){
  const variant=dusk?'dusk':'night';
  if(lightPools[variant])return lightPools[variant];
  const canvas=document.createElement('canvas');
  canvas.width=640;
  canvas.height=244;
  const ctx=canvas.getContext('2d');
  ctx.translate(320,122);
  ctx.scale(320,122);
  const pool=ctx.createRadialGradient(0,0,0,0,0,1);
  pool.addColorStop(0,dusk?'#ffd0a53d':'#c2e4ff4c');
  pool.addColorStop(.48,dusk?'#ffd0a51d':'#9bcfff26');
  pool.addColorStop(1,'#0000');
  ctx.fillStyle=pool;
  ctx.fillRect(-1,-1,2,2);
  lightPools[variant]=canvas;
  return canvas;
 }

 function drawLighting(ctx,width,top,bottom,scroll,dusk){
  const shade=ctx.createLinearGradient(0,top,0,bottom);
  shade.addColorStop(0,dusk?'#6e4a403b':'#1230416b');
  shade.addColorStop(.43,dusk?'#6e4a4008':'#102c440f');
  shade.addColorStop(1,'#08101b6e');
  ctx.fillStyle=shade;
  ctx.fillRect(0,top,width,bottom-top);
  const pool=lightPool(dusk);
  const {left,standWidth}=standPosition(width,scroll);
  for(let x=left-standWidth;x<width;x+=standWidth){
   ctx.drawImage(pool,x+standWidth*.16-218,top+4,500,235);
   ctx.drawImage(pool,x+standWidth*.82-236,top+44,540,230);
  }
 }

 return {load,drawBackdrop,drawLighting,drawTrackSigns};
})();
