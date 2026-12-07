// Prepares the supplied Gol, Peugeot and Astra sprites without changing their originals.
const refreshedCarSpecs={
 gol:{bodyPath:'-Assets/Veículos/-Atualizados/gol-body.png',wheelPath:'-Assets/Veículos/-Atualizados/gol-wheels.png',bodySourceSize:[2172,724],wheelSourceSize:[2172,724],width:1600,height:533,axles:[326,1276],axleY:465,diameter:280,wheelCrops:[[55,45,650],[1455,45,650]],exclude:[
  [[49,269],[111,269],[111,358],[49,358]],
  [[1476,279],[1560,279],[1560,358],[1476,358]]
 ]},
 peugeot206:{bodyPath:'-Assets/Veículos/-Atualizados/peugeot-body.png',wheelPath:'-Assets/Veículos/-Atualizados/peugeot-wheels.png',bodySourceSize:[4096,1365],wheelSourceSize:[2172,724],width:1600,height:533,axles:[377,1280],axleY:482,diameter:284,wheelCrops:[[25,0,724],[1418,0,724]],exclude:[
  [[126,218],[271,218],[271,311],[126,311]],
  [[1315,271],[1548,271],[1548,360],[1315,360]]
 ]},
 astra:{bodyPath:'-Assets/Veículos/-Atualizados/astra-body.png',wheelPath:'-Assets/Veículos/-Atualizados/astra-wheels.png',bodySourceSize:[4096,1365],wheelSourceSize:[4096,1365],width:1600,height:533,axles:[385,1233],axleY:466,diameter:244,wheelCrops:[[570,0,1365],[2110,0,1365]],exclude:[
  [[149,214],[238,214],[238,317],[149,317]],
  [[1313,282],[1532,282],[1532,366],[1313,366]]
 ]}
};

function refreshedPaintCoverage(r,g,b,alpha,selected){
 if(!alpha||!selected)return 0;
 const light=.2126*r+.7152*g+.0722*b;
 const neutral=Math.max(r,g,b)-Math.min(r,g,b);
 const brightness=Math.max(0,Math.min(1,(light-76)/72));
 const neutrality=Math.max(0,Math.min(1,(58-neutral)/33));
 return Math.round(alpha*selected/255*brightness*neutrality);
}
function refreshedWheelDrawArguments([x,y,size]){return [x,y,size,size,0,0,400,400];}

const refreshedCarSprites={};
if(typeof Image!=='undefined'&&typeof document!=='undefined'){
 for(const [id,spec] of Object.entries(refreshedCarSpecs)){
  const body=new Image(),mask=new Image(),details=new Image();
  const frontWheel=new Image(),rearWheel=new Image();
  const bodySheet=new Image(),wheelSheet=new Image();
  const layers={body,mask,details,frontWheel,rearWheel};
  refreshedCarSprites[id]=layers;

  bodySheet.onload=()=>{
   const {width,height}=spec;
   const source=document.createElement('canvas');source.width=width;source.height=height;
   const context=source.getContext('2d',{willReadFrequently:true});
   context.drawImage(bodySheet,0,0,width,height);
   const raw=context.getImageData(0,0,width,height);
   const region=document.createElement('canvas');region.width=width;region.height=height;
   const regionContext=region.getContext('2d',{willReadFrequently:true});
   regionContext.fillStyle='#fff';regionContext.fillRect(0,0,width,height);
   regionContext.globalCompositeOperation='destination-out';
   for(const points of spec.exclude){
    regionContext.beginPath();
    points.forEach(([x,y],index)=>index?regionContext.lineTo(x,y):regionContext.moveTo(x,y));
    regionContext.closePath();regionContext.fill();
   }
   const selected=regionContext.getImageData(0,0,width,height).data;
   const paint=context.createImageData(width,height);
   const fixed=context.createImageData(width,height);
   for(let i=0;i<raw.data.length;i+=4){
    const r=raw.data[i],g=raw.data[i+1],b=raw.data[i+2],a=raw.data[i+3];
    const coverage=refreshedPaintCoverage(r,g,b,a,selected[i+3]);
    paint.data[i]=paint.data[i+1]=paint.data[i+2]=255;
    paint.data[i+3]=coverage;
    fixed.data[i]=r;fixed.data[i+1]=g;fixed.data[i+2]=b;
    fixed.data[i+3]=Math.round(a*(1-coverage/255));
   }
   const mirrored=data=>{
    const temp=document.createElement('canvas');temp.width=width;temp.height=height;
    temp.getContext('2d').putImageData(data,0,0);
    const out=document.createElement('canvas');out.width=width;out.height=height;
    const ctx=out.getContext('2d');ctx.translate(width,0);ctx.scale(-1,1);ctx.drawImage(temp,0,0);
    return out.toDataURL('image/png');
   };
   body.src=mirrored(raw);mask.src=mirrored(paint);details.src=mirrored(fixed);
  };
  wheelSheet.onload=()=>{
   [frontWheel,rearWheel].forEach((wheel,index)=>{
    const out=document.createElement('canvas');out.width=out.height=400;
    out.getContext('2d').drawImage(wheelSheet,...refreshedWheelDrawArguments(spec.wheelCrops[index]));
    wheel.src=out.toDataURL('image/png');
   });
  };
  bodySheet.src=spec.bodyPath;wheelSheet.src=spec.wheelPath;
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={specs:refreshedCarSpecs,paintCoverage:refreshedPaintCoverage,wheelDrawArguments:refreshedWheelDrawArguments};
