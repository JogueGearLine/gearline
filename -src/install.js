(() => {
 'use strict';
 /* Opening screen. It covers the page until the game is usable: every file of
    the page has arrived and the saved session was checked. It can't be skipped,
    so it also can't get stuck: a slow connection still lets the pilot in. */
 const step=1200,longest=15000;
 function opening(){
  const dialog=document.getElementById('glOpening');
  if(!dialog?.showModal||window.top!==window)return;
  const root=document.documentElement;
  const once=(target,name)=>new Promise(resolve=>target.addEventListener(name,resolve,{once:true}));
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  root.classList.add('gl-launch');
  // Escape and the Android back button don't skip it. Older browsers close a
  // dialog without asking, so it comes back.
  let open=true;
  dialog.addEventListener('cancel',event=>event.preventDefault());
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.preventDefault()});
  dialog.addEventListener('close',()=>{if(open)dialog.showModal()});
  dialog.showModal();
  const page=once(document,'DOMContentLoaded');
  const files=once(window,'load');
  const session=once(window,'gearline-ready');
  const version=window.checkGearLineUpdate?.(dialog);
  window.gearLineVersionReady=version;
  // Each line names what the page is really waiting for. It stays long enough
  // to be read, and longer if that part has not arrived yet.
  const stage=dialog.querySelector('.stage');
  const stages=(async()=>{
   for(const [text,done] of [['Carregando os carros',page],['Montando a garagem',files],['Buscando seus dados',session],['Conferindo a versão',version]]){
    stage.textContent=text;
    await Promise.all([done,wait(step)]);
   }
   stage.textContent='Tudo pronto';
   await wait(500);
  })();
  void Promise.race([stages,wait(longest)])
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
