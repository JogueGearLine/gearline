// Preserve the supplied PNGs in -Assets/Veículos/-Civic. The paint mask and
// fixed details are derived from the same body pixels to keep their edges aligned.
const civicBody=new Image(),civicMask=new Image(),civicDetails=new Image();
const civicWheel=new Image(),civicRearWheel=new Image();
const civicBodySheet=new Image(),civicWheelSheet=new Image(),civicDriver=new Image();

function prepareCivicLayers(){
 if(!civicBodySheet.naturalWidth)return;
 const width=1600,height=533;
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const context=canvas.getContext('2d',{willReadFrequently:true});
 context.drawImage(civicBodySheet,0,0,width,height);

 // Match the front opening to the rear contour at offsets from the two hubs.
 // Taper into the original fender at the shoulders, where they meet the bumpers.
 const original=context.getImageData(0,0,width,height).data;
 const frontHub=1309,rearHub=320,halfSpan=132,shoulder=14;
 const archTop=254,archBottom=465;
 const edgeAt=column=>{
  for(let y=archTop;y<archBottom;y++){
   if(original[(y*width+column)*4+3]<128)return y;
  }
  return archBottom;
 };
 const arch=document.createElement('canvas');
 const archLeft=frontHub-halfSpan;
 arch.width=2*halfSpan+1;arch.height=archBottom-archTop;
 arch.getContext('2d').drawImage(canvas,archLeft,archTop,arch.width,arch.height,0,0,arch.width,arch.height);
 for(let x=0;x<arch.width;x++){
  const column=archLeft+x;
  const offset=x-halfSpan;
  const frontEdge=edgeAt(column),rearEdge=edgeAt(rearHub+offset);
  if(frontEdge===archBottom||rearEdge===archBottom)continue;
  const blend=Math.min(1,(halfSpan-Math.abs(offset))/shoulder);
  const shift=Math.round((rearEdge-frontEdge)*blend*blend*(3-2*blend));
  if(!shift)continue;
  const opening=frontEdge-archTop;
  context.clearRect(column,archTop,1,arch.height);
  context.drawImage(arch,x,0,1,opening,column,archTop,1,opening+shift);
  context.drawImage(arch,x,opening,1,arch.height-opening,column,frontEdge+shift,1,archBottom-frontEdge-shift);
 }

 // Composite the driver into the front side window before creating the paint layers.
 if(civicDriver.naturalWidth){
  context.save();
  context.beginPath();
  context.moveTo(791,45);
  context.lineTo(873,59);
  context.lineTo(967,85);
  context.lineTo(1041,118);
  context.lineTo(1068,170);
  context.lineTo(1034,202);
  context.lineTo(777,197);
  context.closePath();
  context.clip();
  // Use the same helmet, gloves and driving pose as the original Astra.
  context.translate(811,69);
  context.scale(.386,.416);
  context.translate(-1934,-312);
  context.clip(new Path2D(
   'M1974 330 C2011 302 2084 309 2123 350 C2141 369 2154 418 2165 456 '+
   'C2162 480 2160 511 2142 532 C2115 530 2098 524 2085 518 '+
   'L2073 539 C2107 557 2142 582 2172 597 C2217 614 2285 589 2323 573 '+
   'C2340 564 2362 548 2374 527 L2408 514 C2418 492 2432 495 2442 508 '+
   'C2450 519 2437 537 2435 545 C2446 554 2439 572 2428 586 '+
   'L2414 628 L1939 606 C1949 565 1963 533 1982 512 L1988 489 '+
   'L1951 479 C1936 476 1929 433 1932 397 C1935 369 1949 345 1974 330 Z'));
  context.drawImage(civicDriver,0,0);
  context.restore();
 }
 const body=context.getImageData(0,0,width,height);

 const region=document.createElement('canvas');
 region.width=width;region.height=height;
 const regionContext=region.getContext('2d',{willReadFrequently:true});
 regionContext.fillStyle='#fff';
 regionContext.fillRect(0,0,width,height);
 const polygon=points=>{
  regionContext.beginPath();
  points.forEach(([x,y],index)=>index?regionContext.lineTo(x,y):regionContext.moveTo(x,y));
  regionContext.closePath();regionContext.fill();
 };
 regionContext.globalCompositeOperation='destination-out';
 // Follow the glass and lamp outlines on the 1600 × 533 body. Oversized
 // exclusions also protect the body panels and leave silver patches on repaint.
 polygon([[349,192],[340,175],[339,149],[350,125],[373,101],[410,77],[455,58],[523,44],
  [605,37],[688,37],[780,42],[873,58],[967,85],[1045,119],[1118,156],[1168,187],[1190,208],
  [1186,216],[1150,217],[990,210],[820,205],[646,198],[471,196]]);
 polygon([[44,205],[62,207],[80,216],[98,239],[120,270],[123,283],[117,291],[40,292],[38,282],[41,226]]);
 polygon([[1421,283],[1431,279],[1478,281],[1545,286],[1558,293],[1569,311],
  [1578,335],[1581,346],[1542,335],[1495,326],[1453,318],[1437,307],[1424,294]]);
 polygon([[1549,410],[1582,409],[1577,426],[1570,447],[1562,454],[1549,455],[1546,446]]);
 polygon([[18,440],[32,440],[61,450],[74,454],[73,473],[41,477],[26,471],[22,458]]);
 // Repaint the mirror housing in front of the glass, while keeping its lens.
 regionContext.globalCompositeOperation='source-over';
 polygon([[1025,172],[1030,154],[1050,151],[1075,155],[1090,166],[1099,180],
  [1096,198],[1091,206],[1098,219],[1103,235],[1088,240],[1055,236],[1054,225],[1057,208],[1038,200],[1028,188]]);
 regionContext.globalCompositeOperation='destination-out';
 polygon([[1028,168],[1058,170],[1081,174],[1092,182],[1088,187],[1069,182],[1028,179]]);
 const selected=regionContext.getImageData(0,0,width,height).data;
 const mask=context.createImageData(width,height);
 const details=context.createImageData(width,height);
 const clamp=value=>Math.max(0,Math.min(1,value));
 for(let i=0;i<body.data.length;i+=4){
  const r=body.data[i],g=body.data[i+1],b=body.data[i+2],alpha=body.data[i+3];
  const light=.2126*r+.7152*g+.0722*b;
  const neutral=Math.max(r,g,b)-Math.min(r,g,b);
  const paint=clamp((light-48)/46)*clamp((50-neutral)/30);
  const coverage=Math.round(alpha*selected[i+3]/255*paint);
  mask.data[i]=mask.data[i+1]=mask.data[i+2]=255;
  mask.data[i+3]=coverage;
  details.data[i]=r;details.data[i+1]=g;details.data[i+2]=b;
  details.data[i+3]=Math.round(alpha*(1-coverage/255));
 }
 const toImage=data=>{
  const out=document.createElement('canvas');out.width=width;out.height=height;
  out.getContext('2d').putImageData(data,0,0);
  const mirrored=document.createElement('canvas');mirrored.width=width;mirrored.height=height;
  const ctx=mirrored.getContext('2d');ctx.translate(width,0);ctx.scale(-1,1);
  ctx.drawImage(out,0,0);return mirrored.toDataURL('image/png');
 };
 civicBody.src=toImage(body);
 civicMask.src=toImage(mask);
 civicDetails.src=toImage(details);
}

function prepareCivicWheels(){
 if(!civicWheelSheet.naturalWidth)return;
 const crops=[[17,21,846,846],[904,42,827,827]];
 [civicWheel,civicRearWheel].forEach((image,index)=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=400;
  canvas.getContext('2d').drawImage(civicWheelSheet,...crops[index],0,0,400,400);
  image.src=canvas.toDataURL('image/png');
 });
}

// The source sheets are only fetched when the Civic is actually shown. A
// publication that keeps the car behind the flag pays nothing for it.
let civicAssetsRequested=false;
function loadCivicAssets(){
 if(civicAssetsRequested)return;
 civicAssetsRequested=true;
 civicDriver.src='-Assets/Veículos/-Atualizados/astra-body.png';
 civicBodySheet.onload=async()=>{
  await civicDriver.decode().catch(()=>{});
  prepareCivicLayers();
 };
 civicWheelSheet.onload=prepareCivicWheels;
 civicBodySheet.src='-Assets/Veículos/-Civic/Civic carroceria v2 original.png';
 civicWheelSheet.src='-Assets/Veículos/-Civic/Civic rodas v2 original.png';
}
