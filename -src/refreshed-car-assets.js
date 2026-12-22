// Loads the aligned body, paint, wheel and brake layers for the rebuilt sprites.
const refreshedCarSpecs={
 gol:{
  bodyPath:'-Assets/Veículos/-GolQuadrado/-Blender/carroceria.png',
  maskPath:'-Assets/Veículos/-GolQuadrado/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-GolQuadrado/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-GolQuadrado/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-GolQuadrado/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-GolQuadrado/-Blender/piloto.png',
  width:1600,height:600,sill:492,diameter:244,axleY:448,axles:[331,1291],
  exhaust:[1508,467],tailLight:[1541,326,8,12],wheelCanvas:256
 },
 peugeot206:{
  bodyPath:'-Assets/Veículos/-Peugeot206/-Blender/carroceria.png',
  maskPath:'-Assets/Veículos/-Peugeot206/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Peugeot206/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Peugeot206/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Peugeot206/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Peugeot206/-Blender/piloto.png',
  width:1600,height:620,sill:500,diameter:244,axleY:468,axles:[366,1285],
  exhaust:[1480,489],tailLight:[1440,268,24,14],wheelCanvas:256
 },
 astra:{
  bodyPath:'-Assets/Veículos/-Astra2011/-Blender/carroceria.png',
  maskPath:'-Assets/Veículos/-Astra2011/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Astra2011/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Astra2011/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Astra2011/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Astra2011/-Blender/piloto.png',
  drumPath:'-Assets/Veículos/-Astra2011/-Blender/tambor.png',
  width:1600,height:660,sill:545,diameter:244,axleY:508,axles:[344,1303],
  exhaust:[1530,530],tailLight:[1504,331,12,18],wheelCanvas:256
 },
 chevette:{
  bodyPath:'-Assets/Veículos/-ChevetteSL/-Blender/carroceria.png',
  maskPath:'-Assets/Veículos/-ChevetteSL/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-ChevetteSL/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-ChevetteSL/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-ChevetteSL/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-ChevetteSL/-Blender/piloto.png',
  drumPath:'-Assets/Veículos/-ChevetteSL/-Blender/tambor.png',
  width:1600,height:660,sill:538,diameter:222,axleY:519,axles:[342,1207],
  exhaust:[1521,503],tailLight:[1524,389,13,13],wheelCanvas:256
 },
 lancer:{
  bodyPath:'-Assets/Veículos/-Lancer/carroceria-evo-x-caixas.webp',
  maskPath:'-Assets/Veículos/-Lancer/mascara-pintura-evo-x-caixas.png',
  wheelPath:'-Assets/Veículos/-Lancer/roda-evo-x.webp',
  brakePath:'-Assets/Veículos/-Lancer/freios-evo-x.webp',
  frontDiscRatio:.55,rearBrakeRatio:.52,
  wheelWell:[.55,.54],
  width:1600,height:533,sill:501,diameter:244,axles:[360,1283],
  exhaust:[1527,474],tailLight:[1507,248,21,19],
  cabin:{position:[682,108,120],glass:[[645,182],[702,148],[750,122],[812,110],[869,103],[892,109],[872,211],[859,221],[645,227]]}
 },
 kadett:{
  bodyPath:'-Assets/Veículos/-Kadett/carroceria-gsi-1994.webp',
  maskPath:'-Assets/Veículos/-Kadett/mascara-pintura-gsi-1994.png',
  wheelPath:'-Assets/Veículos/-Kadett/roda-gsi-1994.webp',
  brakePath:'-Assets/Veículos/-Kadett/freios-gsi-1994.webp',
  frontDiscRatio:.50,rearBrakeRatio:.46,
  width:1600,height:533,sill:494,diameter:246,axles:[322,1275],
  exhaust:[1527,477],tailLight:[1508,278,13,30],
  cabin:{position:[645,91,139],glass:[[641,207],[642,168],[684,128],[724,94],[746,84],[899,77],[918,82],[911,211],[899,220],[640,224]]}
 }
};

const refreshedCarSprites={};
if(typeof Image!=='undefined'){
 for(const [id,spec] of Object.entries(refreshedCarSpecs)){
  const body=new Image(),mask=new Image(),wheel=new Image(),brake=new Image();
  refreshedCarSprites[id]={body,mask,frontWheel:wheel,rearWheel:wheel,brake};
  for(const key of ['driver','caliper','drum']){
   if(!spec[key+'Path'])continue;
   const image=new Image();
   refreshedCarSprites[id][key]=image;
   image.src=spec[key+'Path'];
  }
  body.src=spec.bodyPath;
  mask.src=spec.maskPath;
  wheel.src=spec.wheelPath;
  brake.src=spec.brakePath;
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={specs:refreshedCarSpecs};
