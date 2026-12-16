const GearLineBodyArt=(()=>{
 const driver=new Image(),pipe=new Image(),golPipe=new Image();
 // Body sprites face left before vehicle() mirrors the complete assembly.
 const windows={
  lancer:{position:[675,101,123],glass:[[620,170],[669,140],[731,114],[787,100],[848,91],[900,88],[878,211],[636,218]]},
  kadett:{position:[681,63,145],glass:[[608,137],[669,85],[735,57],[806,49],[928,46],[921,200],[648,202],[644,167]]},
  civic:{position:[593,69,140],glass:[[542,161],[561,133],[633,85],[727,59],[809,45],[823,197],[585,202]]}
 };

 function load(redraw){
  for(const image of [driver,pipe,golPipe])image.addEventListener('load',redraw,{once:true});
  driver.src='-Assets/Veículos/-GolQuadrado/piloto.webp';
  pipe.src='-Assets/Veículos/-Atualizados/ponteira-universal.webp';
  golPipe.src='-Assets/Veículos/-GolQuadrado/ponteira.webp';
 }

 function drawDriver(ctx,id){
  const cabin=refreshedCarSpecs[id]?.cabin??windows[id];
  if(!cabin||!driver.naturalWidth)return;
  const [x,y,height]=cabin.position;
  const width=height*driver.naturalWidth/driver.naturalHeight;
  ctx.save();
  ctx.beginPath();
  cabin.glass.forEach(([cx,cy],index)=>index===0?ctx.moveTo(cx,cy):ctx.lineTo(cx,cy));
  ctx.closePath();
  ctx.clip();
  ctx.translate(x+width,y);
  ctx.scale(-1,1);
  ctx.drawImage(driver,0,0,width,height);
  ctx.restore();
 }

 function drawTailpipe(ctx,model,upgraded){
  const art=model.id==='gol'?golPipe:pipe;
  if(!model.pipeHeight||!art.naturalWidth)return;
  const height=model.pipeHeight+(upgraded?4:0);
  const width=height*art.naturalWidth/art.naturalHeight;
  ctx.drawImage(art,model.exhaustX-width,model.exhaustY-height/2,width,height);
 }

 return {load,drawDriver,drawTailpipe};
})();
