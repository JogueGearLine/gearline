// Preserve the supplied PNGs in -Assets/Veículos/-Civic. The paint mask and
// fixed details are derived from the same body pixels to keep their edges aligned.
const civicBody=new Image(),civicMask=new Image(),civicDetails=new Image();
const civicWheel=new Image(),civicRearWheel=new Image();
const civicBodySheet=new Image(),civicWheelSheet=new Image();

function prepareCivicLayers(){
 if(!civicBodySheet.naturalWidth)return;
 const width=1600,height=533,sx=width/2172,sy=height/724;
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const context=canvas.getContext('2d',{willReadFrequently:true});
 context.drawImage(civicBodySheet,0,0,width,height);
 const body=context.getImageData(0,0,width,height);

 const region=document.createElement('canvas');
 region.width=width;region.height=height;
 const regionContext=region.getContext('2d',{willReadFrequently:true});
 regionContext.fillStyle='#fff';
 regionContext.fillRect(0,0,width,height);
 const polygon=points=>{
  regionContext.beginPath();
  points.forEach(([x,y],index)=>index?regionContext.lineTo(x*sx,y*sy):regionContext.moveTo(x*sx,y*sy));
  regionContext.closePath();regionContext.fill();
 };
 regionContext.globalCompositeOperation='destination-out';
 // Glass, lights and the exhaust stay exactly as they are in the body image.
 polygon([[458,261],[462,206],[501,149],[572,106],[670,73],[822,49],[935,48],[950,266]]);
 polygon([[947,49],[1120,65],[1265,99],[1395,150],[1520,225],[1613,293],[1591,307],[946,269]]);
 polygon([[42,275],[133,289],[170,402],[44,409]]);
 polygon([[1890,365],[2101,379],[2160,448],[2153,489],[1896,458]]);
 polygon([[2040,550],[2165,545],[2165,650],[2040,650]]);
 polygon([[0,600],[115,600],[115,695],[0,695]]);
 // The mirror has painted housing and sits in front of the glass.
 regionContext.globalCompositeOperation='source-over';
 polygon([[1378,199],[1460,199],[1490,235],[1490,323],[1392,323],[1375,280]]);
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
 civicBodySheet.onload=prepareCivicLayers;
 civicWheelSheet.onload=prepareCivicWheels;
 civicBodySheet.src='-Assets/Veículos/-Civic/Civic carroceria v2 original.png';
 civicWheelSheet.src='-Assets/Veículos/-Civic/Civic rodas v2 original.png';
}
