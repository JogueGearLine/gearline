// Decorative, static preview: reuses the original vehicle renderer and assets.
(() => {
 const canvas=document.getElementById('loginCar');
 if(!canvas)return;
 const model=lancer;
 function draw(){
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  vehicle(ctx,450,285,790,0,0,false,{model,color:0,upgrades:{}});
 }
 for(const image of [model.body,model.mask,...model.wheels.map(w=>w.image)]){
  if(image&&!image.complete)image.addEventListener('load',draw,{once:true});
 }
 draw();
})();
