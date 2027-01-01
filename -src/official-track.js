const GearLineOfficialTrack=(()=>{
 const stands={},lightPools={},boards=[];
 const modulo=(v,p)=>((v%p)+p)%p;
 const span=2160;
 const sponsors=[
  ['VORTEX','T U R B O S','#ff852a','#1b202b'],
  ['NORTE','M O T O R S','#5dd4fa','#093365'],
  ['GEARLINE','D R A G   S E R I E S','#bcff34','#14181f'],
  ['PULSO','C O M P E T I Ç Ã O','#ffffff','#b52a30'],
  ['GIRO','C O M B U S T Í V E I S','#ffce24','#11488c'],
  ['BOX 27','P E R F O R M A N C E','#ef4643','#1b1921'],
  ['ALTA','P R E S S Ã O','#ffffff','#603795'],
  ['TRILHO','P N E U S','#182238','#e4b337']
 ];
 function panel([name,sub,accent,bg],i){
  const canvas=document.createElement('canvas');
  canvas.width=540;canvas.height=120;
  const c=canvas.getContext('2d');
  c.scale(2,2);
  c.fillStyle=bg;c.fillRect(0,0,270,60);
  c.save();c.transform(1,0,-.33,1,10,0);
  for(let k=0;k<6;k++){
   c.fillStyle=k%2?'#ffffff12':'#00000019';
   c.fillRect(200+k*14,0,10,60);
  }
  c.fillStyle=accent;
  if(i===2){
   for(let y=0;y<4;y++)for(let x=0;x<5;x++)if((x+y)%2===0)c.fillRect(15+x*9,12+y*9,9,9);
  }else if(i%3===0){
   for(let j=0;j<3;j++){
    c.beginPath();c.moveTo(11+j*13,12);c.lineTo(23+j*13,12);c.lineTo(30+j*13,30);
    c.lineTo(23+j*13,48);c.lineTo(11+j*13,48);c.lineTo(18+j*13,30);c.fill();
   }
  }else if(i%3===1){
   c.lineWidth=5;c.strokeStyle=accent;c.beginPath();c.arc(37,30,17,.55,5.9);c.stroke();
   c.fillRect(22,27,37,5);c.fillRect(9,18,20,3);c.fillRect(4,34,21,3);
  }else{
   for(let j=0;j<3;j++)c.fillRect(14+j*15,23-j*6,11,23+j*6);
  }
  c.restore();
  c.textAlign='center';c.font='italic 1000 32px Arial Black, Arial';
  c.fillStyle='#0006';c.fillText(name,159,36,184);
  c.fillStyle=i===7?'#172638':i===2?accent:'#fff';c.fillText(name,158,34,184);
  c.font='bold 10px Arial';c.fillStyle=accent;c.fillText(sub,155,49,165);
  const film=c.createLinearGradient(0,0,0,60);
  film.addColorStop(0,'#0007');film.addColorStop(.13,'#ffffff10');film.addColorStop(.56,'#fff0');film.addColorStop(1,'#0007');
  c.fillStyle=film;c.fillRect(0,0,270,60);
  c.strokeStyle='#ffffff65';c.strokeRect(.5,.5,269,59);
  for(const x of [4,266])for(const y of [5,55]){c.fillStyle='#bec5c9';c.fillRect(x,y,2,2)}
  return canvas;
 }
 function load(dusk){
  const key=dusk?'tarde':'noite';
  if(stands[key])return;
  const image=stands[key]=new Image();
  image.src=dusk?'-Assets/Texture/reta-tarde.webp':'-Assets/Texture/reta-noite.webp';
  if(!boards.length)boards.push(...sponsors.map(panel));
 }
 function drawBackdrop(ctx,width,scroll,dusk){
  const image=stands[dusk?'tarde':'noite'];
  const scale=Math.abs(ctx.getTransform().a)||1;
  const snap=x=>Math.round(x*scale)/scale;
  ctx.fillStyle='#182637';ctx.fillRect(0,0,width,270);
  // The audience is farther away than the sponsor boards.
  if(image?.naturalWidth){
   for(let x=-modulo(scroll*.148,span);x<width;x+=span){
    ctx.drawImage(image,snap(x),0,snap(x+span)-snap(x),270);
   }
  }
  if(!boards.length)return;
  const offset=scroll*.219+34;
  for(let i=Math.floor(offset/270);i*270-offset<width;i++){
   // Cheap filter: the high one rebuilds a canvas' mipmaps on every draw.
   const smoothing=ctx.imageSmoothingQuality;
   ctx.imageSmoothingQuality='low';
   ctx.drawImage(boards[modulo(i,boards.length)],snap(i*270-offset)+2,171,266,62);
   ctx.imageSmoothingQuality=smoothing;
  }
  ctx.fillStyle='#04080f44';ctx.fillRect(0,232,width,5);
 }
 // Small painted pieces, drawn once at screen size and placed on whole pixels.
 // Setting a font and laying out text on every frame costs more than the picture.
 const stamps=new Map();
 function stamp(ctx,key,x,y,width,height,paint){
  const {a,d}=ctx.getTransform(),sx=Math.abs(a)||1,sy=Math.abs(d)||1;
  const top=Math.round(y*sy);
  let piece=stamps.get(key);
  if(!piece||piece.sx!==sx||piece.sy!==sy){
   if(stamps.size>=40)stamps.clear();
   const canvas=document.createElement('canvas');
   canvas.width=Math.ceil(width*sx)+1;canvas.height=Math.ceil(height*sy)+1;
   const c=canvas.getContext('2d');
   c.setTransform(sx,0,0,sy,0,0);
   paint(c);
   stamps.set(key,piece={canvas,sx,sy});
  }
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;
  ctx.drawImage(piece.canvas,Math.round(x*sx),top);
  ctx.restore();
 }
 function drawTrackSigns(ctx,width,finishX,distance,pixelsPerMeter){
  const startX=finishX-distance*pixelsPerMeter;
  if(startX>=-16&&startX<width)stamp(ctx,'start',startX-2,270,19,330,c=>{
   c.fillStyle='#201d13a0';c.fillRect(0,0,19,330);
   c.fillStyle='#edbd38';c.fillRect(2,0,14,330);
   c.fillStyle='#fff1ab9c';c.fillRect(2,0,2,330);
   c.fillStyle='#80612755';
   for(let j=0;j<95;j++)c.fillRect(2+(j*17%13),j*59%330,1+(j%2),1);
  });
  function marker(x,label){
   if(x<-47||x>width+47)return;
   stamp(ctx,'sign '+label,x-44,235,88,30,c=>{
    c.fillStyle='#11171e';c.fillRect(0,0,88,30);
    c.fillStyle='#d8ff65';c.fillRect(2,26,84,2);
    c.textAlign='center';c.textBaseline='middle';c.font='bold 16px Arial';
    c.fillStyle='#fff';c.fillText(label,44,14);
   });
  }
  for(let m=100;m<=distance-10;m+=100)marker(startX+m*pixelsPerMeter,m+' m');
  marker(finishX,distance+' m');
 }
 function lightPool(dusk){
  const variant=dusk?'dusk':'night';
  if(lightPools[variant])return lightPools[variant];
  const canvas=document.createElement('canvas');
  canvas.width=640;
  canvas.height=244;
  const ctx=canvas.getContext('2d');
  ctx.translate(320,122);
  ctx.scale(320,122);
  const pool=ctx.createRadialGradient(0,0,0,0,0,1);
  pool.addColorStop(0,dusk?'#ffd0a53d':'#c2e4ff4c');
  pool.addColorStop(.48,dusk?'#ffd0a51d':'#9bcfff26');
  pool.addColorStop(1,'#0000');
  ctx.fillStyle=pool;
  ctx.fillRect(-1,-1,2,2);
  lightPools[variant]=canvas;
  return canvas;
 }

 function drawLighting(ctx,width,top,bottom,scroll,dusk){
  const shade=ctx.createLinearGradient(0,top,0,bottom);
  shade.addColorStop(0,dusk?'#6e4a403b':'#1230416b');
  shade.addColorStop(.43,dusk?'#6e4a4008':'#102c440f');
  shade.addColorStop(1,'#08101b6e');
  ctx.fillStyle=shade;
  ctx.fillRect(0,top,width,bottom-top);
  const pool=lightPool(dusk);
  for(let x=72-modulo(scroll*.219,720);x<width+320;x+=720){
   const smoothing=ctx.imageSmoothingQuality;
   ctx.imageSmoothingQuality='low';
   ctx.drawImage(pool,x-320,top+4,640,281);
   ctx.imageSmoothingQuality=smoothing;
  }
 }
 return {load,stamp,drawBackdrop,drawLighting,drawTrackSigns};
})();
