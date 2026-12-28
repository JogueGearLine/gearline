(() => {
 'use strict';
 const root=document.documentElement;
 function intro(){
  const dialog=document.getElementById('glIntro');
  if(!dialog?.showModal||location.hash||location.search||window.top!==window)return;
  const dismiss=()=>dialog.close();
  const timer=setTimeout(dismiss,10000);
  const observer=new MutationObserver(()=>{
   if(document.querySelector('#raceNotice[open],body.driving-active'))dismiss();
  });
  dialog.addEventListener('close',()=>{
   clearTimeout(timer);
   observer.disconnect();
   root.classList.remove('gl-launch');
   dialog.remove();
  },{once:true});
  dialog.querySelector('button').onclick=dismiss;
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
