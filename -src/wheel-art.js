const GearLineWheelArt=(()=>{
 const wheels=new Image(),brakes=new Image();
 const rows=['gol','peugeot206','astra','chevette','lancer','kadett','civic'];
 const finishes=[
  {name:'Grafite',color:'#494f55'},
  {name:'Vermelho',color:'#d72b23'},
  {name:'Azul',color:'#1b70d1'},
  {name:'Amarelo',color:'#e7ac23'},
  {name:'Verde',color:'#44a14d'},
  {name:'Prata',color:'#babdbf'}
 ];
 const factoryFinish=id=>id==='lancer'?1:0;

 function load(redraw){
  for(const image of [wheels,brakes])image.addEventListener('load',()=>{
   if(wheels.naturalWidth&&brakes.naturalWidth)redraw();
  });
  wheels.src='-Assets/Veículos/-Atualizados/rodas-encaixe-v2.webp';
  brakes.src='-Assets/Veículos/-Atualizados/freios-compartilhados.webp';
 }

 function draw(ctx,id,index,diameter,angle,finish){
  const row=rows.indexOf(id);
  const modelArt=refreshedCarSprites[id];
  const layered=Boolean(modelArt?.brake);
  const rim=layered?modelArt.frontWheel:wheels;
  const brakeArt=modelArt?.brake??brakes;
  if(row<0||!rim.naturalWidth||!brakeArt.naturalWidth)return false;
  const spec=refreshedCarSpecs[id];
  const drumX=index===1?spec?.rearDrumX:undefined;
  const defaultBrakeRatio=layered?(index===0?.48:.43):(index===0?.636:.581);
  const brakeRatio=(index===0?spec?.frontDiscRatio:spec?.rearDrumRatio)??defaultBrakeRatio;
  const brakeDiameter=diameter*brakeRatio;
  if(!layered){
   ctx.fillStyle='#1a1c20';
   ctx.beginPath();
   ctx.arc(0,0,diameter*.54,Math.PI,Math.PI*2);
   ctx.fill();
   // The backing fills the recess exposed through the spokes and steel vents.
   ctx.fillStyle='#14181b';
   ctx.beginPath();
   ctx.arc(0,0,diameter*.422,0,Math.PI*2);
   ctx.fill();
  }
  ctx.save();
  ctx.rotate(-angle);
  ctx.drawImage(brakeArt,drumX??0,0,144,144,-brakeDiameter/2,-brakeDiameter/2,brakeDiameter,brakeDiameter);
  ctx.restore();
  if(drumX===undefined){
   const color=finishes[finish]?finish:factoryFinish(id);
   const caliperHeight=brakeDiameter*(layered ? .56 : .47);
   const caliperWidth=caliperHeight*34/66;
   ctx.drawImage(brakeArt,144+color*44,0,34,66,
    -brakeDiameter*(layered ? .56 : .46),-caliperHeight*.57,caliperWidth,caliperHeight);
  }
  ctx.rotate(-angle);
  if(layered)ctx.drawImage(rim,-diameter/2,-diameter/2,diameter,diameter);
  else ctx.drawImage(rim,index*256+4,row*256+4,248,248,-diameter/2,-diameter/2,diameter,diameter);
  return true;
 }

 return {load,draw,finishes,factoryFinish};
})();
