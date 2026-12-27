(() => {
 'use strict';
 const root=document.documentElement;
 const display=matchMedia('(display-mode: standalone)');
 const installed=()=>navigator.standalone===true || display.matches;
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
 let installEvent,dialog,completed=false;
 function refresh(){
  document.querySelectorAll('[data-install-game]').forEach(button=>{
   button.hidden=completed||installed();
  });
 }
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installEvent=event;
  refresh();
 });
 window.addEventListener('appinstalled',()=>{
  completed=true;
  installEvent=null;
  dialog?.close();
  refresh();
 });
 display.addEventListener?.('change',refresh);
 function instructions(){
  if(!dialog){
   const steps=ios?[
    'Abra o GearLine no Safari e toque em Compartilhar.',
    'Escolha Adicionar à Tela de Início.',
    'Ative Abrir como App, se aparecer, e toque em Adicionar.'
   ]:/Android/i.test(navigator.userAgent)?[
    'Abra o GearLine no Chrome e toque no menu ⋮.',
    'Escolha Adicionar à tela inicial e depois Instalar ou Criar atalho.',
    'Confirme para abrir o jogo pelo ícone.'
   ]:[
    'Abra o GearLine no Chrome ou Edge.',
    'Clique no ícone de instalação na barra de endereço e confirme.',
    'No Safari do Mac, use Arquivo → Adicionar ao Dock.'
   ];
   dialog=document.createElement('dialog');
   dialog.className='gl-install';
   dialog.setAttribute('aria-labelledby','gl-install-title');
   dialog.innerHTML='<h2 id="gl-install-title"><img src="-Assets/-Brand/app-192.png" alt="">Instalar GearLine</h2><ol></ol><p>Conexão com a internet necessária para jogar.</p><button class="btn" type="button">Entendi</button>';
   for(const text of steps){
    const item=document.createElement('li');
    item.textContent=text;
    dialog.querySelector('ol').append(item);
   }
   dialog.querySelector('button').onclick=()=>dialog.close();
   document.body.append(dialog);
  }
  if(!dialog.open)dialog.showModal();
 }
 async function open(){
  if(completed||installed())return;
  if(!installEvent)return instructions();
  const request=installEvent;
  installEvent=null;
  try{
   await request.prompt();
   if((await request.userChoice).outcome==='accepted'){
    completed=true;
    refresh();
   }
  }catch{instructions()}
 }
 window.GearLineInstall={open};
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-install-game]'))open();
 });
 if(!location.hash&&!location.search&&window.top===window){
  root.classList.add('gl-launch');
  function dismiss(){
   root.classList.remove('gl-launch');
   window.removeEventListener('pointerdown',dismiss);
   window.removeEventListener('keydown',dismiss);
  }
  window.addEventListener('pointerdown',dismiss);
  window.addEventListener('keydown',dismiss);
  setTimeout(dismiss,matchMedia('(prefers-reduced-motion: reduce)').matches?750:1750);
 }
 document.addEventListener('DOMContentLoaded',refresh,{once:true});
 if('serviceWorker' in navigator && window.isSecureContext){
  window.addEventListener('load',()=>{
   navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn('GearLine PWA',error.message));
  },{once:true});
 }
})();
