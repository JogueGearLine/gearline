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
 // The lamps hang above the car, so they only catch edges that face up. A flat
 // tint over whole panels would make dark paint look pasted on the scene.
 function edge(canvas){
  const rim=surface('rim',canvas),car=buffers.get('car'),unit=canvas.width/width;
  rim.setTransform(1,0,0,1,0,0);
  // Repeating the car closes the glass, leaving one solid outline.
  for(let i=0;i<5;i++)rim.drawImage(car,0,0);
  const solid=surface('solid',canvas);
  solid.setTransform(1,0,0,1,0,0);
  solid.drawImage(buffers.get('rim'),0,0);
  rim.globalCompositeOperation='destination-out';
  // Three steps down: bright at the outline, gone within about two units.
  for(const [step,cut] of [[.5,.6],[1.1,.6],[2,1]])
   {rim.globalAlpha=cut;rim.drawImage(buffers.get('solid'),0,step*unit)}
  rim.globalAlpha=1;
  rim.setTransform(unit,0,0,canvas.height/height,0,0);
  rim.globalCompositeOperation='source-in';
  const lamps=rim.createLinearGradient(0,0,width,0);
  for(const [at,color] of [[0,'#d9a06a59'],[.35,'#ffc48cb3'],[.62,'#e9c7a680'],[.86,'#a9c6d080'],[1,'#9cc4d266']])lamps.addColorStop(at,color);
  rim.fillStyle=lamps;rim.fillRect(0,0,width,height);
  return buffers.get('rim');
 }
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
  fill('multiply',lit.createLinearGradient(0,48,0,ground),[0,'#fff'],[.5,'#e6e2de'],[1,'#7d7873']);
  fill('overlay',lit.createRadialGradient(112,38,4,112,46,120),[0,'#ffb46a73'],[1,'#ff9a4a00']);
  // The cold tube is far behind the nose: a hint of it, never a blue panel.
  fill('soft-light',lit.createLinearGradient(width,40,230,80),[0,'#8fd0e04d'],[1,'#8fd0e000']);
  lit.setTransform(1,0,0,1,0,0);
  lit.globalCompositeOperation='screen';
  lit.drawImage(edge(canvas),0,0);
  lit.globalCompositeOperation='destination-in';
  lit.drawImage(buffers.get('car'),0,0);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation='copy';
  ctx.drawImage(buffers.get('lit'),0,0);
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
  // Evenly damp concrete: the image fades away from the tyres.
  const mask=surface('mask',canvas);
  const damp=mask.createLinearGradient(0,ground,0,height);
  damp.addColorStop(0,'#000000b8');damp.addColorStop(.35,'#00000080');damp.addColorStop(1,'#00000030');
  mask.fillStyle=damp;mask.fillRect(0,0,width,height);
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
  target.save();
  target.setTransform(1,0,0,1,0,0);
  if(level==='high')target.filter='blur('+(.28*sx).toFixed(1)+'px)';
  target.drawImage(buffers.get('mirror'),0,0);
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
