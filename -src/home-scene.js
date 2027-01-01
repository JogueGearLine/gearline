// Home screen lighting. Paints the player's car under the workshop lamps and
// mirrors it on the wet floor. Drawn on demand, never once per frame.
const GearLineHomeScene=(()=>{
 const width=320,height=212,ground=132;
 const buffers=new Map();
 function surface(name,canvas){
  if(!buffers.has(name))buffers.set(name,document.createElement('canvas'));
  const buffer=buffers.get(name);
  // Assigning the size also clears the previous frame.
  buffer.width=canvas.width;
  buffer.height=canvas.height;
  const ctx=buffer.getContext('2d');
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  ctx.imageSmoothingQuality='high';
  return ctx;
 }
 // Warm tube behind the car on the left, cold tube and street on the right.
 // Overlay keeps black trim black, then the car's own alpha trims the spill.
 function light(ctx,canvas){
  const lit=surface('lit',canvas);
  lit.save();
  lit.setTransform(1,0,0,1,0,0);
  lit.drawImage(buffers.get('car'),0,0);
  lit.restore();
  const fill=(mode,gradient,...stops)=>{
   for(const [at,color] of stops)gradient.addColorStop(at,color);
   lit.globalCompositeOperation=mode;
   lit.fillStyle=gradient;
   lit.fillRect(0,0,width,height);
  };
  const cold=()=>lit.createLinearGradient(width,40,206,80),rear=()=>lit.createLinearGradient(0,100,52,82);
  fill('multiply',lit.createLinearGradient(0,48,0,ground),[0,'#fff'],[.5,'#e3e6ec'],[1,'#767c88']);
  fill('overlay',lit.createRadialGradient(112,38,4,112,46,96),[0,'#ffb46a73'],[1,'#ff9a4a00']);
  fill('overlay',cold(),[0,'#35e2ffd9'],[.45,'#35c8ff59'],[1,'#35c8ff00']);
  fill('overlay',rear(),[0,'#2fe0ffc4'],[1,'#2fc8ff00']);
  fill('screen',cold(),[0,'#0b6f8a8c'],[.4,'#0b5f8a26'],[1,'#0b5f8a00']);
  fill('screen',rear(),[0,'#0b6f8a66'],[1,'#0b5f8a00']);
  lit.setTransform(1,0,0,1,0,0);
  lit.globalCompositeOperation='destination-in';
  lit.drawImage(buffers.get('car'),0,0);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation='copy';
  ctx.drawImage(buffers.get('lit'),0,0);
 }
 // Irregular puddles on the floor plane, flattened by perspective.
 const puddles=[[92,171,104,15,.6],[226,166,92,12,2.1],[166,191,150,12,4.2]];
 function puddlePath(ctx,[x,y,rx,ry,seed]){
  ctx.beginPath();
  for(let i=0;i<=40;i++){
   const a=i/40*Math.PI*2;
   const r=1+.13*Math.sin(a*3+seed)+.09*Math.sin(a*5+seed*2.3)+.05*Math.sin(a*9+seed*4);
   ctx.lineTo(x+Math.cos(a)*rx*r,y+Math.sin(a)*ry*r);
  }
  ctx.closePath();
 }
 function reflect(target,canvas,level){
  const source=buffers.get('car'),mirror=surface('mirror',canvas);
  const sx=canvas.width/width,sy=canvas.height/height;
  const depth=height-ground,step=level==='high'?.8:3;
  for(let y=0;y<depth;y+=step){
   // Ripples widen with distance from the tyres.
   const shift=level==='high'?Math.sin(y*.62)*(.2+y*.014)+Math.sin(y*1.9)*.22:0;
   mirror.drawImage(source,0,(ground-y-step)*sy,canvas.width,step*sy,shift,ground+y,width,step+.15);
  }
  // Damp concrete returns little, standing water returns most of the light.
  const mask=surface('mask',canvas);
  const damp=mask.createLinearGradient(0,ground,0,height);
  damp.addColorStop(0,'#000000a0');damp.addColorStop(.35,'#00000052');damp.addColorStop(1,'#00000010');
  mask.fillStyle=damp;mask.fillRect(0,0,width,height);
  if(level==='high'){
   mask.filter='blur('+(1.1*sx).toFixed(1)+'px)';
   mask.fillStyle='#000000cc';
   for(const puddle of puddles){puddlePath(mask,puddle);mask.fill()}
   mask.filter='none';
  }
  mirror.save();
  mirror.setTransform(1,0,0,1,0,0);
  mirror.globalCompositeOperation='destination-in';
  mirror.drawImage(buffers.get('mask'),0,0);
  mirror.restore();
  // Nothing may end in a hard line at the canvas edges.
  mirror.globalCompositeOperation='destination-in';
  const fade=mirror.createLinearGradient(0,ground,0,height);
  fade.addColorStop(0,'#000000c8');fade.addColorStop(.72,'#0000008c');fade.addColorStop(1,'#00000000');
  mirror.fillStyle=fade;mirror.fillRect(0,0,width,height);
  if(level==='high')water(target,canvas);
  target.save();
  target.setTransform(1,0,0,1,0,0);
  if(level==='high')target.filter='blur('+(.28*sx).toFixed(1)+'px)';
  target.drawImage(buffers.get('mirror'),0,0);
  target.restore();
 }
 // Dark standing water with a lit far rim.
 function water(target,canvas){
  const pool=surface('water',canvas);
  for(const puddle of puddles){
   puddlePath(pool,puddle);
   const body=pool.createLinearGradient(0,puddle[1]-puddle[3],0,puddle[1]+puddle[3]);
   body.addColorStop(0,'#03070cb8');body.addColorStop(1,'#0b1822a6');
   pool.fillStyle=body;pool.fill();
   const rim=pool.createLinearGradient(0,0,width,0);
   rim.addColorStop(0,'#ffa95a8c');rim.addColorStop(.5,'#e8d2b53d');rim.addColorStop(1,'#62dcff8c');
   pool.strokeStyle=rim;pool.lineWidth=.45;pool.stroke();
  }
  pool.globalCompositeOperation='destination-in';
  const edge=pool.createLinearGradient(0,0,width,0);
  edge.addColorStop(0,'#0000');edge.addColorStop(.1,'#000');edge.addColorStop(.9,'#000');edge.addColorStop(1,'#0000');
  pool.fillStyle=edge;pool.fillRect(0,0,width,height);
  target.save();
  target.setTransform(1,0,0,1,0,0);
  target.drawImage(buffers.get('water'),0,0);
  target.restore();
 }
 // The gap between sill and floor gets almost no light.
 function underbody(ctx,level){
  for(const [y,ry,rx,opacity] of level==='high'?[[ground-4,13,158,.62],[ground-1,6,140,.8]]:[[ground-2,9,148,.7]]){
   ctx.save();
   ctx.translate(width/2,y);ctx.scale(rx,ry);
   const pool=ctx.createRadialGradient(0,0,0,0,0,1);
   pool.addColorStop(0,'rgba(2,3,5,'+opacity+')');
   pool.addColorStop(.7,'rgba(2,3,5,'+opacity*.72+')');
   pool.addColorStop(1,'rgba(2,3,5,0)');
   ctx.fillStyle=pool;ctx.fillRect(-1,-1,2,2);
   ctx.restore();
  }
 }
 function draw(ctx,canvas,{car,shadow,shadows,reflections}){
  const layer=surface('car',canvas);
  car(layer);
  light(layer,canvas);
  if(reflections!=='off')reflect(ctx,canvas,reflections);
  if(shadows!=='off'){underbody(ctx,shadows);shadow(ctx)}
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(buffers.get('car'),0,0);
  ctx.restore();
 }
 return {width,height,ground,draw};
})();
