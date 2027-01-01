/* Camera motion blur for the scenery. The camera follows the car, so the world
   smears along the road and the car stays sharp. Runs on the finished world
   layer, before any car is drawn. Reads the speed, never writes it.
   Four passes of two taps are a 16-tap box, on a half-width copy. A long smear
   hides a third-width copy just as well, for two thirds of the work. */
const GearLineMotionBlur=(()=>{
 const EXPOSURE=.022,LIMIT=92,SHARP=3,LONG=26;
 let pair=null;
 function scratch(w,h){
  if(!pair)pair=[0,1].map(()=>{const canvas=document.createElement('canvas');return {canvas,ctx:canvas.getContext('2d')}});
  for(const s of pair)if(s.canvas.width<w||s.canvas.height<h){
   s.canvas.width=Math.max(w,s.canvas.width);s.canvas.height=Math.max(h,s.canvas.height);
  }
  return pair;
 }
 // Smear length in road pixels for a speed in km/h.
 const length=(speed,pixelsPerMeter)=>Math.min(LIMIT,Math.max(0,speed)/3.6*pixelsPerMeter*EXPOSURE);
 // bands: [top, bottom, share of the road speed], in road pixels.
 function draw(ctx,width,height,pixels,bands){
  const source=ctx.canvas,sx=source.width/width,sy=source.height/height;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';ctx.filter='none';
  for(const [from,to,share] of bands){
   const smear=pixels*share;
   if(smear<SHARP)continue;
   const top=Math.max(0,Math.round(from*sy)),h=Math.min(source.height,Math.round(to*sy))-top;
   const shrink=smear*sx>LONG?3:2,w=Math.ceil(source.width/shrink),span=smear*sx/shrink;
   if(h<=0)continue;
   let [a,b]=scratch(w,h);
   a.ctx.globalAlpha=1;a.ctx.globalCompositeOperation='copy';
   a.ctx.drawImage(source,0,top,source.width,h,0,0,w,h);
   let centre=0,step=span/2,sign=1;
   for(let i=0;i<4;i++){
    b.ctx.globalCompositeOperation='copy';b.ctx.globalAlpha=1;
    b.ctx.drawImage(a.canvas,0,0,w,h,0,0,w,h);
    b.ctx.globalCompositeOperation='source-over';b.ctx.globalAlpha=.5;
    b.ctx.drawImage(a.canvas,0,0,w,h,sign*step,0,w,h);
    centre+=sign*step/2;sign=-sign;step/=2;
    [a,b]=[b,a];
   }
   // Fade in, so the first metres do not pop from sharp to smeared.
   ctx.globalAlpha=Math.min(1,(smear-SHARP)/9+.25);
   // The taps run out of image at both ends: stretch them past the screen.
   const over=Math.ceil(smear*sx);
   ctx.drawImage(a.canvas,0,0,w,h,-centre*shrink-over,top,source.width+over*2,h);
  }
  ctx.restore();
 }
 return {length,draw};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GearLineMotionBlur;
