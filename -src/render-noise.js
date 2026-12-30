// Texturas RGBA para amostragem com REPEAT. Os buffers são compartilhados.
globalThis.GearLineNoise=(()=>{
 const size=256, count=size*size;
 let terrain,night;

 function hash(i,seed){
  let h=i^Math.imul(seed,0x9e3779b1);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return (h^(h>>>16))>>>0;
 }
 function smooth(t){return t*t*(3-2*t)}

 // Cada passo divide 256. O último intervalo interpola até o primeiro nó.
 function channel(out,c,layers){
  const field=new Float32Array(count);
  for(const [seed,step,weight] of layers){
   const side=size/step,mask=side-1;
   const grid=new Float32Array(side*side);
   for(let i=0;i<grid.length;i++)grid[i]=weight*(hash(i,seed)/2147483648-1);
   for(let y=0;y<size;y++){
    const row=Math.floor(y/step),a=row*side,b=((row+1)&mask)*side;
    const v=smooth((y%step)/step);
    for(let x=0;x<size;x++){
     const left=Math.floor(x/step),right=(left+1)&mask;
     const u=smooth((x%step)/step);
     const top=grid[a+left]*(1-u)+grid[a+right]*u;
     const bottom=grid[b+left]*(1-u)+grid[b+right]*u;
     field[y*size+x]+=top*(1-v)+bottom*v;
    }
   }
  }
  let sum=0;
  for(let i=0;i<count;i++)sum+=field[i];
  const offset=128-sum/count;
  for(let i=0;i<count;i++)out[4*i+c]=Math.max(0,Math.min(255,Math.round(field[i]+offset)));
 }
 function atlas(){
  if(terrain)return terrain;
  terrain=new Uint8Array(count*4);
  // Semente, espaçamento dos nós em pixels, amplitude.
  channel(terrain,0,[[1,1,84],[2,4,27],[3,16,16]]); // asfalto
  channel(terrain,1,[[4,1,49],[5,2,45],[6,8,33]]);  // grama
  channel(terrain,2,[[7,1,26],[8,4,54],[9,16,47]]); // terra
  channel(terrain,3,[[10,1,38],[11,2,66],[12,8,23]]); // desgaste da faixa
  return terrain;
 }
 function sky(){
  if(night)return night;
  night=new Uint8Array(count*4);
  channel(night,0,[[13,2,18],[14,8,39],[15,32,70]]);
  for(let i=0;i<count;i++){
   const h=hash(i,16);
   night[4*i+1]=(h&511)===0 ? 128+(h>>>25) : 0;
   night[4*i+3]=255;
  }
  return night;
 }
 return {atlas,sky};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=globalThis.GearLineNoise;
