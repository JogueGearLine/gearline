// Árvores de largada em coordenadas da pista (altura de 600 px).
const GearLineDragTree=(()=>{
 const frames=new Map();
 const amber='#ffb123',green='#77f783',red='#ff504b';
 const segments=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];

 function frame(phase){
  if(frames.has(phase))return frames.get(phase);
  const canvas=document.createElement('canvas');
  canvas.width=288;canvas.height=392;
  const c=canvas.getContext('2d');
  c.scale(2,2);c.translate(64,-246);
  function metal(x,width,...colors){
   const g=c.createLinearGradient(x,0,x+width,0);
   colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
   return g;
  }
  function box(x,y,w,h,r,color){
   c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function oval(x,y,rx,ry,color){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fill();
  }
  function shape(points,color){
   c.beginPath();
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
   c.closePath();c.fillStyle=color;c.fill();
  }
  function glow(x,y,r,color){
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,color+'b0');g.addColorStop(.35,color+'63');g.addColorStop(1,color+'00');
   oval(x,y,r,r,g);
  }
  // Sapata de borracha, tubo de aço e travessas.
  oval(6,429,47,5,'#00000040');oval(1,429,32,3,'#000000aa');
  shape([-28,426,-19,419,19,419,28,426],'#4e5358');
  box(-28,425,56,5,1.5,metal(-28,56,'#323439','#151619','#0b0c0f'));
  box(-5,280,10,143,1,metal(-5,10,'#161b1e','#a1aab0','#535962','#242428','#0f1012'));
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   shape([4,403,7,403,20,424,15,424,4,411],metal(4,16,'#16191c','#6f7175','#333539'));
   box(9,426,11,2,0,'#e6a733');
   c.restore();
  }
  // Cone refletivo.
  oval(49,431,20,3,'#00000070');
  box(32,427,32,4,1.5,'#161616');
  box(36,425,24,3,1,'#742915');
  shape([37,426,46,394,50,394,59,426],metal(37,22,'#b5300e','#ff6322','#fd8d38','#ca3711','#772510'));
  for(const y of [402,414]){
   const r=2+(y-394)*9/32;
   shape([48-r,y,48+r,y,50+r,y+6,46-r,y+6],metal(46-r,4+2*r,'#919192','#fff9dc','#bebbb0','#77746e'));
  }
  oval(48,394,2,.7,'#67210d');

  // Vista de três quartos. O lado esquerdo recebe os pilotos das duas raias.
  const alloy=metal(-5,20,'#39414a','#c1ccd3','#65717e','#343940','#15181f');
  box(-7,281,21,121,3,alloy);
  box(12,285,3,113,1,'#10141a');
  shape([-20,284,-5,288,-5,401,-20,396],'#141a20');
  box(-7,286,2,114,1,'#808990');
  for(let i=0;i<5;i++){
   const y=298+i*22;
   const lit=i<3?phase<4&&phase>i:phase===i+1;
   const color=i<3?amber:i===3?green:red;
   // Side housing, bracket and fasteners.
   box(0,y-8,17,18,3,'#11151a');
   box(1,y-8,15,16,2,alloy);
   box(3,y-6,11,12,2,'#252e37');
   for(let j=-3;j<=3;j+=3)box(5,y+j,7,1,0,'#0d141b');
   oval(8,y+9,1,1,'#e6ebee');
   // Cylindrical hood projects toward the starting line.
   const shell=c.createLinearGradient(0,y-10,0,y+10);
   for(const [stop,tint] of [[0,'#9aa6ad'],[.12,'#434d56'],[.4,'#192028'],[.9,'#06080a'],[1,'#384147']])
    shell.addColorStop(stop,tint);
   shape([-29,y-10,-12,y-9,-6,y-4,-6,y+7,-12,y+11,-29,y+10],shell);
   oval(-28,y,6.4,10.3,'#626971');
   oval(-28,y,5.7,9.8,'#030609');
   oval(-27,y,4.8,8.6,lit?color:i<3?'#624116':i===3?'#184e38':'#5b1818');
   oval(-28,y-3,2.9,3.1,'#ffffff35');
   if(lit){
    glow(-28,y,28,color);
    oval(-28,y,5.3,8.9,color);
    oval(-29,y,3.6,7,i===3?'#daffdc':i===4?'#ffd2ad':'#fff5bc');
    shape([-20,y-7,-8,y-4,-8,y+2,-20,y+4],color+'39');
   }
  }
  // Mostrador do tempo.
  box(-37,258,74,28,4,'#080b0d');
  box(-36,258,72,26,3,metal(-36,72,'#666b71','#3f4349','#23262a'));
  box(-33,260,66,22,2,'#060808');
  box(-35,258,70,1,0,'#a6aaac');
  for(const x of [-34.5,34.5])for(const y of [262,280])oval(x,y,.8,.8,'#c2c1bb');
  frames.set(phase,canvas);
  return canvas;
 }

 function display(c,text,color){
  let x=text==='1'?-10:-[...text].reduce((w,ch)=>w+(ch==='.'?5:12),0)/2;
  c.fillStyle=color;
  for(const ch of text){
   if(ch==='.'){c.fillRect(x+1,277,3,3);x+=5;continue;}
   const mask=ch==='-'?64:segments[Number(ch)];
   if(mask&1)c.fillRect(x+2,262,8,2.5);
   if(mask&2)c.fillRect(x+8.5,263,2.5,7.5);
   if(mask&4)c.fillRect(x+8.5,271.5,2.5,7.5);
   if(mask&8)c.fillRect(x+2,277.5,8,2.5);
   if(mask&16)c.fillRect(x+1,271.5,2.5,7.5);
   if(mask&32)c.fillRect(x+1,263,2.5,7.5);
   if(mask&64)c.fillRect(x+2,269.75,8,2.5);
   x+=12;
  }
 }

 function draw(ctx,startX,amberCount,signal,countdown,elapsed){
  const x=startX+57;
  if(x<-80)return;
  const phase=signal?(signal===red?5:4):Math.max(0,Math.min(3,amberCount));
  const text=phase===5?'---':phase===4?Math.min(99.99,Math.max(0,elapsed||0)).toFixed(2):String(Math.ceil(countdown));
  ctx.save();
  ctx.translate(x,0);
  const smoothing=ctx.imageSmoothingQuality;
  ctx.imageSmoothingQuality='low';
  ctx.drawImage(frame(phase),-64,246,144,196);
  ctx.imageSmoothingQuality=smoothing;
  display(ctx,text,phase===5?red:phase===4?green:'#ffce59');
  ctx.restore();
 }
 return {draw,frame};
})();
