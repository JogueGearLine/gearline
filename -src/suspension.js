/* Visual suspension. Reads race state, never writes it.
   Two spring-dampers (front, rear) in pixels of the 1600 px body sprite, driven
   by weight transfer: load shift = CG height / wheelbase * mass * acceleration.
   Semi-implicit Euler with a fixed step, so the frame rate does not change it. */
const GearLineSuspension=(()=>{
 const STEP=1/240;
 // hz: body frequency. damp: damping ratio. shift: px per m/s2 of load transfer.
 // A light, tall, soft car moves more. The all-wheel-drive Lancer stays flat.
 const cars={
  gol:       {hz:1.65,damp:.27,shift:5,  bite:1.05,travel:35},
  peugeot206:{hz:1.60,damp:.30,shift:4.8,bite:1,   travel:34},
  astra:     {hz:1.50,damp:.32,shift:4.5,bite:.95, travel:34},
  chevette:  {hz:1.40,damp:.22,shift:5.8,bite:1.2, travel:39},
  lancer:    {hz:2.05,damp:.42,shift:3.1,bite:.9,  travel:27},
  kadett:    {hz:1.60,damp:.28,shift:4.8,bite:1.05,travel:34},
  civic:     {hz:1.80,damp:.36,shift:3.9,bite:.95, travel:30},
  opala:     {hz:1.35,damp:.23,shift:5.9,bite:1.15,travel:38},
  omega:     {hz:1.45,damp:.31,shift:4.9,bite:1,   travel:35},
  maverick:  {hz:1.38,damp:.22,shift:6,  bite:1.18,travel:38}
 };
 const gearPull=[1.1,1.25,1,.85,.7,.6];
 const clamp=(v,a,b)=>v<a?a:v>b?b:v;
 const hump=(age,from,to)=>age<=from||age>=to?0:Math.sin(Math.PI*(age-from)/(to-from));

 function create(){
  return {
   z:[0,0],v:[0,0],rest:0,ready:false,speed:0,follow:0,pull:0,rpm:0,x:0,gear:0,gas:false,
   shiftAge:9,shiftSign:0,hold:0,shiftPower:0,pedalAge:9,pedal:0,acc:0,launchAge:9,launchPower:0,
   out:{axles:[{wheel:0},{wheel:0}],heave:0,pitch:0,front:0,rear:0,shove:0}
  };
 }
 function settle(s){
  s.z[0]=s.z[1]=s.v[0]=s.v[1]=0;s.rest=0;s.shiftAge=s.pedalAge=s.launchAge=9;s.acc=s.pull=0;s.ready=false;
 }
 /* drive: {speed km/h, gear, rpm, gas, brake, lowered, steer -1..1, x, ground}
    x is the car centre in road pixels. surface(x,ground) returns px, positive = dip. */
 function step(s,model,dt,width,drive,surface,rough=1){
  const spec=cars[model.id]||cars.gol,low0=drive.lowered;
  const scale=width/model.width;
  const front=(model.width/2-model.wheels[0].axle)*scale;
  const rear=(model.width/2-model.wheels[1].axle)*scale;
  if(s.ready&&(Math.abs(drive.speed-s.speed)>45||drive.x<s.x-60))settle(s);
  if(!s.ready){
   s.ready=true;s.speed=s.follow=drive.speed;s.rpm=drive.rpm||0;s.x=drive.x;s.gear=drive.gear;s.gas=drive.gas;
  }
  // Clutch dropped with the revs up: the driveline winds up and the body bucks.
  if(drive.gas&&!drive.brake&&drive.speed<6&&drive.gear>0&&(s.gear===0||!s.gas)){
   s.launchAge=0;s.launchPower=spec.bite*(low0?.72:1)*clamp(.55+(drive.rpm||0)/9000,.55,1.15)*clamp(.55+.45*(drive.hook??1),.7,1.35);
  }
  if(drive.gear!==s.gear){
   // Clutch in, torque gone, then the next gear bites. A cut in torque only
   // lets the nose come back towards level: it is not a brake, so the body keeps
   // most of its squat until the next gear pulls.
   s.shiftAge=s.gear===0?.16:0;
   s.shiftSign=drive.gear>s.gear?1:-.75;
   s.hold=drive.gear>s.gear&&s.gear>0&&drive.gas?Math.max(0,s.pull):0;
   s.shiftPower=spec.bite*(gearPull[drive.gear]||.8)*(drive.gas||drive.gear<s.gear?1:.35)*(drive.speed>2||drive.gas?1:.3);
   s.gear=drive.gear;
  }
  if(drive.gas!==s.gas){
   s.pedal=drive.gear>0&&drive.speed>4?(drive.gas?2.6:-3.2)*spec.bite*(gearPull[drive.gear]||1):0;
   s.pedalAge=0;s.gas=drive.gas;
  }
  const total=Math.min(dt,.1)+s.rest,steps=Math.floor(total/STEP+1e-9);
  s.rest=total-steps*STEP;
  const v0=s.speed,x0=s.x,r0=s.rpm,rpm=drive.rpm||0;
  const revs=steps?clamp((rpm-r0)/(steps*STEP)/5200,-1.6,1.6):0;
  const low=drive.lowered;
  const w=2*Math.PI*spec.hz*(low?1.28:1),w2=w*w,c=2*(spec.damp+(low?.08:0))*w;
  const gain=spec.shift*(low?.68:1),travel=spec.travel*(low?.62:1),free=travel*.55;
  const steer=clamp(drive.steer||0,-1,1);
  for(let i=1;i<=steps;i++){
   const k=i/steps,speed=v0+(drive.speed-v0)*k,x=x0+(drive.x-x0)*k;
   // Two low-passes hide the 50 Hz staircase of the race physics.
   s.follow+=(speed-s.follow)*(STEP*13);
   s.pull+=((speed-s.follow)*13/3.6-s.pull)*(STEP*20);
   s.shiftAge+=STEP;s.pedalAge+=STEP;s.launchAge+=STEP;
   const held=s.hold*.72*clamp((.62-s.shiftAge)/.25,0,1);
   const jolt=s.shiftPower*(s.shiftSign>0?1.5*hump(s.shiftAge,.2,.42):s.shiftSign*3*hump(s.shiftAge,.1,.34));
   const acc=(drive.gas&&!drive.brake?Math.max(s.pull,held):s.pull)+jolt+s.pedal*hump(s.pedalAge,0,.16);
   s.acc=acc;
   const rock=drive.gear===0?revs*4:0;
   const load=clamp(acc*gain+rock+steer*16,-travel*1.7,travel*1.7);
   const meters=x/44,lane=drive.ground*.13,sway=Math.min(1,speed/25)*rough*(low?.75:1);
   for(let a=0;a<2;a++){
    const at=x+(a===0?front:rear),m=meters+(a===0?1:-1)*1.9+lane;
    const road=sway*(Math.sin(m*.9)+.6*Math.sin(m*2.3+1)+.35*Math.sin(m*5.1+2))
     +(surface?surface(at,drive.ground):0);
    // Front unloads under power, rear squats. Steering leans onto the near side.
    const target=(a===0?-load:load)+road+Math.abs(steer)*5;
    let z=s.z[a],v=s.v[a];
    let force=w2*(target-z)-c*v;
    const over=Math.abs(z)-free;
    if(over>0)force-=Math.sign(z)*w2*9*over*over/(travel-free);
    v+=force*STEP;z+=v*STEP;
    if(z>travel){z=travel;if(v>0)v=0}else if(z<-travel){z=-travel;if(v<0)v=0}
    s.z[a]=z;s.v[a]=v;
   }
  }
  if(steps){s.speed=drive.speed;s.x=drive.x;s.rpm=rpm}
  const o=s.out;
  o.front=s.z[0];o.rear=s.z[1];
  o.heave=(s.z[0]+s.z[1])/2*scale;
  o.pitch=(s.z[1]-s.z[0])/(model.wheels[1].axle-model.wheels[0].axle);
  o.shove=0;
  if(s.launchAge<1.4){
   // Nose up and back, then forward, dying out in under a second.
   const t=s.launchAge,wave=s.launchPower*Math.exp(-4.1*t)*Math.sin(2*Math.PI*3.9*t);
   o.pitch+=.036*wave;o.shove=-15*wave*scale;o.heave-=9*Math.abs(wave)*scale;
  }
  return o;
 }
 // Race drivers are objects that live for one run. Shared-road pilots are
 // rebuilt on every sync, so those are remembered by id.
 const runs=new WeakMap(),pilots=new Map();
 let clock=0;
 function of(key){
  if(typeof key==='object'){
   let s=runs.get(key);
   if(!s)runs.set(key,s=create());
   return s;
  }
  let s=pilots.get(key);
  if(!s)pilots.set(key,s=create());
  s.seen=clock;
  return s;
 }
 function prune(){
  if(++clock%240)return;
  for(const [key,s] of pilots)if(clock-s.seen>240)pilots.delete(key);
 }
 return {create,step,of,prune,cars,STEP};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineSuspension;
