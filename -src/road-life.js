/* Connects the visual modules to the race on screen: suspension poses, water,
   ground shadows, headlights. Reads the game's state and never writes it. */
const GearLineRoadLife=(()=>{
 const drive={speed:0,gear:0,rpm:0,gas:false,brake:false,lowered:false,steer:0,x:0,ground:0};
 const actors=Array.from({length:18},()=>({x:0,y:0,width:0,model:null,pose:null,entry:null,braking:false,speed:0}));
 const scene={kind:'',width:0,top:0,origin:0,time:0,wet:0,rain:0,lamp:0,cars:[]};
 const weather=GearLineWeather.state;
 let run=null,count=0,kind=null,origin=0,offset=0,camera=0,evening=false,composite=false;

 // The still is looked up twice a second, so paint changes are picked up cheaply.
 function still(s,model,remote,color){
  if(s.still&&s.stillFor===model&&--s.stillAge>0)return s.still;
  s.stillFor=model;s.stillAge=30;
  let loaded=0;
  for(const layer of Object.values(refreshedCarSprites[model.id]||{}))if(layer.naturalWidth)loaded++;
  if(!model.body.naturalWidth)return s.still=null;
  const height=remote?null:suspensionHeight();
  const key=color+(height?'h'+height.front+'_'+height.rear:'');
  return s.still=GearLineShadows.still(model,key,loaded,(ctx,cx,ground,width)=>
   vehicle(ctx,cx,ground,width,0,0,false,remote,0,0,null,true));
 }
 function actor(key,model,x,y,width,dt,remote,color,braking){
  const s=GearLineSuspension.of(key);
  const a=actors[count<actors.length?count++:count-1];
  a.x=x;a.y=y;a.width=width;a.model=model;a.braking=braking;a.speed=drive.speed;a.nitro=(remote||car).nitroActive===true;
  drive.x=origin+x;drive.ground=y;
  a.lift=(key===car?launchFx:key===rival?rivalLaunch?.fx:null)?.lift||0;
  a.pose=GearLineSuspension.step(s,model,dt,width,drive,kind?GearLineWetRoad.surfaces[kind]:null,kind==='street'?2.1:kind?1.6:.9);
  // Broken tarmac, when a course has it, moves the wheel itself.
  const holes=typeof key==='object'&&key.suspension?.axles;
  if(holes)for(let i=0;i<2;i++)a.pose.axles[i].wheel=holes[i].wheel;
  a.entry=GearLineShadows.level('shadows')==='high'||(weather.wet>.01&&GearLineShadows.level('reflections')!=='off')
   ?still(s,model,remote,color):null;
  // Reduced motion keeps the weight transfer, at half the travel.
  if(reducedMotion.matches){
   const calm=s.calm??={axles:a.pose.axles,heave:0,pitch:0,front:0,rear:0,shove:0};
   calm.heave=a.pose.heave*.5;calm.pitch=a.pose.pitch*.5;calm.front=a.pose.front*.5;calm.rear=a.pose.rear*.5;calm.shove=a.pose.shove*.5;
   a.pose=calm;
  }
  if(weather.wet>.01){
   const scale=width/model.width;
   for(let i=0;i<2;i++)GearLineWetRoad.tyre(drive.x+(model.width/2-model.wheels[i].axle)*scale,y,drive.speed,dt,
    mode==='race'?racePixelsPerMeter:GearLineFreeOnline.pixelsPerMeter,weather.wet);
  }
  return a.pose;
 }
 /* Ground layer. Call before any car is drawn. Fills each free driver's pose
    and returns {player, rival}. ctx is the road, below the cars. */
 const poses={player:null,rival:null};
 function ground(ctx,o){
  const {width:w,t,dt,cx,groundY,carWidth,freeDrivers,street,dusk,dragway,finishX,composited}=o;
  kind=street?'street':freeConnection?'avenue':null;
  origin=mode==='race'?raceDistance*racePixelsPerMeter-finishX:freeConnection?freeConnection.position(car.dist)*GearLineFreeOnline.pixelsPerMeter:roadScroll;
  if(run!==car){run=car;GearLineWetRoad.reset()}
  GearLineSuspension.prune();
  count=0;camera=car.speed/3.6*(mode==='race'?racePixelsPerMeter:GearLineFreeOnline.pixelsPerMeter);
  GearLineWeather.step(dt);
  GearLineWetRoad.step(dt);

  const model=selectedVehicle();
  drive.speed=car.speed;drive.gear=car.gear;drive.rpm=car.rpm;drive.brake=brakePressed();
  drive.gas=Boolean(keys.w||keys.arrowup||touch.throttle);
  drive.lowered=Boolean(activeSetup().upgrades.lowered);
  drive.steer=mode==='free'?lateral/105:0;
  drive.hook=launchFx?.power?GearLineLaunch.character(launchFx).hook:undefined;
  poses.player=actor(car,model,cx,groundY,carWidth,dt,null,data?.[model.colorKey]??0,!paused&&drive.brake);
  poses.rival=null;
  if(rival){
   const size=carWidth*rivalCarScale;
   const x=raceCarX(rival,size)+(dragway?bumperOffset(rival.model,size):0);
   if(x>-size&&x<w+size){
    drive.speed=rival.speed;drive.gear=rival.gear;drive.rpm=rival.rpm;drive.brake=rival.braking===true;
    drive.gas=!drive.brake&&rival.finishTime===null;drive.lowered=Boolean(rival.upgrades?.lowered);drive.steer=0;
    drive.hook=rivalLaunch?.fx?.power?GearLineLaunch.character(rivalLaunch.fx).hook:undefined;
    poses.rival=actor(rival,rival.model,x,street?GearLineStreetTrack.rivalGround:410,size,dt,rival,'r'+(rival.color??0),drive.brake);
   }
  }
  for(const entry of freeDrivers){
   const {peer}=entry,s=GearLineSuspension.of(peer.id);
   // Lane speed stands in for steering. Gear and throttle are not shared.
   const turn=dt>0?(entry.y-(s.lane??entry.y))/dt/130:0;
   s.lane=entry.y;s.turn=(s.turn??0)+(turn-(s.turn??0))*Math.min(1,dt*6);
   drive.speed=peer.speed||0;drive.gear=3;drive.rpm=0;drive.brake=peer.braking;drive.gas=!peer.braking;
   drive.lowered=false;drive.steer=s.turn;drive.hook=undefined;
   const paint=freeDriverPaint.get(entry.model.id+':'+peer.color);
   entry.pose=paint?actor(peer.id,entry.model,entry.x,entry.y,entry.size,dt,
    {model:entry.model,color:peer.color,upgrades:{exhaust:peer.exhaust},paint},'f'+peer.color,peer.braking):null;
  }

  const top=kind==='avenue'?228:270;
  if(GearLineShadows.level('shadows')!=='off'){
   // Kerb line: walls and barriers sit in front of the light.
   ctx.save();
   ctx.globalAlpha=dusk?.62:.5;ctx.imageSmoothingQuality='low';
   ctx.drawImage(GearLineShadows.softBlob(),44,64,40,64,0,top,w,dusk?44:30);
   ctx.restore();
  }
  GearLineWeather.drawSky(ctx,w,top,dusk);
  offset=kind==='street'?GearLineStreetTrack.bairroOffset(roadScroll):kind==='avenue'?origin*20/GearLineFreeOnline.pixelsPerMeter+285:0;
  const place=kind==='avenue'?GearLineFreeOnline.map:null,lamp=place?.lamp??271;
  evening=dusk;composite=composited;
  if(kind){
   GearLineShadows.roadside(ctx,w,place?.twin?'marginal':kind,offset,top,lamp);
   GearLineWetRoad.drawSeams(ctx,w,origin,top,600);
  }
  scene.kind=kind;scene.width=w;scene.top=top;scene.origin=origin;scene.time=weather.time;
  scene.wet=weather.wet;scene.rain=weather.rain;scene.lamp=lamp-offset;
  scene.cars.length=0;
  if(weather.wet>.01){
   GearLineWetRoad.capture(ctx,w,600,top);
   for(let i=0;i<count;i++)scene.cars.push(actors[i]);
   // Far cars first, so a nearer one covers them in the water too.
   scene.cars.sort((a,b)=>a.y-b.y);
  }
  o.origin=origin;
  return poses;
 }
 /* Wet ground and car shadows. Call after the motion blur: the shadows travel
    with the camera and the mirror must stay sharp around the cars. */
 function wet(ctx){
  GearLineWetRoad.draw(ctx,scene);
  for(let i=0;i<count;i++){
   const a=actors[i];
   const sun=kind?GearLineShadows.lampLight(a.x,scene.lamp):GearLineShadows.fixedLight(evening);
   GearLineShadows.car(ctx,a.model,a.x,a.y,a.width,a.pose,sun,a.entry,composite,a.lift);
  }
 }
 function treeShadow(ctx,startX,dusk){
  if(startX<-160||startX>roadWidth+80)return;
  GearLineShadows.prop(ctx,'tree',GearLineDragTree.frame(0),startX+65,434,144,196,GearLineShadows.fixedLight(dusk),.6);
 }
 function lights(ctx,model,x,groundY,width,pose,drop,rake,bright,lift=0){
  const lamp=GearLineLaunch.lamp(model.id);
  if(!lamp)return;
  const scale=width/model.width,tilt=rake+(pose?.pitch||0);
  const dx=lamp[0]-model.width/2,dy=lamp[1]-model.axleY;
  const at=GearLineLaunch.raise(model,x,groundY,width,lift,x+(pose?.shove||0)+scale*(Math.cos(tilt)*dx+Math.sin(tilt)*dy),
   groundY+(pose?.heave||0)+scale*(drop-model.diameter/2+Math.cos(tilt)*dy-Math.sin(tilt)*dx));
  GearLineLaunch.lights(ctx,at.x,at.y,groundY,bright,width/350,(pose?.pitch||0)+lift);
 }
 function spray(ctx){GearLineWetRoad.drawSpray(ctx,origin,camera)}
 /* Physics runs at 50 Hz. Show the cars where they will be at this instant of
    the frame, then put the real numbers back. */
 function present(paint,t,dt){
  const ahead=onlineRace||mode==='race'&&countdown>0?0:physicsAccumulator;
  if(!(ahead>0))return paint(t,dt);
  const own=car,other=rival,dist=own.dist,otherDist=other?.dist,scroll=roadScroll;
  const meters=own.speed/3.6*ahead;
  own.dist+=meters;
  if(other)other.dist+=other.speed/3.6*ahead;
  roadScroll=mode==='race'?raceCameraDistance()*115-raceScreenOffset():scroll+meters*115*(1+Math.min(.5,own.speed/500));
  try{return paint(t,dt)}
  finally{own.dist=dist;if(other)other.dist=otherDist;roadScroll=scroll}
 }
 /* Falling drops, over the whole picture. */
 function rain(ctx,width,height){GearLineWeather.drawRain(ctx,width,height,camera,reducedMotion.matches)}
 return {ground,wet,rain,treeShadow,lights,spray,present};
})();
