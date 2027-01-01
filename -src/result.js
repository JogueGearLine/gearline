/* Result screen: the player's car, which notes deserve the front, and the
   details panel. The numbers are written by finishRace, finishOnlineRace and
   settleProtectedRace; this file only arranges them. */
(()=>{
 const screen=$('result'),canvas=$('resultCar'),more=$('resultMore'),wear=$('raceWear');
 const open=()=>!screen.classList.contains('hidden');
 const phrase={win:'na frente',loss:'atrás do rival',tie:'de diferença'};

 // A prize of zero is not news.
 function prize(){
  for(const id of ['resultcash','resultxp']){
   const text=$(id).textContent.trim();
   const empty=text==='—'||/^\+\D*0$/.test(text)||id==='resultxp'&&text==='Pendente';
   $(id).closest('.resPrize>div').toggleAttribute('data-empty',empty);
  }
 }
 // Ordinary wear goes to the details. Warnings stay in front.
 function notes(){
  const quiet=/^Desgaste/.test(wear.textContent)&&!wear.classList.contains('repairSoon');
  const home=quiet?more:$('resultNotes');
  if(wear.parentElement!==home)home.append(wear);
 }
 function paint(){
  if(!open()||!data||!canvas.clientWidth)return;
  const lent=screen.dataset.tutorial==='true'?{model:vehicles.gol,color:0,upgrades:{}}:null;
  const model=lent?lent.model:selectedVehicle();
  ensureVehicleAssets(model);
  const width=900,height=430,ground=382;
  resizeDrawingBuffer(canvas,width,height,canvas.clientWidth/width);
  const ctx=drawingContext(canvas,width,height);
  ctx.clearRect(0,0,width,height);
  if(!ready(model.body)||!ready(model.wheels[0].image))return;
  const size=Math.min(820,(ground-14)*model.width/(model.axleY+model.diameter/2));
  drawGarageShadow(ctx,model,width/2,ground,size);
  vehicle(ctx,width/2,ground,size,0,0,false,lent,0,0,null,true);
 }
 function entered(){
  if(!open())return;
  screen.dataset.scene=raceTracks[trackId]?.street?'street':'track';
  $('resultGapText').textContent=phrase[screen.dataset.outcome]??'de diferença';
  prize();notes();paint();
 }
 const watch=(node,run,options)=>new MutationObserver(run).observe(node,options);
 for(const id of ['resultcash','resultxp'])watch($(id),prize,{childList:true,characterData:true,subtree:true});
 watch(wear,notes,{childList:true,attributes:true,attributeFilter:['class']});
 watch(screen,entered,{attributes:true,attributeFilter:['class','data-outcome']});
 new ResizeObserver(paint).observe(canvas);
 // Pictures that were still loading when the screen opened.
 for(const model of Object.values(vehicles))for(const image of [model.body,model.mask,...model.wheels.map(wheel=>wheel.image)])
  image?.addEventListener('load',paint,{once:true});
 $('resultDetails').onclick=()=>more.showModal();
 more.onclick=event=>{if(event.target===more)more.close()};
})();
