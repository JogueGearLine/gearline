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
 const dash=node('div','ftDash');
 dash.setAttribute('aria-hidden','true');
 dash.innerHTML='<div class="ftScreen"><div class="ftRamp"><i></i></div><div class="ftTicks"></div>'+
  '<p class="ftRpm"><b id="ftRpm">0</b><small>RPM<span id="ftCut"></span></small></p>'+
  '<div class="ftBall"><i></i></div><p class="ftGear"><small>Marcha</small><b id="ftGear">N</b></p>'+
  '<p class="ftSpeed"><small>km/h</small><b id="ftSpeed">0</b></p>'+
  '<p class="ftMap"><small>Turbo</small><b id="ftBoost">—</b></p>'+
  '<div class="ftTps"><small>Acelerador</small><i></i></div>'+
  '<div class="ftBar ftBarTurbo"><small>Press.</small><i></i></div><div class="ftBar ftBarNitro"><small>Nitro</small><i></i></div></div><b class="ftLogo">FuelTech</b>';
 document.querySelector('#driving .telemetry').append(dash);
 const part=name=>dash.querySelector(name);
 const ramp=part('.ftRamp i'),ball=part('.ftBall i'),tps=part('.ftTps i'),turboBar=part('.ftBarTurbo i'),nitroBar=part('.ftBarNitro i');
 let scale=8000,bar=0,shift=.9,last=null,seen={};
 // A style is only written when it moves a visible step.
 function style(key,target,name,value){
  if(seen[key]===value)return;
  seen[key]=value;target.style.setProperty(name,value);
 }
 const step=(value,parts)=>Math.round(Math.max(0,Math.min(1,value))*parts)/parts;
 function fit(){
  const model=selectedVehicle(),setup=activeSetup(),ecu=physics.ecuOf(setup.upgrades);
  const limit=physics.revLimitOf(setup.upgrades,model);
  scale=Math.ceil(limit*1.04/1000)*1000;
  shift=shiftOf(setup)/100;
  bar=tuning.turboBar[turboLevelOf(setup.upgrades,model)]*ecu.boost;
  seen={};last=null;
  part('.ftTicks').replaceChildren(...Array.from({length:scale/1000},(_,i)=>node('span',(i+1)*1000>=limit*.94?'red':'',i+1)));
  $('ftCut').textContent=thousands(limit);
  dash.classList.toggle('noTurbo',!bar);dash.classList.toggle('noNitro',!setup.upgrades.nitro);
 }
 function render(accelerating){
  hudText('ftRpm',String(Math.round(car.rpm/10)*10));
  hudText('ftSpeed',String(Math.round(car.speed)));
  hudText('ftGear',String(launchFx?.burn?'B':car.gear||'N'));
  hudText('ftBoost',bar?comma(car.boost*bar,1)+' kg':'—');
  style('rpm',ramp,'--on',step(car.rpm/scale,120));
  style('tps',tps,'--on',accelerating?1:0);
  style('turbo',turboBar,'--on',bar?step(car.boost,40):0);
  style('nitro',nitroBar,'--on',step(car.nitro/100,50));
  // The ball leans with the real acceleration, 1 g at the outer ring.
  const now=performance.now();
  if(!last)last={now,speed:car.speed,lane:lateral,y:0,x:0};
  else if(now-last.now>=66){
   const dt=(now-last.now)/1000;
   const y=Math.max(-1,Math.min(1,(car.speed-last.speed)/dt/35.3)),x=mode==='free'?Math.max(-1,Math.min(1,lateral/105)):0;
   last={now,speed:car.speed,y:last.y*.6+y*.4,x:last.x*.6+x*.4};
   style('ball',ball,'transform','translate('+Math.round(last.x*80)+'%,'+Math.round(last.y*160)+'%)');
  }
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
  ['launch','Giro de largada',250,0,'Giro que o motor segura no semáforo. Alto demais faz patinar.'],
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
