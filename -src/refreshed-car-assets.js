// Loads the aligned body, paint, wheel and brake layers for the rebuilt sprites.
const refreshedCarSpecs={
 gol:{
  bodyPath:'-Assets/Veículos/-GolQuadrado/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-GolQuadrado/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-GolQuadrado/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-GolQuadrado/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-GolQuadrado/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-GolQuadrado/-Blender/piloto.png',
  width:1600,height:600,sill:492,diameter:244,axleY:448,axles:[331,1291],
  exhaust:[1508,479],tailLight:[1541,326,8,12],wheelCanvas:256
 },
 peugeot206:{
  bodyPath:'-Assets/Veículos/-Peugeot206/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Peugeot206/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Peugeot206/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Peugeot206/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Peugeot206/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Peugeot206/-Blender/piloto.png',
  width:1600,height:620,sill:500,diameter:244,axleY:468,axles:[366,1285],
  exhaust:[1480,499],tailLight:[1440,268,24,14],wheelCanvas:256
 },
 astra:{
  bodyPath:'-Assets/Veículos/-Astra2011/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Astra2011/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Astra2011/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Astra2011/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Astra2011/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Astra2011/-Blender/piloto.png',
  drumPath:'-Assets/Veículos/-Astra2011/-Blender/tambor.png',
  width:1600,height:660,sill:545,diameter:244,axleY:508,axles:[344,1303],
  exhaust:[1530,526],tailLight:[1504,331,12,18],wheelCanvas:256
 },
 chevette:{
  bodyPath:'-Assets/Veículos/-ChevetteSL/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-ChevetteSL/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-ChevetteSL/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-ChevetteSL/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-ChevetteSL/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-ChevetteSL/-Blender/piloto.png',
  drumPath:'-Assets/Veículos/-ChevetteSL/-Blender/tambor.png',
  width:1600,height:660,sill:538,diameter:222,axleY:519,axles:[342,1207],
  exhaust:[1521,499],tailLight:[1524,389,13,13],wheelCanvas:256
 },
 lancer:{
  bodyPath:'-Assets/Veículos/-Lancer/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Lancer/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Lancer/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Lancer/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Lancer/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Lancer/-Blender/piloto.png',
  wheelWell:[.55,.54],
  width:1600,height:660,sill:549,diameter:242,axleY:509,axles:[380,1261],
  exhaust:[1507,517],tailLight:[1490,288,21,15],wheelCanvas:256
 },
 civic:{
  bodyPath:'-Assets/Veículos/-Civic/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Civic/-Blender/mascara-sem-escape.png',
  wheelPath:'-Assets/Veículos/-Civic/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Civic/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Civic/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Civic/-Blender/piloto.png',
  width:1600,height:660,diameter:244,axleY:508,axles:[306,1262],
  exhaust:[1555,519],tailLight:[1505,317,18,19],wheelCanvas:256,lazy:true
 },
 kadett:{
  bodyPath:'-Assets/Veículos/-Kadett/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Kadett/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Kadett/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Kadett/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Kadett/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Kadett/-Blender/piloto.png',
  width:1600,height:660,sill:550,diameter:234,axleY:513,axles:[322,1275],
  exhaust:[1521,525],tailLight:[1508,334,13,16],wheelCanvas:256
 },
 opala:{
  bodyPath:'-Assets/Veículos/-Opala/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Opala/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Opala/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Opala/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Opala/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Opala/-Blender/piloto.png',
  drumPath:'-Assets/Veículos/-Opala/-Blender/tambor.png',
  width:1600,height:660,sill:524,diameter:224,axleY:518,axles:[299,1226],
  exhaust:[1521,510],tailLight:[1565,381,6,24],wheelCanvas:256,lazy:true
 },
 omega:{
  bodyPath:'-Assets/Veículos/-Omega/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Omega/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Omega/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Omega/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Omega/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Omega/-Blender/piloto.png',
  drumPath:'-Assets/Veículos/-Omega/-Blender/tambor.png',
  width:1600,height:660,sill:531,diameter:224,axleY:518,axles:[297,1207],
  exhaust:[1516,514],tailLight:[1546,356,15,34],wheelCanvas:256,lazy:true
 },
 maverick:{
  bodyPath:'-Assets/Veículos/-Maverick/-Blender/carroceria-sem-escape.png',
  maskPath:'-Assets/Veículos/-Maverick/-Blender/mascara-pintura.png',
  wheelPath:'-Assets/Veículos/-Maverick/-Blender/roda.png',
  brakePath:'-Assets/Veículos/-Maverick/-Blender/disco.png',
  caliperPath:'-Assets/Veículos/-Maverick/-Blender/pinca.png',
  driverPath:'-Assets/Veículos/-Maverick/-Blender/piloto.png',
  drumPath:'-Assets/Veículos/-Maverick/-Blender/tambor.png',
  width:1600,height:660,sill:527,diameter:224,axleY:518,axles:[312,1228],
  exhaust:[1505,508],tailLight:[1575,392,6,33],wheelCanvas:256,lazy:true
 }
};

const refreshedCarSprites={};
function loadRefreshedLayers(id){
 const spec=refreshedCarSpecs[id],layers=refreshedCarSprites[id];
 for(const [key,image] of Object.entries(layers)){
  if(key==='rearWheel'||image.src)continue;
  image.src=spec[(key==='frontWheel'?'wheel':key)+'Path'];
 }
}
if(typeof Image!=='undefined'){
 for(const [id,spec] of Object.entries(refreshedCarSpecs)){
  const body=new Image(),mask=new Image(),wheel=new Image(),brake=new Image();
  refreshedCarSprites[id]={body,mask,frontWheel:wheel,rearWheel:wheel,brake};
  for(const key of ['driver','caliper','drum']){
   if(!spec[key+'Path'])continue;
   const image=new Image();
   refreshedCarSprites[id][key]=image;
  }
  if(!spec.lazy)loadRefreshedLayers(id);
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={specs:refreshedCarSpecs};
