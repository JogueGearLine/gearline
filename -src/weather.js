/* Weather. One state for the whole game: how hard it rains and how wet the
   ground is. It is only seen and heard: grip and times never change, because
   every race is checked by the server with the same physics. */
const GearLineWeather=(()=>{
 const kinds={
  limpo:{label:'Limpo',rain:0,wet:0},
  garoa:{label:'Garoa',rain:.4,wet:.62},
  chuva:{label:'Chuva',rain:1,wet:1}
 };
 const choices=['auto',...Object.keys(kinds)];
 // Rain is out of the game for now. Turn this on, show the choice on the race
 // screen and it is back.
 const options={enabled:false};
 const state={kind:'limpo',rain:0,wet:0,live:false,time:0};
 // The city has one sky. Every player computes the same one from the clock.
 const slot=8*60e3;
 function city(now=Date.now()){
  if(!options.enabled)return 'limpo';
  let v=Math.imul(Math.floor(now/slot)|0,374761393)^0x2c1b3c6d;
  v=Math.imul(v^(v>>>13),1274126177);
  const k=((v^(v>>>16))>>>0)/4294967296;
  return k<.52?'limpo':k<.72?'garoa':'chuva';
 }
 const resolve=choice=>options.enabled&&Object.hasOwn(kinds,choice)?choice:city();
 // A race starts with the ground already as the weather left it.
 function start(choice='auto',live=false){
  state.live=live;state.kind=resolve(choice);state.time=0;
  state.rain=kinds[state.kind].rain;state.wet=kinds[state.kind].wet;
  return state;
 }
 // Free roam follows the city: rain comes in seconds, the ground dries slowly.
 let wait=0;
 function step(dt){
  if(!(dt>0))return;
  state.time+=dt;
  if(!state.live)return;
  if((wait-=dt)<=0){wait=2;state.kind=city()}
  const goal=kinds[state.kind],ease=(from,to,seconds)=>from+Math.max(-dt/seconds,Math.min(dt/seconds,to-from));
  state.rain=ease(state.rain,goal.rain,8);
  state.wet=ease(state.wet,goal.wet,goal.wet>state.wet?18:70);
 }

 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 let near=null,far=null,haze=null;
 function streaks(count,length,width,alpha){
  const size=320,c=canvas(size,size),g=c.getContext('2d');
  g.lineCap='round';
  for(let i=0;i<count;i++){
   const x=Math.random()*size,y=Math.random()*size,l=length*(.6+Math.random()*.7);
   // Drawn three times, so the tile repeats without a cut drop.
   for(const top of [y-size,y,y+size]){
    const f=g.createLinearGradient(0,top,0,top+l);
    f.addColorStop(0,'#d6e6f500');f.addColorStop(.75,'#d6e6f5');f.addColorStop(1,'#eef6ff');
    g.strokeStyle=f;g.globalAlpha=alpha*(.5+Math.random()*.5);g.lineWidth=width*(.7+Math.random()*.6);
    g.beginPath();g.moveTo(x,top);g.lineTo(x,top+l);g.stroke();
   }
  }
  return c;
 }
 function prepare(){
  if(near)return;
  far=streaks(70,34,.8,.34);near=streaks(20,78,1.5,.42);
  haze=canvas(4,128);
  const g=haze.getContext('2d'),f=g.createLinearGradient(0,0,0,128);
  f.addColorStop(0,'#1c2836c0');f.addColorStop(.55,'#2b3b4c8c');f.addColorStop(1,'#64788c70');
  g.fillStyle=f;g.fillRect(0,0,4,128);
 }
 /* Closed sky and mist over the scenery only. bright: daylight or dusk. */
 function drawSky(ctx,width,top,bright){
  if(state.rain<=.01)return;
  prepare();
  ctx.save();
  ctx.globalAlpha=Math.min(1,state.rain*.35+.35)*(bright?.95:.62)*Math.min(1,state.rain*3);
  ctx.imageSmoothingQuality='low';
  ctx.drawImage(haze,0,0,width,top);
  ctx.restore();
 }
 /* Falling rain, in front of everything. camera: road pixels per second. */
 function drawRain(ctx,width,height,camera,calm){
  if(state.rain<=.01)return;
  const level=typeof GearLineShadows==='undefined'?'high':GearLineShadows.level('particles');
  if(level==='off')return;
  prepare();
  ctx.save();ctx.imageSmoothingQuality='low';
  const t=state.time;
  for(const [tile,fall,size,strength] of [[far,900,300,.9],[near,1500,420,.8]]){
   if(tile===near&&(level==='low'||calm))continue;
   // The camera runs forward, so the drops lean back.
   const lean=-Math.min(.85,camera/fall*.42)-.06,y0=(t*fall)%size-size;
   ctx.globalAlpha=strength*(.35+.65*state.rain);
   ctx.setTransform(ctx.canvas.width/width,0,lean*ctx.canvas.width/width,ctx.canvas.height/height,0,0);
   const extra=-lean*height;
   for(let y=y0;y<height;y+=size)for(let x=-size;x<width+extra;x+=size)ctx.drawImage(tile,x,y,size+.5,size+.5);
  }
  ctx.restore();
 }
 // Rain on the ground and on the car roof: two bands of filtered noise.
 let voice=null,playing=0;
 function sound(audio,channel,on){
  const goal=on?state.rain:0;
  if(!voice&&!goal||Math.abs(goal-playing)<.02&&(goal>0)===(playing>0))return;
  if(!audio||!channel||audio.state!=='running')return;
  if(!voice){
   const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),bytes=buffer.getChannelData(0);
   for(let i=0;i<bytes.length;i++)bytes[i]=(Math.random()*2-1)*(Math.random()<.012?1:.42);
   const source=audio.createBufferSource(),hiss=audio.createBiquadFilter(),body=audio.createBiquadFilter(),low=audio.createGain(),gain=audio.createGain();
   source.buffer=buffer;source.loop=true;
   hiss.type='highpass';hiss.frequency.value=2600;
   body.type='bandpass';body.frequency.value=620;body.Q.value=.5;low.gain.value=.55;
   gain.gain.value=0;
   source.connect(hiss).connect(gain);source.connect(body).connect(low).connect(gain);gain.connect(channel);
   source.start();voice=gain.gain;
  }
  playing=goal;
  voice.cancelScheduledValues(audio.currentTime);
  voice.setTargetAtTime(goal*.085,audio.currentTime,goal?.5:.12);
 }
 return {kinds,choices,options,state,city,resolve,start,step,drawSky,drawRain,sound};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineWeather;
