// Panorâmica do bairro. A lua fica no céu, enquanto o morro acompanha a câmera.
const GearLineBairroSky=(()=>{
 const height=270,period=2048;
 let sky,city;
 const patterns=new WeakMap();
 function canvas(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
 }
 function random(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 }
 function glow(g,x,y,r,color){
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);
  light.addColorStop(1,color.slice(0,7)+'00');
  g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
 }
 function makeSky(width){
  const g=canvas(width,height),rand=random(1940);
  const night=g.createLinearGradient(0,0,0,150);
  night.addColorStop(0,'#081426');night.addColorStop(.45,'#203955');
  night.addColorStop(.72,'#43516a');night.addColorStop(1,'#a67862');
  g.fillStyle=night;g.fillRect(0,0,width,height);
  for(let i=0;i<width/9;i++){
   g.fillStyle=rand()<.1?'#d9ebff91':'#d9ebff42';
   g.fillRect(rand()*width,rand()*84,.85,.85);
  }
  const moon=width*.74;
  glow(g,moon,40,76,'#98c6ec32');
  glow(g,moon,40,31,'#cedffe48');
  glow(g,moon,40,15,'#cedffe6a');
  g.fillStyle='#dde7ec';
  g.beginPath();g.arc(moon,40,7,0,Math.PI*2);g.fill();
  // Thin, irregular cloud banks, painted once rather than animated per frame.
  const cloud=canvas(128,48);
  cloud.scale(1,.375);
  glow(cloud,64,64,64,'#a5bbd709');
  for(let i=0;i<9;i++){
   const x=rand()*width,y=rand()*86+8;
   for(let j=0;j<57;j++){
    const scale=.2+rand()*.9;
    g.drawImage(cloud.canvas,x+(rand()-.5)*width*.22-64*scale,
     y+rand()*10-8*scale,128*scale,16*scale);
   }
  }
  return g.canvas;
 }
 function makeCity(){
  const g=canvas(period,height),rand=random(1987);
  const pick=values=>values[Math.floor(rand()*values.length)];
  const lights=['#ebba81','#ffdb9b','#f0b581','#e2c098','#c7dafe','#92bfd7'];
  // Repeat primitives at the panorama boundary, including the halos.
  function rect(x,y,w,h,color){
   g.fillStyle=color;g.fillRect(x,y,w,h);
   if(x+w>period)g.fillRect(x-period,y,w,h);
  }
  const lamp=canvas(12,12);
  glow(lamp,6,6,6,'#ffb8546c');
  function lit(x,y){
   g.drawImage(lamp.canvas,x-5,y-5);
   if(x>period-7)g.drawImage(lamp.canvas,x-period-5,y-5);
   if(x<5)g.drawImage(lamp.canvas,x+period-5,y-5);
   rect(x,y,1.5,1.1,'#ffdeb4');
  }
  function ridge(x,layer){
   const t=x*(Math.PI*2/period);
   return Math.round(112+layer*19+11*Math.sin(3*t+layer)+8*Math.sin(7*t+.7*layer)+3*Math.cos(16*t));
  }
  for(let x=0;x<period;x+=4){
   const y=ridge(x,0)-6;
   rect(x,y,4,height-y,'#414d60');
   if(rand()<.47)rect(x+1,y+rand()*7,1,.8,pick(lights)+'99');
  }
  // Clusters of apartment towers, some with rooftop radio aerials.
  for(let group=0;group<17;group++){
   let x=group*120+Math.floor(rand()*35);
   const count=2+Math.floor(rand()*5);
   for(let i=0;i<count;i++){
    const w=7+Math.floor(rand()*15),y=ridge(x,0)-Math.round(10+rand()*34);
    const face=pick(['#303d53','#26384d','#35455a','#2b3c52']);
    rect(x,y,w,145-y,face);
    rect(x+w-3,y,3,145-y,'#182b403f');
    rect(x+1,y-2,w*.45,2,face);
    rect(x,y,w,1,'#71829254');
    if(rand()<.25){
     rect(x+3,y-10,1,8,face);
     rect(x+3,y-11,1,1,'#fa7569');
    }
    const spacing=rand()<.5?3:4;
    for(let row=y+2;row<140;row+=spacing){
     for(let col=x+1;col<x+w-2;col+=3){
      if(rand()<.32)rect(col,row,rand()<.45?1:1.8,1,pick(lights)+(rand()<.2?'d0':'76'));
     }
    }
    x+=w+Math.floor(rand()*4);
   }
  }
  const palettes=[['#26394e','#304155','#293b52'],['#213146','#2a384a','#1c3042'],['#172636','#1d2c3b','#1a2938']];
  for(let layer=0;layer<3;layer++){
   const palette=palettes[layer];
   for(let x=0;x<period;x+=4){
    const y=ridge(x,layer);
    rect(x,y,4,height-y,palette[0]);
   }
   for(let row=0;row<6;row++){
    for(let x=0;x<period;){
     const w=4+Math.floor(rand()*(6+layer*2));
     const y=ridge(x,layer)+row*5-Math.floor(rand()*6);
     rect(x,y,w,9,pick(palette));
     rect(x,y,w,1,rand()<.2?'#83605248':'#7c90a11e');
     if(rand()<.14)rect(x+1,y-2,2,2,palette[2]);
     if(rand()<.5){
      if(rand()<.095)lit(x+1,y+2);
      else rect(x+1,y+2,1+rand()*1.5,1+rand()*.6,pick(lights)+(rand()<.22?'ea':'93'));
      if(w>7&&rand()<.55)rect(x+5,y+2,1.5,1,pick(lights)+'9a');
     }
     x+=w;
    }
   }
  }
  return g.canvas;
 }
 function draw(ctx,width,scroll){
  if(width<=0)return;
  if(sky?.width!==Math.ceil(width))sky=makeSky(Math.ceil(width));
  // The high filter rebuilds the mipmaps of a canvas on every draw.
  const smoothing=ctx.imageSmoothingQuality;
  ctx.imageSmoothingQuality='low';
  ctx.drawImage(sky,0,0);
  ctx.imageSmoothingQuality=smoothing;
  if(!city)city=makeCity();
  let pattern=patterns.get(ctx);
  if(!pattern){
   pattern=ctx.createPattern(city,'repeat-x');
   patterns.set(ctx,pattern);
  }
  const offset=(scroll*.058)%period;
  ctx.save();
  ctx.translate(-offset,0);
  ctx.fillStyle=pattern;
  ctx.fillRect(offset,0,width,height);
  ctx.restore();
 }
 return {draw};
})();
