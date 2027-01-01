/* Local presentation driven by measured motion. Never writes race state. */
const GearLineLaunch=(()=>{
 const clamp=n=>Math.max(0,Math.min(1,n));
 // Lamp centres in the right-facing Blender body. Axle 0 is the front.
 // Pitch, wheelspin and smoke are visual tuning factors, not drivetrain stats.
 const profiles={
  gol:       {axles:[0],  lamp:[1540,326],pitch:.022,spin:1,   smoke:1},
  peugeot206:{axles:[0],  lamp:[1458,330],pitch:.023,spin:.96, smoke:.94},
  astra:     {axles:[0],  lamp:[1491,366],pitch:.020,spin:1.04,smoke:1.05},
  kadett:    {axles:[0],  lamp:[1515,383],pitch:.021,spin:1.02,smoke:1.02},
  civic:     {axles:[0],  lamp:[1522,381],pitch:.018,spin:1.03,smoke:.98},
  chevette:  {axles:[1],  lamp:[1521,392],pitch:.025,spin:1.07,smoke:1.12},
  lancer:    {axles:[0,1],lamp:[1474,367],pitch:.016,spin:.78, smoke:1.34}
 };
 function create(id='gol',free=false){
  const profile=profiles[id];
  if(!profile)return null;
  return {profile,free,speed:0,pitch:0,rate:0,heat:0,spin:0,extra:0,slip:0,burn:false,smoke:[],marks:[],emit:0,nextAxle:0};
 }
 function step(s,dt,car,throttle,brake,staging,tires,lowered,ppm,reduce,road=null){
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
  const pulling=!s.free&&!staging&&throttle&&!brake&&car.gear===1&&car.finishTime===null;
  const launch=pulling?clamp((acc-1.6)/8+.26*rev)*clamp(1-v/54)*(1-.15*tires):0;
  const demand=clamp((s.burn?rev:launch)*s.profile.spin);
  s.slip+=(demand-s.slip)*(1-Math.exp(-dt*(demand>s.slip?13:8)));
  if(s.slip<.003)s.slip=0;
  s.extra=s.slip*(s.burn?64:42);
  s.spin=(s.spin+s.extra/3.6/.29*dt)%(2*Math.PI);
  if(reduce){s.smoke.length=s.marks.length=0;return}
  // Coordinates are in track pixels. A change of camera lead cannot drag the marks.
  const x=road?.scroll??car.dist*ppm;
  while(s.marks.length&&x-s.marks[0].end>1800)s.marks.shift();
  if(s.slip>.17){
   let last=s.marks[s.marks.length-1];
   if(!last||x-last.end>38||x-last.start>160||(road&&Math.abs(road.y-last.y)>3)){
    last={start:x-5,end:x,alpha:0,y:road?.y,width:road?.width};s.marks.push(last);
   }
   last.end=x;last.alpha=Math.max(last.alpha,s.slip);
  }
  for(const p of s.smoke){p.age+=dt;p.x-=p.drift*dt}
  while(s.smoke.length&&s.smoke[0].age>1.28)s.smoke.shift();
  s.emit+=Math.max(0,s.slip-.12)*dt*43*s.profile.smoke;
  while(s.emit>=1){
   s.emit--;
   const axle=s.profile.axles[s.nextAxle++ % s.profile.axles.length];
   s.smoke.push({x,axle,y:road?.y,width:road?.width,age:0,drift:48+Math.random()*95,lift:22+Math.random()*41,
    r:18+Math.random()*25,alpha:Math.sqrt(s.slip)});
  }
 }
 let puff;
 function smoke(ctx,s,cx,y,axle,offset,width){
  if(!s.smoke.length)return;
  if(!puff){
   puff=document.createElement('canvas');puff.width=puff.height=96;
   const g=puff.getContext('2d'),fade=g.createRadialGradient(48,48,0,48,48,48);
   fade.addColorStop(0,'#e1e4e8');fade.addColorStop(.46,'#c8cdd480');fade.addColorStop(1,'#adb6c000');
   g.fillStyle=fade;g.fillRect(0,0,96,96);
  }
  ctx.save();
  for(const p of s.smoke){
   if(p.axle!==axle)continue;
   const a=p.age/1.28,r=10+p.r*Math.sqrt(a)*2.3;
   ctx.globalAlpha=.36*p.alpha*(1-a)*(1-a);
   ctx.drawImage(puff,cx+offset*(p.width??width)+p.x-r,(p.y??y)-6-p.age*p.lift-r*.75,2*r,1.55*r);
  }
  ctx.restore();
 }
 function rubber(ctx,s,origin,y,offset,width){
  ctx.save();
  ctx.fillStyle='#100f0e';
  for(const m of s.marks){
   const start=origin+offset*(m.width??width)+m.start,ground=m.y??y;
   ctx.globalAlpha=.42*m.alpha;
   ctx.fillRect(start,ground-3,m.end-m.start+3,5);
   ctx.globalAlpha*=.46;
   ctx.fillRect(start-2,ground+3,m.end-m.start+5,1.4);
  }
  ctx.restore();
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
 return {create,step,smoke,rubber,lights,lamp};
})();
if(typeof module!=='undefined')module.exports=GearLineLaunch;
