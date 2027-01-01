// Workshop scene: the selected car on a two-post lift, drawn on #carcanvas.
// World units are the pixels of the 1440x720 garage picture. The car side plane
// has scale 1. Lift pieces closer to or farther from the viewer use a small
// perspective so one post passes in front of the car and the other behind it.
const GearLineLift=(()=>{
 const worldWidth=1440,worldHeight=720;
 const floor=628,horizon=404,eyeX=1040,focal=9;
 const carCenter=640,carWidth=650;
 const nearPost={x:604,z:-.75},farPost={x:706,z:2.5};
 const postHeight=432,postWidth=54;
 const raisedSill=212; // Height of the sill above the floor with the lift up.
 const backdrop=new Image();
 const underside=new Map(),artwork=new Map();
 const canvas=()=>document.getElementById('carcanvas');
 const screen=()=>document.getElementById('garage');
 const still=()=>GearLineSettings.reduceMotion;

 const state={
  visible:false,carId:null,carX:0,arms:0,lift:0,want:1,
  ring:0,ringTime:9,braking:false,shown:'',pop:0,
  queue:[],focus:null,free:null,camera:null,frame:0,last:0
 };

 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const mix=(a,b,p)=>a+(b-a)*p;
 const easeOut=p=>1-(1-p)**3;
 const easeIn=p=>p*p;
 // Hydraulic lift: it gathers speed gently, climbs steadily and slows to a stop.
 const glide=p=>p<.25?p*p/(.5*.725):p>.7?1-(1-p)**2/(.6*.725):(p-.125)/.725;

 function project(x,height,z){
  const s=focal/(focal+z);
  return {x:eyeX+(x-eyeX)*s,y:horizon+(floor-horizon-height)*s,s};
 }
 function setting(name){return GearLineSettings[name]??'high'}

 // Data access ----------------------------------------------------------------
 // Run a read with another owned car selected, so that every existing helper
 // (setup, suspension, paint) answers for that car. Nothing is saved.
 function withCar(id,read){
  const selected=data.vehicleId;
  data.vehicleId=id;
  try{return read()}finally{data.vehicleId=selected}
 }
 // Lowest opaque pixel of the body under each jacking point.
 function sillAt(model,x){
  const key=model.id+':'+Math.round(x);
  if(underside.has(key))return underside.get(key);
  const spec=refreshedCarSpecs[model.id];
  const fallback=spec?.sill??model.axleY+40;
  if(!ready(model.body))return fallback;
  let result=fallback;
  try{
   const ratio=model.body.naturalWidth/model.width,span=Math.max(8,Math.round(28*ratio));
   const probe=document.createElement('canvas');
   probe.width=span;probe.height=model.body.naturalHeight;
   const ctx=probe.getContext('2d',{willReadFrequently:true});
   // Rebuilt bodies face right and are mirrored again by vehicle().
   const flipped=Boolean(refreshedCarSprites[model.id]?.driver);
   const source=(flipped?model.width-x:x)*ratio-span/2;
   ctx.drawImage(model.body,-source,0);
   const pixels=ctx.getImageData(0,0,span,probe.height).data;
   const rows=[];
   for(let column=0;column<span;column+=3){
    for(let y=probe.height-1;y>0;y--)if(pixels[(y*span+column)*4+3]>150){rows.push(y/ratio);break}
   }
   rows.sort((a,b)=>a-b);
   if(rows.length)result=rows[rows.length>>1];
  }catch{} // A file:// page cannot read pixels. The measured spec is enough.
  underside.set(key,result);
  return result;
 }
 // Geometry of the current car in world units. Pads sit on the reinforced
 // part of the sill, just behind the front wheel and ahead of the rear one.
 function measure(){
  return withCar(state.carId,()=>{
   const model=selectedVehicle(),scale=carWidth/model.width;
   const [front,rear]=model.wheels.map(wheel=>wheel.axle);
   const base=model.axleY+model.diameter/2,inset=model.diameter*.5+74;
   const drop=bodyDrop(model),rake=bodyRake(model);
   const worldX=x=>carCenter+(model.width/2-x)*scale;
   const pads=[front+inset,rear-inset].map(x=>{
    const sill=sillAt(model,x);
    const y=model.axleY+drop+(sill-model.axleY)*Math.cos(rake)+(x-model.width/2)*Math.sin(rake);
    return {x:worldX(x),clearance:(base-y)*scale};
   });
   const lowest=Math.min(pads[0].clearance,pads[1].clearance);
   return {model,scale,base,drop,pads,lowest,worldX,
    travel:raisedSill-lowest,
    axles:[front,rear].map(worldX)};
  });
 }

 // Animation --------------------------------------------------------------------
 function phase(ms,run,done){return {ms,run,done,time:0}}
 function travelTo(target,full=4600){
  let from;
  const move=phase(300+full*Math.abs(target-state.lift),p=>{
   from??=state.lift;
   state.lift=mix(from,target,glide(p));
  },()=>{state.ringTime=0;state.ring=target>from?-.5:1});
  move.lift=true;
  return move;
 }
 function engage(target){
  let from;
  return phase(700,p=>{from??=state.arms;state.arms=mix(from,target,p*p*(3-2*p))});
 }
 function rollIn(id){
  return phase(850,p=>{
   state.carId=id;
   state.carX=-1150*(1-easeOut(p));
   state.braking=p>.5&&p<1;
  },()=>{state.carX=0;state.braking=false;state.ringTime=0;state.ring=2});
 }
 function settle(){
  // Final state without motion.
  state.queue.length=0;
  state.carId=data.vehicleId;
  state.carX=0;state.arms=1;state.lift=state.want;state.ring=0;state.braking=false;
  state.camera=null;
 }
 function arrive(){
  const id=data.vehicleId;
  if(!id)return;
  if(still()){settle();return}
  state.queue.length=0;
  Object.assign(state,{carId:id,carX:-1150,arms:0,lift:0,ring:0,camera:null});
  state.queue.push(rollIn(id),engage(1));
 }
 function swap(){
  const id=data.vehicleId;
  if(still()){settle();return}
  state.queue.length=0;
  if(state.lift>0)state.queue.push(travelTo(0,2600));
  let from;
  state.queue.push(engage(0),phase(470,p=>{
   from??=state.carX;
   state.carX=mix(from,1250,easeIn(p));
  }),rollIn(id),engage(1));
 }
 function advance(dt){
  let current=state.queue[0];
  if(!current&&state.arms===1&&state.lift!==state.want){
   current=travelTo(state.want);
   state.queue.push(current);
  }
  if(current){
   current.time+=dt*1000;
   const p=Math.min(1,current.time/current.ms);
   current.run(p);
   if(p===1){state.queue.shift();current.done?.()}
  }
  state.ringTime+=dt;
  return Boolean(current)||state.ringTime<.8;
 }
 function ringOffset(){
  return state.ringTime<.8?state.ring*Math.exp(-state.ringTime*7)*Math.cos(state.ringTime*26):0;
 }

 // Camera -------------------------------------------------------------------------
 const regions={
  engineLevel:{at:(m)=>[m.front-40,m.axle-190],zoom:1.75},
  turboLevel:{at:(m)=>[m.front-150,m.axle-150],zoom:1.85},
  transmissionLevel:{at:(m)=>[m.front+190,m.axle-40],zoom:1.75},
  tireLevel:{at:(m)=>[m.front,m.axle],zoom:1.8,wheel:true},
  calipers:{at:(m)=>[m.front,m.axle],zoom:2.15,wheel:true},
  nitroLevel:{at:(m)=>[m.rear+70,m.axle-215],zoom:1.75},
  exhaust:{at:(m)=>m.exhaust,zoom:1.9},
  backfire:{at:(m)=>m.exhaust,zoom:1.9},
  lowered:{at:(m)=>[m.middle,m.axle-60],zoom:1.12},
  paint:{at:(m)=>[m.middle,m.axle-130],zoom:1.12}
 };
 function focusPoint(geometry,lifted){
  const region=regions[state.focus?.key];
  if(!region)return null;
  const {model,scale,base}=geometry;
  const [front,rear]=model.wheels.map(wheel=>wheel.axle);
  const [x,y]=region.at({front,rear,middle:model.width/2,axle:model.axleY,exhaust:[model.exhaustX,model.exhaustY]});
  const body=region.wheel?0:geometry.drop*scale;
  return {region,x:geometry.worldX(x)+state.carX,
   y:floor-lifted-(base-y)*scale+body};
 }
 function cameraTarget(width,height,point){
  const free=state.free??{x:0,y:0,width,height};
  // The whole car and both posts.
  const frame={left:282,right:998,top:138,bottom:690};
  const open=free.x+free.width;
  const cover=Math.max(open/worldWidth,height/worldHeight);
  const fit=Math.min(free.width/(frame.right-frame.left),free.height/(frame.bottom-frame.top));
  let x=(frame.left+frame.right)/2,y=(frame.top+frame.bottom)/2,zoom=Math.max(cover,fit);
  if(point){
   const close=Math.min(2.6,Math.max(cover,fit*point.region.zoom));
   const weight=clamp((point.region.zoom-1)/.6,0,1);
   x=mix(x,point.x-state.carX,weight);y=mix(y,point.y,weight);zoom=close;
  }
  const centerX=free.x+free.width/2,centerY=free.y+free.height/2;
  // The picture must always reach the edges of the open area. Behind the side
  // panel its mirrored copy continues the wall.
  x=clamp(x,centerX/zoom,worldWidth-(open-centerX)/zoom);
  y=clamp(y,centerY/zoom,worldHeight-(height-centerY)/zoom);
  return {x,y,zoom,centerX,centerY};
 }
 function moveCamera(target,dt){
  const camera=state.camera;
  if(!camera||still()){state.camera=target;return false}
  const k=1-Math.exp(-dt*5.2);
  let moving=false;
  for(const key of ['x','y','zoom','centerX','centerY']){
   const gap=target[key]-camera[key];
   if(Math.abs(gap)>(key==='zoom'?.001:.25)){camera[key]+=gap*k;moving=true}
   else camera[key]=target[key];
  }
  return moving;
 }

 // Lift drawing ---------------------------------------------------------------------
 function gradient(ctx,x0,y0,x1,y1,...stops){
  const fill=ctx.createLinearGradient(x0,y0,x1,y1);
  stops.forEach(([at,color])=>fill.addColorStop(at,color));
  return fill;
 }
 function box(ctx,x,y,w,h,fill,radius=0){
  ctx.fillStyle=fill;
  ctx.beginPath();
  if(radius)ctx.roundRect(x,y,w,h,radius);else ctx.rect(x,y,w,h);
  ctx.fill();
 }
 function bolt(ctx,x,y,r=2.4){
  ctx.fillStyle='#15181a';ctx.beginPath();ctx.arc(x,y+.7,r+.8,0,7);ctx.fill();
  ctx.fillStyle='#a5a9a8';ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  ctx.fillStyle='#e4e4dc';ctx.beginPath();ctx.arc(x-r*.3,y-r*.3,r*.38,0,7);ctx.fill();
 }
 // Deterministic chips and grime. The same lift looks the same every visit.
 function wear(ctx,seed,x,y,w,h,count){
  let n=seed;
  const random=()=>(n=(n*16807)%2147483647)/2147483647;
  for(let i=0;i<count;i++){
   const edge=random()<.6,px=edge?(random()<.5?x+random()*3:x+w-3+random()*2):x+random()*w;
   const py=y+random()*h,size=.5+random()*1.5;
   ctx.fillStyle=random()<.55?'#2b1512b8':'#8a6a5c80';
   ctx.beginPath();ctx.ellipse(px,py,size*.8,size*(1+random()*1.9),random(),0,7);ctx.fill();
  }
 }
 function hazard(ctx,x,y,w,h){
  ctx.save();
  ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  box(ctx,x,y,w,h,'#d9a51b');
  ctx.fillStyle='#17181a';
  for(let at=y-w;at<y+h+w;at+=25){
   ctx.beginPath();ctx.moveTo(x,at+w*.72);ctx.lineTo(x+w,at);ctx.lineTo(x+w,at+12);ctx.lineTo(x,at+12+w*.72);ctx.fill();
  }
  box(ctx,x,y,w,h,gradient(ctx,x,0,x+w,0,[0,'#0008'],[.2,'#fff2'],[.5,'#0000'],[1,'#0009']));
  ctx.restore();
 }
 function basePlate(ctx,w){
  // Steel plate anchored in the concrete, seen slightly from above.
  ctx.fillStyle='#0007';
  ctx.beginPath();ctx.ellipse(0,5,w*.66,11,0,0,7);ctx.fill();
  ctx.fillStyle=gradient(ctx,0,-9,0,5,[0,'#50565a'],[1,'#2a2e31']);
  ctx.beginPath();ctx.moveTo(-w*.46,-9);ctx.lineTo(w*.46,-9);ctx.lineTo(w*.54,4);ctx.lineTo(-w*.54,4);ctx.fill();
  box(ctx,-w*.54,4,w*1.08,4,'#17191b');
  for(const x of [-.44,-.35,.35,.44])bolt(ctx,x*w,-1.5,2.6);
 }
 const red={light:'#e2492f',main:'#b42a1b',shade:'#74160f',deep:'#3d0c09'};

 function farPostArt(ctx,carriage){
  const w=postWidth,h=postHeight;
  basePlate(ctx,112);
  // Open side of the C column: rails, chain and hydraulic ram are visible.
  box(ctx,-w/2,-h,w,h,gradient(ctx,-w/2,0,w/2,0,[0,red.shade],[.1,red.main],[.25,red.shade],[.76,red.shade],[.9,red.main],[1,red.deep]));
  box(ctx,-w*.29,-h+10,w*.58,h-14,gradient(ctx,-w*.29,0,w*.29,0,[0,'#060607'],[.3,'#17181a'],[.7,'#1d1e20'],[1,'#08090a']));
  // Safety latch ladder.
  for(let y=-h+28;y<-40;y+=21)box(ctx,7,y,6,9,'#050505');
  // Ram: body below, polished rod up to the carriage.
  box(ctx,-10,-carriage,6,carriage-34,gradient(ctx,-10,0,-4,0,[0,'#7a8286'],[.35,'#f4f7f6'],[.6,'#b6bdc0'],[1,'#545c60']));
  box(ctx,-13,-122,12,118,gradient(ctx,-13,0,-1,0,[0,'#1e2224'],[.35,'#5b6366'],[1,'#141718']));
  box(ctx,-14,-126,14,7,'#868d8f',2);
  // Leaf chain.
  ctx.strokeStyle='#75726a';ctx.lineWidth=3;ctx.setLineDash([4,2.4]);
  ctx.beginPath();ctx.moveTo(2,-h+18);ctx.lineTo(2,-carriage);ctx.stroke();ctx.setLineDash([]);
  box(ctx,-w/2,-h-6,w,12,gradient(ctx,0,-h-6,0,-h+6,[0,red.main],[1,red.deep]),2);
  hazard(ctx,-w/2,-66,w*.21,56);hazard(ctx,w/2-w*.21,-66,w*.21,56);
  wear(ctx,771,-w/2,-h,w,h,48);
 }
 function nearPostArt(ctx){
  const w=postWidth,h=postHeight,left=-w/2;
  basePlate(ctx,122);
  box(ctx,left,-h,w,h,gradient(ctx,left,0,-left,0,[0,red.deep],[.05,red.main],[.15,red.light],[.21,red.main],[.25,red.shade],[.32,red.main],[.7,red.main],[.76,red.shade],[.8,red.main],[.92,red.shade],[1,red.deep]));
  // Light from the tubes above fades down the folded plate.
  box(ctx,left,-h,w,h,gradient(ctx,0,-h,0,0,[0,'#ffd9a43d'],[.35,'#0000'],[1,'#00000070']));
  // Pressed ribs.
  for(const y of [-h+36,-h+132]){
   box(ctx,-9,y,18,66,gradient(ctx,-9,0,9,0,[0,red.deep],[.25,red.shade],[.9,red.main],[1,red.light]),5);
  }
  // Identification plate.
  box(ctx,-20,-194,40,26,gradient(ctx,0,-194,0,-168,[0,'#d9dad2'],[1,'#8f938f']),2);
  ctx.fillStyle='#15191c';ctx.textAlign='center';
  ctx.font='italic 900 8px "Barlow Condensed",sans-serif';ctx.fillText('GEARLINE',0,-184);
  ctx.font='800 6.4px "Barlow Condensed",sans-serif';ctx.fillText('MÁX. 4.000 kg',0,-173);
  for(const [x,y] of [[-17,-191],[17,-191],[-17,-171],[17,-171]])bolt(ctx,x,y,1);
  hazard(ctx,left,-78,w,68);
  wear(ctx,4242,left,-h,w,h,74);
  box(ctx,left-3,-h-8,w+6,15,gradient(ctx,0,-h-8,0,-h+7,[0,red.light],[.3,red.main],[1,red.deep]),2);
  bolt(ctx,-18,-h);bolt(ctx,18,-h);
  // Pump, oil tank and hose on the operator side.
  ctx.save();ctx.translate(left-2,-172);
  ctx.strokeStyle='#101214';ctx.lineWidth=5;
  ctx.beginPath();ctx.moveTo(-14,8);ctx.bezierCurveTo(-22,-60,-3,-90,-1,-130);ctx.lineTo(-1,-250);ctx.stroke();
  ctx.strokeStyle='#4b5154';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.moveTo(-15,8);ctx.bezierCurveTo(-23,-60,-4,-90,-2,-130);ctx.lineTo(-2,-250);ctx.stroke();
  box(ctx,-6,2,10,70,'#1b1e20');
  box(ctx,-31,0,27,42,gradient(ctx,-31,0,-4,0,[0,'#2b3236'],[.3,'#93a0a5'],[.55,'#5d696e'],[1,'#20272a']),4);
  ctx.fillStyle='#0005';for(let y=6;y<38;y+=5)ctx.fillRect(-31,y,27,1.6);
  box(ctx,-34,42,32,8,gradient(ctx,0,42,0,50,[0,'#c6cac8'],[1,'#6b7172']),2);
  box(ctx,-30,50,25,38,gradient(ctx,-30,0,-5,0,[0,'#08090a'],[.3,'#3a3f42'],[1,'#0b0c0d']),4);
  box(ctx,-28,64,21,1.5,'#d9a51b');
  ctx.strokeStyle='#b9bdbb';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-32,46);ctx.lineTo(-46,57);ctx.stroke();
  ctx.fillStyle='#c3261a';ctx.beginPath();ctx.arc(-47,58,4.6,0,7);ctx.fill();
  ctx.restore();
  // Switch box.
  box(ctx,-11,-238,22,34,'#22272a',3);
  ctx.fillStyle='#56d04a';ctx.beginPath();ctx.arc(0,-229,4.2,0,7);ctx.fill();
  ctx.fillStyle='#d43a29';ctx.beginPath();ctx.arc(0,-214,4.2,0,7);ctx.fill();
 }
 function postAt(ctx,post,draw,shade){
  const base=project(post.x,0,post.z);
  ctx.save();
  ctx.translate(base.x,base.y);
  ctx.scale(base.s,base.s);
  draw(ctx);
  if(shade)box(ctx,-postWidth/2,-postHeight,postWidth,postHeight,shade);
  ctx.restore();
 }
 function beam(ctx){
  // Overhead tube that carries the hose and the cable between the columns.
  const a=project(nearPost.x,postHeight+2,nearPost.z),b=project(farPost.x,postHeight+2,farPost.z);
  ctx.fillStyle=gradient(ctx,a.x,a.y,b.x,b.y,[0,red.main],[1,red.deep]);
  ctx.beginPath();
  ctx.moveTo(a.x-10,a.y-9*a.s);ctx.lineTo(a.x+16,a.y-9*a.s);ctx.lineTo(b.x+13,b.y-9*b.s);ctx.lineTo(b.x+13,b.y+8*b.s);ctx.lineTo(a.x+16,a.y+9*a.s);ctx.lineTo(a.x-10,a.y+9*a.s);ctx.fill();
  ctx.strokeStyle='#ff9b774d';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(a.x-10,a.y-8*a.s);ctx.lineTo(a.x+16,a.y-8*a.s);ctx.lineTo(b.x+13,b.y-8*b.s);ctx.stroke();
 }
 // One side of the lift: carriage, two telescopic arms and their screw pads.
 function armsAt(ctx,post,z,geometry,lifted,near){
  const s=project(0,0,z).s,pivot=project(post.x,0,z).x;
  const gap=(1-state.arms)*9;
  const level=geometry.lowest+lifted-gap; // Height of the lowest sill point.
  const armY=project(0,level-19,z).y;
  for(const [index,pad] of geometry.pads.entries()){
   const tip=mix(pivot+(index?-1:1)*42*s,project(pad.x,0,z).x,mix(.18,1,state.arms));
   const sill=project(0,pad.clearance+lifted-gap,z).y,dir=Math.sign(tip-pivot);
   const joint=pivot+(tip-pivot)*.56;
   // Inner steel section.
   box(ctx,Math.min(joint-dir*8,tip+dir*9),armY-5*s,Math.abs(tip+dir*9-joint+dir*8),11*s,
    gradient(ctx,0,armY-5*s,0,armY+6*s,[0,'#b3b8b7'],[.3,'#6d7475'],[1,'#25292b']),1.5);
   // Painted outer section, deeper near the carriage.
   ctx.fillStyle=gradient(ctx,0,armY-11*s,0,armY+12*s,[0,near?red.light:red.main],[.25,near?red.main:red.shade],[1,red.deep]);
   ctx.beginPath();ctx.moveTo(pivot,armY-11*s);ctx.lineTo(joint,armY-7*s);ctx.lineTo(joint,armY+8*s);ctx.lineTo(pivot,armY+12*s);ctx.fill();
   box(ctx,joint-dir*3-2,armY-8*s,4,17*s,'#2a0907');
   // Screw and rubber pad. The pad closes whatever gap the body rake leaves.
   const top=Math.min(sill,armY-7*s),padHeight=6*s;
   box(ctx,tip-4.5*s,top+padHeight,9*s,Math.max(0,armY+3*s-top-padHeight),gradient(ctx,tip-4.5*s,0,tip+4.5*s,0,[0,'#565c5d'],[.35,'#dfe3e0'],[1,'#3d4344']));
   ctx.strokeStyle='#0006';ctx.lineWidth=.8;
   for(let y=top+padHeight+2;y<armY;y+=2.6){ctx.beginPath();ctx.moveTo(tip-4.5*s,y);ctx.lineTo(tip+4.5*s,y+1);ctx.stroke()}
   box(ctx,tip-14*s,top,28*s,padHeight,gradient(ctx,0,top,0,top+padHeight,[0,'#4a4c4c'],[.3,'#202122'],[1,'#0b0b0c']),2*s);
   box(ctx,tip-9*s,armY+2*s,18*s,5*s,'#1c2022',1.5);
   if(near)bolt(ctx,mix(pivot,joint,.72),armY,2.2);
  }
  // Carriage with the toothed arm restraints.
  const w=(near?74:58)*s;
  box(ctx,pivot-w/2,armY-36*s,w,54*s,gradient(ctx,pivot-w/2,0,pivot+w/2,0,[0,red.deep],[.2,red.main],[.5,red.shade],[.82,red.main],[1,red.deep]),3);
  for(const side of [-1,1]){
   const x=pivot+side*w*.4;
   ctx.fillStyle='#15181a';ctx.beginPath();ctx.arc(x,armY,9*s,0,7);ctx.fill();
   ctx.strokeStyle='#8f9695';ctx.lineWidth=2.4*s;ctx.setLineDash([2.2*s,2*s]);ctx.beginPath();ctx.arc(x,armY,8*s,0,7);ctx.stroke();ctx.setLineDash([]);
   bolt(ctx,x,armY,3*s);
  }
 }

 // Scene --------------------------------------------------------------------------------
 function softShadow(ctx,x,y,rx,ry,opacity){
  ctx.save();
  ctx.translate(x,y);ctx.scale(rx,ry);
  const fall=ctx.createRadialGradient(0,0,0,0,0,1);
  fall.addColorStop(0,'rgba(5,4,3,'+opacity+')');
  fall.addColorStop(.5,'rgba(5,4,3,'+opacity*.55+')');
  fall.addColorStop(1,'rgba(5,4,3,0)');
  ctx.fillStyle=fall;ctx.fillRect(-1,-1,2,2);
  ctx.restore();
 }
 function art(source){
  if(!source)return null;
  let image=artwork.get(source);
  if(!image){
   image=new Image();
   image.onload=()=>refresh();
   image.src=source;
   artwork.set(source,image);
  }
  return image;
 }
 // The picture of the chosen part floats over its place in the car.
 function showPart(ctx,point,zoom,dt){
  const {key,art:source}=state.focus,image=art(source);
  if(!image||!ready(image))return false;
  if(state.shown!==key+source){state.shown=key+source;state.pop=0}
  state.pop=still()?1:Math.min(1,state.pop+dt*2.6);
  const p=easeOut(state.pop),free=state.free??{width:canvas().clientWidth,height:canvas().clientHeight};
  // Sized on the screen, never far beyond the pixels of the picture.
  const size=Math.min(330,free.height*.52,free.width*.52)/zoom*mix(.82,1,p);
  const ratio=size/Math.max(image.naturalWidth,image.naturalHeight),w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
  ctx.save();
  ctx.translate(point.x,point.y+mix(16,0,p)/zoom);
  ctx.globalAlpha=p;
  // The whole scene steps back, so only the part reads.
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#05080bb8';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.restore();
  softShadow(ctx,0,h*.5,w*.44,h*.08,.8);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,-w/2,-h/2,w,h);
  ctx.restore();
  return state.pop<1;
 }
 function paint(dt){
  const target=canvas();
  const width=target.clientWidth,height=target.clientHeight;
  if(!width||!height)return false;
  resizeDrawingBuffer(target,width,height,1);
  const ctx=drawingContext(target,width,height);
  const geometry=measure(),{model}=geometry;
  ensureVehicleAssets(model);
  const loading=!ready(backdrop)||!ready(model.body)||!ready(model.wheels[0].image);
  const offset=ringOffset();
  const lifted=state.lift*geometry.travel+(state.lift>0?offset:0);
  const point=state.queue.length>1?null:focusPoint(geometry,lifted);
  const cameraMoving=moveCamera(cameraTarget(width,height,point),dt);
  const {x,y,zoom,centerX,centerY}=state.camera;

  ctx.fillStyle='#171513';ctx.fillRect(0,0,width,height);
  ctx.translate(centerX,centerY);ctx.scale(zoom,zoom);ctx.translate(-x,-y);
  if(ready(backdrop)){
   if(x+(width-centerX)/zoom>worldWidth){
    ctx.save();ctx.translate(worldWidth*2,0);ctx.scale(-1,1);
    ctx.drawImage(backdrop,0,0,worldWidth,worldHeight);
    ctx.restore();
   }
   ctx.drawImage(backdrop,0,0,worldWidth,worldHeight);
  }

  // Shadows: sharp contact under the tyres on the floor, wide and faint above it.
  const shadows=setting('shadows'),up=state.lift;
  const center=carCenter+state.carX;
  if(shadows!=='off'){
   for(const post of [farPost,nearPost]){
    const base=project(post.x,0,post.z);
    softShadow(ctx,base.x+16,base.y+2,86*base.s,17*base.s,.6);
   }
  }
  if(up<1){
   ctx.save();ctx.globalAlpha=(1-up)**2;
   drawGarageShadow(ctx,model,center,floor,carWidth);
   ctx.restore();
  }
  if(up>0&&shadows!=='off')softShadow(ctx,center,floor-10,carWidth*(.56-.13*up),30-4*up,.56*Math.min(1,up*3)*(1-.34*up));

  const farArm=1.5;
  postAt(ctx,farPost,c=>farPostArt(c,geometry.lowest+lifted),'#0a070542');
  armsAt(ctx,farPost,farArm,geometry,lifted,false);
  if(!loading){
   const pitch=state.lift>0&&state.lift<1?0:offset*.0006;
   // The wheels stay at the height set in the workshop, on the floor or raised.
   const suspension={axles:[{wheel:0},{wheel:0}],heave:state.lift>0?0:offset,pitch};
   const angle=state.carX*2/(model.diameter*geometry.scale);
   withCar(state.carId,()=>vehicle(ctx,center,floor-lifted,carWidth,angle,0,state.braking,null,0,0,suspension));
  }
  armsAt(ctx,nearPost,-.12,geometry,lifted,true);
  beam(ctx);
  postAt(ctx,nearPost,nearPostArt);
  const popping=point&&!loading?showPart(ctx,point,zoom,dt):(state.shown='',false);
  // Lens falloff keeps the interface readable over the picture.
  ctx.setTransform(target.width/width,0,0,target.height/height,0,0);
  ctx.fillStyle=gradient(ctx,0,0,0,height,[0,'#05080bb0'],[.2,'#05080b00'],[.72,'#05080b00'],[1,'#05080ba8']);
  ctx.fillRect(0,0,width,height);
  return loading||cameraMoving||popping;
 }
 function tick(now){
  state.frame=0;
  if(!state.visible||!data?.vehicleId)return;
  const dt=clamp((now-state.last)/1000,0,.05);
  state.last=now;
  if(!state.queue.length&&state.carId!==data.vehicleId)swap();
  // Reduced motion skips the car rolling in and the camera, never the lift: a car
  // that jumps between floor and ceiling is harder to follow than a slow one.
  const acting=advance(dt);
  const pending=paint(dt);
  if(acting||pending||state.queue.length||state.lift!==state.want)schedule();
 }
 function schedule(){
  if(!state.frame&&state.visible)state.frame=requestAnimationFrame(tick);
 }
 // One redraw after any change. The loop keeps itself alive only while moving.
 function refresh(){
  if(!state.visible)return;
  if(!state.frame)state.last=performance.now()-16;
  schedule();
 }
 function visibility(){
  const visible=!screen().classList.contains('hidden');
  if(visible===state.visible)return;
  state.visible=visible;
  if(visible){
   if(!backdrop.src){
    backdrop.onload=()=>refresh();
    backdrop.src='-Assets/Texture/gearline-oficina-brasileira.webp';
   }
   state.want=1;
   arrive();refresh();
  }else{
   cancelAnimationFrame(state.frame);
   state.frame=0;state.queue.length=0;
  }
 }
 new MutationObserver(visibility).observe(screen(),{attributes:true,attributeFilter:['class']});

 return {
  refresh,withCar,
  // The part of the canvas not covered by panels, in CSS pixels.
  frame(rect){state.free=rect;refresh()},
  focus(next){state.focus=next;refresh()},
  // Called after the selected car changes.
  change(){
   if(state.visible&&state.carId!==data.vehicleId){swap();refresh()}
  },
  // A new order halfway turns the lift around instead of waiting for the end.
  raise(up){
   state.want=up?1:0;
   if(state.queue.length===1&&state.queue[0].lift)state.queue.length=0;
   refresh();
  },
  get raised(){return state.want===1},
  get moving(){return Boolean(state.frame)},
  // Read-only numbers for the alignment test.
  inspect(){
   const geometry=measure();
   return {car:state.carId,lift:state.lift,arms:state.arms,x:state.carX,queue:state.queue.length,
    pads:geometry.pads,travel:geometry.travel,axles:geometry.axles,frame:state.frame};
  }
 };
})();
