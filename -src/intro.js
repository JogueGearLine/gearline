/* Opening film. Canvas picture over the game's own art, sound made on the
   spot. Runs before the rest of the page exists, so it depends on nothing. */
const GearLineIntro=(()=>{
 const art={
  morro:'-Assets/-Intro/intro-morro.webp',
  rua:'-Assets/-Intro/intro-rua.webp',
  farois:'-Assets/-Intro/intro-farois.webp',
  roda:'-Assets/-Intro/intro-roda.webp',
  piloto:'-Assets/-Intro/intro-piloto.webp',
  largada:'-Assets/-Intro/intro-largada.webp',
  logo:'-Assets/-Brand/logo-gearline-original.png'
 };
 // from, to: [focus x, focus y, zoom] in fractions of the picture. The zoom
 // stays low: every shot has its own picture, so none is stretched.
 // tall: focus x on an upright screen, where only a slice fits.
 const shots=[
  {at:.35,end:2.55,art:'morro',from:[.5,.42,1.02],to:[.508,.52,1.16]},
  {at:2.55,end:4.45,art:'rua',from:[.5,.44,1.14],to:[.5,.52,1.02],tall:.35},
  {at:4.45,end:5.6,art:'farois',from:[.5,.55,1.02],to:[.5,.53,1.14],tall:.33},
  {at:5.6,end:6.6,art:'roda',from:[.52,.5,1.12],to:[.5,.5,1.03],rough:true},
  {at:6.6,end:7.45,art:'piloto',from:[.46,.36,1.03],to:[.453,.3,1.14]},
  {at:7.45,end:8.85,art:'largada',from:[.5,.5,1.02],to:[.5,.46,1.4],rush:true}
 ];
 const slam=8.95,finish=12.6;
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
 const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
 const ramp=(t,a,b)=>clamp((t-a)/(b-a));
 function stored(key){try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}

 /* Sound. Browsers only allow it after a touch; the Android app allows it
    from the start. */
 function soundtrack(){
  const saved=stored('gearline.audio.v1');
  const level=saved.muted===true?0:(Number.isFinite(saved.master)?clamp(saved.master/100):.85)**1.55;
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context||!level)return {ready:()=>false,sync(){},stop(){},unlock(){},silent:true};
  const ctx=new Context(),out=ctx.createGain(),press=ctx.createDynamicsCompressor();
  out.gain.value=level*.8;press.threshold.value=-14;press.ratio.value=6;
  press.connect(out).connect(ctx.destination);
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const drive=ctx.createWaveShaper(),curve=new Float32Array(1024);
  for(let i=0;i<1024;i++)curve[i]=Math.tanh((i/512-1)*3.2);
  drive.curve=curve;
  let started=false;
  const gain=(value,to=press)=>{const g=ctx.createGain();g.gain.value=value;g.connect(to);return g};
  function hiss(at,length,type,from,to,peak,attack=.02,q=1){
   const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=gain(0);
   s.buffer=noise;s.loop=true;f.type=type;f.Q.value=q;
   f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(to,at+length);
   g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(peak,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+length);
   s.connect(f).connect(g);s.start(at);s.stop(at+length+.05);
  }
  function boom(at,size){
   const o=ctx.createOscillator(),g=gain(0,drive);
   o.frequency.setValueAtTime(128*size+40,at);o.frequency.exponentialRampToValueAtTime(31,at+.6);
   g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.95*size,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+1.9*size);
   o.connect(g);o.start(at);o.stop(at+2);
   hiss(at,.75*size,'lowpass',3800,130,.55*size,.004);
  }
  // Four-cylinder firing note: revs in, half order and harmonics out.
  function engine(at,points,loud){
   const end=at+points[points.length-1][0],g=gain(0,drive),f=ctx.createBiquadFilter();
   f.type='lowpass';f.Q.value=2.2;f.connect(g);
   for(const [order,type,volume,detune] of [[.5,'sawtooth',.34,0],[1,'sawtooth',.42,5],[1,'square',.15,-8],[2,'sawtooth',.16,3]]){
    const o=ctx.createOscillator(),v=ctx.createGain();
    o.type=type;v.gain.value=volume;o.detune.value=detune;
    points.forEach(([when,revs],i)=>o.frequency[i?'linearRampToValueAtTime':'setValueAtTime'](revs/30*order,at+when));
    o.connect(v).connect(f);o.start(at);o.stop(end+.1);
   }
   points.forEach(([when,revs,volume],i)=>{
    f.frequency[i?'linearRampToValueAtTime':'setValueAtTime'](240+revs*.36,at+when);
    g.gain[i?'linearRampToValueAtTime':'setValueAtTime'](volume*loud,at+when);
   });
  }
  drive.connect(gain(.5));
  function schedule(from){
   const t0=ctx.currentTime+.03-from,when=(t,f)=>{if(t>=from-.02)f(t0+Math.max(t,from))};
   when(.35,at=>{hiss(at,2.6,'lowpass',260,620,.16,1.1);boom(at,.45)});
   when(2.45,at=>{hiss(at,.34,'bandpass',900,520,.22,.02,3);engine(at+.2,[[0,300,0],[.12,2400,.5],[.34,1150,.3],[.75,1050,.24],[1.05,5600,.62],[1.35,3900,.42],[1.62,6300,.66],[2.0,1700,.24],[2.35,1200,0]],.8)});
   when(4.45,at=>boom(at,.62));when(5.6,at=>{boom(at,.5);hiss(at,1,'bandpass',1050,920,.3,.05,9)});when(6.6,at=>boom(at,.5));when(7.45,at=>boom(at,.5));
   when(6.55,at=>engine(at,[[0,1600,0],[.3,3300,.26],[1.25,5400,.5],[1.3,4300,.5],[2.28,7600,.72],[2.34,7300,0]],.85));
   when(7.3,at=>hiss(at,1.62,'bandpass',300,5200,.34,1.5,1.4));
   when(slam,at=>{boom(at,1);hiss(at+.02,1.7,'highpass',5200,2400,.12,.01);
    for(const [note,v] of [[36.7,.5],[73.4,.28],[110,.17],[146.8,.1]]){
     const o=ctx.createOscillator(),g=gain(0),f=ctx.createBiquadFilter();
     o.type='sawtooth';o.frequency.value=note;f.type='lowpass';f.frequency.setValueAtTime(1500,at);f.frequency.exponentialRampToValueAtTime(190,at+3);
     g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(v*.5,at+.05);g.gain.exponentialRampToValueAtTime(.0001,at+3.6);
     o.connect(f).connect(g);o.start(at);o.stop(at+3.7);
    }});
  }
  return {
   ready:()=>ctx.state==='running',
   sync(t){if(!started&&ctx.state==='running'){started=true;schedule(t)}},
   unlock(){ctx.resume().catch(()=>{})},
   stop(){
    try{out.gain.setTargetAtTime(0,ctx.currentTime,.07)}catch{}
    setTimeout(()=>ctx.close().catch(()=>{}),450);
   }
  };
 }

 function play(dialog){
  const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d');
  const bar=dialog.querySelector('.gl-bar i'),state=dialog.querySelector('.gl-state'),sound=dialog.querySelector('.gl-sound');
  const choice=stored('gearline.graphics.v1');
  const calm=choice.motion==='off'||choice.motion!=='on'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Without the fast cuts when the player asked for less movement.
  const cuts=calm?[shots[0],shots[1],{...shots[2],end:6.6},{...shots[5],at:6.6,end:slam}]:shots;
  const pictures={};
  let loaded=0;
  const total=Object.keys(art).length;
  for(const [name,src] of Object.entries(art)){
   const image=new Image();pictures[name]=image;
   image.onload=image.onerror=()=>loaded++;
   image.src=src;
  }
  const ok=name=>pictures[name].complete&&pictures[name].naturalWidth>0;
  const audio=soundtrack();
  audio.unlock();
  let w=0,h=0,clock=0,last=0,waited=0,frame=0,over=false,finished,shown=0,mark=null;
  const done=new Promise(resolve=>{finished=resolve});
  const bits=[],drops=Array.from({length:90},()=>[Math.random(),Math.random(),.6+Math.random()*.8]);
  const grain=document.createElement('canvas');grain.width=grain.height=160;
  {const g=grain.getContext('2d'),d=g.createImageData(160,160);
   for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=Math.random()*255;d.data[i+3]=22}g.putImageData(d,0,0)}

  function size(){
   const scale=Math.min(devicePixelRatio||1,1.6,1700/Math.max(1,innerWidth));
   const cw=Math.round(innerWidth*scale),ch=Math.round(innerHeight*scale);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;mark=null}
   w=cw;h=ch;ctx.imageSmoothingQuality='high';
  }
  function place(image,view){
   const cover=Math.max(w/image.naturalWidth,h/image.naturalHeight)*view[2];
   const iw=image.naturalWidth*cover,ih=image.naturalHeight*cover;
   return {x:clamp(w/2-view[0]*iw,w-iw,0),y:clamp(h/2-view[1]*ih,h-ih,0),w:iw,h:ih};
  }
  function glow(x,y,r,color,alpha){
   if(alpha<=.003)return;
   const g=ctx.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,'rgba('+color+','+alpha+')');g.addColorStop(.25,'rgba('+color+','+alpha*.38+')');g.addColorStop(1,'rgba('+color+',0)');
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  // Lens streak across a light.
  function streak(x,y,length,color,alpha){
   if(alpha<=.003)return;
   ctx.save();ctx.translate(x,y);ctx.scale(1,.012);glow(0,0,length,color,alpha);ctx.restore();
  }
  function shot(s,t){
   const image=pictures[s.art];if(!ok(s.art))return;
   let p=ramp(t,s.at,s.end);
   p=s.rush?p*p*p:smooth(p*.5+.25)*1.6-.25*1.25;
   if(calm)p=clamp(p)*.35;
   p=clamp(p);
   const view=s.from.map((v,i)=>v+(s.to[i]-v)*p);
   if(h>w&&s.tall)view[0]=s.tall;
   const box=place(image,view);
   if(s.rough&&!calm){box.x=clamp(box.x+Math.sin(t*83)*w*.0016,w-box.w,0);box.y=clamp(box.y+Math.sin(t*97)*h*.003,h-box.h,0)}
   const at=(fx,fy)=>[box.x+fx*box.w,box.y+fy*box.h];
   ctx.drawImage(image,box.x,box.y,box.w,box.h);
   const since=t-s.at,unit=Math.min(w,h);
   ctx.globalCompositeOperation='lighter';
   if(s.art==='morro'){
    // The street lamps come on one after another.
    const on=calm?1:since<.5?0:since<.56?1:since<.66?.15:1;
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='rgba(0,2,5,'+(.86-.86*smooth((since-.2)/1))*(1-on*.35)+')';ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    [[.424,.425,1,0],[.461,.522,.5,.16],[.955,.48,.6,.4]].forEach(([fx,fy,k,wait],i)=>{
     const [x,y]=at(fx,fy),a=on*k*smooth((since-wait)/.25);
     glow(x,y,unit*.42*k,i===2?'170,255,70':'255,168,84',.4*a);streak(x,y,unit*.7*k,'255,190,120',.4*a);
    });
   }else if(s.art==='rua'){
    const first=since>.2?1:0,rev=first*(.45+.55*smooth((since-1)/.3)*(calm?1:.86+.14*Math.sin(since*43)));
    for(const [fx,fy] of [[.271,.5],[.426,.5],[.577,.493],[.726,.493]]){
     const [x,y]=at(fx,fy);glow(x,y,unit*.24,'255,40,22',.5*rev);streak(x,y,unit*.5,'255,66,40',.36*rev);
    }
    ctx.globalCompositeOperation='source-over';
    for(let i=0;i<(calm?6:16);i++){
     const life=(since*.55+i*.137)%1,[x,y]=at((i%2?.595:.298)+.03*((i*.37)%1)+life*.03,.61-life*.06);
     glow(x,y,unit*(.03+life*.14),'168,158,160',.1*rev*Math.sin(Math.PI*life));
    }
   }else if(s.art==='farois'){
    // The beams hit, then settle.
    const on=calm?.6:since<.08?1.5:.62+.5*Math.exp(-(since-.08)*5);
    for(const fx of [.324,.673]){const [x,y]=at(fx,.529);glow(x,y,unit*.4,'255,222,164',.42*on);streak(x,y,unit*1.15,'255,228,180',.5*on)}
   }else if(s.art==='roda'){
    ctx.globalCompositeOperation='source-over';
    for(let i=0;i<(calm?6:18);i++){
     const life=(since*.9+i*.173)%1,[x,y]=at(.66+life*.3+.04*((i*.37)%1),.88-life*(.12+.2*((i*.61)%1)));
     glow(x,y,unit*(.06+life*.24),'226,176,138',.12*Math.sin(Math.PI*life));
    }
   }else if(s.art==='piloto'){
    // A street lamp passes over the visor.
    const [x,y]=at(.36+.2*clamp(since/.85),.27);glow(x,y,unit*.2,'255,196,120',.3);streak(x,y,unit*.34,'255,214,160',.4);
   }else if(s.art==='largada'){
    const [x,y]=at(.5,.485);glow(x,y,unit*(.34+.3*p),'226,238,255',.34+.3*p);streak(x,y,unit*(.8+p),'226,238,255',.4);
    for(const [fx,fy] of [[.077,.48],[.31,.48],[.72,.446],[.952,.446]]){const [a,b]=at(fx,fy);glow(a,b,unit*.2,'255,40,22',.4)}
    if(!calm){
     ctx.lineCap='round';
     for(let i=0;i<46;i++){
      const a=i*2.399,d=((i*.618+since*(1.3+p*3))%1)**2*w*.8+unit*.16;
      ctx.strokeStyle='rgba(255,226,190,'+.22*p+')';ctx.lineWidth=1+d/w*3;
      ctx.beginPath();ctx.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d*.6);ctx.lineTo(x+Math.cos(a)*d*(1.06+p*.3),y+Math.sin(a)*d*(1.06+p*.3)*.6);ctx.stroke();
     }
    }
   }
   ctx.globalCompositeOperation='source-over';
   // Cut: a brief lift, never a strobe.
   const cut=calm?smooth(1-since/.5):clamp(1-since/.11)*.5;
   if(calm){ctx.fillStyle='rgba(2,5,8,'+cut+')';ctx.fillRect(0,0,w,h)}
   else if(s.at>3){ctx.fillStyle='rgba(255,246,226,'+cut+')';ctx.fillRect(0,0,w,h)}
  }
  function logoArt(){
   if(mark)return mark;
   const image=pictures.logo,lw=Math.min(w*.62,h*1.25,w<h?w*.9:1e9),lh=lw*image.naturalHeight/image.naturalWidth;
   mark=document.createElement('canvas');mark.width=Math.ceil(lw);mark.height=Math.ceil(lh);
   const g=mark.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(image,0,0,lw,lh);
   return mark;
  }
  const shineArt=document.createElement('canvas');
  function reveal(t){
   const since=t-slam,unit=Math.min(w,h),cx=w/2,cy=h*.46;
   if(ok('morro')){
    const box=place(pictures.morro,[.508,.52,1.16+.05*smooth(since/4)]);
    ctx.drawImage(pictures.morro,box.x,box.y,box.w,box.h);
   }
   ctx.fillStyle='rgba(3,7,10,.8)';ctx.fillRect(0,0,w,h);
   ctx.globalCompositeOperation='lighter';
   glow(cx,cy,unit*.95,'120,200,20',.2+.25*Math.exp(-since*3));
   ctx.globalCompositeOperation='source-over';
   if(!ok('logo'))return;
   const art=logoArt(),hit=calm?1:clamp(since/.13),settle=calm?1:1+.035*Math.exp(-since*6)*Math.cos(since*26);
   const zoom=(calm?1:1+2.6*(1-hit)**2)*settle*(1+.012*smooth(since/3.6));
   const alpha=calm?smooth(since/.9):hit;
   const shake=calm?0:unit*.022*Math.exp(-since*5.5);
   const ox=Math.sin(since*91)*shake,oy=Math.cos(since*77)*shake;
   // Smoke rolling out from under the mark.
   for(let i=0;i<(calm?8:22);i++){
    const side=i%2?1:-1,life=clamp(since/(2.2+i*.05)),d=(.12+((i*.618)%1)*.55)*w*(.35+.65*Math.sqrt(life));
    glow(cx+side*d,cy+art.height*.42-life*unit*.05*((i*.37)%1),unit*(.1+.24*life),'176,190,196',.15*Math.sin(Math.PI*clamp(life*.9+.06)));
   }
   ctx.save();ctx.translate(cx+ox,cy+oy);ctx.scale(zoom,zoom);ctx.globalAlpha=alpha;
   ctx.drawImage(art,-art.width/2,-art.height/2);
   // Light crossing the letters.
   const sweep=(since-.75)/1.15;
   if(sweep>0&&sweep<1){
    shineArt.width=art.width;shineArt.height=art.height;
    const g=shineArt.getContext('2d'),x=(sweep*1.6-.3)*art.width,band=g.createLinearGradient(x-art.width*.11,0,x+art.width*.11,art.width*.07);
    band.addColorStop(0,'#fff0');band.addColorStop(.5,'#ffffffcc');band.addColorStop(1,'#fff0');
    g.fillStyle=band;g.fillRect(0,0,art.width,art.height);
    g.globalCompositeOperation='destination-in';g.drawImage(art,0,0);
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.75;
    ctx.drawImage(shineArt,-art.width/2,-art.height/2);
   }
   ctx.restore();
   if(!calm){
    const ring=clamp(since/.75);
    if(ring<1){
     ctx.strokeStyle='rgba(206,255,120,'+.55*(1-ring)**2+')';ctx.lineWidth=unit*.05*(1-ring)+1;
     ctx.beginPath();ctx.ellipse(cx,cy,w*.62*Math.sqrt(ring),h*.5*Math.sqrt(ring),0,0,7);ctx.stroke();
    }
    ctx.fillStyle='rgba(247,255,232,'+.72*clamp(1-since/.24)**2+')';ctx.fillRect(0,0,w,h);
   }
   // Tag line, opening from the centre.
   const open=smooth((since-.95)/.8);
   if(open>0){
    const px=Math.max(13,Math.min(unit*.042,w*.036));
    ctx.save();ctx.globalAlpha=open;ctx.fillStyle='#f2f6f8';ctx.textAlign='center';
    ctx.font='italic 800 '+px+"px 'Barlow Condensed',Impact,'Arial Narrow',sans-serif";
    const text='DA GARAGEM PARA A RUA',gap=px*(.2+.32*open),widths=[...text].map(c=>ctx.measureText(c).width+gap);
    let x=cx-(widths.reduce((a,b)=>a+b,0)-gap)/2;
    ctx.textAlign='left';
    const y=cy+art.height/2+px*1.5;
    [...text].forEach((c,i)=>{ctx.fillText(c,x,y);x+=widths[i]});
    ctx.restore();
   }
  }
  function burst(){
   const unit=Math.min(w,h);
   for(let i=0;i<110;i++){
    const a=Math.random()*6.283,v=unit*(.35+Math.random()*1.5),paint=i%3===0;
    bits.push({x:w/2+Math.cos(a)*w*.16,y:h*.46+Math.sin(a)*h*.1,vx:Math.cos(a)*v*1.35,vy:Math.sin(a)*v-unit*.3,
     life:.6+Math.random()*1.5,age:0,size:unit*(paint?.004+Math.random()*.009:.0016+Math.random()*.002),paint});
   }
  }
  function particles(dt){
   const unit=Math.min(w,h);
   for(let i=bits.length-1;i>=0;i--){
    const b=bits[i];b.age+=dt;
    if(b.age>b.life){bits.splice(i,1);continue}
    const drag=Math.exp(-dt*(b.paint?1.5:2.2));
    b.vx*=drag;b.vy=b.vy*drag+unit*1.5*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
    const left=1-b.age/b.life;
    if(b.paint){ctx.fillStyle='rgba(185,245,25,'+Math.min(1,left*2)+')';ctx.beginPath();ctx.ellipse(b.x,b.y,b.size*(1+Math.hypot(b.vx,b.vy)/unit*.7),b.size,Math.atan2(b.vy,b.vx),0,7);ctx.fill()}
    else{ctx.strokeStyle='rgba(255,'+Math.round(150+90*left)+',90,'+left+')';ctx.lineWidth=b.size;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-b.vx*.035,b.y-b.vy*.035);ctx.stroke()}
   }
  }
  function film(t,dt){
   ctx.fillStyle='#020406';ctx.fillRect(0,0,w,h);
   if(t<slam){
    for(const s of cuts)if(t>=s.at&&t<s.end)shot(s,t);
    if(t>=.35&&!calm){
     ctx.strokeStyle='rgba(190,212,230,.17)';ctx.lineWidth=Math.max(1,w/1300);ctx.beginPath();
     for(const d of drops){const y=((d[1]+t*d[2]*1.7)%1.1)*h,x=((d[0]-t*.05)%1+1)%1*w;ctx.moveTo(x,y);ctx.lineTo(x-h*.008*d[2],y+h*.05*d[2])}
     ctx.stroke();
    }
   }else{
    if(!shown){shown=1;if(!calm){burst();navigator.vibrate?.(55)}}
    reveal(t);particles(dt);
   }
   const edge=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.35,w/2,h/2,Math.max(w,h)*.68);
   edge.addColorStop(0,'#0000');edge.addColorStop(1,'#000000b8');ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
   if(!calm){
    ctx.save();ctx.translate(-Math.random()*160,-Math.random()*160);ctx.globalAlpha=.55;
    ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(0,0,w+160,h+160);ctx.restore();
   }
   // Cinema bars close in for the film and open for the mark.
   const bars=(w>h?h*.105:h*.05)*(1-smooth((t-slam)/.5));
   ctx.fillStyle='#000';ctx.fillRect(0,0,w,bars);ctx.fillRect(0,h-bars,w,bars+1);
   const out=smooth((t-finish+.45)/.45);
   if(out>0){ctx.fillStyle='rgba(5,9,12,'+out+')';ctx.fillRect(0,0,w,h)}
  }
  function tick(now){
   if(over)return;
   frame=requestAnimationFrame(tick);
   const dt=last?Math.min(.06,(now-last)/1000):0;last=now;
   size();
   // Wait for the next picture, but never for long.
   const next=clock<slam-.25?cuts.find(s=>s.end>clock+.05)?.art:'logo';
   const late=next&&!pictures[next].complete||clock>=finish-.5&&document.readyState==='loading';
   if(late&&waited<4)waited+=dt;else clock+=dt;
   audio.sync(clock);
   film(clock,dt);
   const page=document.readyState==='complete'?1:document.readyState==='interactive'?.7:.25;
   const progress=clamp(.6*loaded/total+.4*page);
   bar.style.transform='scaleX('+Math.max(progress,0)+')';
   const text=progress<1?'Carregando '+Math.round(progress*100)+'%':'Pronto';
   if(state.textContent!==text)state.textContent=text;
   const muted=!audio.silent&&!audio.ready();
   if(sound.hidden===muted)sound.hidden=!muted;
   if(clock>=finish)stop();
  }
  function stop(){
   if(over)return;
   over=true;cancelAnimationFrame(frame);audio.stop();finished();
  }
  sound.onclick=event=>{event.stopPropagation();audio.unlock()};
  size();frame=requestAnimationFrame(tick);
  return {done,stop,get time(){return clock},seek(t){clock=t;shown=t>slam?1:0;film(t,.016)},get calm(){return calm}};
 }
 return {play};
})();
