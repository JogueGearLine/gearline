/* Local presentation driven by measured motion. Never writes race state. */
const GearLineLaunch=(()=>{
 const clamp=n=>Math.max(0,Math.min(1,n));
 const life=1.9;
 const radius=p=>11+p.r*Math.sqrt(p.age/life)*3.1;
 // Lamp centres in the right-facing Blender body. Axle 0 is the front.
 // Pitch, wheelspin and smoke are visual tuning factors, not drivetrain stats.
 const profiles={
  gol:       {axles:[0],  lamp:[1540,326],pitch:.022,spin:1,   smoke:1},
  peugeot206:{axles:[0],  lamp:[1458,330],pitch:.023,spin:.96, smoke:.94},
  astra:     {axles:[0],  lamp:[1491,366],pitch:.020,spin:1.04,smoke:1.05},
  kadett:    {axles:[0],  lamp:[1515,383],pitch:.021,spin:1.02,smoke:1.02},
  civic:     {axles:[0],  lamp:[1522,381],pitch:.018,spin:1.03,smoke:.98},
  chevette:  {axles:[1],  lamp:[1521,392],pitch:.025,spin:1.07,smoke:1.12},
  opala:     {axles:[1],  lamp:[1565,381],pitch:.026,spin:1.12,smoke:1.22},
  omega:     {axles:[1],  lamp:[1550,406],pitch:.022,spin:1.08,smoke:1.16},
  maverick:  {axles:[1],  lamp:[1545,403],pitch:.028,spin:1.14,smoke:1.25},
  lancer:    {axles:[0,1],lamp:[1474,367],pitch:.016,spin:.78, smoke:1.34}
 };
 function create(id='gol',free=false){
  const profile=profiles[id];
  if(!profile)return null;
  return {profile,free,power:null,lift:0,liftRate:0,landed:0,hop:0,clock:0,pull:0,loose:0,lasts:1.25,speed:0,pitch:0,rate:0,heat:0,spin:0,extra:0,slip:0,burn:false,smoke:[],marks:[],emit:0,nextAxle:0,
   age:9,kick:0,pulled:false,launches:0};
 }
 /* How a launch looks, from the same numbers the race uses (launchPower):
    hook   how hard the tyres can throw the car forward, in g
    spare  horsepower the tyres cannot hold, 0 to 1: it turns into smoke
    rise   how high the nose goes. Only driven rear wheels can lift it, only
           when the grip reaches the lift point, and only with power left over. */
 function character(s){
  const p=s.power;
  if(!p)return {hook:1,spare:.3,rise:0};
  const rear=!s.profile.axles.includes(0),both=s.profile.axles.length===2;
  const near=clamp((Math.min(p.push,p.grip)/p.lift-.45)/.5),over=clamp((p.push/p.lift-.6)/1.5);
  return {hook:Math.min(p.push,p.grip),spare:clamp((p.excess-1)/3.2)*(1-.55*near),
   rise:rear||both?near*(.04+.19*over)*(both?.3:1):0};
 }
 function wheelie(s,dt,throttle,acc,reduce){
  const {rise}=character(s);
  s.pull+=(acc/9.81-s.pull)*(1-Math.exp(-dt*14));
  // The nose stays up while the pull lasts. A gear change lets it drop.
  const hold=s.power&&throttle&&!s.free?clamp((s.pull/s.power.lift-.4)/.35):0;
  const target=(reduce?.4:1)*rise*hold;
  s.landed=Math.max(0,s.landed-dt*3.2);
  for(let left=dt;left>0;left-=1/120){
   const h=Math.min(1/120,left);
   if(target>s.lift||s.lift>0){
    // Quick on the way up, held back by gravity on the way down.
    s.liftRate+=(target>s.lift?70*(target-s.lift):-1.5-9*s.lift)*h-(target>s.lift?9:1.2)*s.liftRate*h;
    s.lift+=s.liftRate*h;
   }
   if(s.lift<=0){
    if(s.liftRate<-.05)s.landed=Math.min(1,.2-s.liftRate*1.4);
    s.lift=0;
    s.liftRate=s.liftRate<-.16?-.3*s.liftRate:0;
   }
  }
 }
 function step(s,dt,car,throttle,brake,staging,tires,lowered,ppm,reduce,road=null,wet=0){
  if(dt<=0)return;
  const v=car.speed,acc=(v-s.speed)/dt/3.6;
  // Damped load transfer. Body art is mirrored, so positive pitch lifts the nose.
  const target=s.profile.pitch*(lowered ? 12/22 : 1)*Math.max(-1,Math.min(1,acc/8));
  for(let remaining=dt;remaining>0;remaining-=1/120){
   const h=Math.min(1/120,remaining);
   s.rate+=(225*(target-s.pitch)-21*s.rate)*h;
   s.pitch+=s.rate*h;
  }
  // Dissipated kinetic energy relative to a full stop from 185 km/h.
  const loss=brake?Math.max(0,s.speed*s.speed-v*v):0;
  s.heat=clamp(s.heat*Math.exp(-dt/12)+loss/(185*185));
  s.speed=v;
  const rev=clamp((car.rpm-1800)/3000);
  s.burn=!!(car.finishTime===null&&car.gear===0&&v<1&&brake&&throttle&&rev>.05);
  const pulling=!staging&&throttle&&!brake&&car.gear===1&&car.finishTime===null;
  // Clutch dumped from a standstill: the tyres let go first, then hook up.
  s.age+=dt;
  const nature=character(s);
  if(pulling&&!s.pulled&&v<9){
   s.age=0;s.launches++;
   // The more the tyres hold, the harder the shove. What they cannot hold spins.
   s.kick=(.5+.5*rev)*(s.power?Math.min(1.5,.5+.5*nature.hook):1);
   s.loose=(.5+.5*rev)*(s.power?.35+.65*nature.spare:1);
   s.lasts=s.power?.55+1.9*nature.spare:1.25;
  }
  s.pulled=pulling;
  const dump=s.age<s.lasts?s.loose*(1-s.age/s.lasts)**.7:0;
  const grind=s.power?.25+.75*nature.spare:1;
  const launch=pulling?Math.max(clamp((acc-1.6)/8+.26*rev)*clamp(1-v/54)*grind,dump*clamp(1.25-v/(70+60*nature.spare)))*(s.power?1:1-.13*tires):0;
  const demand=clamp((s.burn?rev:launch)*s.profile.spin);
  s.slip+=(demand-s.slip)*(1-Math.exp(-dt*(demand>s.slip?13:8)));
  if(s.slip<.003)s.slip=0;
  s.extra=s.slip*(s.burn?64:58);
  // Driven front wheels skip on the tarmac while they fight for grip.
  s.clock=(s.clock+dt)%10;
  s.hop=s.power&&pulling&&!reduce&&s.profile.axles[0]===0?nature.spare*s.slip*(.5+.5*Math.sin(s.clock*71)):0;
  wheelie(s,dt,throttle&&!brake,Math.max(0,acc),reduce);
  s.spin=(s.spin+s.extra/3.6/.29*dt)%(2*Math.PI);
  // Coordinates are in track pixels. A change of camera lead cannot drag the marks.
  const x=road?.scroll??car.dist*ppm;
  while(s.marks.length&&x-s.marks[0].end>1800)s.marks.shift();
  if(s.slip>.17){
   let last=s.marks[s.marks.length-1];
   if(!last||x-last.end>38||x-last.start>46||(road&&Math.abs(road.y-last.y)>3)){
    last={start:last&&x-last.end<=38&&(!road||Math.abs(road.y-last.y)<=3)?last.end:x-5,end:x,alpha:0,y:road?.y,width:road?.width};s.marks.push(last);
   }
   last.end=x;last.alpha=Math.max(last.alpha,s.slip**.6*(1-.5*wet));
  }
  for(const p of s.smoke){p.age+=dt;p.x-=p.drift*dt}
  while(s.smoke.length&&s.smoke[0].age>life)s.smoke.shift();
  s.emit+=Math.max(0,s.slip-.12)*dt*(reduce?15:41+30*dump)*s.profile.smoke;
  while(s.emit>=1){
   s.emit--;
   const axle=s.profile.axles[s.nextAxle++ % s.profile.axles.length];
   s.smoke.push({x,axle,y:road?.y,width:road?.width,age:0,drift:(s.burn?34:62)+Math.random()*110,lift:17+Math.random()*38,
    r:17+Math.random()*24,alpha:Math.sqrt(s.slip)*(1-.5*wet),turn:Math.random()*6.28,art:s.nextAxle%3});
  }
 }
 // Three lumpy clouds, lit from above, so the smoke does not look like discs.
 let puffs;
 function cloud(seed){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');
  let n=seed*9301+7;
  const random=()=>(n=(n*16807)%2147483647)/2147483647;
  for(let i=0;i<22;i++){
   const a=random()*6.283,d=random()*30,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,r=15+random()*(33-d*.35);
   const tone=y<60?'236,239,243':'176,184,194',f=g.createRadialGradient(x,y,0,x,y,r);
   f.addColorStop(0,'rgba('+tone+',.30)');f.addColorStop(.55,'rgba('+tone+',.15)');f.addColorStop(1,'rgba('+tone+',0)');
   g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);
  }
  return c;
 }
 function smoke(ctx,s,cx,y,axle,offset,width){
  if(!s.smoke.length)return;
  puffs??=[cloud(3),cloud(11),cloud(29)];
  ctx.save();
  for(const p of s.smoke){
   if(p.axle!==axle)continue;
   const a=p.age/life,r=radius(p);
   ctx.save();
   ctx.globalAlpha=.78*p.alpha*Math.min(1,p.age*14)*(1-a)**1.5;
   ctx.translate(cx+offset*(p.width??width)+p.x,(p.y??y)-4-p.age*p.lift-r*.34);
   ctx.scale(1,.74);ctx.rotate((p.turn||0)+p.age*.5);
   ctx.drawImage(puffs[p.art||0],-r,-r,2*r,2*r);
   ctx.restore();
  }
  ctx.restore();
 }
 // Two tracks: the tyre on this side and the one on the far side of the car.
 function rubber(ctx,s,origin,y,offset,width){
  ctx.save();
  ctx.fillStyle='#0b0a0a';
  for(const m of s.marks){
   const start=origin+offset*(m.width??width)+m.start,ground=m.y??y,long=Math.max(7,m.end-m.start);
   ctx.globalAlpha=.66*m.alpha;
   ctx.fillRect(start,ground-3,long,5);
   ctx.globalAlpha=.26*m.alpha;
   ctx.fillRect(start,ground-5,long,9);
   ctx.globalAlpha=.44*m.alpha;
   ctx.fillRect(start+5,ground-19,long,4);
  }
  ctx.restore();
 }
 /* The shove of a dumped clutch. The car jumps ahead of the camera, which
    then catches up. Only the picture moves: distance and time do not. */
 function shove(s){
  return s&&s.age<3?s.kick*(1-Math.exp(-15*s.age))*Math.exp(-2.4*s.age):0;
 }
 // Turns a screen point with the car when the nose is up. The pivot is the
 // rear hub: cars face right, so a lift turns them anticlockwise.
 function raise(model,x,ground,width,lift,px,py){
  if(!lift)return {x:px,y:py};
  const scale=width/model.width;
  const hx=x+(model.width/2-model.wheels[1].axle)*scale,hy=ground-model.diameter/2*scale;
  const c=Math.cos(lift),n=Math.sin(lift),dx=px-hx,dy=py-hy;
  return {x:hx+c*dx+n*dy,y:hy-n*dx+c*dy};
 }
 let pool,beam,lens;
 function prepareLights(){
  const make=(w,h,paint)=>{
   const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));return c;
  };
  pool=make(206,52,g=>{
   g.translate(103,26);g.scale(1,26/103);
   const f=g.createRadialGradient(0,0,0,0,0,103);
   f.addColorStop(0,'#ffe5a94c');f.addColorStop(.55,'#ffda9125');f.addColorStop(1,'#ffcc7600');
   g.fillStyle=f;g.fillRect(-103,-103,206,206);
  });
  // Feathered cone: brightest on its axis, fading with distance.
  beam=make(310,96,g=>{
   for(let i=0;i<7;i++){
    const f=g.createLinearGradient(0,0,310,0),a=i/6;
    f.addColorStop(0,'#fff5cd14');f.addColorStop(.3,'#ffe4a90a');f.addColorStop(1,'#ffe2a000');
    g.fillStyle=f;g.beginPath();g.moveTo(0,18);g.lineTo(310,18-10*a+4);g.lineTo(310,26+70*a);g.lineTo(0,24);g.fill();
   }
  });
  lens=make(64,64,g=>{
   const f=g.createRadialGradient(32,32,0,32,32,32);
   f.addColorStop(0,'#fffce9');f.addColorStop(.14,'#ffecb6bc');f.addColorStop(.48,'#ffd57a31');f.addColorStop(1,'#ffbc4600');
   g.fillStyle=f;g.fillRect(0,0,64,64);
  });
 }
 // size scales the beam with the car. pitch tips it with the suspension.
 function lights(ctx,x,y,ground,street,size=1,pitch=0){
  if(!pool)prepareLights();
  ctx.save();
  ctx.globalCompositeOperation='lighter';ctx.imageSmoothingQuality='low';
  ctx.globalAlpha=street?1:.52;
  const far=Math.max(-46,Math.min(60,pitch*1500));
  ctx.drawImage(pool,x+(176+far-205)*size,ground-13-25*size,410*size,50*size);
  ctx.save();
  ctx.translate(x,y);ctx.rotate(-pitch);
  ctx.drawImage(beam,0,-20*size,310*size,96*size);
  ctx.restore();
  if(ctx.gearFrame?.q.bloom){
   ctx.gearFrame.clouds.push([x,y,13*size,9*size,[1,.89,.65],street?2.4:1.3,0]);
   ctx.restore();return;
  }
  ctx.drawImage(lens,x-32*size,y-32*size,64*size,64*size);ctx.restore();
 }
 const lamp=id=>profiles[id]?.lamp;
 return {create,step,character,raise,smoke,rubber,shove,lights,lamp,life,radius};
})();
if(typeof module!=='undefined')module.exports=GearLineLaunch;
