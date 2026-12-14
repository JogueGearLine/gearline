const GearLineStreetTrack=(()=>{
 const houses=new Image();
 const asphalt=new Image(),finishChalk=new Image();
 const roadY=270,roadBottom=600,blockWidth=1460;
 const streetParallax=.45;
 const blockOffset=scroll=>-modulo(scroll*streetParallax,blockWidth*2);
 const modulo=(value,period)=>((value%period)+period)%period;
 let sky=null,streetLight=null,finishPaint=null;
 const playerGround=565,rivalGround=410;

 function load(){
  if(!houses.src)houses.src='-Assets/Texture/arrancada-rua-casas.webp';
  if(!asphalt.src)asphalt.src='-Assets/Texture/street-asphalt-real.webp';
  if(!finishChalk.src)finishChalk.src='-Assets/Texture/arrancada-rua-giz.webp';
 }

 function nightSky(width){
  if(sky?.width===width)return sky;
  sky=document.createElement('canvas');
  sky.width=width;
  sky.height=roadY;
  const ctx=sky.getContext('2d');
  const night=ctx.createLinearGradient(0,0,0,roadY);
  night.addColorStop(0,'#0b1525');
  night.addColorStop(.48,'#1f3045');
  night.addColorStop(1,'#43424a');
  ctx.fillStyle=night;
  ctx.fillRect(0,0,width,roadY);

  const moon=width*.74;
  const moonlight=ctx.createRadialGradient(moon,57,5,moon,57,39);
  moonlight.addColorStop(0,'#bcd0e53d');
  moonlight.addColorStop(1,'#bcd0e500');
  ctx.fillStyle=moonlight;
  ctx.fillRect(moon-75,0,150,132);
  ctx.fillStyle='#d7e4ed';
  ctx.beginPath();ctx.arc(moon,57,8,0,2*Math.PI);ctx.fill();

  ctx.fillStyle='#283546';
  ctx.beginPath();ctx.moveTo(0,roadY);
  for(let x=0;x<=width+12;x+=12){
   ctx.lineTo(x,162+21*Math.sin(x/143)+13*Math.cos(x/72));
  }
  ctx.lineTo(width,roadY);ctx.fill();
  return sky;
 }

 function drawBackdrop(ctx,width,scroll){
  ctx.drawImage(nightSky(width),0,0);
  if(houses.naturalWidth){
   const sourceWidth=houses.naturalWidth,sourceHeight=houses.naturalHeight;
   const height=233;
   for(let index=0,left=blockOffset(scroll);left<width;index++,left+=blockWidth){
    if(left+blockWidth<=0)continue;
    const mirrored=index%2===1;
    ctx.save();
    ctx.translate(left+(mirrored?blockWidth:0),roadY-height);
    if(mirrored)ctx.scale(-1,1);
    ctx.drawImage(houses,0,0,sourceWidth,sourceHeight,0,0,blockWidth,height);
    ctx.restore();
   }
  }
  ctx.fillStyle='#4f4a45';ctx.fillRect(0,roadY-7,width,7);
  ctx.fillStyle='#797168';ctx.fillRect(0,roadY-7,width,2);
  ctx.fillStyle='#302c2a';
  for(let x=-modulo(scroll*streetParallax,73);x<width;x+=73)ctx.fillRect(x,roadY-7,1,7);
 }

 function drawSurface(ctx,width,finishX){
  if(!asphalt.naturalWidth)return false;
  const tileHeight=(roadBottom-roadY)/2;
  const tileWidth=Math.round(tileHeight*asphalt.naturalWidth/asphalt.naturalHeight);
  const offset=Math.floor(modulo(-finishX,tileWidth));
  for(let x=-offset;x<width;x+=tileWidth){
   ctx.drawImage(asphalt,x,roadY,tileWidth,tileHeight);
   ctx.drawImage(asphalt,x,roadY+tileHeight,tileWidth,tileHeight);
  }
  return true;
 }

 function light(){
  if(streetLight)return streetLight;
  streetLight=document.createElement('canvas');
  streetLight.width=480;
  streetLight.height=276;
  const ctx=streetLight.getContext('2d');
  ctx.translate(240,138);ctx.scale(240,138);
  const glow=ctx.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,'#ffa95738');
  glow.addColorStop(.5,'#f7a55d1b');
  glow.addColorStop(1,'#f7943e00');
  ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);
  return streetLight;
 }

 function seededRandom(seed){
  return ()=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return seed/4294967296;
  };
 }

 function createCourse(length,{roadDamage=false}={}){
  if(!roadDamage)return {length,damage:[],holes:[]};
  const random=seededRandom(10973);
  const damage=[];
  function mark(x,y,width,height,depth){
   const outline=new Path2D();
   const rubble=[];
   const points=9+Math.floor(random()*5);
   for(let i=0;i<points;i++){
    const angle=2*Math.PI*i/points;
    const radius=.74+random()*.26;
    const px=Math.cos(angle)*width*.5*radius;
    const py=Math.sin(angle)*height*.5*radius+px*.07;
    if(i===0)outline.moveTo(px,py);
    else outline.lineTo(px,py);
    rubble.push([px*(1+random()*.22),py*(1+random()*.27),1+random()*2]);
   }
   outline.closePath();
   damage.push({x,y,width,height,depth,outline,rubble});
  }
  mark(380,playerGround,67,21,9);
  mark(600,rivalGround-17,99,27,0);
  for(let x=920;x<length-300;x+=380+random()*760){
   const lane=random()<.52?playerGround:rivalGround;
   const hole=random()<.64;
   const y=lane+(random()<.67?(random()-.5)*14:(random()-.5)*78);
   mark(x,y,38+random()*56+(hole?0:30),11+random()*17,hole?5+random()*7:0);
   if(random()<.38)mark(x+135,y+(random()-.5)*48,24+random()*38,9+random()*10,0);
  }
  return {length,damage,holes:damage.filter(mark=>mark.depth>0)};
 }

 function drawDamage(ctx,mark,x){
  const {y,outline,depth,height,rubble}=mark;
  ctx.save();
  ctx.translate(x,y);
  ctx.fillStyle=depth?'#13171cdb':'#31323597';
  ctx.fill(outline);
  ctx.lineWidth=depth?2:1;
  ctx.strokeStyle=depth?'#171b20b5':'#77726844';
  ctx.stroke(outline);
  if(depth){
   ctx.clip(outline);
   const rim=ctx.createLinearGradient(0,-height/2,0,height/2);
   rim.addColorStop(0,'#a49b8290');
   rim.addColorStop(.3,'#49413a70');
   rim.addColorStop(.52,'#12151a10');
   rim.addColorStop(1,'#94836a61');
   ctx.fillStyle=rim;
   ctx.fill(outline);
  }
  ctx.restore();
  ctx.fillStyle=depth?'#8e85715f':'#77776e36';
  for(const [dx,dy,size] of rubble)ctx.fillRect(x+dx,y+dy,size,1);
 }

 function fallbackChalk(){
  if(finishPaint)return finishPaint;
  finishPaint=document.createElement('canvas');
  finishPaint.width=19;
  finishPaint.height=312;
  const ctx=finishPaint.getContext('2d');
  const random=seededRandom(402);
  for(let y=0;y<finishPaint.height;y++){
   const edge=Math.round(Math.sin(y*.095)*1.3+random()*2);
   ctx.fillStyle='rgba(244,243,235,'+(.46+random()*.38)+')';
   ctx.fillRect(3+edge,y,10+Math.floor(random()*3),1);
  }
  ctx.globalCompositeOperation='destination-out';
  ctx.fillStyle='#0009';
  for(let i=0;i<460;i++)ctx.fillRect(random()*finishPaint.width,random()*finishPaint.height,1+random()*2,1+random()*3);
  return finishPaint;
 }

 function roadDepth(course,x,y){
  let depth=0;
  for(const hole of course.holes){
   const dx=(x-hole.x)/(hole.width*.46);
   if(dx<=-1)break;
   if(dx>=1)continue;
   const dy=(y-hole.y)/(hole.height*.4);
   const radius=dx*dx+dy*dy;
   if(radius<1)depth=Math.max(depth,hole.depth*(1-radius));
  }
  return depth;
 }

 function createSuspension(){
  const axle=()=>({wheel:0,wheelSpeed:0,body:0,bodySpeed:0});
  return {axles:[axle(),axle()],heave:0,pitch:0};
 }

 function stepSuspension(course,suspension,from,to,ground,model,width,lowered,dt){
  const scale=width/model.width;
  const steps=Math.max(4,Math.ceil(dt/.005));
  const step=dt/steps;
  const spring=lowered?145:102;
  for(let index=0;index<model.wheels.length;index++){
   const axle=suspension.axles[index];
   const offset=(model.width/2-model.wheels[index].axle)*scale;
   for(let substep=1;substep<=steps;substep++){
    const depth=roadDepth(course,from+(to-from)*substep/steps+offset,ground);
    const springForce=spring*(axle.wheel-axle.body)+13*(axle.wheelSpeed-axle.bodySpeed);
    axle.wheelSpeed+=(1050*(depth-axle.wheel)-32*axle.wheelSpeed-springForce)*step;
    axle.bodySpeed+=springForce*step;
    axle.wheel+=axle.wheelSpeed*step;
    axle.body+=axle.bodySpeed*step;
   }
  }
  const [front,rear]=suspension.axles;
  suspension.heave=(front.body+rear.body)/2;
  suspension.pitch=(rear.body-front.body)/(Math.abs(model.wheels[1].axle-model.wheels[0].axle)*scale);
 }

 function drawRoadDetails(ctx,width,scroll,finishX,course){
  const shade=ctx.createLinearGradient(0,roadY,0,roadBottom);
  shade.addColorStop(0,'#0e1119bb');
  shade.addColorStop(.08,'#171f2c67');
  shade.addColorStop(.54,'#1c283542');
  shade.addColorStop(1,'#10172479');
  ctx.fillStyle=shade;ctx.fillRect(0,roadY,width,roadBottom-roadY);
  ctx.fillStyle='#0e121866';ctx.fillRect(0,roadY,width,2);
  ctx.fillStyle='#ac95832e';ctx.fillRect(0,roadY+5,width,1);

  const startX=finishX-course.length;
  for(const mark of course.damage){
   const x=startX+mark.x;
   if(x>-mark.width&&x<width+mark.width)drawDamage(ctx,mark,x);
  }
  for(let x=-modulo(-startX,174);x<width;x+=174){
   ctx.fillStyle='#b598556e';
   ctx.fillRect(x,453,88,3);
   ctx.fillStyle='#b598553f';
   ctx.fillRect(x+3,456,82,1);
  }
  const chalkWidth=19,chalkHeight=312;
  if(finishX>-chalkWidth&&finishX<width+chalkWidth){
   ctx.drawImage(finishChalk.naturalWidth?finishChalk:fallbackChalk(),
    finishX-chalkWidth/2,roadY+8,chalkWidth,chalkHeight);
  }

  for(let index=-1,left=blockOffset(scroll)-blockWidth;left<width+240;index++,left+=blockWidth){
   for(const lamp of [.276,.756]){
    const x=left+(index%2===0?lamp:1-lamp)*blockWidth;
    if(x>-240&&x<width+240)ctx.drawImage(light(),x-240,roadY,480,274);
   }
  }
 }

 return {load,drawBackdrop,drawSurface,drawRoadDetails,createCourse,createSuspension,stepSuspension,playerGround,rivalGround};
})();
