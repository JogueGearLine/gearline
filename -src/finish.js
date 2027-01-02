/* Finish board. Opens when the pilot crosses the line and the other car is
   still on the track, then shows both times and the gap. Reads the race and
   never writes to it. */
const GearLineFinish=(()=>{
 const board=$('finishBoard'),title=$('finishTitle'),lane=$('finishOther'),left=$('finishOtherTime');
 let run=null,state='',metres='';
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
  run=car;state=metres='';
  board.classList.remove('hidden');
  $('finishOwnCarName').textContent=selectedVehicle().shortName;
  $('finishOwnTime').textContent=raceSeconds(car.finishTime);
  $('finishOtherName').textContent=rival.name||'Rival';
  $('finishOtherCarName').textContent=rival.model.shortName;
  picture($('finishOwnCar'),selectedVehicle(),null);
  picture($('finishOtherCar'),rival.model,rival);
 }
 function show(next,heading,gap){
  if(state===next)return;
  state=next;
  board.dataset.state=next;
  title.textContent=heading;
  $('finishGap').textContent=gap;
 }
 // Called once per frame. Writes to the page only when something changed.
 function update(){
  if(!rival||car.finishTime===null)return hide();
  if(run!==car)open();
  if(rival.finishTime===null){
   show(penalty?'penalty':'waiting',penalty?'Queimou a largada':'Aguardando oponente','');
   const rest=Math.max(0,Math.ceil((raceDistance-rival.dist)/5)*5),text='faltam '+rest+' m';
   if(text!==metres){
    metres=text;left.classList.add('running');left.textContent=text;
    lane.style.setProperty('--done',Math.min(1,rival.dist/raceDistance));
   }
   return;
  }
  if(metres!=='done'){
   metres='done';left.classList.remove('running');left.textContent=raceSeconds(rival.finishTime);
   lane.style.setProperty('--done',1);
  }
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
