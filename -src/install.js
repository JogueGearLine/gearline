(() => {
 'use strict';
 const root=document.documentElement;
 function intro(){
  const dialog=document.getElementById('glIntro');
  if(!dialog?.showModal||location.hash||location.search||window.top!==window)return;
  const film=GearLineIntro.play(dialog);
  const dismiss=()=>dialog.close();
  // The film ends by itself. The timer covers a page that never paints.
  film.done.then(dismiss);
  const timer=setTimeout(dismiss,22000);
  const observer=new MutationObserver(()=>{
   if(document.querySelector('#raceNotice[open],body.driving-active'))dismiss();
  });
  dialog.addEventListener('close',()=>{
   clearTimeout(timer);
   film.stop();
   observer.disconnect();
   root.classList.remove('gl-launch');
   dialog.remove();
  },{once:true});
  dialog.querySelector('button').onclick=dismiss;
  // A touch anywhere skips it. The Android app first finishes its version check.
  dialog.addEventListener('click',()=>Promise.resolve(window.gearLineVersionReady).then(dismiss,dismiss));
  root.classList.add('gl-launch');
  dialog.showModal();
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('DOMContentLoaded',()=>{
   const invite=document.getElementById('raceNotice');
   if(dialog.open&&invite)observer.observe(invite,{attributes:true,attributeFilter:['open']});
  },{once:true});
 }
 window.GearLineInstall={intro};
 window.addEventListener('beforeinstallprompt',event=>event.preventDefault());
 if('serviceWorker' in navigator && window.isSecureContext){
  window.addEventListener('load',()=>{
   navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn('GearLine PWA',error.message));
  },{once:true});
 }
})();
