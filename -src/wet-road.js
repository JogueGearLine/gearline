/* Puddles anchored to the road. They mirror the scenery, the lamps and the cars
   through a half-resolution layer, with row-by-row ripples. Water is sparse on
   purpose: only the night street and the avenue use it, never the drag strip. */
const GearLineWetRoad=(()=>{
 const cellWidth=880,seamWidth=2300,layerScale=.5;
 const hash=n=>{let v=Math.imul(n|0,374761393)^0x5bf03635;v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967296};
 // Row centres between and along the lanes. The last one is under the player.
 const rows={street:[446,486,568,568],avenue:[300,362,436,506,566]};
 const slots=Array.from({length:16},()=>({cell:NaN,kind:'',x:0,y:0,rx:0,ry:0,mask:0,stir:0,seed:0}));
 function puddle(cell,kind){
  const p=slots[((cell%16)+16)%16];
  if(p.cell===cell&&p.kind===kind)return p;
  const a=hash(cell*7+(kind==='street'?11:5)),b=hash(cell*13+3),c=hash(cell*29+17);
  const list=rows[kind];
  p.cell=cell;p.kind=kind;
  p.y=cell===1&&kind==='street'?452:list[Math.min(list.length-1,Math.floor(a*list.length))];
  p.x=(cell+.28+b*.44)*cellWidth;
  p.rx=170+c*130;
  p.ry=p.y>560?30:p.y<330?17+c*6:24+hash(cell*41+9)*12;
  p.mask=Math.floor(c*4);p.seed=b*40;p.stir=0;
  return p;
 }
 const seamAt=n=>(n+.3+hash(n*31+7)*.4)*seamWidth;
 // Height under a tyre, for the visual suspension only. Positive is a dip.
 function surface(kind){
  return (x,ground)=>{
   let out=0;
   const p=puddle(Math.floor(x/cellWidth),kind);
   if(Math.abs(ground-p.y)<p.ry+12){
    const d=(x-p.x)/p.rx;
    if(d>-1&&d<1)out+=6*(1-d*d);
   }
   const s=(x-seamAt(Math.floor(x/seamWidth)))/58;
   if(s>-1&&s<1)out-=15*(1-s*s)*(1-s*s);
   return out;
  };
 }
 const surfaces={street:surface('street'),avenue:surface('avenue')};

 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 let masks=null,rims=null,layer=null,mirror=null,streak=null,tail=null,mist=null,seam=null;
 function prepare(){
  if(masks)return;
  masks=[0,1,2,3].map(v=>{
   const c=canvas(384,128),g=c.getContext('2d');
   g.scale(2,2);
   // A union of soft lobes gives an irregular shoreline with feathered edges.
   g.filter='none';
   const lobes=9;
   for(let pass=0;pass<2;pass++)for(let i=0;i<lobes;i++){
    const t=i/(lobes-1)*2-1,r=(1-t*t*.72);
    const cx=96+t*66,cy=32+(hash(v*50+i)-.5)*13,rx=19+12*r,ry=(12+15*r)*(.74+.26*hash(v*90+i+4));
    g.save();g.translate(cx,cy);g.scale(rx,ry);
    const f=g.createRadialGradient(0,0,0,0,0,1);
    f.addColorStop(0,'#0a1119');f.addColorStop(.88,'#0a1119');f.addColorStop(1,'#0a111900');
    g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore();
   }
   return c;
  });
  // Wet lip on the far shore: the mask minus itself moved towards the viewer.
  rims=masks.map(mask=>{
   const c=canvas(384,128),g=c.getContext('2d');
   g.drawImage(mask,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#d3e2f0';g.fillRect(0,0,384,128);
   g.globalCompositeOperation='destination-out';g.drawImage(mask,0,4);
   return c;
  });
  streak=canvas(32,128);
  let g=streak.getContext('2d'),f=g.createLinearGradient(0,0,0,128);
  f.addColorStop(0,'#ffcf8a00');f.addColorStop(.3,'#ffc477d0');f.addColorStop(1,'#ff9d4a00');
  g.fillStyle=f;g.fillRect(0,0,32,128);
  g.globalCompositeOperation='destination-in';
  f=g.createLinearGradient(0,0,32,0);f.addColorStop(0,'#0000');f.addColorStop(.5,'#000');f.addColorStop(1,'#0000');
  g.fillStyle=f;g.fillRect(0,0,32,128);
  const glow=(a,b)=>{
   const c=canvas(48,48),k=c.getContext('2d'),r=k.createRadialGradient(24,24,0,24,24,24);
   r.addColorStop(0,a);r.addColorStop(1,b);k.fillStyle=r;k.fillRect(0,0,48,48);return c;
  };
  tail=glow('#ff4028e0','#ff200000');mist=glow('#c9d8e6a0','#c9d8e600');
  seam=canvas(28,330);
  g=seam.getContext('2d');
  for(let y=0;y<330;y+=3){
   const e=Math.sin(y*.11)*.8+hash(y+2)*1.4;
   g.fillStyle='#0b0d1199';g.fillRect(6+e,y,13,3);
   g.fillStyle='#9a938428';g.fillRect(5+e,y,1.5,3);
   g.fillStyle='#00000055';g.fillRect(19+e,y,2,3);
  }
 }
 // Spray and rings are fixed pools. Coordinates are world x, screen y.
 const drops=Array.from({length:180},()=>({life:0,x:0,y:0,vx:0,vy:0,floor:0}));
 const puffs=Array.from({length:36},()=>({life:0,x:0,y:0,vx:0,r:0}));
 const rings=Array.from({length:12},()=>({life:0,x:0,y:0}));
 let nextDrop=0,nextPuff=0,nextRing=0,owed=0,slow=0,lite=false;
 function reset(){
  for(const pool of [drops,puffs,rings])for(const p of pool)p.life=0;
  for(const p of slots)p.cell=NaN;
  slow=0;lite=false;owed=0;
 }
 // Called for every car. x is the tyre column in road pixels.
 function tyre(kind,x,ground,speed,dt,pixelsPerMeter){
  if(speed<3||dt<=0)return;
  const p=puddle(Math.floor(x/cellWidth),kind);
  if(Math.abs(ground-p.y)>p.ry+6||Math.abs(x-p.x)>p.rx*.9)return;
  if(p.stir<.4||hash(x|0)<dt*9){
   const r=rings[nextRing++%rings.length];r.life=1;r.x=x;r.y=Math.min(p.y+p.ry*.5,Math.max(p.y-p.ry*.5,ground));
  }
  p.stir=1;
  const amount=GearLineShadows.level('particles');
  if(amount==='off')return;
  const force=Math.min(1,speed/110),v=speed/3.6*pixelsPerMeter;
  owed+=dt*(80+560*force)*(amount==='low'?.4:1);
  for(;owed>=1;owed--){
   const d=drops[nextDrop++%drops.length];
   d.life=1;d.x=x-6+Math.random()*12;d.y=ground-2;d.floor=ground+4+Math.random()*8;
   d.vx=v*(.25+Math.random()*.55);d.vy=-(60+Math.random()*(80+230*force));
   if(force>.2&&nextDrop%4===0){
    const m=puffs[nextPuff++%puffs.length];m.life=1;m.x=x-12;m.y=ground-8;m.vx=v*(.35+Math.random()*.3);m.r=18+34*force;
   }
  }
 }
 function step(dt){
  // Drop scenery mirroring by itself when the device cannot keep up.
  if(dt>0)slow=dt>.027?slow+1:Math.max(0,slow-1);
  if(slow>50)lite=true;
  for(const p of slots)p.stir*=Math.exp(-dt*1.5);
  for(const d of drops){
   if(d.life<=0)continue;
   d.vy+=620*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=1-Math.min(1,dt*1.8);
   if(d.y>d.floor)d.life=0;
  }
  for(const m of puffs){if(m.life>0){m.life-=dt*2.1;m.x+=m.vx*dt;m.vx*=1-Math.min(1,dt*2.4);m.y-=14*dt}}
  for(const r of rings)if(r.life>0)r.life-=dt*1.15;
 }
 function drawSeams(ctx,width,origin,top,bottom){
  prepare();
  ctx.save();ctx.imageSmoothingQuality='low';
  for(let n=Math.floor((origin-40)/seamWidth);;n++){
   const x=seamAt(n)-origin;
   if(x>width+20)break;
   if(x>-20)ctx.drawImage(seam,x-14,top,28,bottom-top);
  }
  ctx.restore();
 }
 const view=[];
 /* scene: {kind,width,top,origin,time,still(boolean),backdrop(ctx),lamp,cars:[{x,y,width,entry,braking}]}
    origin is the road pixel at screen x=0. */
 function draw(ctx,scene){
  prepare();
  const grade=GearLineShadows.level('reflections');
  const {kind,width,top,origin}=scene;
  view.length=0;
  for(let c=Math.floor((origin-220)/cellWidth);c<=Math.floor((origin+width+220)/cellWidth);c++){
   const p=puddle(c,kind);
   if(p.x+p.rx>origin&&p.x-p.rx<origin+width)view.push(p);
  }
  if(!view.length)return view;
  // Damp asphalt around the water.
  ctx.save();
  ctx.imageSmoothingQuality='low';
  ctx.globalAlpha=.2;
  for(const p of view)ctx.drawImage(masks[p.mask],p.x-origin-p.rx*1.3,p.y-p.ry*1.7,p.rx*2.6,p.ry*3.4);
  ctx.globalAlpha=.85;
  if(grade==='off'){
   for(const p of view)ctx.drawImage(masks[p.mask],p.x-origin-p.rx,p.y-p.ry,p.rx*2,p.ry*2);
   ctx.restore();return view;
  }
  const s=layerScale,lw=Math.ceil(width*s),lh=Math.ceil((600-top)*s);
  // Recreated, not resized: a canvas born tiny stays in system memory and then
  // every stamp from a GPU canvas costs a read-back.
  if(layer?.canvas.width!==lw||layer.canvas.height!==lh){
   layer=canvas(lw,lh).getContext('2d');mirror=canvas(lw,lh).getContext('2d');
  }
  const full=grade==='high'&&!lite;
  // 1. The mirrored world, flipped about the kerb and about each car's ground.
  const m=mirror;
  m.setTransform(1,0,0,1,0,0);
  m.globalAlpha=1;m.globalCompositeOperation='source-over';
  m.fillStyle=kind==='street'?'#26344a':'#2c3650';m.fillRect(0,0,lw,lh);
  // Stretched upright, as wet asphalt does, so the lit facades reach the lanes.
  const bend=2.7;
  m.save();
  m.beginPath();
  for(const p of view)m.rect((p.x-origin-p.rx-8)*s,(p.y-p.ry-top-6)*s,(p.rx*2+16)*s,(p.ry*2+12)*s);
  m.clip();
  if(full){
   m.save();m.setTransform(s,0,0,-s*bend,0,s*bend*top);
   scene.backdrop(m);
   m.restore();
  }
  m.setTransform(s,0,0,s,0,-top*s);
  m.globalCompositeOperation='lighter';
  for(let x=((scene.lamp%600)+600)%600-600;x<width+40;x+=600){
   m.globalAlpha=.8;m.drawImage(streak,x-24,top+10,48,300);
  }
  m.globalCompositeOperation='source-over';
  for(const c of scene.cars){
   if(!c.entry)continue;
   const h=c.width*c.entry.ratio;
   m.globalAlpha=1;
   m.save();m.translate(c.x,c.y);m.scale(1,-1);
   m.drawImage(c.entry.image,-c.width/2,-h+1,c.width,h);
   m.restore();
   m.globalCompositeOperation='lighter';
   m.globalAlpha=c.braking?1:.5;
   const r=c.braking?34:20;
   m.drawImage(tail,c.x-c.width*.47-r,c.y+c.width*.17-r,r*2,r*2);
   m.globalCompositeOperation='source-over';
  }
  m.restore();
  // 2. Water shape, then the mirror clipped into it row by row.
  const l=layer;
  l.setTransform(1,0,0,1,0,0);
  l.globalCompositeOperation='source-over';l.globalAlpha=1;
  l.clearRect(0,0,lw,lh);
  for(const p of view)l.drawImage(masks[p.mask],(p.x-origin-p.rx)*s,(p.y-p.ry-top)*s,p.rx*2*s,p.ry*2*s);
  l.globalCompositeOperation='source-atop';
  const rowHeight=full?1.5:3;
  for(const p of view){
   const x=Math.max(0,(p.x-origin-p.rx)*s),x2=Math.min(lw,(p.x-origin+p.rx)*s),w=x2-x;
   if(w<2)continue;
   const y0=Math.max(0,(p.y-p.ry-top)*s),y1=Math.min(lh,(p.y+p.ry-top)*s);
   const swell=(scene.still?0:.7)+p.stir*4;
   for(let y=y0;y<y1;y+=rowHeight){
    const k=(y-y0)/(y1-y0),rh=Math.min(rowHeight,y1-y);
    // Grazing angle: the far shore mirrors more than the near one.
    l.globalAlpha=(kind==='street'?.96:.88)-.22*k;
    const shift=Math.sin(y*1.3+scene.time*2.6+p.seed)*swell+Math.sin(y*.47-scene.time*1.7)*swell*.6;
    const sx=Math.max(0,Math.min(lw-w,x+shift));
    l.drawImage(m.canvas,sx,y,w,rh,x,y,w,rh);
   }
  }
  // 3. Rings from the tyres and a few glints, still inside the water.
  l.setTransform(s,0,0,s,0,-top*s);
  l.strokeStyle='#dbe9f6';l.lineWidth=1.4;
  for(const r of rings){
   if(r.life<=0)continue;
   const a=1-r.life;
   l.globalAlpha=.55*r.life;
   l.beginPath();l.ellipse(r.x-origin,r.y,8+a*95,2+a*17,0,0,Math.PI*2);l.stroke();
   if(a>.25){l.globalAlpha=.3*r.life;l.beginPath();l.ellipse(r.x-origin,r.y,(a-.2)*80,(a-.2)*14,0,0,Math.PI*2);l.stroke()}
  }
  if(!scene.still){
   l.globalAlpha=.16;l.lineWidth=1;l.beginPath();
   for(const p of view)for(let i=0;i<4;i++){
    const gx=p.x-origin+Math.sin(p.seed+i*2.4+scene.time*.5)*p.rx*.62,gy=p.y+Math.sin(i*1.9+p.seed)*p.ry*.6;
    l.moveTo(gx-9,gy);l.lineTo(gx+9,gy);
   }
   l.stroke();
  }
  ctx.globalAlpha=1;
  for(const p of view){
   const x=Math.max(0,Math.floor((p.x-origin-p.rx)*s)),y=Math.max(0,Math.floor((p.y-p.ry-top)*s));
   const w=Math.min(lw,Math.ceil((p.x-origin+p.rx)*s))-x,h=Math.min(lh,Math.ceil((p.y+p.ry-top)*s))-y;
   if(w>0&&h>0)ctx.drawImage(l.canvas,x,y,w,h,x/s,y/s+top,w/s,h/s);
  }
  ctx.globalAlpha=.3;
  for(const p of view)ctx.drawImage(rims[p.mask],p.x-origin-p.rx,p.y-p.ry,p.rx*2,p.ry*2);
  ctx.restore();
  return view;
 }
 function drawSpray(ctx,origin,cameraSpeed){
  let any=false;
  ctx.save();
  ctx.imageSmoothingQuality='low';
  for(const m of puffs){
   if(m.life<=0)continue;
   const r=m.r*(1.7-m.life);
   ctx.globalAlpha=.4*m.life;ctx.drawImage(mist,m.x-origin-r,m.y-r*.6,r*2,r*1.2);
  }
  ctx.beginPath();
  for(const d of drops){
   if(d.life<=0)continue;
   any=true;
   const x=d.x-origin;
   ctx.moveTo(x,d.y);ctx.lineTo(x-(d.vx-cameraSpeed)*.013,d.y-d.vy*.013);
  }
  if(any){ctx.globalAlpha=.6;ctx.strokeStyle='#dbe9f6';ctx.lineWidth=1.1;ctx.stroke()}
  ctx.restore();
 }
 return {puddle,surfaces,tyre,step,reset,draw,drawSeams,drawSpray};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineWetRoad;
