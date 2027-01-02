/* Smoke from the hood of a car whose engine is nearly worn out. It starts at
   20% of engine life and gets thicker and darker until the engine stops
   serving. Reads the car and never writes to the race. */
const GearLineHoodSmoke=(()=>{
 const critical=20;
 // Top of the hood just behind the front axle, in body pixels.
 const hood={gol:[391,230],peugeot206:[426,222],astra:[404,266],chevette:[402,292],lancer:[440,261],kadett:[382,277],civic:[366,269],opala:[359,301],omega:[343,310],maverick:[350,314]};
 const states=new WeakMap();
 let puff=null;
 function prepare(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'),f=g.createRadialGradient(32,32,0,32,32,32);
  f.addColorStop(0,'#c9cdd0b0');f.addColorStop(.45,'#a4a9ad66');f.addColorStop(1,'#8b909500');
  g.fillStyle=f;g.fillRect(0,0,64,64);puff=c;
 }
 const amount=condition=>Number.isFinite(condition)&&condition<=critical?.35+.65*(critical-Math.max(0,condition))/critical:0;
 /* x and ground: where the car stands. width: its size on screen. */
 function draw(ctx,driver,model,condition,x,ground,width,dt){
  const strength=amount(condition),spot=hood[model.id];
  if(!strength||!spot)return;
  if(!puff)prepare();
  let s=states.get(driver);
  if(!s)states.set(driver,s={owed:0,next:0,puffs:Array.from({length:26},()=>({life:0,x:0,y:0,drift:0,size:1}))});
  const scale=width/model.width,px=x+(model.width/2-spot[0])*scale,py=ground+(spot[1]-model.axleY-model.diameter/2)*scale;
  const step=Math.min(.05,Math.max(0,dt)),wind=Math.min(420,(driver.speed||0)*3.4);
  s.owed+=step*(8+12*strength);
  for(;s.owed>=1;s.owed--){
   const p=s.puffs[s.next++%s.puffs.length];
   p.life=1;p.x=(Math.random()-.5)*150*scale;p.y=0;p.drift=(Math.random()-.5)*44;p.size=.8+Math.random()*.5;
  }
  ctx.save();
  for(const p of s.puffs){
   if(p.life<=0)continue;
   p.life-=step*.6;p.x+=(p.drift-wind*(1.15-p.life*.6))*step;p.y-=(62+46*p.life)*step*width/400;
   if(p.life<=0)continue;
   const age=1-p.life,r=(11+52*age)*p.size*width/400;
   ctx.globalAlpha=strength*Math.min(1,age*6)*p.life*.85;
   ctx.drawImage(puff,px+p.x-r,py+p.y-r,r*2,r*2);
  }
  ctx.restore();
 }
 return {draw,amount};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineHoodSmoke;
