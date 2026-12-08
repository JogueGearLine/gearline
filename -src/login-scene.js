// Decorative, static preview: reuses the original vehicle renderer and assets.
(() => {
 const canvas=document.getElementById('loginCar');
 if(!canvas)return;
 const model=lancer;
 function draw(){
  // O canvas ocupa 88% da coluna: em tela retina o buffer de 1x ficava
  // borrado. O desenho continua no tamanho logico de 900x340.
  resizeDrawingBuffer(canvas,900,340,canvas.clientWidth/900);
  const ctx=drawingContext(canvas,900,340);
  ctx.clearRect(0,0,900,340);
  vehicle(ctx,450,285,790,0,0,false,{model,color:0,upgrades:{}});
 }
 // O canvas so tem tamanho depois do layout. O observador redesenha quando o
 // tamanho muda, e o primeiro desenho ja acontece com a medida certa.
 if(window.ResizeObserver)new ResizeObserver(()=>draw()).observe(canvas);
 for(const image of [model.body,model.mask,...model.wheels.map(w=>w.image)]){
  if(image&&!image.complete)image.addEventListener('load',draw,{once:true});
 }
 draw();
})();
