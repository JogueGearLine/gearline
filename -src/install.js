(() => {
 'use strict';
 /* Opening screen. It covers the page until the game is usable: every file of
    the page has arrived and the saved session was checked. It can't be skipped,
    so it also can't get stuck: a slow connection still lets the pilot in. */
 const shortest=1600,longest=15000;
 function opening(){
  const dialog=document.getElementById('glOpening');
  if(!dialog?.showModal||window.top!==window)return;
  const root=document.documentElement,bar=dialog.querySelector('.bar i'),began=performance.now();
  const once=(target,name)=>new Promise(resolve=>target.addEventListener(name,resolve,{once:true}));
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let share=.12;
  const reach=value=>{share=Math.max(share,value);bar.style.transform='scaleX('+share+')'};
  root.classList.add('gl-launch');
  // Escape and the Android back button don't skip it. Older browsers close a
  // dialog without asking, so it comes back.
  let open=true;
  dialog.addEventListener('cancel',event=>event.preventDefault());
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.preventDefault()});
  dialog.addEventListener('close',()=>{if(open)dialog.showModal()});
  dialog.showModal();
  requestAnimationFrame(()=>reach(.3));
  const page=once(document,'DOMContentLoaded').then(()=>reach(.6));
  const files=once(window,'load').then(()=>reach(.85));
  const session=once(window,'gearline-ready');
  const version=window.checkGearLineUpdate?.(dialog);
  window.gearLineVersionReady=version;
  void Promise.race([Promise.all([page,files,session,version]),wait(longest)])
   .then(()=>wait(shortest-(performance.now()-began)))
   .then(()=>{reach(1);return wait(260)})
   // The Android update is mandatory: a slow check keeps the screen up.
   .then(()=>version)
   .catch(()=>{})
   .then(()=>{
    root.classList.remove('gl-launch');
    dialog.classList.add('out');
    return wait(380);
   }).then(()=>{open=false;dialog.close();dialog.remove()});
 }
 window.GearLineInstall={opening};
 window.addEventListener('beforeinstallprompt',event=>event.preventDefault());
 if('serviceWorker' in navigator && window.isSecureContext){
  window.addEventListener('load',()=>{
   navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn('GearLine PWA',error.message));
  },{once:true});
 }
})();
