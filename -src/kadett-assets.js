// Source sheets are preserved in -Assets/Veículos/-Kadett.
// Body: top car of the supplied 2172x724 sheet; wheels: halves of the 1774x887 sheet.
const kadettBody=new Image(),kadettMask=new Image();
const kadettFrontWheel=new Image(),kadettRearWheel=new Image();
const kadettSheet=new Image(),kadettWheelSheet=new Image();

function kadettLayer(source,box,width,height,flip=false){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 if(flip){ctx.translate(width,0);ctx.scale(-1,1)}
 ctx.drawImage(source,...box,0,0,width,height);
 return canvas;
}
kadettSheet.onload=()=>{
 const body=kadettLayer(kadettSheet,[432,13,1308,384],1600,470,true);
 kadettBody.src=body.toDataURL('image/png');
 const mask=kadettLayer(kadettSheet,[141,437,920,248],1600,470,true);
 const b=body.getContext('2d').getImageData(0,0,1600,470).data;
 const m=mask.getContext('2d').getImageData(0,0,1600,470);
 for(let i=0;i<m.data.length;i+=4){
  const x=i/4%1600,y=Math.floor(i/4/1600);
  const bright=Math.min(b[i],b[i+1],b[i+2]);
  const neutral=Math.max(b[i],b[i+1],b[i+2])-bright;
  const lowerBody=y>350;
  const white=Math.min(1,Math.max(0,(bright-(lowerBody?65:105))/55));
  const bodyAlpha=b[i+3]/255;
  const coverage=Math.max(m.data[i+3]/255,x<570&&y>250?1:0);
  m.data[i]=m.data[i+1]=m.data[i+2]=255;
  m.data[i+3]=Math.round(255*coverage*bodyAlpha*white*Math.min(1,Math.max(0,(45-neutral)/25)));
 }
 mask.getContext('2d').putImageData(m,0,0);
 kadettMask.src=mask.toDataURL('image/png');
};
kadettWheelSheet.onload=()=>{
 kadettFrontWheel.src=kadettLayer(kadettWheelSheet,[32,25,825,844],400,400).toDataURL('image/png');
 kadettRearWheel.src=kadettLayer(kadettWheelSheet,[910,25,825,843],400,400).toDataURL('image/png');
};
kadettSheet.src='-Assets/Veículos/-Kadett/Kadett camadas original.png';
kadettWheelSheet.src='-Assets/Veículos/-Kadett/Kadett rodas original.png';
