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
  bodyPath:'-Assets/Veículos/-Lancer/-Blender/carroceria.png',
  maskPath:'-Assets/Veículos/-Lancer/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Lancer/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Lancer/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Lancer/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Lancer/-Blender/piloto.png',
  wheelWell:[.55,.54],
  width:1600,height:660,sill:549,diameter:242,axleY:509,axles:[380,1261],
  exhaust:[1507,522],tailLight:[1490,288,21,15],wheelCanvas:256
 },
 kadett:{
  bodyPath:'-Assets/Veículos/-Kadett/-Blender/carroceria.png',
  maskPath:'-Assets/Veículos/-Kadett/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Kadett/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Kadett/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Kadett/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Kadett/-Blender/piloto.png',
  width:1600,height:660,sill:550,diameter:234,axleY:513,axles:[322,1275],
  exhaust:[1521,524],tailLight:[1508,334,13,16],wheelCanvas:256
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
