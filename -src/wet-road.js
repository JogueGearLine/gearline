/* The road surface. Dry: only the expansion seams. Wet: the whole tarmac turns
   dark and mirrors what is on screen, smeared towards the camera and broken by
   the grain of the asphalt, with drops landing on it and spray from the tyres.
   There are no puddles: how wet it is comes from GearLineWeather. */
const GearLineWetRoad=(()=>{
 const seamWidth=2300;
 const hash=n=>{let v=Math.imul(n|0,374761393)^0x5bf03635;v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967296};
 const seamAt=n=>(n+.3+hash(n*31+7)*.4)*seamWidth;
 // Height under a tyre, for the visual suspension only. Positive is a dip.
 const seams=x=>{
  const s=(x-seamAt(Math.floor(x/seamWidth)))/58;
  return s>-1&&s<1?-15*(1-s*s)*(1-s*s):0;
 };
 const surfaces={street:seams,avenue:seams};

 const smooth=t=>t*t*(3-2*t);
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const modulo=(v,p)=>((v%p)+p)%p;
 let grain=null,fade=null,scenery=null,layer=null,streak=null,tail=null,blue=null,mist=null,seam=null;
 const grainWidth=768,grainHeight=165;
 function prepare(){
  if(grain)return;
  // What the tarmac takes back from the mirror: coarse wear and fine stones.
  // Columns wrap, so the tile repeats along the road.
  grain=canvas(grainWidth,grainHeight);
  let g=grain.getContext('2d');
  const image=g.createImageData(grainWidth,grainHeight);
  const wrap=(x,y,sx,sy,seed)=>{
   const n=grainWidth/sx,i=Math.floor(x/sx),j=Math.floor(y/sy),u=smooth(x/sx-i),v=smooth(y/sy-j),at=(a,b)=>hash((a%n)*57+b*7919+seed);
   return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
  };
  for(let y=0;y<grainHeight;y++)for(let x=0;x<grainWidth;x++){
   const wide=wrap(x,y,96,26,1),mid=wrap(x,y,12,11,9),fine=hash(x*911+y*3571);
   const k=.14+.5*wide*wide+.16*mid+.16*fine+(fine>.9?.22:0);
   image.data[(y*grainWidth+x)*4+3]=255*Math.min(.92,k);
  }
  g.putImageData(image,0,0);
  streak=canvas(32,128);
  g=streak.getContext('2d');
  let f=g.createLinearGradient(0,0,0,128);
  f.addColorStop(0,'#ffcf8a90');f.addColorStop(.25,'#ffc477d0');f.addColorStop(1,'#ff9d4a00');
  g.fillStyle=f;g.fillRect(0,0,32,128);
  g.globalCompositeOperation='destination-in';
  f=g.createLinearGradient(0,0,32,0);f.addColorStop(0,'#0000');f.addColorStop(.5,'#000');f.addColorStop(1,'#0000');
  g.fillStyle=f;g.fillRect(0,0,32,128);
  const glow=(a,b)=>{
   const c=canvas(48,48),k=c.getContext('2d'),r=k.createRadialGradient(24,24,0,24,24,24);
   r.addColorStop(0,a);r.addColorStop(1,b);k.fillStyle=r;k.fillRect(0,0,48,48);return c;
  };
  tail=glow('#ff4028e0','#ff200000');blue=glow('#6fc4ffe0','#1e6bff00');mist=glow('#c9d8e6a0','#c9d8e600');
  seam=canvas(28,330);
  g=seam.getContext('2d');
  for(let y=0;y<330;y+=3){
   const e=Math.sin(y*.11)*.8+hash(y+2)*1.4;
   g.fillStyle='#0b0d1199';g.fillRect(6+e,y,13,3);
   g.fillStyle='#9a938428';g.fillRect(5+e,y,1.5,3);
   g.fillStyle='#00000055';g.fillRect(19+e,y,2,3);
  }
 }
 // Fixed pools. Coordinates are world x, screen y.
 const drops=Array.from({length:240},()=>({life:0,x:0,y:0,vx:0,vy:0,floor:0}));
 const puffs=Array.from({length:72},()=>({life:0,x:0,y:0,vx:0,r:0}));
 let nextDrop=0,nextPuff=0,slow=0,lite=false;
 function reset(){
  for(const pool of [drops,puffs])for(const p of pool)p.life=0;
  slow=0;lite=false;scenery=null;
 }
 // Called for every tyre. x is its column in road pixels, wet goes from 0 to 1.
 function tyre(x,ground,speed,dt,pixelsPerMeter,wet){
  if(speed<12||dt<=0||wet<.15)return;
  const amount=GearLineShadows.level('particles');
  if(amount==='off')return;
  const force=Math.min(1,speed/150),v=speed/3.6*pixelsPerMeter,rate=(amount==='low'?.4:1)*wet*dt;
  for(let n=rate*(26+150*force)+Math.random();n>=1;n--){
   const d=drops[nextDrop++%drops.length];
   d.life=1;d.x=x-10+Math.random()*12;d.y=ground-2;d.floor=ground+3+Math.random()*7;
   d.vx=v*(.6+Math.random()*.35);d.vy=-(40+Math.random()*(70+170*force));
  }
  for(let n=rate*(8+30*force)+Math.random();n>=1;n--){
   const m=puffs[nextPuff++%puffs.length];m.life=1;m.x=x-16;m.y=ground-7;m.vx=v*(.68+Math.random()*.25);m.r=(12+26*force)*(.7+Math.random()*.6);
  }
 }
 function step(dt){
  // Drop scenery mirroring by itself when the device cannot keep up.
  if(dt>0)slow=dt>.027?slow+1:Math.max(0,slow-1);
  if(slow>50)lite=true;
  for(const d of drops){
   if(d.life<=0)continue;
   d.vy+=620*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=1-Math.min(1,dt*1.8);
   if(d.y>d.floor)d.life=0;
  }
  for(const m of puffs){if(m.life>0){m.life-=dt*1.9;m.x+=m.vx*dt;m.vx*=1-Math.min(1,dt*2);m.y-=12*dt}}
 }
 function drawSeams(ctx,width,origin,top,bottom){
  prepare();
  ctx.save();ctx.imageSmoothingQuality='low';
  for(let n=Math.floor((origin-40)/seamWidth);;n++){
   const x=seamAt(n)-origin;
   if(x>width+20)break;
   if(x>-20)ctx.drawImage(seam,x-14,top,28,bottom-top);
  }
  ctx.restore();
 }
 /* Small copy of the scenery already painted on ctx, from the top of the screen
    to the kerb. Few rows on purpose: stretched back, they smear downwards like
    light on wet tarmac. Call before the motion blur. */
 function capture(ctx,width,height,top){
  if(GearLineShadows.level('reflections')==='off'||lite)return;
  const w=Math.ceil(width*.14),h=Math.ceil(top*.055);
  if(scenery?.canvas.width!==w||scenery.canvas.height!==h)scenery=canvas(w,h).getContext('2d');
  const sx=ctx.canvas.width/width,sy=ctx.canvas.height/height;
  scenery.globalCompositeOperation='copy';scenery.globalAlpha=1;scenery.imageSmoothingQuality='medium';
  scenery.drawImage(ctx.canvas,0,0,width*sx,top*sy,0,0,w,h);
  // Lamps and lit windows stand out in water, dark walls fade into it.
  scenery.globalCompositeOperation='multiply';scenery.globalAlpha=.85;scenery.drawImage(scenery.canvas,0,0);
  scenery.globalCompositeOperation='lighter';scenery.globalAlpha=1;scenery.drawImage(scenery.canvas,0,0);
 }
 /* scene: {kind,width,top,origin,time,wet,rain,lamp,cars:[{x,y,width,entry,braking}]}
    origin is the road pixel at screen x=0. Draws under the cars. */
 function draw(ctx,scene){
  const {width,top,origin,wet}=scene;
  if(wet<=.01)return;
  prepare();
  // The drag strip has loud boards and a crowd. Its wide apron returns less.
  const grade=GearLineShadows.level('reflections'),depth=600-top,gain=scene.kind?1:.62;
  ctx.save();
  ctx.imageSmoothingQuality='low';
  // Water darkens the stone. Multiply keeps the lane paint readable.
  ctx.globalCompositeOperation='multiply';
  ctx.globalAlpha=wet*.8;ctx.fillStyle='#5d6a7c';ctx.fillRect(0,top,width,depth);
  ctx.globalCompositeOperation='source-over';
  if(grade!=='off'){
   const full=grade==='high'&&!lite,s=full?.75:.5,lw=Math.ceil(width*s),lh=Math.ceil(depth*s);
   // Recreated, not resized: a canvas born tiny stays in system memory and then
   // every stamp from a GPU canvas costs a read-back.
   if(layer?.canvas.width!==lw||layer.canvas.height!==lh){
    layer=canvas(lw,lh).getContext('2d');
    fade=layer.createLinearGradient(0,0,0,lh);
    fade.addColorStop(0,'#000');fade.addColorStop(.45,'#000000d0');fade.addColorStop(1,'#000000a6');
   }
   const l=layer;
   l.setTransform(1,0,0,1,0,0);
   l.globalAlpha=1;l.globalCompositeOperation='source-over';l.imageSmoothingQuality='low';
   l.clearRect(0,0,lw,lh);
   l.setTransform(s,0,0,s,0,-top*s);
   if(scenery&&!lite){
    // Kerb at the far side, rooftops and sky towards the camera.
    l.save();l.translate(0,top);l.scale(1,-1);l.globalAlpha=gain;
    l.drawImage(scenery.canvas,0,0,scenery.canvas.width,scenery.canvas.height,0,-depth-4,width,depth+4);
    l.globalAlpha=.5*gain;
    l.drawImage(scenery.canvas,0,0,scenery.canvas.width,scenery.canvas.height,0,-depth-20,width,depth+4);
    l.restore();
   }
   if(scene.kind){
    l.globalCompositeOperation='lighter';
    for(let x=modulo(scene.lamp,600)-600;x<width+40;x+=600){
     l.globalAlpha=.55;l.drawImage(streak,x-24,top+2,48,depth*.95);
     l.globalAlpha=.6;l.drawImage(streak,x-8,top+2,16,depth*.7);
    }
   }
   l.globalCompositeOperation='source-over';
   for(const c of scene.cars){
    if(!c.entry)continue;
    // The near lane leaves little road below the tyres. Foreshorten the image
    // there, so the doors and the windows still fit.
    const h=c.width*c.entry.ratio*(c.y>520?.42:.72),heave=(c.pose?.heave||0)*.4;
    for(let i=0;i<(full?3:2);i++){
     // Each copy a little longer: the image loses focus away from the tyres.
     const k=1+i*.16;
     l.globalAlpha=[.85,.45,.3][i];
     l.save();l.translate(c.x,c.y+heave-2);l.scale(1,-1);
     l.drawImage(c.entry.image,-c.width/2,-h*k+1,c.width,h*k);
     l.restore();
    }
    l.globalCompositeOperation='lighter';
    l.globalAlpha=c.braking?1:.5;
    const r=c.braking?34:17,y=c.y+c.width*(c.y>520?.07:.13);
    l.drawImage(tail,c.x-c.width*.47-r,y-r*1.6,r*2,r*3.6);
    if(c.nitro){l.globalAlpha=.9;l.drawImage(blue,c.x-c.width*.56-46,c.y-4,92,50)}
    l.globalCompositeOperation='source-over';
   }
   l.globalAlpha=1;l.globalCompositeOperation='destination-out';
   const span=grainWidth*1.5;
   for(let x=-modulo(origin,span);x<width;x+=span)l.drawImage(grain,x,top,span+.5,depth);
   l.globalCompositeOperation='destination-in';
   l.setTransform(1,0,0,1,0,0);l.fillStyle=fade;l.fillRect(0,0,lw,lh);
   ctx.globalAlpha=wet*.72;
   ctx.drawImage(l.canvas,0,top,width,depth);
   ctx.globalCompositeOperation='screen';ctx.globalAlpha=wet*.5;
   ctx.drawImage(l.canvas,0,top,width,depth);
   ctx.globalCompositeOperation='source-over';
  }
  landing(ctx,scene);
  ctx.restore();
 }
 // Every drop that lands: a flat ring and a short splash, fixed to the road.
 function landing(ctx,{width,top,origin,rain,time}){
  const amount=GearLineShadows.level('particles');
  if(rain<=.02||amount==='off')return;
  const count=Math.round((amount==='low'?30:84)*rain),span=width+120,life=.34;
  ctx.strokeStyle='#d5e4f2';ctx.lineWidth=1;
  for(const splash of [false,true]){
   ctx.globalAlpha=splash?.5:.3;ctx.beginPath();
   for(let i=0;i<count;i++){
    const clock=time/life+hash(i*17+3),turn=Math.floor(clock),a=clock-turn,id=i*131+turn*7;
    const near=hash(id+5),y=top+10+near*near*(590-top)*.5+near*(590-top)*.48;
    const x=modulo(hash(id)*span-origin,span)-60,size=.55+near*.75;
    if(splash){if(a<.45){const h=7*size*Math.sin(a/.45*Math.PI);ctx.moveTo(x-1.5*size,y);ctx.lineTo(x-3*size,y-h*.8);ctx.moveTo(x+1.5*size,y);ctx.lineTo(x+3*size,y-h)}}
    else{const r=(1+a*9)*size;ctx.moveTo(x+r,y);ctx.ellipse(x,y,r,r*.28,0,0,Math.PI*2)}
   }
   ctx.stroke();
  }
 }
 function drawSpray(ctx,origin,cameraSpeed){
  if(!mist)return;
  let any=false;
  ctx.save();
  ctx.imageSmoothingQuality='low';
  for(const m of puffs){
   if(m.life<=0)continue;
   const r=m.r*(2.1-m.life*1.1);
   ctx.globalAlpha=.42*m.life;ctx.drawImage(mist,m.x-origin-r,m.y-r*.6,r*2,r*1.2);
  }
  // Heavy drops first, then the fine curtain.
  ctx.strokeStyle='#e4f0fb';ctx.lineCap='round';
  for(const heavy of [true,false]){
   any=false;ctx.beginPath();
   for(let i=0;i<drops.length;i++){
    const d=drops[i];
    if(d.life<=0||(i%5===0)!==heavy)continue;
    any=true;
    const x=d.x-origin,t=heavy?.004:.006;
    ctx.moveTo(x,d.y);ctx.lineTo(x-(d.vx-cameraSpeed)*t,d.y-d.vy*t);
   }
   if(any){ctx.globalAlpha=heavy?.5:.32;ctx.lineWidth=heavy?1.6:1;ctx.stroke()}
  }
  ctx.restore();
 }
 return {surfaces,tyre,step,reset,capture,draw,drawSeams,drawSpray};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineWetRoad;
