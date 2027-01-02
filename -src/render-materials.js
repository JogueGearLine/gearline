// Dados lineares RGBA da carroceria original, antes da pintura do jogador.
globalThis.GearLineMaterials=(()=>{
 // Inset window outlines traced on the seven original right-facing Blender
 // bodies at 640px wide. Each polygon excludes the B pillar and mirror.
 const panes={
  gol:[[[84,70],[154,26],[180,22],[223,22],[218,74]],[[250,22],[331,22],[351,26],[354,76],[250,74]],[[360,32],[394,62],[388,78],[361,76]]],
  peugeot206:[[[156,54],[157,48],[171,42],[244,39],[253,89],[170,85]],[[272,40],[309,44],[346,56],[386,79],[375,82],[370,94],[284,90]]],
  astra:[[[148,98],[150,77],[162,68],[168,99]],[[173,66],[178,65],[184,99],[178,99]],[[186,63],[258,59],[266,104],[192,100]],[[283,60],[328,65],[355,74],[393,93],[382,96],[380,109],[294,104]]],
  chevette:[[[151,115],[189,76],[195,74],[199,119],[151,119]],[[204,73],[270,72],[274,119],[208,119]],[[286,72],[350,73],[355,119],[290,119]],[[357,77],[386,104],[378,119],[362,119]]],
  lancer:[[[157,95],[162,84],[182,70],[186,96]],[[199,64],[228,58],[261,57],[265,99],[204,96]],[[283,58],[316,61],[343,68],[385,90],[379,102],[293,99]]],
  civic:[[[150,104],[151,90],[172,75],[176,104]],[[183,71],[223,60],[270,56],[278,106],[192,104]],[[294,57],[344,63],[376,72],[413,91],[402,109],[307,106]]],
  kadett:[[[159,75],[189,62],[249,59],[249,105],[157,104]],[[273,60],[340,63],[357,68],[388,93],[380,105],[277,104]]],
  opala:[[[150,110],[162,104],[185,93],[217,81],[256,74],[304,73],[343,74],[354,75],[374,98],[374,119],[256,119],[181,116],[155,113]]],
  maverick:[[[395,125],[384,120],[382,114],[379,109],[351,83],[343,80],[316,78],[259,79],[225,82],[232,125]],[[219,85],[197,92],[176,101],[162,110],[164,113],[226,124]]],
  omega:[[[394,120],[394,108],[383,99],[365,87],[347,78],[329,76],[295,75],[299,120]],[[278,75],[227,75],[206,79],[180,92],[179,120],[281,120]],[[170,97],[143,117],[145,119],[168,119]]]
 };
 function glassMask(id,width,height){
  if(!Object.hasOwn(panes,id))return null;
  const mask=new Uint8Array(width*height),scale=width/640;
  for(const polygon of panes[id]){
   for(let row=0;row<height;row++){
    const y=(row+.5)/scale;
    const hits=[];
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
     const [a,b]=polygon[j],[c,d]=polygon[i];
     if((b>y)!==(d>y))hits.push(Math.ceil((a+(c-a)*(y-b)/(d-b))*scale-.5));
    }
    hits.sort((a,b)=>a-b);
    for(let k=0;k+1<hits.length;k+=2)mask.fill(1,row*width+hits[k],row*width+hits[k+1]);
   }
  }
  return mask;
 }
 function derive(width,height,rgba,id){
  const count=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||rgba.length!==4*count)
   throw new RangeError('Dimensões inválidas para a carroceria RGBA');
  const windows=glassMask(id,width,height);
  const out=new Uint8Array(4*count);
  const relief=new Float32Array(count);
  for(let i=0;i<count;i++){
   const p=i*4,alpha=rgba[p+3]/255;
   const luma=(54*rgba[p]+183*rgba[p+1]+19*rgba[p+2])/256;
   // O contorno também produz relevo em borrachas e cavidades pretas.
   relief[i]=alpha*(70+0.65*luma);
   const u=(i%width+.5)/width,v=(Math.floor(i/width)+.5)/height;
   // Nos sete sprites a linha inferior dos vidros varia de 36% a 46%.
   const glass=windows?windows[i]:u>.12&&u<.77&&v>.08&&v<.46&&luma<155;
   const rubber=luma<65||(v>.74&&luma<90);
   out[p+2]=!alpha?255:glass?36:rubber?207:94;
  }
  for(let y=0;y<height;y++){
   const top=Math.max(0,y-1)*width,row=y*width,bottom=Math.min(height-1,y+1)*width;
   for(let x=0;x<width;x++){
    const i=row+x,p=i*4,alpha=rgba[p+3];
    if(!alpha){
     out[p]=out[p+1]=128;
     continue;
    }
    const l=Math.max(0,x-1),r=Math.min(width-1,x+1);
    const tl=relief[top+l],t=relief[top+x],tr=relief[top+r];
    const left=relief[row+l],right=relief[row+r];
    const bl=relief[bottom+l],b=relief[bottom+x],br=relief[bottom+r];
    // Normal de superfície (-dh/dx, -dh/dy, 1), eixos para direita e baixo.
    const nx=(tl+2*left+bl-tr-2*right-br)/640;
    const ny=(tl+2*t+tr-bl-2*b-br)/640;
    const scale=127/Math.sqrt(1+nx*nx+ny*ny);
    out[p]=Math.round(128+nx*scale);
    out[p+1]=Math.round(128+ny*scale);
    // Oclusão local nas reentrâncias, limitada pela cobertura do sprite.
    const neighbors=(tl+t+tr+left+right+bl+b+br)/8;
    const cavity=Math.max(0,neighbors-relief[i]*255/alpha);
    out[p+3]=Math.round(alpha*Math.max(.45,1-cavity/200));
   }
  }
  return out;
 }
 return {derive,glassMask};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=globalThis.GearLineMaterials;
