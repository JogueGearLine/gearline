/* Finish board. Opens when the pilot crosses the line. While the other car is
   still on the track, its clock runs and it drives along the strip to the line;
   then both times and the gap take over. Reads the race and
   never writes to it. */
const GearLineFinish=(()=>{
 const board=$('finishBoard'),title=$('finishTitle'),strip=$('finishStrip'),clock=$('waitClock'),left=$('waitLeft');
 let run=null,state='',shown={};
 function picture(canvas,model,pilot){
  const width=420,height=170,ground=152;
  ensureVehicleAssets(model);
  resizeDrawingBuffer(canvas,width,height,Math.max(.5,canvas.clientWidth/width));
  const ctx=drawingContext(canvas,width,height);
  ctx.clearRect(0,0,width,height);
  if(!ready(model.body)||!ready(model.wheels[0].image))return;
  const size=Math.min(390,(ground-8)*model.width/(model.axleY+model.diameter/2));
  drawGarageShadow(ctx,model,width/2,ground,size);
  vehicle(ctx,width/2,ground,size,0,0,false,pilot,0,0,null,true);
 }
 function open(){
  run=car;state='';shown={};
  board.classList.remove('hidden');
  $('finishOwnCarName').textContent=selectedVehicle().shortName;
  $('finishOwnTime').textContent=$('waitOwn').textContent=raceSeconds(car.finishTime);
  $('waitName').textContent=rival.name||'Rival';
  $('finishOtherName').textContent=rival.name||'Rival';
  $('finishOtherCarName').textContent=rival.model.shortName;
  picture($('finishOwnCar'),selectedVehicle(),null);
  picture($('finishOtherCar'),rival.model,rival);
  picture($('stripOwn'),selectedVehicle(),null);
  picture($('stripRival'),rival.model,rival);
 }
 function show(next,heading,gap){
  if(state===next)return;
  state=next;
  board.dataset.state=next;
  title.textContent=heading;
  $('finishGap').textContent=gap;
 }
 function put(key,node,value){
  if(shown[key]===value)return;
  shown[key]=value;
  liveText(node,value);
 }
 // Called once per frame. Writes to the page only when something changed.
 function update(){
  if(!rival||car.finishTime===null)return hide();
  if(run!==car)open();
  if(rival.finishTime===null){
   show(penalty?'penalty':'waiting',penalty?'Queimou a largada':'Você cruzou primeiro','');
   const rest=Math.max(0,Math.ceil((raceDistance-rival.dist)/5)*5),time=rival.elapsed;
   put('left',left,rest?'faltam '+rest+' m':'na linha');
   // Tenths are enough to feel it running. The exact time comes with the result.
   put('clock',clock,Number.isFinite(time)&&time>0?time.toFixed(1).replace('.',',')+' s':'—');
   const done=Math.round(Math.min(1,Math.max(0,rival.dist/raceDistance))*500)/500;
   if(shown.done!==done){shown.done=done;strip.style.setProperty('--done',done)}
   return;
  }
  put('time',$('finishOtherTime'),raceSeconds(rival.finishTime));
  const gap=car.finishTime-rival.finishTime,apart=raceSeconds(Math.abs(gap));
  if(penalty)show('burned','Queimou a largada','A vitória não vale com largada queimada');
  else if(rival.falseStart)show('win','Você venceu','O rival queimou a largada');
  else if(Math.abs(gap)<.005)show('tie','Empate','Mesmo tempo na linha');
  else show(gap<0?'win':'loss',gap<0?'Você venceu':'Você perdeu',apart+(gap<0?' na frente':' atrás do rival'));
 }
 function hide(){
  if(!run)return;
  run=null;board.classList.add('hidden');
 }
 return {update,hide};
})();
