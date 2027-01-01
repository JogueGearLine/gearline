/* What nitro looks and sounds like, for any car: a blue flame at the tailpipe,
   its light on the road, sparks, a purge cloud and blue speed lines at the edge
   of the screen. Reads driver.nitroActive and never writes to the race. */
const GearLineNitro=(()=>{
 const states=new WeakMap();
 let glow=null,plume=null,core=null,cloud=null;
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')};
 function prepare(){
  if(glow)return;
  const radial=(...stops)=>{
   const g=canvas(64,64),f=g.createRadialGradient(32,32,0,32,32,32);
   for(const [at,color] of stops)f.addColorStop(at,color);
   g.fillStyle=f;g.fillRect(0,0,64,64);return g.canvas;
  };
  glow=radial([0,'#a9ddffd0'],[.25,'#3f9bff8c'],[1,'#1747ff00']);
  cloud=radial([0,'#dcecf85c'],[.5,'#bcd6ea2c'],[1,'#bcd6ea00']);
  // Flames point left. The nozzle is at the right edge, centred.
  const tongue=(w,h,round,stops)=>{
   const g=canvas(w,h),f=g.createLinearGradient(w,0,0,0);
   for(const [at,color] of stops)f.addColorStop(at,color);
   for(let i=0;i<6;i++){
    const k=1-i/7;
    g.globalAlpha=.3;g.fillStyle=f;
    g.beginPath();g.moveTo(w,h/2-h*.13*k);
    g.bezierCurveTo(w*.78,h/2-h*round*k,w*.42,h/2-h*.3*k,w*(.34-.34*k),h/2);
    g.bezierCurveTo(w*.42,h/2+h*.3*k,w*.78,h/2+h*round*k,w,h/2+h*.13*k);
    g.closePath();g.fill();
   }
   return g.canvas;
  };
  plume=tongue(256,80,.52,[[0,'#d8f3ff'],[.1,'#66c0ff'],[.42,'#2b6bff'],[.75,'#5a2bffb0'],[1,'#7a2bff00']]);
  core=tongue(160,40,.46,[[0,'#ffffff'],[.35,'#d3f1ff'],[.7,'#62bfffc0'],[1,'#3f8bff00']]);
 }
 function stateOf(driver){
  let s=states.get(driver);
  if(!s)states.set(driver,s={heat:0,time:0,burst:0,was:false,sparks:Array.from({length:22},()=>({life:0,x:0,y:0,vx:0,vy:0})),next:0,owed:0});
  return s;
 }
 function step(s,active,speed,dt,plenty){
  if(dt<=0)return;
  if(active&&!s.was)s.burst=1;
  s.was=active;s.time+=dt;
  s.heat+=((active?1:0)-s.heat)*Math.min(1,dt*(active?16:9));
  if(s.heat<.01)s.heat=0;
  s.burst=Math.max(0,s.burst-dt*2.2);
  s.owed=active&&plenty?s.owed+dt*46:0;
  for(;s.owed>=1;s.owed--){
   const p=s.sparks[s.next++%s.sparks.length];
   p.life=1;p.x=-18-Math.random()*26;p.y=-2+Math.random()*4;
   p.vx=-(150+speed*2+Math.random()*190);p.vy=-46+Math.random()*92;
  }
  for(const p of s.sparks)if(p.life>0){p.life-=dt*3.4;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=170*dt}
 }
 /* Behind the car, before its body. pipe:{x,y,angle}, size: car width in road pixels. */
 function draw(ctx,driver,pipe,ground,size,dt,calm){
  const active=driver.nitroActive===true;
  let s=states.get(driver);
  if(!s&&!active)return;
  s=stateOf(driver);
  const level=GearLineShadows.level('particles');
  step(s,active,driver.speed||0,dt,level!=='off'&&!calm);
  if(!s.heat&&!s.burst)return;
  prepare();
  const unit=size/350,flutter=calm?1:.9+.1*Math.sin(s.time*71)+.07*Math.sin(s.time*113+1);
  const long=(92+Math.min(60,(driver.speed||0)*.22)+46*s.burst)*unit*s.heat*flutter,tall=30*unit*(.75+.25*s.heat)*(1+.25*s.burst);
  ctx.save();
  // The purge cloud hangs behind for an instant.
  if(s.burst&&level!=='off'){
   const a=1-s.burst;
   for(let i=0;i<4;i++){
    const r=(13+a*40+i*5)*unit;
    ctx.globalAlpha=s.burst*.8;
    ctx.drawImage(cloud,pipe.x-(18+a*(60+i*38))*unit-r,pipe.y-(a*(8+i*4))*unit-r*.7,r*2,r*1.4);
   }
  }
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=.5*s.heat*flutter;
  ctx.drawImage(glow,pipe.x-long*1.1,ground-9*unit,long*1.5,24*unit);
  ctx.translate(pipe.x,pipe.y);ctx.rotate(pipe.angle);
  const halo=(46+18*s.burst)*unit*s.heat;
  ctx.globalAlpha=.75*s.heat*flutter;
  ctx.drawImage(glow,-halo*1.5,-halo,halo*2,halo*2);
  ctx.globalAlpha=s.heat;
  ctx.drawImage(plume,-long,-tall/2,long+2*unit,tall);
  ctx.drawImage(core,-long*.56,-tall*.24,long*.56+2*unit,tall*.48);
  // Shock diamonds, evenly spaced along the core.
  ctx.fillStyle='#f4fcff';
  for(let i=0;i<4;i++){
   const x=-long*(.1+i*.13),r=(3.4-i*.6)*unit;
   ctx.globalAlpha=s.heat*(.95-i*.2)*flutter;
   ctx.beginPath();ctx.moveTo(x+r*1.9,0);ctx.lineTo(x,-r);ctx.lineTo(x-r*1.9,0);ctx.lineTo(x,r);ctx.closePath();ctx.fill();
  }
  ctx.strokeStyle='#a5dcff';ctx.lineWidth=1.5*unit;ctx.lineCap='round';
  for(const p of s.sparks){
   if(p.life<=0)continue;
   ctx.globalAlpha=p.life;ctx.beginPath();ctx.moveTo(p.x*unit,p.y*unit);ctx.lineTo((p.x-p.vx*.02)*unit,(p.y-p.vy*.02)*unit);ctx.stroke();
  }
  ctx.restore();
 }
 /* Over the whole scene, for the pilot's own car only. */
 let edge=null;
 function rush(ctx,driver,width,height,scroll){
  const s=states.get(driver);
  if(!s?.heat)return;
  if(edge?.canvas.width!==width){
   edge=canvas(width,64);
   const f=edge.createLinearGradient(0,0,width,0);
   f.addColorStop(0,'#2b8cff4d');f.addColorStop(.3,'#2b8cff00');f.addColorStop(.7,'#2b8cff00');f.addColorStop(1,'#2b8cff38');
   edge.fillStyle=f;edge.fillRect(0,0,width,64);
  }
  ctx.save();ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=s.heat*(.6+.4*s.burst);ctx.drawImage(edge.canvas,0,0,width,height);
  ctx.strokeStyle='#8fd2ff';ctx.lineCap='round';
  const span=width+500;
  for(let layer=0;layer<2;layer++){
   ctx.globalAlpha=s.heat*(layer?.34:.2);ctx.lineWidth=layer?2:1.2;ctx.beginPath();
   for(let i=0;i<(layer?7:14);i++){
    const x=(((i*277+layer*131-scroll*(layer?3.4:2.5))%span)+span)%span-250;
    // Above and below the car, never across it.
    const y=i%3?60+(i*67+layer*29)%300:572+(i*11)%26;
    ctx.moveTo(x,y);ctx.lineTo(x+110+150*layer,y);
   }
   ctx.stroke();
  }
  ctx.restore();
 }
 // Gas through a nozzle: filtered noise, created on the first use.
 let voice=null,playing=false;
 function sound(audio,channel,on){
  if(on===playing&&voice)return;
  if(!on&&!voice)return;
  if(!audio||!channel||audio.state!=='running')return;
  if(!voice){
   const buffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),bytes=buffer.getChannelData(0);
   for(let i=0;i<bytes.length;i++)bytes[i]=Math.random()*2-1;
   const source=audio.createBufferSource(),high=audio.createBiquadFilter(),low=audio.createBiquadFilter(),gain=audio.createGain();
   source.buffer=buffer;source.loop=true;
   high.type='bandpass';high.frequency.value=3400;high.Q.value=.7;
   low.type='bandpass';low.frequency.value=210;low.Q.value=.9;
   const roar=audio.createGain();roar.gain.value=1.5;
   gain.gain.value=0;
   source.connect(high).connect(gain);source.connect(low).connect(roar).connect(gain);gain.connect(channel);
   source.start();voice={gain:gain.gain,tone:high.frequency};
  }
  playing=on;
  const now=audio.currentTime;
  voice.gain.cancelScheduledValues(now);
  if(on){
   // A hard purge, then a steady hiss under the engine.
   voice.tone.cancelScheduledValues(now);voice.tone.setValueAtTime(6200,now);voice.tone.exponentialRampToValueAtTime(3000,now+.35);
   voice.gain.setTargetAtTime(.3,now,.012);voice.gain.setTargetAtTime(.13,now+.14,.12);
  }else voice.gain.setTargetAtTime(0,now,.05);
 }
 return {draw,rush,sound};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineNitro;
