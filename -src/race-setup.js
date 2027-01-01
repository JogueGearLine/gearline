/* Race screen: map, distance, weather and rival on one page, over the real
   track with the pilot's own car. Nothing here touches the race itself. */
const GearLineRaceSetup=(()=>{
 const el=id=>document.getElementById(id),key='gearline.race-setup';
 const root=el('raceChoice'),canvas=el('raceStage');
 const groups={map:'raceMapChoice',distance:'raceTrack',weather:'raceWeather',rival:'raceRival'};
 const input=(name,value)=>root.querySelector('[name="'+name+'"][value="'+value+'"]');
 const picked=name=>root.querySelector('[name="'+name+'"]:checked').value;
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'{}');
  for(const [field,name] of Object.entries(groups)){
   const option=typeof saved[field]==='string'&&/^\w+$/.test(saved[field])&&input(name,saved[field]);
   if(option)option.checked=true;
  }
 }catch{}
 const course={length:0,damage:[]};
 const scene={kind:null,width:1000,top:270,origin:0,time:0,wet:0,rain:0,lamp:0,cars:[]};
 const shown={rain:0,wet:0};
 let frame=0,last=0,drawn=0;

 function remember(){
  try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(Object.entries(groups).map(([field,name])=>[field,picked(name)]))))}catch{}
 }
 function describe(){
  const street=picked(groups.map)==='street',long=picked(groups.distance)==='dusk',distance=long?600:402,rival=picked(groups.rival);
  el('raceStageName').textContent=street?'Rua':'Dragway';
  el('raceStageTime').textContent=street?'Bairro à noite':long?'Autódromo ao entardecer':'Autódromo à noite';
  const best=data?.carBests?.[data.vehicleId]?.[distance];
  el('raceStageBest').textContent=(data?.vehicleId?selectedVehicle().shortName||selectedVehicle().chip:'')+' · '+(best?distance+' m em '+raceSeconds(best):distance+' m ainda sem tempo');
  el('raceWeatherNow').textContent='agora: '+GearLineWeather.kinds[GearLineWeather.city()].label.toLowerCase();
  el('raceGo').querySelector('span').textContent=rival==='piloto'?'Escolher piloto':'Correr';
  el('raceRivalHint').textContent={
   bot:'Um rival do nível do seu carro.',relogio:'Só você e o cronômetro.',piloto:'Mande ou aceite um convite. O clima será o da cidade.'
  }[rival];
  if(street)GearLineStreetTrack.load();else GearLineOfficialTrack.load(long);
  drawn=0;
 }
 function paint(dt){
  const ratio=Math.min(2,devicePixelRatio||1)*Math.max(canvas.clientWidth/1000,canvas.clientHeight/600);
  const scale=Math.max(.6,Math.min(ratio,1.6));
  if(canvas.width!==Math.round(1000*scale)){canvas.width=Math.round(1000*scale);canvas.height=Math.round(600*scale)}
  const ctx=canvas.getContext('2d'),w=1000,top=270;
  ctx.setTransform(scale,0,0,canvas.height/600,0,0);ctx.imageSmoothingQuality='high';
  const street=picked(groups.map)==='street',dusk=!street&&picked(groups.distance)==='dusk',distance=picked(groups.distance)==='dusk'?600:402;
  const scroll=street?560:300,finishX=560,ground=562,width=370,x=255;
  const goal=GearLineWeather.kinds[GearLineWeather.resolve(picked(groups.weather))];
  const ease=Math.min(1,dt*4);
  for(const k of ['rain','wet']){shown[k]+=(goal[k]-shown[k])*ease;if(Math.abs(shown[k]-goal[k])<.01)shown[k]=goal[k]}
  // The rain code reads the shared state. No race is running on this screen.
  Object.assign(GearLineWeather.state,shown);GearLineWeather.state.time+=dt;
  ctx.fillStyle='#101e2b';ctx.fillRect(0,0,w,600);
  if(street)GearLineStreetTrack.drawBackdrop(ctx,w,scroll);else GearLineOfficialTrack.drawBackdrop(ctx,w,scroll,dusk);
  ctx.fillStyle='#292d30';ctx.fillRect(0,top,w,330);
  if(street){
   GearLineStreetTrack.drawSurface(ctx,w,finishX);
   GearLineStreetTrack.drawRoadDetails(ctx,w,scroll,finishX,course);
  }else{
   if(ready(dragAsphalt))drawDragAsphalt(ctx,w,top,330,finishX);
   GearLineOfficialTrack.drawLighting(ctx,w,top,600,scroll,dusk);
   GearLineOfficialTrack.drawTrackSigns(ctx,w,finishX,distance,racePixelsPerMeter);
  }
  GearLineWeather.drawSky(ctx,w,top,dusk);
  const model=data?.vehicleId?selectedVehicle():null;
  const lamp=271-(street?GearLineStreetTrack.bairroOffset(scroll):0);
  scene.cars.length=0;
  if(model){
   ensureVehicleAssets(model);
   let loaded=0;
   for(const layer of Object.values(refreshedCarSprites[model.id]||{}))if(layer.naturalWidth)loaded++;
   const height=suspensionHeight();
   const entry=model.body.naturalWidth?GearLineShadows.still(model,(data[model.colorKey]??0)+'h'+height.front+'_'+height.rear,loaded,(c,cx,y,size)=>vehicle(c,cx,y,size,0,0,false,null,0,0,null,true)):null;
   scene.cars.push({x,y:ground,width,entry,braking:false});
  }
  scene.kind=street?'street':null;scene.time=GearLineWeather.state.time;scene.wet=shown.wet;scene.rain=shown.rain;scene.lamp=lamp;
  if(shown.wet>.01){GearLineWetRoad.capture(ctx,w,600,top);GearLineWetRoad.draw(ctx,scene)}
  if(model){
   const sun=street?GearLineShadows.lampLight(x,lamp):GearLineShadows.fixedLight(dusk);
   GearLineShadows.car(ctx,model,x,ground,width,null,sun,scene.cars[0].entry,false);
   vehicle(ctx,x,ground,width,0,0,false,null,0,0,null,true);
  }
  GearLineWeather.drawRain(ctx,w,600,0,reducedMotion.matches);
 }
 function loop(now){
  frame=requestAnimationFrame(loop);
  // 30 pictures per second with rain, a few while nothing moves.
  const settled=shown.rain===0&&shown.wet===GearLineWeather.kinds[GearLineWeather.resolve(picked(groups.weather))].wet;
  if(now-drawn<(settled&&drawn?400:30))return;
  const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;drawn=now;
  paint(dt);
 }
 function open(){
  close();describe();
  Object.assign(shown,(({rain,wet})=>({rain,wet}))(GearLineWeather.kinds[GearLineWeather.resolve(picked(groups.weather))]));
  last=performance.now();drawn=0;frame=requestAnimationFrame(loop);
 }
 function close(){cancelAnimationFrame(frame);frame=0}
 root.addEventListener('change',()=>{remember();describe()});
 el('raceGo').onclick=()=>{
  const rival=picked(groups.rival);
  if(rival==='piloto')show('raceLobby');else enterRace('race',rival==='relogio'?'clock':'bot',selectedRaceTrack(),null,GearLineWeather.kinds[GearLineWeather.resolve(picked(groups.weather))].label.toLowerCase());
 };
 return {open,close,get weather(){return picked(groups.weather)}};
})();
