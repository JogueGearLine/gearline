const GearLineBodyArt=(()=>{
 const driver=new Image(),exhausts={original:new Image(),esportivo:new Image(),inox:new Image(),carbono:new Image(),titanio:new Image()},exhaustModels=['original','esportivo','inox','carbono','titanio'];
 // Body sprites face left before vehicle() mirrors the complete assembly.
 const windows={
  civic:{position:[593,69,140],glass:[[542,161],[561,133],[633,85],[727,59],[809,45],[823,197],[585,202]]}
 };
 const glassPanes={
  peugeot206:[
   [[614,184],[682,143],[745,110],[799,94],[856,84],[922,79],[935,84],[929,102],[896,222],[885,231],[648,242],[653,212],[646,195]],
   [[972,79],[1072,79],[1154,84],[1204,98],[1220,113],[1222,132],[1215,171],[1196,219],[1179,228],[961,232],[946,227]],
   [[490,207],[564,160],[636,118],[715,80],[746,76],[740,81],[680,110],[577,173],[514,217]],
   [[1297,98],[1311,96],[1344,122],[1384,158],[1397,189],[1375,169],[1313,119]]
  ],
  astra:[
   [[564,216],[618,175],[679,143],[743,124],[799,117],[875,115],[889,119],[860,244],[628,258],[626,230],[613,215]],
   [[945,115],[1049,115],[1129,121],[1181,132],[1214,145],[1230,167],[1242,207],[1240,230],[925,243]],
   [[465,234],[530,194],[635,132],[691,108],[708,111],[677,121],[587,171],[480,241]],
   [[1270,114],[1300,125],[1351,149],[1399,177],[1396,184],[1338,151]]
  ],
  chevette:[
   [[569,258],[597,211],[659,151],[700,127],[739,121],[878,120],[890,126],[878,251],[867,258],[648,258],[646,232],[635,216],[618,213],[605,235],[605,257]],
   [[925,127],[935,120],[1085,121],[1127,124],[1160,139],[1240,222],[1243,242],[1232,254],[918,258]],
   [[528,239],[549,208],[647,117],[677,99],[685,106],[668,120],[599,183],[554,237]]
  ],
  lancer:[
   [[641,182],[699,146],[748,123],[810,109],[868,102],[891,105],[872,210],[857,219],[645,226],[639,209],[641,194]],
   [[953,102],[1003,102],[1082,109],[1147,124],[1182,143],[1208,163],[1228,190],[1228,205],[1218,213],[939,222]],
   [[506,211],[571,171],[640,131],[688,105],[705,101],[713,106],[688,121],[612,167],[525,221]],
   [[1207,95],[1252,116],[1312,149],[1374,185],[1383,192],[1372,194],[1333,176],[1251,129],[1202,103]]
  ],
  kadett:[
   [[599,175],[649,133],[700,98],[732,80],[763,73],[907,68],[920,73],[919,212],[904,220],[639,225],[636,198],[630,178]],
   [[969,71],[1056,71],[1136,77],[1185,93],[1208,107],[1218,124],[1217,213],[1195,219],[968,224]],
   [[454,207],[536,147],[631,80],[675,58],[694,52],[693,60],[656,84],[551,158],[475,215]],
   [[1269,66],[1315,92],[1359,117],[1401,142],[1403,154],[1340,120],[1276,80]]
  ],
  civic:[
   [[550,152],[613,119],[677,91],[751,71],[813,61],[875,57],[839,191],[574,205],[576,177],[568,155]],
   [[925,57],[1036,60],[1112,70],[1173,93],[1225,119],[1251,148],[1254,176],[1249,190],[905,195]],
   [[352,199],[427,164],[504,126],[570,99],[597,91],[593,98],[526,130],[441,176],[376,203]]
  ],
  opala:[
   [[600,300],[626,273],[641,256],[712,184],[740,179],[840,177],[960,181],[1060,198],[1140,227],[1200,259],[1229,276],[1216,286],[1150,295],[960,301],[660,301],[659,275],[640,269],[622,275],[618,301]],
   [[521,289],[560,258],[668,172],[688,170],[684,182],[640,221],[592,277],[574,297],[545,300]],
   [[1150,185],[1172,192],[1342,269],[1338,275],[1300,258],[1240,230],[1162,195]]
  ],
  maverick:[
   [[613,312],[640,300],[646,286],[653,273],[723,208],[743,199],[810,196],[952,196],[1037,205],[1021,312]],
   [[1052,212],[1109,231],[1161,253],[1194,274],[1191,283],[1034,311]],
   [[532,298],[556,283],[691,182],[707,186],[582,305],[568,308]],
   [[1183,205],[1198,207],[1346,273],[1340,276],[1258,242]]
  ],
  omega:[
   [[611,314],[614,292],[611,277],[599,271],[589,272],[588,262],[628,230],[672,197],[702,181],[732,174],[777,171],[867,168],[957,168],[1031,171],[1069,176],[1099,183],[1129,197],[1159,216],[1278,307],[1166,307],[867,309]],
   [[478,302],[487,288],[674,173],[687,175],[681,183],[500,305]],
   [[1159,175],[1168,173],[1344,279],[1335,285],[1326,282]]
  ]
 };
 const glassCache=new WeakMap();

 function prepareGlass(body,paintMask,panes){
  const points=panes.flat();
  const xs=points.map(([x])=>x),ys=points.map(([,y])=>y);
  const x=Math.min(...xs),y=Math.min(...ys);
  const width=Math.max(...xs)-x+1,height=Math.max(...ys)-y+1;
  const layer=document.createElement('canvas');
  layer.width=width;layer.height=height;
  const ctx=layer.getContext('2d',{willReadFrequently:true});
  ctx.beginPath();
  for(const pane of panes){
   pane.forEach(([px,py],index)=>index===0?ctx.moveTo(px-x,py-y):ctx.lineTo(px-x,py-y));
   ctx.closePath();
  }
  ctx.fill();
  const coverage=ctx.getImageData(0,0,width,height).data;
  ctx.clearRect(0,0,width,height);
  ctx.drawImage(paintMask,x,y,width,height,0,0,width,height);
  const paint=ctx.getImageData(0,0,width,height).data;
  ctx.clearRect(0,0,width,height);
  ctx.drawImage(body,x,y,width,height,0,0,width,height);
  const frame=ctx.getImageData(0,0,width,height);
  const {data}=frame;
  const light=i=>data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722;
  const levels=new Uint32Array(256);
  let count=0;
  for(let i=0;i<data.length;i+=4){
   if(coverage[i+3]<128||data[i+3]<128||paint[i+3]>=128)continue;
   levels[Math.round(light(i))]++;
   count++;
  }
  let reference=0,remaining=count*.68;
  for(;remaining>levels[reference]&&reference<255;reference++)remaining-=levels[reference];
  const exposure=84-reference;
  for(let i=0;i<data.length;i+=4){
   const opacity=coverage[i+3]/255*Math.max(0,1-paint[i+3]/128);
   if(!opacity){data[i+3]=0;continue;}
   const luminance=light(i);
   const detail=Math.min(1,Math.max(0,(luminance-12)/35));
   const neutral=luminance+exposure*detail;
   data[i]=neutral+(data[i]-luminance)*.28-2*detail;
   data[i+1]=neutral+(data[i+1]-luminance)*.28;
   data[i+2]=neutral+(data[i+2]-luminance)*.28+4*detail;
   data[i+3]*=opacity;
  }
  ctx.putImageData(frame,0,0);
  return {layer,x,y,source:body.src,maskSource:paintMask.src};
 }

 function drawGlass(ctx,model){
  const panes=glassPanes[model.id],{body,mask}=model;
  if(!panes||!body.naturalWidth||!mask?.naturalWidth)return;
  let glass=glassCache.get(body);
  if(glass?.source!==body.src||glass.maskSource!==mask.src){
   glass=prepareGlass(body,mask,panes);
   glassCache.set(body,glass);
  }
  ctx.drawImage(glass.layer,glass.x,glass.y);
 }

 function load(redraw){
  for(const image of [driver,...Object.values(exhausts)])image.addEventListener('load',redraw,{once:true});
  driver.src='-Assets/Veículos/-GolQuadrado/piloto.webp';
  for(const id in exhausts)exhausts[id].src='-Assets/Veículos/-Escapamentos/'+id+'.webp';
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

 // A whole exhaust, from behind the rear wheel to the mouth of the tip, which
 // sits at exhaustX, exhaustY. It goes under the wheels and the body, so each
 // car shows only what its own bumper leaves uncovered. A new model needs one
 // picture in exhausts, rendered by the same Blender scene (270 x 60 units).
 function drawExhaust(ctx,model,fitted){
  let art=exhausts[exhaustModels[Number(fitted)||0]]??exhausts.esportivo;
  if(!art.naturalWidth)art=exhausts.esportivo;
  if(!art.naturalWidth)return;
  ctx.drawImage(art,model.exhaustX-260,model.exhaustY-30,270,60);
 }

 // High quality smoothing rebuilds the mipmaps of a canvas on every draw, which
 // costs the GPU about a millisecond for a full size body. Copies close to the
 // size on screen look the same with the cheap filter.
 const copies=new WeakMap(),levels=[1,.72,.52,.37,.27];
 function drawable(source,stamp,width){
  if(!source.getContext)return source;
  let pick=0;
  while(pick<levels.length-1&&source.width*levels[pick+1]>=width)pick++;
  let set=copies.get(source);
  if(!set)copies.set(source,set=[]);
  const copy=set[pick]??={canvas:document.createElement('canvas'),stamp:null};
  if(copy.stamp!==stamp){
   copy.stamp=stamp;
   copy.canvas.width=Math.round(source.width*levels[pick]);
   copy.canvas.height=Math.round(source.height*levels[pick]);
   const ctx=copy.canvas.getContext('2d');
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(source,0,0,copy.canvas.width,copy.canvas.height);
  }
  return copy.canvas;
 }

 return {load,drawable,drawGlass,drawDriver,drawExhaust};
})();
