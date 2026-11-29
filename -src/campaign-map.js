/* Original SVG city artwork; campaign rules remain in game.js. */
const GearLineCampaignMap=(()=>{
 const points=[[100,415],[225,340],[420,290],[590,180],[685,70]];
 // This centerline follows the same street geometry used by the city artwork.
 const route='M100 415V340H225H300L390 290H420H590V180V80H685V70';
 const districts=['Vila da Garagem','Avenida Central','Bairro dos Trilhos','Distrito Industrial','Autódromo Norte'];
 let selected=0;
 function city(){
  let blocks='';
  for(let row=0;row<8;row++)for(let col=0;col<10;col++){
   const x=35+col*75,y=45+row*60;
   if((col===6&&row>3)||(col===7&&row>4)||(col===5&&row<4))continue;
   const w=27+(col*13+row*7)%25,h=19+(row*11+col*3)%19;
   blocks+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${(row+col)%3?'#1c2c32':'#26373c'}" stroke="#38464a" stroke-width="1"/><path d="M${x+5} ${y+5}h${w-10}" stroke="#607076" opacity=".25"/>`;
  }
  return `<svg viewBox="0 0 800 540" aria-hidden="true" class="city-art">
  <defs><pattern id="cityGrid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#273a40" stroke-width=".5"/></pattern></defs>
  <rect width="800" height="540" fill="#101c22"/><rect width="800" height="540" fill="url(#cityGrid)" opacity=".45"/>
  <path d="M470 -30 Q380 100 450 220 T540 380 Q560 460 680 580" fill="none" stroke="#253f49" stroke-width="60"/><path d="M470 -30 Q380 100 450 220 T540 380 Q560 460 680 580" fill="none" stroke="#152e39" stroke-width="48"/>
  <path d="M20 300L180 320L205 490L20 490Z M575 28L585 100L775 75L775 20Z" fill="#20392f" opacity=".7"/>
  ${blocks}
  <g fill="none" stroke="#35464d" stroke-width="18" stroke-linejoin="round"><path d="M0 130H340L440 80H800 M0 230H200L290 180H800 M0 340H300L390 290H800 M0 460H340L420 400H800 M100 0V540 M225 0V540 M340 0V540 M590 0V540 M725 0V540"/></g>
  <path d="M440 290H535 M414 180H485" stroke="#728087" stroke-width="23"/>
  <g fill="none" stroke="#53626a" stroke-width="1" opacity=".6"><path d="M0 130H340L440 80H800 M0 230H200L290 180H800 M0 340H300L390 290H800 M0 460H340L420 400H800 M100 0V540 M225 0V540 M340 0V540 M590 0V540 M725 0V540"/></g>
  <rect x="620" y="70" width="140" height="84" rx="40" fill="#0b151a" stroke="#758185" stroke-width="9"/><rect x="637" y="87" width="106" height="50" rx="25" fill="#243b31" stroke="#394b4c" stroke-width="2"/>
  <g fill="#7c949c" font-family="sans-serif" font-size="10" letter-spacing="3"><text x="42" y="514">VILA DA GARAGEM</text><text x="197" y="140">CENTRO</text><text x="331" y="475">TRILHOS</text><text x="552" y="253">DISTRITO INDUSTRIAL</text><text x="600" y="42">AUTÓDROMO NORTE</text></g>
  <path d="${route}" fill="none" stroke="#1a282e" stroke-width="13" stroke-linejoin="round"/>
  <path d="${route}" fill="none" stroke="#9aba61" stroke-opacity=".65" stroke-width="3" stroke-dasharray="7 6" stroke-linejoin="round"/>
  <g transform="translate(742 452)" fill="#a9babd"><path d="M0 0L-7 22L0 17L7 22Z"/><text x="-4" y="-8" font-family="sans-serif" font-size="10">N</text></g>
  </svg>`;
 }
 function render({stages,completed,hasCar,distance,money,start}){
  const root=document.getElementById('campaignStages');
  selected=Math.min(completed,stages.length-1);
  root.innerHTML=`<div class="campaign-map-shell"><div class="campaign-map-header"><span>CAPÍTULO 01 <b> / PRIMEIRAS RUAS</b></span><span>${completed}/${stages.length}</span></div><div class="campaign-map-scroll" tabindex="0" aria-label="Mapa de missões. Role para explorar."><div class="campaign-city">${city()}<div class="mission-pins"></div></div></div><div class="campaign-map-legend"><span>● Disponível</span><span>✓ Concluída</span><span>◇ Bloqueada</span><small>Explore o mapa e selecione uma missão</small></div></div><aside class="mission-detail" aria-label="Missão selecionada"><div class="eyebrow">SUA PRÓXIMA CONQUISTA</div><div class="mission-number"></div><p class="mission-place"></p><h2></h2><p class="mission-objective"></p><dl><div><dt>PISTA</dt><dd class="mission-distance"></dd></div><div><dt>RIVAL</dt><dd class="mission-rival"></dd></div></dl><div class="mission-prize"><span>RECOMPENSA</span><strong></strong><small></small></div><p class="mission-state" role="status"></p><button type="button" class="btn full mission-start"></button></aside>`;
  const pins=root.querySelector('.mission-pins');
  stages.forEach((stage,index)=>{
   const b=document.createElement('button');b.type='button';b.className='mission-pin';
   b.style.left=points[index][0]/8+'%';b.style.top=points[index][1]/5.4+'%';
   b.dataset.state=index<completed?'done':index===completed?'open':'locked';
   b.innerHTML=`<span>${index<completed?'✓':String(index+1).padStart(2,'0')}</span><small>${index===4?'FINAL':index<completed?'CONCLUÍDA':index===completed?'DISPONÍVEL':'BLOQUEADA'}</small>`;
   b.setAttribute('aria-label',`${index+1}. ${stage.title} — ${index<completed?'concluída':index>completed?'bloqueada':'disponível'}`);
   b.onclick=()=>select(index);pins.append(b);
  });
  function select(index){
   selected=index;const stage=stages[index],locked=index>completed,done=index<completed;
   pins.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
   const detail=root.querySelector('.mission-detail');
   detail.querySelector('.mission-number').textContent=String(index+1).padStart(2,'0');
   detail.querySelector('.mission-place').textContent=districts[index];
   detail.querySelector('h2').textContent=stage.title;
   detail.querySelector('.mission-objective').textContent=stage.goal;
   detail.querySelector('.mission-distance').textContent=distance(stage)+' m';
   detail.querySelector('.mission-rival').textContent=stage.opponent?{chevette:'Chevette SL',peugeot206:'Peugeot 206',astra:'Astra 2.0'}[stage.opponent]:'Contra o relógio';
   detail.querySelector('.mission-prize strong').textContent=money(stage.reward);
   detail.querySelector('.mission-prize small').textContent=done?'Já recebida':'Na primeira conclusão';
   detail.querySelector('.mission-state').textContent=locked?'Conclua a missão anterior para liberar.':done?'Missão concluída. Supere sua marca.':'Sua próxima missão está liberada.';
   const button=detail.querySelector('.mission-start');button.disabled=locked;
   button.textContent=locked?'BLOQUEADA':!hasCar?'ESCOLHER UM CARRO':done?'REPETIR PROVA →':'CORRER →';
   button.onclick=()=>start(selected);
  }
  select(selected);
  requestAnimationFrame(()=>{const scroll=root.querySelector('.campaign-map-scroll'),pin=pins.children[selected];scroll.scrollLeft=Math.max(0,pin.offsetLeft-scroll.clientWidth/2)});
 }
 return {render};
})();
