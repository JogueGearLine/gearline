'use strict';
// Lightweight visual states only. Physics and controls remain in game.js.
function speedTier(value){
 const speed=Number(value);
 if(!Number.isFinite(speed)||speed<30)return 'idle';
 if(speed<100)return 'cruise';
 if(speed<180)return 'fast';
 return 'extreme';
}
if(typeof module!=='undefined'&&module.exports)module.exports={speedTier};
if(typeof document!=='undefined'){
 const driving=document.getElementById('driving');
 const speed=document.getElementById('speed');
 const gear=document.getElementById('gear');
 if(driving&&speed){
  const update=()=>{
   const tier=speedTier(speed.textContent.trim().replace(',','.'));
   if(driving.dataset.speedTier!==tier)driving.dataset.speedTier=tier;
  };
  new MutationObserver(update).observe(speed,{childList:true,characterData:true,subtree:true});
  update();
 }
 if(driving&&gear){
  let previous=gear.textContent.trim().charAt(0);
  let flashTimer;
  new MutationObserver(()=>{
   const current=gear.textContent.trim().charAt(0);
   if(current===previous)return;
   previous=current;
   driving.classList.remove('shift-flash');
   void driving.offsetWidth;
   driving.classList.add('shift-flash');
   clearTimeout(flashTimer);
   flashTimer=setTimeout(()=>driving.classList.remove('shift-flash'),320);
  }).observe(gear,{childList:true,characterData:true,subtree:true});
 }
}
