/* The person who starts a street race. Arms up while the lights count, arms
   down on the green. Original character, drawn here. Reads the race and never
   writes it: the green light alone decides the start. */
const GearLineStarter=(()=>{
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
 const mix=(a,b,t)=>a+(b-a)*t;
 const tall=158;
 // Fast fall, small overshoot, then rest.
 const fall=t=>{const p=clamp(t/.24)-1;return 1+2.1*p*p*p+1.1*p*p};
 let race=null,went=0,foul=0,time=0;
 function limb(ctx,points,widths,base,light){
  ctx.lineCap=ctx.lineJoin='round';
  for(let i=0;i<points.length-1;i++){
   const [ax,ay]=points[i],[bx,by]=points[i+1],wa=widths[i]/2,wb=widths[i+1]/2;
   const d=Math.hypot(bx-ax,by-ay)||1,nx=-(by-ay)/d,ny=(bx-ax)/d;
   ctx.fillStyle=base;
   ctx.beginPath();
   ctx.moveTo(ax+nx*wa,ay+ny*wa);ctx.lineTo(bx+nx*wb,by+ny*wb);
   ctx.lineTo(bx-nx*wb,by-ny*wb);ctx.lineTo(ax-nx*wa,ay-ny*wa);ctx.fill();
   ctx.beginPath();ctx.arc(ax,ay,wa,0,7);ctx.fill();
   ctx.beginPath();ctx.arc(bx,by,wb,0,7);ctx.fill();
   if(light){
    // A strip of street light on the edge that faces the cars.
    const side=nx<0?1:-1;
    ctx.strokeStyle=light;ctx.lineWidth=Math.max(1,(wa+wb)*.38);
    ctx.beginPath();ctx.moveTo(ax+nx*wa*.5*side,ay+ny*wa*.5*side);ctx.lineTo(bx+nx*wb*.5*side,by+ny*wb*.5*side);ctx.stroke();
   }
  }
 }
 function hand(ctx,x,y,angle,open){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.fillStyle='#9a6444';
  ctx.beginPath();ctx.ellipse(0,-3.6,3.3,4.4,0,0,7);ctx.fill();
  ctx.strokeStyle='#a66d4b';ctx.lineCap='round';ctx.lineWidth=1.7;
  for(let i=0;i<4;i++){
   const a=(i-1.5)*(.1+.15*open);
   ctx.beginPath();ctx.moveTo((i-1.5)*1.5,-6);ctx.lineTo((i-1.5)*1.5+Math.sin(a)*6.5,-6-Math.cos(a)*6.3);ctx.stroke();
  }
  ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(2.4,-2.6);ctx.lineTo(6.2,-6.2);ctx.stroke();
  ctx.restore();
 }
 // down 0..1: arms up to arms thrown low. look -1 faces the cars, 1 follows them.
 function figure(ctx,down,look,sway,cross){
  const crouch=down*9,lean=-.05-.2*down;
  const hip=[2,-80+crouch],chest=[hip[0]+Math.sin(lean)*40,hip[1]-Math.cos(lean)*40];
  const trouser='#232a35',fold='#46536699';
  // Far leg, near leg, shoes.
  for(const [side,foot] of [[1,13+down*4],[-1,-13-down*5]]){
   const knee=[hip[0]+side*(9+down*6),-42+crouch*.45],ankle=[foot,-7];
   limb(ctx,[[hip[0]+side*5.5,hip[1]+2],knee,ankle],[17,13.5,11],trouser,side<0?fold:'#39455666');
   ctx.fillStyle='#e9edf0';
   ctx.beginPath();ctx.moveTo(foot-10,-1);ctx.quadraticCurveTo(foot-11,-7,foot-4,-8);ctx.lineTo(foot+5,-9);
   ctx.quadraticCurveTo(foot+8,-5,foot+7,-1);ctx.closePath();ctx.fill();
   ctx.fillStyle='#aab4bc';ctx.fillRect(foot-10,-2.2,17,2.4);
   ctx.fillStyle='#b9ff21';ctx.fillRect(foot-3,-6.4,5,1.8);
  }
  // Jacket.
  const tx=chest[0],ty=chest[1];
  ctx.save();ctx.translate(hip[0],hip[1]);ctx.rotate(lean);
  const cloth=ctx.createLinearGradient(-17,0,17,0);
  cloth.addColorStop(0,'#3d4650');cloth.addColorStop(.28,'#1c2229');cloth.addColorStop(1,'#0c0f13');
  ctx.fillStyle=cloth;
  ctx.beginPath();ctx.moveTo(-12,4);ctx.quadraticCurveTo(-15,-16,-17,-36);ctx.quadraticCurveTo(-15,-45,-6,-46);
  ctx.lineTo(6,-46);ctx.quadraticCurveTo(15,-45,17,-36);ctx.quadraticCurveTo(15,-16,12,4);ctx.closePath();ctx.fill();
  // Lime shoulders and side panels, like the pilot of the opening.
  ctx.fillStyle='#a5e01c';
  ctx.beginPath();ctx.moveTo(-17,-36);ctx.quadraticCurveTo(-15,-45,-6,-46);ctx.lineTo(-10,-34);ctx.closePath();ctx.fill();
  ctx.fillStyle='#7cab18';
  ctx.beginPath();ctx.moveTo(17,-36);ctx.quadraticCurveTo(15,-45,6,-46);ctx.lineTo(10,-34);ctx.closePath();ctx.fill();
  ctx.fillStyle='#98d01b';ctx.beginPath();ctx.moveTo(-14.6,-15);ctx.lineTo(-9,-10);ctx.lineTo(-9,2);ctx.lineTo(-12.2,2);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#cfd8de';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-1,-44);ctx.lineTo(-1.6,2);ctx.stroke();
  ctx.fillStyle='#090b0e';ctx.fillRect(-12.5,1,25,4);
  ctx.restore();
  // Neck and head.
  const hx=tx-1+look*1.4,hy=ty-17+down*1.5;
  limb(ctx,[[tx,ty-4],[hx,hy+5]],[9,8],'#80523a');
  ctx.save();ctx.translate(hx,hy);ctx.scale(look<0?1:-1,1);ctx.rotate(-.05+down*.08);
  const skin=ctx.createLinearGradient(-9,0,9,0);
  skin.addColorStop(0,'#c98a62');skin.addColorStop(.6,'#96623f');skin.addColorStop(1,'#68412c');
  ctx.fillStyle=skin;
  ctx.beginPath();ctx.moveTo(-7.6,-6);ctx.quadraticCurveTo(-9.2,0,-8.9,1.6);ctx.lineTo(-7.4,2.6);ctx.quadraticCurveTo(-7.4,9.4,-2.4,10.6);
  ctx.quadraticCurveTo(4.6,10,6.6,3);ctx.lineTo(7.6,-6);ctx.closePath();ctx.fill();
  ctx.fillStyle='#2b1a12';ctx.fillRect(-6.9,-1.9,2.7,1.5);ctx.fillRect(-7.3,-3.7,3.8,1);
  ctx.globalAlpha=.5;ctx.beginPath();ctx.moveTo(-7,7);ctx.quadraticCurveTo(-3,12,2.6,9.2);ctx.lineTo(5.6,3.4);ctx.quadraticCurveTo(1,7.4,-7,7);ctx.fill();
  ctx.globalAlpha=1;
  ctx.fillStyle='#8a5a3d';ctx.beginPath();ctx.ellipse(3.6,1,1.7,2.6,0,0,7);ctx.fill();
  // Cap.
  ctx.fillStyle='#14181d';
  ctx.beginPath();ctx.moveTo(-8.6,-4.4);ctx.quadraticCurveTo(-8.6,-14,0,-14);ctx.quadraticCurveTo(9.2,-13.6,8.6,-3.4);ctx.closePath();ctx.fill();
  ctx.fillStyle='#b9ff21';ctx.beginPath();ctx.moveTo(-7.6,-5.8);ctx.lineTo(-16,-3.6);ctx.quadraticCurveTo(-15.4,-2,-13,-2.3);ctx.lineTo(-5.4,-3.9);ctx.closePath();ctx.fill();
  ctx.fillRect(-4.6,-11,4.2,3.4);
  ctx.restore();
  // Arms. Angles from straight up, outwards. Crossed above the head on a foul.
  for(const side of [1,-1]){
   const up=mix(.3,.24,cross)+sway*side,low=mix(.1,-.95,cross)+sway*side*1.6;
   const a=mix(up,2.38,down)*side,b=mix(low,2.1,down)*side;
   const s=[tx+side*14.5,ty-.5+down],e=[s[0]+Math.sin(a)*25,s[1]-Math.cos(a)*25],h=[e[0]+Math.sin(b)*23,e[1]-Math.cos(b)*23];
   limb(ctx,[s,e,h],[12.5,10.5,8],side<0?'#93c91b':'#719c17',side<0?'#d6ff6a99':'#a8dc3466');
   limb(ctx,[[mix(e[0],h[0],.72),mix(e[1],h[1],.72)],h],[9,8.6],'#14181d');
   hand(ctx,h[0],h[1],b,1);
  }
 }
 let plate=null;
 /* Night light over the whole figure: headlights on the side of the cars,
    the dark street on the other. */
 function lit(down,look,sway,cross){
  plate??=Object.assign(document.createElement('canvas'),{width:520,height:440});
  const g=plate.getContext('2d');
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,520,440);
  g.setTransform(2,0,0,2,260,420);figure(g,down,look,sway,cross);
  g.globalCompositeOperation='source-atop';
  let f=g.createLinearGradient(-34,0,34,0);
  f.addColorStop(0,'#ffe3ae2e');f.addColorStop(.35,'#1a1d2a22');f.addColorStop(1,'#050914a8');
  g.fillStyle=f;g.fillRect(-130,-210,260,220);
  f=g.createLinearGradient(0,-150,0,0);
  f.addColorStop(0,'#0a10201c');f.addColorStop(.55,'#0a102000');f.addColorStop(1,'#060a1466');
  g.fillStyle=f;g.fillRect(-130,-210,260,220);
  g.globalCompositeOperation='source-over';
  return plate;
 }
 /* x: where the feet are. green: seconds since the light, or a negative number
    while it counts. Returns nothing. */
 function draw(ctx,run,x,ground,green,penalty,dt,wet,calm){
  if(run!==race){race=run;went=foul=time=0}
  time+=dt;
  went=green>=0&&!penalty?went+dt:0;
  foul=clamp(foul+(penalty?dt*5:-dt*5));
  const down=went>0?clamp(fall(went),0,1.12):0;
  const sway=calm?0:Math.sin(time*2.3)*.022*(1-clamp(down));
  const look=went>.55?1:-1,scale=tall/158;
  const stretch=1+Math.max(0,down)*.25,art=lit(down,look,sway,foul);
  ctx.save();ctx.translate(x,ground);ctx.scale(scale,scale);
  if(wet>.05){
   ctx.save();ctx.globalAlpha=.13*wet;ctx.scale(1,-.9);ctx.drawImage(art,-130,-210,260,220);ctx.restore();
  }
  const g=ctx.createRadialGradient(0,0,2,0,0,38);
  g.addColorStop(0,'#000000a8');g.addColorStop(1,'#00000000');
  ctx.save();ctx.scale(stretch,.2);ctx.fillStyle=g;ctx.fillRect(-40,-40,80,80);ctx.restore();
  ctx.drawImage(art,-130,-210,260,220);
  ctx.restore();
 }
 return {draw,figure,fall};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineStarter;
