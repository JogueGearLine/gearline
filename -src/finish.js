/* Waiting screen. Opens only for the pilot who crosses the line first: own time
   and the rival's clock running, until the result. Reads the race and never
   writes to it. */
const GearLineFinish=(()=>{
 const board=$('finishBoard'),clock=$('waitClock');
 let run=null,first=false,shown='';
 function update(){
  if(!rival||car.finishTime===null)return hide();
  if(run!==car){
   run=car;shown='';
   first=rival.finishTime===null;
   if(first){
    $('waitOwn').textContent=raceSeconds(car.finishTime);
    $('waitName').textContent=rival.name||'Rival';
    $('finishNote').textContent=penalty?'Você queimou a largada':'';
    board.dataset.state='waiting';
    board.classList.remove('hidden');
   }
  }
  if(!first)return;
  const done=rival.finishTime!==null,time=done?rival.finishTime:rival.elapsed;
  // Tenths are enough to feel it running. The exact time comes at the line.
  const text=done?raceSeconds(time):Number.isFinite(time)&&time>0?time.toFixed(1).replace('.',',')+' s':'—';
  if(text===shown)return;
  shown=text;liveText(clock,text);
  if(done)board.dataset.state='done';
 }
 function hide(){
  if(!run)return;
  run=null;board.classList.add('hidden');
 }
 return {update,hide};
})();
