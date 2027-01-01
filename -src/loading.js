/* Loading screen shown on the way into a race or the avenue. It waits for the
   pictures of the track and of the car, so nothing pops in at the lights. */
const GearLineLoading=(()=>{
 const tips=[
  'Segure o acelerador no neutro e engate a 1ª no verde. O giro alto faz o pneu cantar.',
  'Acelerar engatado antes do verde queima a largada e anula o prêmio.',
  'Troque de marcha quando o conta-giros chegar na faixa final, antes do corte.',
  'Nitro rende mais depois da 2ª marcha, com o carro já tracionando.',
  'Freio e acelerador juntos no neutro fazem o burnout.',
  'Peça gasta perde rendimento. Confira o desgaste na oficina.',
  'Suspensão rebaixada corta o vento e firma a largada.',
  'Na rua, olhe as mãos de quem dá a largada: desceram, é verde.'
 ];
 const art={
  street:'-Assets/-Intro/intro-rua.webp',
  dragway:'-Assets/Texture/gearline-drag-strip.webp',
  avenue:'-Assets/Texture/avenida-urbana-online.webp',
  marginal:'-Assets/Texture/marginal-tiete-previa.webp'
 };
 const pages={street:['-Assets/Texture/vila-do-alto.webp','-Assets/Texture/vila-do-alto-1.webp','-Assets/Texture/street-asphalt-real.webp','-Assets/Texture/arrancada-rua-giz.webp'],
  night:['-Assets/Texture/reta-noite.webp','-Assets/Texture/asfalto-arrancada-com-chegada.png'],
  dusk:['-Assets/Texture/reta-tarde.webp','-Assets/Texture/asfalto-arrancada-com-chegada.png'],
  avenue:['-Assets/Texture/avenida-sp-0.webp','-Assets/Texture/avenida-sp-1.webp','-Assets/Texture/avenida-urbana-online.webp'],
  marginal:['-Assets/Texture/marginal-tiete-0.webp','-Assets/Texture/marginal-tiete-1.webp','-Assets/Texture/marginal-tiete-fundo.webp']};
 let box,busy=false,turn=Math.floor(Math.random()*tips.length);
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 function build(){
  box=document.createElement('div');box.id='glLoad';box.setAttribute('role','status');
  box.innerHTML='<div class="art"></div><div class="info"><h2></h2><p class="what"></p><p class="tip"></p><img class="wheel" alt=""><div class="line"><i></i></div></div>';
  document.body.append(box);
 }
 // A picture that fails or hangs never holds the race back.
 function picture(src){
  return new Promise(resolve=>{
   const image=new Image();
   image.onload=()=>image.decode?image.decode().then(resolve,resolve):resolve();
   image.onerror=resolve;image.src=src;
  });
 }
 /* kind: street, night, dusk or avenue. start() opens the race and may return
    a promise. Nothing is started twice while the screen is up. */
 async function enter({kind,title,detail,wheel,layers=[]},start){
  if(busy)return;
  busy=true;
  if(!box)build();
  const bar=box.querySelector('.line i'),began=performance.now();
  box.querySelector('.art').style.backgroundImage='url("'+art[kind==='night'||kind==='dusk'?'dragway':kind]+'")';
  box.querySelector('h2').textContent=title;
  box.querySelector('.what').textContent=detail;
  box.querySelector('.tip').textContent=tips[turn++%tips.length];
  const disc=box.querySelector('.wheel');disc.hidden=!wheel;if(wheel)disc.src=wheel;
  bar.style.transform='scaleX(.02)';
  box.classList.add('on');
  try{
   const list=[...pages[kind],...layers];
   let ready=0;
   const all=Promise.all(list.map(src=>picture(src).then(()=>{bar.style.transform='scaleX('+(.05+.85*++ready/list.length)+')'})));
   await Promise.race([all,wait(6000)]);
   await wait(Math.max(0,1100-(performance.now()-began)));
   bar.style.transform='scaleX(1)';
   await start();
  }finally{
   box.classList.remove('on');busy=false;
  }
 }
 return {enter,get busy(){return busy},tips};
})();
