/* Black inner wheel wells and underbody, derived once from each body's alpha.
   They belong to the body: drawn behind it and behind the wheels. */
const GearLineWheelWells=(()=>{
 const overlap=46,lip=3;
 // rgba covers the whole sprite. centres are axle columns in sprite space.
 function derive(rgba,w,h,centres,axleY,radius){
  const bottom=x=>{
   if(x<0||x>=w)return -1;
   let y=h-1;
   while(y>=0&&rgba[(y*w+x)*4+3]<128)y--;
   return y;
  };
  const edges=new Int16Array(w);
  for(let x=0;x<w;x++)edges[x]=bottom(x);
  const arches=centres.map(centre=>{
   // Panel edge at each side of the arch. The thin rubber lip stops higher.
   const side=dir=>{
    let low=-1;
    for(let d=Math.round(radius*.95);d<=radius*1.5;d++){
     const x=centre+dir*d;
     if(x>=0&&x<w)low=Math.max(low,edges[x]);
    }
    let d=Math.round(radius*.95);
    while(d<radius*1.5&&edges[centre+dir*d]<low-8)d++;
    return {x:centre+dir*d,y:edges[centre+dir*d]};
   };
   return {centre,left:side(-1),right:side(1)};
  }).sort((a,b)=>a.centre-b.centre);
  return {arches,edges};
 }
 // Returns straight RGBA rows starting at top.
 function paint(shape,w,h,axleY){
  const {arches,edges}=shape;
  let top=h;
  // Fill from above the crown: some bodies have a see-through crescent between
  // the rubber lip and the panel, well above the lip's own lower edge.
  const crowns=arches.map(({left,right})=>{
   let crown=h;
   for(let x=left.x;x<=right.x;x++)crown=Math.min(crown,edges[x]-overlap);
   return crown;
  });
  top=Math.min(...crowns);
  top=Math.max(0,top);
  const rows=h-top,out=new Uint8ClampedArray(w*rows*4);
  const put=(x,y,v,a)=>{
   if(y<top||y>=h)return;
   const i=((y-top)*w+x)*4;
   if(a<=out[i+3])return;
   out[i]=v;out[i+1]=v;out[i+2]=v+1;out[i+3]=a;
  };
  arches.forEach(({left,right,centre},index)=>{
   const half=(right.x-left.x)/2;
   for(let x=left.x;x<=right.x;x++){
    const floor=left.y+(right.y-left.y)*(x-left.x)/(right.x-left.x);
    const across=Math.abs(x-centre)/half;
    for(let y=crowns[index];y<=floor;y++){
     // Almost black, with a faint bounce from the road near the open bottom.
     const down=Math.max(0,Math.min(1,(y-axleY+70)/(floor-axleY+70)));
     put(x,y,4+11*down*down*(1-across*.6),255);
    }
   }
  });
  // Small holes beside the arch, such as the one over the stock tailpipe stub.
  arches.forEach(({left,right},index)=>{for(let d=1;d<=48;d++)for(const x of [left.x-d,right.x+d]){
   if(x<0||x>=w||edges[x]<0)continue;
   for(let y=crowns[index];y<edges[x];y++)put(x,y,7,255);
  }});
  // Chassis shadow behind the sill. Only a soft edge peeks below it.
  for(let x=arches[0].right.x;x<=arches[1].left.x;x++)
   for(let y=edges[x]-overlap;y<=edges[x]+lip;y++)
    put(x,y,5,y<=edges[x]?255:Math.round(210*(1-(y-edges[x])/(lip+1))));
  return {top,rows,out};
 }
 const cache=new WeakMap();
 function layer(model){
  const body=model.body;
  let entry=cache.get(body);
  if(entry?.source===body.src)return entry;
  const w=body.naturalWidth,h=body.naturalHeight,k=w/model.width;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const read=canvas.getContext('2d',{willReadFrequently:true});
  read.drawImage(body,0,0);
  const shape=derive(read.getImageData(0,0,w,h).data,w,h,
   model.wheels.map(wheel=>Math.round((model.width-wheel.axle)*k)),model.axleY*k,model.diameter*k/2);
  const {top,rows,out}=paint(shape,w,h,model.axleY*k);
  canvas.height=rows;
  read.putImageData(new ImageData(out,w,rows),0,0);
  // A plain copy stays on the GPU. The read-back canvas would be uploaded per draw.
  const well=document.createElement('canvas');
  well.width=w;well.height=rows;
  well.getContext('2d').drawImage(canvas,0,0);
  canvas.width=canvas.height=1;
  entry={source:body.src,canvas:well,y:top/k,height:rows/k,shape};
  cache.set(body,entry);
  return entry;
 }
 // ctx is in the left-facing body space that vehicle() uses.
 function draw(ctx,model){
  const entry=layer(model);
  ctx.save();
  ctx.translate(model.width,0);ctx.scale(-1,1);
  const size=model.width*Math.abs(ctx.getTransform().a);
  ctx.imageSmoothingQuality='low';
  ctx.drawImage(GearLineBodyArt.drawable(entry.canvas,1,size),0,entry.y,model.width,entry.height);
  ctx.restore();
 }
 return {derive,paint,layer,draw};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineWheelWells;
