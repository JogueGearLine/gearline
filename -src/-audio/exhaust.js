function createExhaustEffects(playPop){
 const smoke=[];
 const flameDuration=.065;
 let emission=0,flame=0,cooldown=0,wasAccelerating=false,popTimer=0,popsLeft=0,burstGain=0;

 function emitPop(strength,kind='pop'){
  flame=flameDuration*strength;
  playPop(strength,kind);
 }
 function backfire(installed,rpm){
  if(!installed||rpm<=4300||cooldown>0)return;
  emitPop(Math.min(1,.83+(rpm-4300)/8500));
  cooldown=.16;
  popsLeft=0;
 }
 function launchBurst(){
  flame=flameDuration*1.3;
 }
 function update(dt,point,speed,accelerating,rpm,canBackfire){
  flame=Math.max(0,flame-dt);
  cooldown=Math.max(0,cooldown-dt);
  if(!canBackfire||accelerating||rpm<3600)popsLeft=0;
  else if(wasAccelerating&&rpm>4000&&cooldown===0){
   // One bounded burst per lift, independent of the rendering frame rate.
   const roll=Math.random();
   popsLeft=rpm>6000?3+Math.floor(roll*3):rpm>4800?2+Number(roll>.45):1+Number(roll>.65);
   burstGain=.86+Math.random()*.13;
   popTimer=.025+Math.random()*.036;
  }
  wasAccelerating=accelerating&&canBackfire;
  if(popsLeft>0){
   popTimer-=dt;
   if(popTimer<=0){
    emitPop(burstGain*Math.min(1,rpm/4800),'burble');
    burstGain*=.76+Math.random()*.12;
    popsLeft--;
    popTimer=.09+Math.random()**2*.115;
    cooldown=.09;
   }
  }
  for(let i=smoke.length-1;i>=0;i--){
   const puff=smoke[i];
   puff.age+=dt;
   if(puff.age>=.75){smoke.splice(i,1);continue}
   puff.x+=puff.vx*dt;
   puff.y+=puff.vy*dt*Math.min(1,puff.age/.22);
  }
  emission+=dt*(accelerating?10:4);
  while(emission>=1){
   emission--;
   if(smoke.length>=24)smoke.shift();
   smoke.push({x:point.x,y:point.y,age:0,vx:-(19+speed*.8),vy:-5-Math.random()*7,opacity:accelerating?.14:.065});
  }
 }

 function draw(ctx,point){
  ctx.save();
  for(const puff of smoke){
   const life=puff.age/.75;
   const radius=1.5+life*8.5;
   if(ctx.gearFrame?.q.vapor){
    ctx.gearFrame.clouds.push([puff.x,puff.y,radius*1.5,radius*1.3,[.87,.91,.97],puff.opacity*(1-life)**2,life]);
    continue;
   }
   const fade=ctx.createRadialGradient(puff.x,puff.y,0,puff.x,puff.y,radius);
   fade.addColorStop(0,'#c1c9ce');
   fade.addColorStop(1,'#c1c9ce00');
   ctx.globalAlpha=puff.opacity*(1-life)**2;
   ctx.fillStyle=fade;
   ctx.fillRect(puff.x-radius,puff.y-radius,radius*2,radius*2);
  }
  if(flame>0){
   const life=flame/flameDuration;
   const length=8+18*life;
   const width=1.7+3.9*life;
   const flicker=Math.sin(life*19);
   ctx.globalAlpha=life;
   ctx.translate(point.x,point.y);
   ctx.rotate(point.angle);

   const glow=ctx.createRadialGradient(-3,0,0,-3,0,length*.72);
   glow.addColorStop(0,'#ff994c55');
   glow.addColorStop(1,'#ff641c00');
   ctx.fillStyle=glow;
   ctx.fillRect(-length,-length*.72,length*2,length*1.44);

   const plume=ctx.createLinearGradient(1,0,-length,0);
   plume.addColorStop(0,'#4cb1ff');
   plume.addColorStop(.22,'#fff6bf');
   plume.addColorStop(.55,'#ffad46');
   plume.addColorStop(.83,'#fc5521');
   plume.addColorStop(1,'#fc552100');
   ctx.fillStyle=plume;
   ctx.beginPath();
   ctx.moveTo(1,-1.2);
   ctx.bezierCurveTo(-length*.2,-width,-length*.48,-width*1.35,-length*.66,-width*.48);
   ctx.quadraticCurveTo(-length*.84,-width*.1,-length,flicker*width*.65);
   ctx.bezierCurveTo(-length*.7,width*.35,-length*.38,width,1,1.2);
   ctx.closePath();
   ctx.fill();

   ctx.globalAlpha=life*.8;
   ctx.fillStyle='#fff9d4';
   ctx.beginPath();
   ctx.ellipse(-length*.24,0,length*.23,width*.26,0,0,Math.PI*2);
   ctx.fill();
  }
  ctx.restore();
 }

 function suspend(){
  wasAccelerating=false;
  flame=cooldown=popsLeft=popTimer=0;
 }
 function reset(){
  suspend();
  smoke.length=0;
  emission=0;
 }
 return {update,draw,backfire,launchBurst,suspend,reset};
}
