/* FuelTech part: the racing dash and the tuning screen in the workshop. The
   settings are saved with the car (setup.ecu) and the physics reads them. */
const GearLineFuelTech=(()=>{
 const physics=GearLineRacePhysics,{ecuRange,tuning}=physics;
 const node=(tag,cls,text)=>{const made=document.createElement(tag);made.className=cls;if(text!=null)made.textContent=text;return made};
 const comma=(value,digits)=>value.toFixed(digits).replace('.',',');
 const thousands=value=>Math.round(value).toLocaleString('pt-BR');
 const shiftRange=[80,99],shiftDefault=90;
 const shiftOf=setup=>Number.isFinite(setup.ecu?.shift)?Math.max(shiftRange[0],Math.min(shiftRange[1],setup.ecu.shift)):shiftDefault;

 // ---- Dash -------------------------------------------------------------
 // One canvas. As page elements, phones repainted every shadow and gradient of
 // the dash on each frame and the race slowed down. Here the case, the labels
 // and the full ramp are drawn once, and a frame only copies them.
 const width=360,height=198,ramp={x:18,y:17,w:324,h:36},column=[[268,'#16e04a'],[306,'#ff8a18']],top=84,tall=78;
 const face=document.createElement('canvas'),ink=face.getContext('2d');
 face.className='ftDash';face.setAttribute('aria-hidden','true');
 document.querySelector('#driving .telemetry').append(face);
 const still=document.createElement('canvas'),glow=document.createElement('canvas');
 const calm=window.matchMedia('(prefers-reduced-motion:reduce)');
 let scale=8000,limit=8000,bar=0,shift=.9,nitro=false,last=null,stale=true,shown='',drawn=0,figures='',body='';
 addEventListener('resize',()=>{stale=true});
 function wedge(ctx){
  const {x,y,w,h}=ramp;
  ctx.beginPath();ctx.moveTo(x,y+h*.72);ctx.lineTo(x+w*.3,y+h*.6);ctx.lineTo(x+w*.58,y+h*.36);ctx.lineTo(x+w*.8,y+h*.09);
  ctx.lineTo(x+w*.9,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+h*.8);ctx.lineTo(x,y+h);ctx.closePath();
 }
 const plate=(ctx,x,y,w,h,r,fill)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill()};
 function text(ctx,value,x,y,font,color='#fff',align='left'){
  ctx.font=font;ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y);
 }
 const large=size=>'800 '+size+'px '+figures,small=size=>'700 '+size+'px '+body;
 // Returns false while the race is still hidden and has no size.
 function prepare(){
  const shownWidth=face.clientWidth;
  if(!shownWidth)return false;
  const css=getComputedStyle(face),k=shownWidth/width*Math.min(devicePixelRatio||1,2.5);
  figures=css.getPropertyValue('--race-hud-figures')||'Arial';body=css.getPropertyValue('--race-hud-body')||'Arial';
  for(const sheet of [face,still,glow]){
   sheet.width=Math.round(width*k);sheet.height=Math.round(height*k);
   sheet.getContext('2d').setTransform(sheet.width/width,0,0,sheet.height/height,0,0);
  }
  const ctx=still.getContext('2d'),shell=ctx.createLinearGradient(0,0,width*.5,height);
  shell.addColorStop(0,'#43484c');shell.addColorStop(.3,'#17191b');shell.addColorStop(.8,'#0c0d0e');shell.addColorStop(1,'#1f2224');
  plate(ctx,0,0,width,height,26,shell);
  ctx.strokeStyle='#5a6064';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(1,1,width-2,height-2,25);ctx.stroke();
  plate(ctx,10,10,340,160,7,'#050607');
  wedge(ctx);ctx.fillStyle='#26292c';ctx.fill();
  const count=scale/1000;
  for(let i=1;i<=count;i++)text(ctx,i,ramp.x+ramp.w*i/count-1,66,small(12),i*1000>=limit*.94?'#ff5b46':'#f2f5f6','right');
  const gold='#ffb21f';
  text(ctx,'Marcha',130,79,small(13),gold,'center');text(ctx,'km/h',256,79,small(13),gold,'right');
  text(ctx,'Turbo',18,147,small(13),gold);
  ['Press.','Nitro'].forEach((name,i)=>{text(ctx,name,column[i][0]+18,79,small(12),i?nitro?gold:'#80590f':bar?gold:'#80590f','center');plate(ctx,column[i][0],top,36,tall,2,'#25292c')});
  plate(ctx,96,142,160,20,2,'#25292c');
  ctx.strokeStyle='#cfd6da';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(50,104,27,0,7);ctx.moveTo(23,104);ctx.lineTo(77,104);ctx.moveTo(50,77);ctx.lineTo(50,131);ctx.stroke();
  text(ctx,'FuelTech',width/2,188,'italic 800 18px '+figures,'#dfe5e8','center');
  const lit=glow.getContext('2d'),heat=lit.createLinearGradient(ramp.x,0,ramp.x+ramp.w,0);
  for(const [at,color] of [[0,'#ffe23a'],[.45,'#ffc21a'],[.72,'#ff7a18'],[.88,'#ff2414'],[1,'#ff2414']])heat.addColorStop(at,color);
  wedge(lit);lit.fillStyle=heat;lit.fill();
  stale=false;shown='';
  return true;
 }
 function fit(){
  const model=selectedVehicle(),setup=activeSetup(),ecu=physics.ecuOf(setup.upgrades);
  limit=physics.revLimitOf(setup.upgrades,model);
  scale=Math.ceil(limit*1.04/1000)*1000;
  shift=shiftOf(setup)/100;nitro=!!setup.upgrades.nitro;
  bar=tuning.turboBar[turboLevelOf(setup.upgrades,model)]*ecu.boost;
  last=null;stale=true;
 }
 const part=(value,parts)=>Math.round(Math.max(0,Math.min(1,value))*parts);
 function render(accelerating){
  // Thirty times a second is as fast as anyone reads a number.
  const now=performance.now();
  if(now-drawn<30||stale&&!prepare())return;
  drawn=now;
  // The ball leans with the real acceleration, 1 g at the ring.
  if(!last||now<last.now)last={now,speed:car.speed,x:0,y:0};
  else if(now-last.now>=66){
   const dt=(now-last.now)/1000,lean=value=>Math.max(-1,Math.min(1,value));
   last={now,speed:car.speed,y:last.y*.6+lean((car.speed-last.speed)/dt/35.3)*.4,x:last.x*.6+(mode==='free'?lean(lateral/105):0)*.4};
  }
  const call=car.limiterActive||mode==='race'&&countdown<=0&&car.gear>0&&car.gear<5&&car.rpm>=limit*shift;
  const flash=call&&(calm.matches||Math.floor(now/90)%2===0);
  const rpm=Math.round(car.rpm/10)*10,speed=Math.round(car.speed),gear=String(launchFx?.burn?'B':car.gear||'N');
  const boost=bar?comma(car.boost*bar,1)+' kg':'—',rev=part(car.rpm/scale,150);
  const fills=[bar?part(car.boost,39):0,nitro?part(car.nitro/100,39):0],x=Math.round(last.x*20),y=Math.round(last.y*20);
  const next=[flash,rpm,speed,gear,boost,rev,fills,x,y,accelerating].join();
  if(next===shown)return;
  shown=next;
  ink.clearRect(0,0,width,height);
  ink.drawImage(still,0,0,width,height);
  if(flash){ink.strokeStyle='#ff3b28';ink.lineWidth=5;ink.beginPath();ink.roundRect(10,10,340,160,7);ink.stroke()}
  const edge=Math.round((ramp.x+ramp.w*rev/150)/width*glow.width);
  ink.drawImage(glow,0,0,edge,glow.height,0,0,edge/glow.width*width,height);
  ink.font=large(38);ink.lineWidth=5;ink.strokeStyle='#050607';ink.lineJoin='round';ink.textAlign='left';
  ink.strokeText(rpm,17,45);
  text(ink,rpm,17,45,large(38));
  const beside=23+ink.measureText(rpm).width;
  ink.strokeStyle='#050607';ink.lineWidth=4;ink.font=small(12);ink.strokeText('RPM',beside,27);text(ink,'RPM',beside,27,small(12));
  plate(ink,46+x,100+y,8,8,4,'#fff');
  text(ink,gear,130,135,large(66),flash?'#ff5b46':'#fff','center');
  text(ink,speed,256,129,large(54),'#fff','right');
  text(ink,boost,18,165,large(20));
  if(accelerating)plate(ink,96,142,160,20,2,'#16e04a');
  column.forEach(([left,color],i)=>{const h=fills[i]*2;if(h){ink.fillStyle=color;ink.fillRect(left,top+tall-h,36,h)}});
 }
 const shiftPoint=()=>shift;

 // ---- Tuning screen ----------------------------------------------------
 const panel=node('dialog','bayDialog ftPanel');
 panel.id='ftPanel';panel.setAttribute('aria-labelledby','ftTitle');
 panel.innerHTML='<header><button type="button" class="ftBack" aria-label="Voltar à oficina">←</button><h2 id="ftTitle">FuelTech</h2><span id="ftCar"></span></header>'+
  '<div class="ftBody"><section class="ftDevice"><div class="ftGlass"><div class="ftNumbers"><p><small>Potência</small><b id="ftHp"></b></p><p><small>402 m</small><b id="ftTime"></b><em id="ftGain"></em></p></div>'+
  '<svg viewBox="0 0 400 170" role="img" aria-label="Curva de potência por giro"><g class="grid"></g><path class="was"/><path class="now"/><g class="marks"></g></svg>'+
  '<p class="ftLegend"><span class="a">Seu ajuste</span><span class="b">De fábrica</span></p></div><b class="ftLogo">FuelTech</b></section>'+
  '<section class="ftControls"><div class="ftMaps" role="group" aria-label="Mapas prontos"></div><div class="ftRows"></div></section></div>';
 document.body.append(panel);
 const maps=[['Original',{}],['Rua',{boost:85,cut:97,launch:3000,shift:88}],['Pista',{boost:110,cut:103,launch:3750,shift:93}],['Arrancada',{boost:120,cut:106,launch:4500,shift:95}]];
 // Key, title, step, default, how it reads, and what it does.
 const fields=[
  ['boost','Pressão do turbo',5,100,'Mais pressão dá força no alto e demora mais para encher.'],
  ['cut','Corte de giro',1,100,'Até onde o motor sobe antes de cortar.'],
  ['launch','Giro de largada',250,0,'Giro que o motor segura no semáforo. Deixe dentro da faixa verde da embreagem.'],
  ['shift','Aviso de troca',1,shiftDefault,'Quando o painel pisca para trocar de marcha. Não muda o tempo.']
 ];
 const ranges={...ecuRange,shift:shiftRange};
 let rows=null,changed=false,timer=0;
 const settings=()=>activeSetup().ecu??{};
 const valueOf=(key,fallback)=>Number.isFinite(settings()[key])?settings()[key]:fallback;
 function label(key,value){
  const model=selectedVehicle(),{upgrades}=activeSetup();
  if(key==='boost')return comma(tuning.turboBar[turboLevelOf(upgrades,model)]*value/100,2)+' kg';
  if(key==='cut')return thousands(physics.revLimitOf({...upgrades,ecu:null},model)*value/100)+' rpm';
  if(key==='launch')return value?thousands(value)+' rpm':'Automático';
  return thousands(physics.revLimitOf(upgrades,model)*value/100)+' rpm';
 }
 function build(){
  panel.querySelector('.ftMaps').replaceChildren(...maps.map(([name,values])=>{
   const button=node('button','',name);button.type='button';
   button.onclick=()=>write({...values});
   return button;
  }));
  rows=new Map(fields.map(([key,title,stepBy,fallback,hint])=>{
   const row=node('div','ftRow'),[min,max]=ranges[key],input=node('input',''),out=node('output',''),low=key==='launch'?min-stepBy:min;
   Object.assign(input,{type:'range',min:low,max,step:stepBy,id:'ft-'+key});
   const name=node('label','',title);name.htmlFor=input.id;
   const set=value=>write({...settings(),[key]:key==='launch'&&value<min?0:Math.max(min,Math.min(max,value))});
   const nudge=(text,delta,about)=>{const button=node('button','',text);button.type='button';button.setAttribute('aria-label',about+' '+title.toLowerCase());
    button.onclick=()=>set(Number(input.value)+delta);return button};
   input.oninput=()=>set(Number(input.value));
   row.append(name,out,nudge('−',-stepBy,'Diminuir'),input,nudge('+',stepBy,'Aumentar'),node('small','',hint));
   panel.querySelector('.ftRows').append(row);
   return [key,{row,input,out,fallback,low}];
  }));
 }
 function write(next){
  const setup=activeSetup();
  setup.ecu=next;setup.upgrades.ecu=next;changed=true;
  show();
 }
 // Engine power over the revs, on the same curve the race uses.
 function curve(upgrades){
  const model=selectedVehicle(),limit=physics.revLimitOf(upgrades,model),ecu=physics.ecuOf(upgrades),turbo=turboLevelOf(upgrades,model),points=[];
  for(let rpm=1000;rpm<=limit;rpm+=100){
   const spool=turbo?Math.max(0,Math.min(1,(rpm-tuning.turboSpool[turbo]-(ecu.boost-1)*2500)/1900)):0;
   points.push([rpm,rpm*physics.engineTorque(rpm,upgrades,model)*(1+tuning.turboBoost[turbo]*ecu.boost*spool)]);
  }
  return {points,limit};
 }
 function draw(){
  const {upgrades}=activeSetup(),now=curve(upgrades),was=curve({...upgrades,ecu:null});
  const top=Math.max(...now.points.map(p=>p[1]),...was.points.map(p=>p[1]))*1.06,end=Math.ceil(Math.max(now.limit,was.limit)/1000)*1000;
  const x=rpm=>(10+(rpm-1000)/(end-1000)*380).toFixed(1),y=value=>(148-value/top*140).toFixed(1);
  const line=({points})=>points.map(([rpm,value],i)=>(i?'L':'M')+x(rpm)+' '+y(value)).join('');
  const svg=panel.querySelector('svg');
  svg.querySelector('.was').setAttribute('d',line(was));svg.querySelector('.now').setAttribute('d',line(now));
  let grid='';for(let rpm=1000;rpm<=end;rpm+=1000)grid+='<path d="M'+x(rpm)+' 8V148"/><text x="'+x(rpm)+'" y="164">'+rpm/1000+'</text>';
  svg.querySelector('.grid').innerHTML=grid;
  const launch=physics.ecuOf(upgrades).launch;
  svg.querySelector('.marks').innerHTML='<path class="cut" d="M'+x(now.limit)+' 8V148"/>'+(launch?'<path class="launch" d="M'+x(Math.min(launch,now.limit))+' 8V148"/>':'');
 }
 function show(){
  const model=selectedVehicle(),{upgrades}=activeSetup(),turbo=turboLevelOf(upgrades,model)>0;
  $('ftCar').textContent=model.shortName;
  for(const [key,{row,input,out,fallback,low}] of rows){
   const value=valueOf(key,fallback),off=key==='boost'&&!turbo;
   input.value=key==='launch'&&!value?low:value;
   input.style.setProperty('--at',(input.value-low)/(input.max-low));
   for(const control of row.querySelectorAll('input,button'))control.disabled=off;
   out.textContent=off?'Sem turbo':label(key,value);
   input.setAttribute('aria-valuetext',out.textContent);
  }
  const same=values=>fields.every(([key,,,fallback])=>valueOf(key,fallback)===(values[key]??fallback));
  panel.querySelectorAll('.ftMaps button').forEach((button,i)=>button.setAttribute('aria-pressed',String(same(maps[i][1]))));
  $('ftHp').textContent=power()+' cv';
  draw();
  // The pass over 402 m is simulated, so it waits for the finger to rest.
  clearTimeout(timer);timer=setTimeout(()=>{
   if(!panel.open)return;
   const time=simulateReferencePass(model,upgrades).finishTime,stock=simulateReferencePass(model,{...upgrades,ecu:null}).finishTime;
   const gap=Math.round(time*100)-Math.round(stock*100);
   $('ftTime').textContent=raceSeconds(time);
   $('ftGain').textContent=gap?raceSeconds(Math.abs(gap)/100)+(gap<0?' mais rápido':' mais lento'):'Igual ao de fábrica';
   $('ftGain').dataset.way=gap<0?'up':gap>0?'down':'';
  },60);
 }
 function open(){
  if(activeSetup().upgrades.fueltech!==true)return;
  if(!rows)build();
  changed=false;panel.showModal();show();
 }
 panel.querySelector('.ftBack').onclick=()=>panel.close();
 panel.addEventListener('close',()=>{
  clearTimeout(timer);
  if(!changed||!data)return;
  changed=false;
  save();renderProfile();renderGarage();
 });
 return {fit,render,shiftPoint,open};
})();
