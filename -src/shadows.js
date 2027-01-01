/* Ground shadows, in road coordinates. Everything is pre-blurred into small
   cached canvases, so a frame only stamps images. */
const GearLineShadows=(()=>{
 // Explicit setting when present, otherwise follow the general quality.
 function level(name){
  const set=typeof GearLineSettings==='undefined'?undefined:GearLineSettings[name];
  if(set==='off'||set==='low'||set==='high')return set;
  return typeof GearLineSettings==='undefined'||GearLineSettings.pixels>480000?'high':'low';
 }
 const surface=(w,h)=>{
  const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
  return c;
 };
 let blob=null;
 function softBlob(){
  if(blob)return blob;
  blob=surface(128,128);
  const g=blob.getContext('2d'),fade=g.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'rgba(3,4,6,1)');fade.addColorStop(.35,'rgba(3,4,6,.82)');
  fade.addColorStop(.7,'rgba(3,4,6,.28)');fade.addColorStop(1,'rgba(3,4,6,0)');
  g.fillStyle=fade;g.fillRect(0,0,128,128);
  return blob;
 }
 // Small still image of a complete car: the source of its shadow and reflection.
 const stills=new Map();
 const stillWidth=360;
 function still(model,paintKey,ready,draw){
  const key=model.id+'|'+paintKey+'|'+ready;
  let entry=stills.get(key);
  if(entry)return entry;
  if(stills.size>=10)stills.delete(stills.keys().next().value);
  const scale=stillWidth/model.width;
  const height=Math.ceil((model.axleY+model.diameter/2)*scale)+4;
  const image=surface(stillWidth,height);
  const ctx=image.getContext('2d');
  ctx.imageSmoothingQuality='high';
  draw(ctx,stillWidth/2,height-2,stillWidth);
  entry={image,shade:silhouette(image),ratio:height/stillWidth};
  stills.set(key,entry);
  return entry;
 }
 // Downscale, then spread: a wide blur without ctx.filter.
 function silhouette(image){
  const w=96,h=Math.max(8,Math.round(w*image.height/image.width)),pad=6;
  const small=surface(w+pad*2,h+pad*2),a=small.getContext('2d');
  a.drawImage(image,pad,pad,w,h);
  a.globalCompositeOperation='source-in';a.fillStyle='#030406';a.fillRect(0,0,small.width,small.height);
  const out=surface(small.width,small.height),b=out.getContext('2d');
  b.globalAlpha=.16;
  for(let x=-2;x<=2;x++)for(let y=-1;y<=1;y++)b.drawImage(small,x*1.3,y*1.3);
  out.pad=pad/w;
  return out;
 }
 /* Light per track. lean: how far the shadow slides sideways per unit of height,
    drop: how far it falls towards the camera, power: opacity. */
 const light={lean:0,drop:0,power:0};
 const near=(x,offset)=>{
  // Distance to the closest lamp, lamps every 600 px.
  const d=(((x-offset)%600)+900)%600-300;
  return d/300;
 };
 function lampLight(x,offset){
  const d=near(x,offset);
  light.lean=Math.sin(d*Math.PI)*.62;
  light.drop=.17;
  light.power=.30+.28*Math.cos(d*Math.PI/2);
  return light;
 }
 function fixedLight(dusk){
  light.lean=dusk?.72:.2;light.drop=dusk?.24:.19;light.power=dusk?.5:.42;
  return light;
 }
 /* pose is the suspension output. composited: the WebGL stage already paints the
    soft body shadow, so only tyre contact and the cast silhouette are added. */
 function car(ctx,model,x,ground,width,pose,sun,entry,composited,lift=0){
  const grade=level('shadows');
  const scale=width/model.width,stamp=softBlob();
  const front=x+(model.width/2-model.wheels[0].axle)*scale;
  const rear=x+(model.width/2-model.wheels[1].axle)*scale;
  const tyre=model.diameter*scale;
  // Nose up: the front of the shadow fades with the height of the wheel.
  const air=Math.min(1,lift*7);
  const zf=(pose?pose.front:0)-lift*150,zr=pose?pose.rear:0;
  ctx.save();ctx.imageSmoothingQuality='low';
  if(grade==='high'&&entry&&sun.power>0){
   const shade=entry.shade,pad=shade.pad;
   const w=width*(1+2*pad),h=w*shade.height/shade.width;
   ctx.save();
   ctx.globalAlpha=sun.power;
   ctx.translate(x,ground-2);
   ctx.transform(1,0,-sun.lean,-sun.drop,0,0);
   ctx.drawImage(shade,-w/2,-h+width*pad,w,h);
   ctx.restore();
  }
  if(!composited){
   // Each half darkens and tightens as its end of the body comes down.
   const reach=width*.33;
   for(let i=0;i<2;i++){
    const z=i?zr:zf,end=i?rear:front;
    const close=Math.max(-1,Math.min(1,z/22));
    ctx.globalAlpha=.66+.16*close;
    const spread=1-.07*close,h=tyre*.34*spread;
    ctx.drawImage(stamp,end+(i?reach*.34:-reach*.34)-reach*spread,ground-h*.52,reach*2*spread,h);
   }
   ctx.globalAlpha=.5;
   ctx.drawImage(stamp,x-width*.42,ground-tyre*.13,width*.84,tyre*.24);
  }
  // Contact patch: small, hard and always touching the tyre.
  if(grade!=='off')for(const axle of [front,rear]){
   ctx.globalAlpha=axle===front?.9*(1-air)**2:.9;
   ctx.drawImage(stamp,axle-tyre*.34,ground-tyre*.07,tyre*.68,tyre*.13);
  }
  ctx.restore();
 }
 // Trees in the rendered street and avenue strips, in strip pixels / 1.5.
 const trees={
  street:[[42,383,655,840,1122,1300,1520],[18,582,757,978,1032,1085,1138,1250,1447],[493,635,1238,1300,1370],
   [20,186,706,1264],[15,385,628,697,745,806,967,1122,1220,1278,1388,1435],[250,420,1100,1268],
   [342,395,445,492,598,867,1027,1277],[355,537,1081,1237],[12,310,403,570,935,1135,1190,1245,1300,1405]],
  avenue:[[37,182,650,973,1155,1535],[68,242,484,840,985,1240,1362,1572],[52,157,1028,1070,1147,1467],
   [415,688,1015,1212,1575],[80,157,358,453,653,733,922,1383,1505],[118,212,626,692,932,1050,1305,1523],
   [55,210,333,374,640,694,1040,1108,1266,1386,1530],[62,158,268,410,662,786,930,1070,1345,1505]],
  marginal:[[67,147,827,893,1147,1280,1347,1507],[53,120,1520],[80,160,560,640,733,1413,1520],[67],[107,187,587,667,933,1027,1547],[67,480,573,667,1267,1347,1440,1533]]
 };
 let treeShade=null;
 function treeShadow(){
  if(treeShade)return treeShade;
  treeShade=surface(96,64);
  const g=treeShade.getContext('2d'),stamp=softBlob();
  g.globalAlpha=.8;g.drawImage(stamp,44,-6,8,40);
  g.globalAlpha=.55;
  for(const [x,y,r] of [[48,42,20],[32,40,15],[64,41,15],[40,50,15],[57,51,14],[48,33,13]])g.drawImage(stamp,x-r,y-r*.72,r*2,r*1.44);
  return treeShade;
 }
 // offset: strip scroll. lamp: lamp-head column inside each 600 px. top: kerb line.
 function roadside(ctx,width,kind,offset,top,lamp){
  if(level('shadows')!=='high')return;
  const strips=trees[kind],span=2400,shade=treeShadow();
  ctx.save();ctx.imageSmoothingQuality='low';
  for(let n=Math.floor((offset-120)/span);n*span-offset<width+120;n++){
   const list=strips[((n%strips.length)+strips.length)%strips.length],left=n*span-offset;
   for(const at of list){
    const x=left+at*1.5;
    if(x<-120||x>width+120)continue;
    const d=near(at*1.5,lamp);
    ctx.globalAlpha=.34+.3*(1-Math.abs(d));
    ctx.save();
    ctx.translate(x,top);ctx.transform(1,0,d*.9,1,0,0);
    ctx.drawImage(shade,-52,-2,104,46);
    ctx.restore();
   }
  }
  ctx.restore();
 }
 // Cast shadow of a pre-rendered prop, such as the starting tree.
 const props=new Map();
 function prop(ctx,key,image,x,ground,width,height,sun,alpha=.55){
  if(level('shadows')==='off')return;
  let shade=props.get(key);
  if(!shade)props.set(key,shade=silhouette(image));
  const w=width*(1+2*shade.pad),h=height*(1+2*shade.pad*image.width/image.height);
  ctx.save();ctx.imageSmoothingQuality='low';
  ctx.globalAlpha=alpha;
  ctx.translate(x,ground);ctx.transform(1,0,-sun.lean,-sun.drop,0,0);
  ctx.drawImage(shade,-w/2,-h+width*shade.pad,w,h);
  ctx.restore();
 }
 return {level,softBlob,still,silhouette,lampLight,fixedLight,car,roadside,prop};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineShadows;
