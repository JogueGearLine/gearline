/* Gol G1: local presentation driven by measured motion. Never writes race state. */
const GearLineLaunch=(()=>{
 const clamp=n=>Math.max(0,Math.min(1,n));
 function create(){
  return {speed:0,pitch:0,rate:0,heat:0,spin:0,extra:0,slip:0,burn:false,smoke:[],marks:[],emit:0};
 }
 function step(s,dt,car,throttle,brake,staging,tires,lowered,ppm,reduce){
  if(dt<=0)return;
  const v=car.speed,acc=(v-s.speed)/dt/3.6;
  // Damped load transfer. Body art is mirrored, so positive pitch lifts the nose.
  const target=(lowered ? .012 : .022)*Math.max(-1,Math.min(1,acc/8));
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
  s.burn=!!(staging&&car.gear===0&&v<1&&brake&&throttle&&rev>.05);
  const pulling=!staging&&throttle&&!brake&&car.gear===1&&car.finishTime===null;
  const launch=pulling?clamp((acc-1.6)/8+.26*rev)*clamp(1-v/54)*(1-.15*tires):0;
  const demand=s.burn?rev:launch;
  s.slip+=(demand-s.slip)*(1-Math.exp(-dt*(demand>s.slip?13:8)));
  if(s.slip<.003)s.slip=0;
  s.extra=s.slip*(s.burn?64:42);
  s.spin=(s.spin+s.extra/3.6/.29*dt)%(2*Math.PI);
  if(reduce){s.smoke.length=s.marks.length=0;return}
  // Coordinates are in track pixels. A change of camera lead cannot drag the marks.
  const x=car.dist*ppm;
  while(s.marks.length&&x-s.marks[0].end>1800)s.marks.shift();
  if(s.slip>.17){
   let last=s.marks[s.marks.length-1];
   if(!last||x-last.end>38||x-last.start>160){
    last={start:x-5,end:x,alpha:0};s.marks.push(last);
   }
   last.end=x;last.alpha=Math.max(last.alpha,s.slip);
  }
  for(const p of s.smoke){p.age+=dt;p.x-=p.drift*dt}
  while(s.smoke.length&&s.smoke[0].age>1.28)s.smoke.shift();
  s.emit+=Math.max(0,s.slip-.12)*dt*43;
  while(s.emit>=1){
   s.emit--;
   s.smoke.push({x,age:0,drift:48+Math.random()*95,lift:22+Math.random()*41,
    r:18+Math.random()*25,alpha:Math.sqrt(s.slip)});
  }
 }
 let puff;
 function smoke(ctx,s,cx,y){
  if(!s.smoke.length)return;
  if(!puff){
   puff=document.createElement('canvas');puff.width=puff.height=96;
   const g=puff.getContext('2d'),fade=g.createRadialGradient(48,48,0,48,48,48);
   fade.addColorStop(0,'#e1e4e8');fade.addColorStop(.46,'#c8cdd480');fade.addColorStop(1,'#adb6c000');
   g.fillStyle=fade;g.fillRect(0,0,96,96);
  }
  ctx.save();
  for(const p of s.smoke){
   const a=p.age/1.28,r=10+p.r*Math.sqrt(a)*2.3;
   ctx.globalAlpha=.36*p.alpha*(1-a)*(1-a);
   ctx.drawImage(puff,cx+p.x-r,y-6-p.age*p.lift-r*.75,2*r,1.55*r);
  }
  ctx.restore();
 }
 function rubber(ctx,s,origin,y){
  ctx.save();
  ctx.fillStyle='#100f0e';
  for(const m of s.marks){
   ctx.globalAlpha=.42*m.alpha;
   ctx.fillRect(origin+m.start,y-3,m.end-m.start+3,5);
   ctx.globalAlpha*=.46;
   ctx.fillRect(origin+m.start-2,y+3,m.end-m.start+5,1.4);
  }
  ctx.restore();
 }
 function lights(ctx,x,y,ground,street){
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=street?1:.52;
  ctx.save();
  ctx.translate(x+176,ground-13);ctx.scale(1,.123);
  const pool=ctx.createRadialGradient(0,0,0,0,0,205);
  pool.addColorStop(0,'#ffe5a94c');pool.addColorStop(.55,'#ffda9125');pool.addColorStop(1,'#ffcc7600');
  ctx.fillStyle=pool;ctx.fillRect(-205,-205,410,410);
  ctx.restore();
  const light=ctx.createLinearGradient(x,y,x+310,y);
  light.addColorStop(0,'#fff5cd5c');light.addColorStop(.3,'#ffe4a921');light.addColorStop(1,'#ffe2a000');
  ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(x,y-5);ctx.lineTo(x+310,y+6);
  ctx.lineTo(x+310,ground);ctx.lineTo(x,y+5);ctx.fill();
  const lens=ctx.createRadialGradient(x,y,0,x,y,32);
  lens.addColorStop(0,'#fffce9');lens.addColorStop(.14,'#ffecb6bc');lens.addColorStop(.48,'#ffd57a31');lens.addColorStop(1,'#ffbc4600');
  ctx.fillStyle=lens;ctx.fillRect(x-32,y-32,64,64);ctx.restore();
 }
 return {create,step,smoke,rubber,lights};
})();
if(typeof module!=='undefined')module.exports=GearLineLaunch;
