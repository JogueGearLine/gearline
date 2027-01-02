/* Tells a pilot who is already on the home screen that a new version went live.
   Looks for it on arrival, on return to the page and every few minutes, then
   updates by itself after a short count, or at once when asked. The
   Android app brings its own way to look and to install. */
const GearLineUpdateNotice=(()=>{
 const app=window.gearLineAppUpdate,every=4*60000,soonest=45000;
 const link=/<a\s+data-android-apk\s+href="GearLine-([\w.-]+)\.apk"/;
 const current=app?.installed??/GearLine-([\w.-]+)\.apk/.exec(document.querySelector('a[data-android-apk]')?.getAttribute('href')??'')?.[1];
 const home=document.getElementById('home');
 let latest=null,last=Date.now(),busy=false,bar=null,timer=0;
 // One automatic try for each version: a site still serving the old page must
 // not reload for ever.
 const key='gearline.autoUpdate',count=8;
 const tried=()=>{try{return sessionStorage.getItem(key)===latest}catch{return true}};
 const free=()=>!document.hidden&&!home.classList.contains('hidden')&&!document.querySelector('dialog[open]:not(.hidden)');
 async function published(){
  const reply=await fetch('./?versao='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(9000)});
  return reply.ok?link.exec(await reply.text())?.[1]??null:null;
 }
 async function install(button){
  clearInterval(timer);
  button.disabled=true;
  if(app)app.offer(latest);
  else{
   // Unsaved progress lives in this page. After a conflict only a reload helps.
   try{await accounts?.flush?.();location.reload()}
   catch{
    if(accounts?.conflict)location.reload();
    else toast('Seu progresso ainda não foi salvo. Confira a internet e toque em Atualizar de novo.','error');
   }
  }
  button.disabled=false;
 }
 function draw(){
  if(bar||!latest)return;
  bar=document.createElement('div');
  bar.className='updateBar';bar.setAttribute('role','status');
  const text=document.createElement('span'),button=document.createElement('button');
  const beta=/beta\.(\d+)/.exec(latest)?.[1];
  text.textContent='Atualização pendente'+(beta?' · Beta '+beta:'');
  button.type='button';button.textContent='Atualizar';button.onclick=()=>install(button);
  bar.append(text,button);home.append(bar);
  if(tried())return;
  // Counts only on a quiet home screen. A dialog or a race starts it over.
  const label=text.textContent;let left=count;
  timer=setInterval(()=>{
   if(!free()){left=count;text.textContent=label;return}
   if(left>0){text.textContent=(beta?'Beta '+beta+' · ':'')+'atualizando em '+left--+' s';return}
   clearInterval(timer);text.textContent=label;
   try{sessionStorage.setItem(key,latest)}catch{return}
   void install(button);
  },1000);
 }
 async function look(){
  if(!current||latest||busy||document.hidden||home.classList.contains('hidden')||Date.now()-last<soonest)return;
  busy=true;last=Date.now();
  try{
   const found=await (app?app.latest():published());
   if(found&&found!==current&&(!app||app.newer(current,found))){latest=found;draw()}
  }catch{/* Offline. The next round looks again. */}
  finally{busy=false}
 }
 setInterval(()=>{if(Date.now()-last>=every)void look()},20000);
 document.addEventListener('visibilitychange',()=>void look());
 new MutationObserver(()=>void look()).observe(home,{attributes:true,attributeFilter:['class']});
 return {look};
})();
