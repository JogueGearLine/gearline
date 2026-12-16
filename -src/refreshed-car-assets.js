// Loads the aligned body, paint, wheel and brake layers for the rebuilt sprites.
const refreshedCarSpecs={
 gol:{
  bodyPath:'-Assets/Veículos/-GolQuadrado/carroceria-traseira.webp',
  maskPath:'-Assets/Veículos/-GolQuadrado/mascara-pintura-traseira.png',
  wheelPath:'-Assets/Veículos/-GolQuadrado/roda.webp',
  brakePath:'-Assets/Veículos/-GolQuadrado/disco-e-pincas.webp',
  width:1600,height:533,sill:495,diameter:252,axles:[326,1301],
  exhaust:[1528,467],tailLight:[1559,341,8,11],
  cabin:{position:[725,58,145],glass:[[716,56],[742,46],[988,45],[994,197],[713,202]]}
 },
 peugeot206:{
  bodyPath:'-Assets/Veículos/-Peugeot206/carroceria-2011.webp',
  maskPath:'-Assets/Veículos/-Peugeot206/mascara-pintura-2011.png',
  wheelPath:'-Assets/Veículos/-Peugeot206/roda.webp',
  brakePath:'-Assets/Veículos/-Peugeot206/disco-e-pincas.webp',
  width:1600,height:533,sill:502,diameter:254,axles:[366,1285],
  exhaust:[1458,483],tailLight:[1430,257,22,13],
  cabin:{position:[676,93,150],glass:[[559,230],[636,170],[705,128],[765,104],[833,87],[931,77],[939,83],[909,232],[642,249],[559,248]]}
 },
 astra:{
  bodyPath:'-Assets/Veículos/-Astra2011/carroceria-caixas.webp',
  maskPath:'-Assets/Veículos/-Astra2011/mascara-pintura-caixas.png',
  wheelPath:'-Assets/Veículos/-Astra2011/roda.webp',
  brakePath:'-Assets/Veículos/-Astra2011/freios-acabamento.webp',
  rearDrumX:408,rearDrumRatio:.46,
  width:1600,height:533,sill:519,diameter:258,axles:[328,1305],
  exhaust:[1513,497],tailLight:[1500,327,12,18],
  cabin:{position:[648,126,139],glass:[[520,253],[567,210],[622,174],[685,148],[755,126],[832,117],[893,117],[864,241],[620,267],[518,274]]}
 },
 chevette:{
  bodyPath:'-Assets/Veículos/-ChevetteSL/carroceria-caixas-justas.webp',
  maskPath:'-Assets/Veículos/-ChevetteSL/mascara-pintura-caixas-justas.png',
  wheelPath:'-Assets/Veículos/-ChevetteSL/roda-flanco.webp',
  brakePath:'-Assets/Veículos/-ChevetteSL/freios-acabamento.webp',
  frontDiscRatio:.55,rearDrumX:408,rearDrumRatio:.48,
  width:1600,height:533,sill:493,diameter:222,axles:[342,1207],
  exhaust:[1516,454],tailLight:[1524,344,13,13],
  cabin:{position:[660,121,143],glass:[[555,255],[604,211],[671,150],[705,124],[745,119],[885,117],[891,124],[879,251],[858,262],[553,266]]}
 }
};

const refreshedCarSprites={};
if(typeof Image!=='undefined'){
 for(const [id,spec] of Object.entries(refreshedCarSpecs)){
  const body=new Image(),mask=new Image(),wheel=new Image(),brake=new Image();
  refreshedCarSprites[id]={body,mask,frontWheel:wheel,rearWheel:wheel,brake};
  body.src=spec.bodyPath;
  mask.src=spec.maskPath;
  wheel.src=spec.wheelPath;
  brake.src=spec.brakePath;
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={specs:refreshedCarSpecs};
