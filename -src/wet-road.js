/* Puddles anchored to the road. Each one is a planar mirror of what is on screen:
   the whole facade above it, the lamps and the cars, with row-by-row ripples and
   a pebbled shoreline. Water is sparse on purpose: only the night street and the
   avenue use it, never the drag strip. */
const GearLineWetRoad=(()=>{
 const cellWidth=880,seamWidth=2300;
 const maskWidth=640,maskHeight=112,border=1.3;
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
  p.rx=200+c*140;
  p.ry=p.y>560?30:p.y<330?20+c*6:30+hash(cell*41+9)*12;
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

 const smooth=t=>t*t*(3-2*t);
 const noise=(x,y)=>{
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j),at=(a,b)=>hash(a*57+b*7919);
  return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
 };
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 let masks=null,damps=null,rims=null,scenery=null,layer=null,mirror=null,streak=null,tail=null,blue=null,mist=null,seam=null;
 function prepare(){
  if(masks)return;
  masks=[];damps=[];rims=[];
  for(let v=0;v<4;v++){
   // One height field gives the three shapes: water, damp halo and wet lip.
   // Low spots in the tarmac flood first, so grains and islands break the shore.
   const field=new Float32Array(maskWidth*maskHeight),lobes=8,blobs=[];
   for(let i=0;i<lobes;i++){
    const t=i/(lobes-1)*2-1,r=1-t*t*.7;
    blobs.push([t*.72,(hash(v*50+i)-.5)*.5,.2+.14*r,(.42+.42*r)*(.72+.28*hash(v*90+i+4))]);
   }
   for(let y=0;y<maskHeight;y++)for(let x=0;x<maskWidth;x++){
    const px=((x+.5)/maskWidth*2-1)*border,py=((y+.5)/maskHeight*2-1)*border;
    let f=0;
    for(const [bx,by,rx,ry] of blobs){const dx=(px-bx)/rx,dy=(py-by)/ry;f+=Math.exp(-(dx*dx+dy*dy)*1.15)}
    const edge=Math.max(0,1-Math.max(Math.abs(px),Math.abs(py)));
    f=Math.min(f,1.6)-.46-(edge<.1?(.1-edge)*9:0);
    field[y*maskWidth+x]=f+(noise(x/46+v*19,y/17)-.5)*.42+(noise(x/11+v*7,y/5)-.5)*.2+(noise(x/3.4,y/2.1+v*31)-.5)*.16;
   }
   const shape=(lo,hi,rgb,alpha=1)=>{
    const c=canvas(maskWidth,maskHeight),g=c.getContext('2d'),image=g.createImageData(maskWidth,maskHeight);
    for(let i=0;i<field.length;i++){
     const k=Math.min(1,Math.max(0,(field[i]-lo)/(hi-lo)));
     image.data[i*4]=rgb[0];image.data[i*4+1]=rgb[1];image.data[i*4+2]=rgb[2];image.data[i*4+3]=255*alpha*k*k*(3-2*k);
    }
    g.putImageData(image,0,0);return c;
   };
   const water=shape(0,.07,[10,17,25]);
   masks.push(water);damps.push(shape(-.62,.02,[5,8,12]));
   const lip=canvas(maskWidth,maskHeight),g=lip.getContext('2d');
   g.drawImage(shape(-.02,.02,[214,229,243]),0,0);g.globalCompositeOperation='destination-out';
   g.drawImage(shape(.02,.09,[0,0,0]),0,1.4);
   rims.push(lip);
  }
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
  tail=glow('#ff4028e0','#ff200000');blue=glow('#6fc4ffe0','#1e6bff00');mist=glow('#c9d8e6a0','#c9d8e600');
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
 const drops=Array.from({length:240},()=>({life:0,x:0,y:0,vx:0,vy:0,floor:0}));
 const puffs=Array.from({length:36},()=>({life:0,x:0,y:0,vx:0,r:0}));
 const rings=Array.from({length:12},()=>({life:0,x:0,y:0}));
 let nextDrop=0,nextPuff=0,nextRing=0,owed=0,slow=0,lite=false;
 function reset(){
  for(const pool of [drops,puffs,rings])for(const p of pool)p.life=0;
  for(const p of slots)p.cell=NaN;
  slow=0;lite=false;owed=0;scenery=null;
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
 const place=(target,image,p,origin,top,s)=>target.drawImage(image,(p.x-origin-p.rx*border)*s,(p.y-p.ry*border-top)*s,p.rx*2*border*s,p.ry*2*border*s);
 /* Keeps a sharp copy of the scenery already painted on ctx, from the top of the
    screen to the kerb. Call before the motion blur. */
 function capture(ctx,width,height,top){
  const grade=GearLineShadows.level('reflections');
  if(grade==='off'||lite)return;
  const s=grade==='high'?1:.5,w=Math.ceil(width*s),h=Math.ceil(top*s);
  if(scenery?.canvas.width!==w||scenery.canvas.height!==h)scenery=canvas(w,h).getContext('2d');
  const sx=ctx.canvas.width/width,sy=ctx.canvas.height/height;
  scenery.globalCompositeOperation='copy';scenery.globalAlpha=1;
  scenery.drawImage(ctx.canvas,0,0,width*sx,top*sy,0,0,w,h);
  // Water holds more contrast and colour than the dry wall behind it.
  scenery.globalCompositeOperation='soft-light';scenery.globalAlpha=.55;scenery.drawImage(scenery.canvas,0,0);
  scenery.globalCompositeOperation='lighter';scenery.globalAlpha=.3;scenery.drawImage(scenery.canvas,0,0);
 }
 /* scene: {kind,width,top,origin,time,still(boolean),smear,lamp,cars:[{x,y,width,entry,braking}]}
    origin is the road pixel at screen x=0. smear is the camera blur in road pixels. */
 function draw(ctx,scene){
  prepare();
  const grade=GearLineShadows.level('reflections');
  const {kind,width,top,origin}=scene;
  view.length=0;
  for(let c=Math.floor((origin-260)/cellWidth);c<=Math.floor((origin+width+260)/cellWidth);c++){
   const p=puddle(c,kind);
   if(p.x+p.rx*border>origin&&p.x-p.rx*border<origin+width)view.push(p);
  }
  if(!view.length)return view;
  // Damp asphalt around the water.
  ctx.save();
  ctx.imageSmoothingQuality='low';
  ctx.globalAlpha=.62;
  for(const p of view)place(ctx,damps[p.mask],p,origin,0,1);
  if(grade==='off'){
   ctx.globalAlpha=.85;
   for(const p of view)place(ctx,masks[p.mask],p,origin,0,1);
   ctx.restore();return view;
  }
  const full=grade==='high'&&!lite,s=full?1:.5,lw=Math.ceil(width*s),lh=Math.ceil((600-top)*s);
  // Recreated, not resized: a canvas born tiny stays in system memory and then
  // every stamp from a GPU canvas costs a read-back.
  if(layer?.canvas.width!==lw||layer.canvas.height!==lh){
   layer=canvas(lw,lh).getContext('2d');mirror=canvas(lw,lh).getContext('2d');
  }
  // 1. The mirrored world, flipped about the kerb and about each car's ground.
  const m=mirror;
  m.setTransform(1,0,0,1,0,0);
  m.globalAlpha=1;m.globalCompositeOperation='source-over';
  m.fillStyle=kind==='street'?'#26344a':'#2c3650';m.fillRect(0,0,lw,lh);
  m.save();
  m.beginPath();
  for(const p of view)m.rect((p.x-origin-p.rx-8)*s,(p.y-p.ry-top-6)*s,(p.rx*2+16)*s,(p.ry*2+12)*s);
  m.clip();
  m.setTransform(s,0,0,s,0,-top*s);
  if(scenery&&!lite){
   // Every pool holds the same view, kerb at its far shore and sky at the near
   // one. A true mirror would show a single strip of wall this far from it.
   const k=scenery.canvas.height/top,reach=Math.min(top-12,206),smear=Math.min(14,scene.smear*.2);
   for(const p of view){
    const left=Math.max(0,p.x-origin-p.rx-8),right=Math.min(width,p.x-origin+p.rx+8),w=right-left;
    if(w<2)continue;
    const y=p.y-p.ry,h=p.ry*2;
    m.save();m.translate(0,y+h);m.scale(1,-1);
    for(let i=0;i<(smear>2?3:1);i++){
     m.globalAlpha=1/(i+1);
     const from=Math.max(0,Math.min(width-w,left+[0,smear,-smear][i]));
     m.drawImage(scenery.canvas,from*k,(top-4-reach)*k,w*k,reach*k,left,0,w,h);
    }
    m.restore();
   }
   m.globalAlpha=1;
  }
  m.globalCompositeOperation='lighter';
  for(let x=((scene.lamp%600)+600)%600-600;x<width+40;x+=600){
   m.globalAlpha=.42;m.drawImage(streak,x-15,top+10,30,300);
  }
  m.globalCompositeOperation='source-over';
  for(const c of scene.cars){
   if(!c.entry)continue;
   // The near lane leaves little road below the tyres. Foreshorten the image
   // there, so the doors and the windows still fit in the water.
   const h=c.width*c.entry.ratio*(c.y>520?.5:.82);
   m.globalAlpha=1;
   m.save();m.translate(c.x,c.y+(c.pose?.heave||0)*.4);m.scale(1,-1);
   m.drawImage(c.entry.image,-c.width/2,-h+1,c.width,h);
   m.restore();
   m.globalCompositeOperation='lighter';
   m.globalAlpha=c.braking?1:.45;
   const r=c.braking?34:18;
   m.drawImage(tail,c.x-c.width*.47-r,c.y+c.width*(c.y>520?.1:.16)-r,r*2,r*2);
   if(c.nitro){m.globalAlpha=.9;m.drawImage(blue,c.x-c.width*.56-46,c.y-4,92,44)}
   m.globalCompositeOperation='source-over';
  }
  m.restore();
  // 2. Water shape, then the mirror clipped into it row by row.
  const l=layer;
  l.setTransform(1,0,0,1,0,0);
  l.globalCompositeOperation='source-over';l.globalAlpha=1;
  l.clearRect(0,0,lw,lh);
  for(const p of view)place(l,masks[p.mask],p,origin,top,s);
  l.globalCompositeOperation='source-atop';
  const rowHeight=full?1:2;
  for(const p of view){
   const x=Math.floor(Math.max(0,(p.x-origin-p.rx)*s)),x2=Math.min(lw,Math.ceil((p.x-origin+p.rx)*s)),w=x2-x;
   if(w<2)continue;
   const y0=Math.floor(Math.max(0,(p.y-p.ry-top)*s)),y1=Math.min(lh,Math.ceil((p.y+p.ry-top)*s));
   // Calm water is a clean mirror. Only a tyre breaks it up.
   const swell=(scene.still?0:.55*s)+p.stir*3.6*s;
   for(let y=y0;y<y1;y+=rowHeight){
    const k=(y-y0)/(y1-y0),rh=Math.min(rowHeight,y1-y);
    // Grazing angle: the far shore mirrors more than the near one.
    l.globalAlpha=(kind==='street'?.98:.92)-.24*k*k;
    const row=y/s,shift=Math.sin(row*.21+scene.time*2.2+p.seed)*swell+Math.sin(row*.47-scene.time*3.1)*swell*(.25+p.stir*.6);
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
   for(const [late,alpha] of [[0,.6],[.16,.4],[.32,.25]]){
    const b=a-late;
    if(b<=0)continue;
    l.globalAlpha=alpha*r.life;
    l.beginPath();l.ellipse(r.x-origin,r.y,8+b*110,2+b*19,0,0,Math.PI*2);l.stroke();
   }
  }
  if(!scene.still){
   l.globalAlpha=.2;l.lineWidth=1;l.beginPath();
   for(const p of view)for(let i=0;i<5;i++){
    const gx=p.x-origin+Math.sin(p.seed+i*2.4+scene.time*.5)*p.rx*.62,gy=p.y+Math.sin(i*1.9+p.seed)*p.ry*.6,half=5+4*Math.sin(i*3.1+scene.time);
    l.moveTo(gx-half,gy);l.lineTo(gx+half,gy);
   }
   l.stroke();
  }
  ctx.globalAlpha=1;
  for(const p of view){
   const x=Math.max(0,Math.floor((p.x-origin-p.rx)*s)),y=Math.max(0,Math.floor((p.y-p.ry-top)*s));
   const w=Math.min(lw,Math.ceil((p.x-origin+p.rx)*s))-x,h=Math.min(lh,Math.ceil((p.y+p.ry-top)*s))-y;
   if(w>0&&h>0)ctx.drawImage(l.canvas,x,y,w,h,x/s,y/s+top,w/s,h/s);
  }
  ctx.globalAlpha=.34;
  for(const p of view)place(ctx,rims[p.mask],p,origin,0,1);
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
  // Heavy drops first, then the fine curtain.
  ctx.strokeStyle='#e4f0fb';ctx.lineCap='round';
  for(const heavy of [true,false]){
   any=false;ctx.beginPath();
   for(let i=0;i<drops.length;i++){
    const d=drops[i];
    if(d.life<=0||(i%5===0)!==heavy)continue;
    any=true;
    const x=d.x-origin,t=heavy?.007:.014;
    ctx.moveTo(x,d.y);ctx.lineTo(x-(d.vx-cameraSpeed)*t,d.y-d.vy*t);
   }
   if(any){ctx.globalAlpha=heavy?.85:.5;ctx.lineWidth=heavy?1.7:1;ctx.stroke()}
  }
  ctx.restore();
 }
 return {puddle,surfaces,tyre,step,reset,capture,draw,drawSeams,drawSpray};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineWetRoad;
