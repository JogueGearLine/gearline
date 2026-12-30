const GearLineSettings=(()=>{
 const key='gearline.graphics.v1';
 const limits={low:480000,medium:900000,high:2400000};
 const hints={
  low:'Menor resolução, sem rastros de velocidade e com menos movimento.',
  medium:'Resolução intermediária e efeitos de velocidade sem desfoque.',
  high:'Maior resolução disponível, com rastros e desfoque de velocidade.'
 };
 const dialog=document.getElementById('gameSettings');
 const trigger=document.getElementById('musicHeader');
 const toggle=document.getElementById('reduceShake');
 const system=matchMedia('(prefers-reduced-motion: reduce)');
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 let quality=Object.hasOwn(limits,saved?.quality)?saved.quality:'high';
 toggle.checked=saved?.reduceShake===true;
 let effects={};
 const statusLine=document.getElementById('effectsStatus');
 for(const input of dialog.querySelectorAll('[data-effect]')){
  const name=input.dataset.effect;
  effects[name]=input.checked=saved?.effects?.[name]===true;
  input.onchange=()=>{
   effects=Object.freeze({...effects,[name]:input.checked});
   save();
  };
 }
 Object.freeze(effects);
 window.GearLineGraphics={
  current:()=>effects,
  status(text=''){
   if(statusLine.textContent!==text)statusLine.textContent=text;
  }
 };
 function render(){
  for(const button of dialog.querySelectorAll('[data-quality]')){
   button.setAttribute('aria-pressed',String(button.dataset.quality===quality));
  }
  document.getElementById('qualityHint').textContent=hints[quality];
 }
 function save(){
  render();
  try{localStorage.setItem(key,JSON.stringify({quality,reduceShake:toggle.checked,effects}))}catch{}
  window.dispatchEvent(new Event('gearline-graphics'));
 }
 for(const button of dialog.querySelectorAll('[data-quality]')){
  button.onclick=()=>{quality=button.dataset.quality;save()};
 }
 toggle.onchange=save;
 trigger.onclick=()=>dialog.showModal();
 document.getElementById('closeSettings').onclick=()=>dialog.close();
 document.getElementById('logout').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const box=dialog.getBoundingClientRect();
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();
 });
 new MutationObserver(()=>{
  if(trigger.classList.contains('hidden')&&dialog.open){
   document.querySelector('.gl-install[open]')?.close();
   dialog.close();
  }
 }).observe(trigger,{attributes:true,attributeFilter:['class']});
 render();
 return {
  get pixels(){return limits[quality]},
  get blur(){return quality==='high'},
  get reduceMotion(){return system.matches||quality==='low'},
  get steadyCamera(){return this.reduceMotion||toggle.checked}
 };
})();
