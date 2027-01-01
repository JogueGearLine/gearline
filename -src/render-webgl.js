// Optional scene compositor. All coordinate inputs use the game's top-left origin.
(function(root){
 'use strict';
 const features=['tone','bloom','noise','rim','shadow','vapor','materials','refraction','scatter','caustics'];
 function quality(flags,reduce,blur){
  const q={};
  for(const name of features)q[name]=flags?.[name]===true;
  if(reduce){q.vapor=false;q.caustics=false}
  if(reduce||!blur)q.bloom=false;
  return features.some(k=>q[k])?q:null;
 }
 function slowFrames(previous,ms){
  if(!Number.isFinite(ms)||ms<=0||ms>3000)return 0;
  return ms>40?previous+1:Math.max(0,previous-2);
 }
 // Only the internal shading buffers shrink. UI, controls and input canvases keep their dimensions.
 function renderScale(slow,previous=1){
  return Math.min(previous,slow>=12 ? .60 : slow>=6 ? .78 : 1);
 }
 // Recover one step only after three uninterrupted seconds with frame budget to spare.
 function adaptiveFrame(state,ms){
  if(ms>3000)return {slow:0,scale:1,stable:0};
  const slow=slowFrames(state.slow,ms);
  let scale=renderScale(slow,state.scale);
  let stable=scale<1&&!slow&&ms>0&&ms<=25?state.stable+ms:0;
  if(stable>=3000){scale=scale<.78 ? .78 : 1;stable=0}
  return {slow,scale,stable};
 }
 function passes(q){
  const list=['world','front','present'];
  if(q.rim)list.push('rim');
  if(q.shadow)list.push('shadow');
  if(q.vapor||q.bloom)list.push('cloud');
  if(q.materials||q.refraction)list.push('surface');
  if(q.scatter)list.push('scatter');
  if(q.bloom)list.push('threshold','blur');
  return list;
 }
 if(typeof module!=='undefined'){module.exports={quality,slowFrames,renderScale,adaptiveFrame,passes};return}
 const vertex=`#version 300 es
 precision highp float;
 uniform mat3 transform;
 out vec2 uv;
 void main(){
  uv=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 p=(transform*vec3(uv,1.)).xy;
  gl_Position=vec4(2.*p-1.,0.,1.);
 }`;
 // FBOs are top-down in texture space. Flip only at presentation.
 const header=`#version 300 es
 precision highp float;
 in vec2 uv;
 out vec4 color;
 uniform sampler2D src,aux,sky;
 uniform vec4 param,extra,water;
 `;
 const shaders={
  surface:`
  float shine(vec3 n,vec3 light,float rough){
   vec3 halfVector=normalize(normalize(light)+vec3(0.,0.,1.));
   return pow(max(dot(n,halfVector),0.),mix(96.,9.,rough))*(1.-rough);
  }
  void main(){
   vec4 packedMap=texture(src,uv);
   if(packedMap.a<.015)discard;
   vec2 screen=gl_FragCoord.xy/water.xy;
   vec4 pixel=texture(aux,screen);
   if(pixel.a<.02)discard;
   vec2 xy=packedMap.rg*2.-1.;
   vec3 normal=normalize(vec3(xy,sqrt(max(.001,1.-dot(xy,xy)))));
   float rough=packedMap.b,ao=packedMap.a;
   if(param.x==0. && rough>=.20)discard;
   vec3 c=pixel.rgb;
   if(param.x>0.){
    vec3 sun=vec3(param.z+(0.5-uv.x)*.78,-.55-uv.y*.4,.95);
    float spec=shine(normal,sun,rough);
    c*=mix(.83,1.,ao);
    c+=ao*spec*vec3(.34,.30,.24);
    // A narrow reflection travels along the shoulder as the street lamp passes.
    float paint=smoothstep(.21,.33,rough)*(1.-smoothstep(.48,.72,rough));
    float band=uv.y-.48-xy.y*.13-.045*(uv.x-.5);
    float span=uv.x-.5-param.z*.56+xy.x*.12;
    c+=vec3(.118,.089,.057)*ao*paint*exp(-band*band*195.-span*span*14.);
    if(extra.z>0.){
     vec2 delta=extra.xy-vec2(uv.x-.5,(uv.y-.7)*.4);
     float light=(shine(normal,vec3(delta,.52),rough)+.12*paint)/(1.+5.*dot(delta,delta));
     c+=ao*light*extra.z*mix(vec3(.61,.59,.45),vec3(.95,.075,.025),extra.w);
    }
   }
   if(param.y>0. && rough<.20){
    vec2 bend=vec2((uv.x-.46)*4.,.7-uv.y)+xy*2.;
    vec2 offset=bend/vec2(textureSize(aux,0));
    vec3 cabin=texture(aux,screen+offset).rgb;
    vec3 behind=texture(sky,screen+offset*2.).rgb;
    c=mix(c,cabin,.46)+behind*vec3(.042,.056,.063);
   }
   color=vec4(c,clamp(ao*pixel.a*1.3,0.,1.));
  }`,
  scatter:`
  uniform vec4 regions[16];
  vec3 emission(vec2 p){
   vec3 c=texture(src,p).rgb;
   float high=max(c.r,max(c.g,c.b));
   float low=min(c.r,min(c.g,c.b));
   float hot=smoothstep(.60,.98,high)*smoothstep(.26,.65,high-low);
   // Only lit façade signs or small sources at the cars, never broad paint.
   float signMask=step(p.y,.44)*step(c.r+.12,max(c.g,c.b));
   float lamp=step(.44,p.y)*smoothstep(.62,.95,c.r)*step(c.b+.22,c.r);
   return c*hot*max(signMask,lamp);
  }
  void main(){
   color=vec4(0.);
   // Limit the diffusion kernel to storefronts and the two ends of each car.
   if(uv.y<.09)return;
   if(uv.y>=.44){
    bool covered=false;
    for(int i=0;i<int(param.x);i++){
     vec4 zone=regions[i];
     if(all(lessThan(abs(uv-zone.xy),zone.zw))){covered=true;break;}
    }
    if(!covered)return;
   }
   vec2 d=1./vec2(textureSize(src,0));
   vec3 core=emission(uv);
   vec3 tissue=vec3(0.);
   for(int i=0;i<8;i++){
    float theta=float(i)*.785398;
    vec2 offset=vec2(cos(theta),sin(theta))*d;
    tissue+=emission(uv+offset*2.)*.09+emission(uv+offset*5.)*.035;
   }
   vec3 edge=max(tissue-core*.72,vec3(0.));
   color=vec4(edge*vec3(.42,.33,.24),0.);
  }`,
  world:`
  uniform vec4 pools[6];
  void main(){
   vec3 c=texture(src,uv).rgb;
   vec2 p=uv*param.xy;
   if(extra.x>0.){
    float y=p.y-param.w;
    vec2 track=vec2(p.x+param.z,p.y);
    if(y>=0.){
     vec4 n=texture(aux,track/256.)-.5;
     c+=n.rrr*.11;
     if(extra.z>0. && y<12.){
      float edge=smoothstep(4.,9.,y+n.b*4.);
      c=mix(vec3(.20,.245,.132)+n.g*.25,vec3(.29,.24,.18)+n.b*.20,edge);
     }
     if(extra.y>0. && abs(mod(track.x+720.,3600.)-1800.)<47. && y>14. && p.y<586.){
      float paint=1.-smoothstep(14.,16.,mod(y-14.,29.));
      c=mix(c,vec3(.73,.72,.65)+n.r*.10,paint*smoothstep(-.3,.1,n.a)*.48);
     }
    }else if(extra.y>0. && p.y<85. && c.b>c.r+.035){
     vec2 n=texture(sky,p/256.).rg;
     c+=((n.r-.5)*.06+n.g*.56)*(1.-smoothstep(38.,85.,p.y));
    }
   }
   // The puddles and their reflections come from GearLineWetRoad. This adds the
   // fine surface distortion and the light lines on top of the same water.
   if(p.y>param.w+10.)for(int i=0;i<int(extra.w);i++){
    vec2 world=vec2(p.x+param.z,p.y);
    vec2 cell=p-pools[i].xy;
    vec2 low=texture(aux,world/480.).gb-.5;
    vec2 shape=cell/(pools[i].zw*.82);
    float mask=1.-smoothstep(.55,1.0,dot(shape,shape));
    if(mask>0.){
     float t=water.x;
     vec2 wave=vec2(sin(world.x*.035+t+world.y*.56),cos(world.y*.42-t+world.x*.023));
     vec2 warp=(wave+low*3.)/param.xy;
     if(water.y>0.){
      c=mix(c,texture(src,uv+warp*.92).rgb*1.06,mask*.83);
     }
     if(water.z>0.){
      float line=sin(world.x*.107+wave.y*2.+t)+cos(world.y*.36+wave.x*2.-t);
      c+=mask*vec3(.065,.091,.105)*pow(max(0.,1.-abs(line)),3.);
     }
    }
   }
   color=vec4(max(c,vec3(0.)),1.);
  }`,
  front:`void main(){color=texture(src,uv);}`,
  shadow:`void main(){
   vec2 p=2.*uv-1.;
   float a=exp(-dot(p*p,vec2(4.,24.)));
   // Contact only. The directional silhouette comes from GearLineShadows.
   color=vec4(.015,.019,.024,.77*a);
  }`,
  rim:`void main(){
   vec2 stepUV=param.xy;
   float a=texture(src,uv).a;
   float edge=max(0.,a-texture(src,uv+stepUV*vec2(param.z,-1.)).a);
   color=vec4(mix(vec3(.51,.71,1.),vec3(1.,.82,.52),param.w)*edge*(1.-uv.y)*.65,0.);
  }`,
  cloud:`void main(){
   vec2 p=uv*2.-1.;
   float r=dot(p,p);
   float depth=sqrt(max(0.,1.-r));
   float falloff=depth*depth*depth*exp(-r*2.)/(1.+extra.x*extra.x);
   color=vec4(param.rgb*param.a*falloff,0.);
  }`,
  threshold:`void main(){
   vec3 c=texture(src,uv).rgb;
   float l=max(max(c.r,c.g),c.b);
   color=vec4(c*smoothstep(.74,1.14,l),1.);
  }`,
  blur:`void main(){
   vec2 d=param.xy;
   color=.227027*texture(src,uv);
   color+=.316216*(texture(src,uv+d*1.384615)+texture(src,uv-d*1.384615));
   color+=.070270*(texture(src,uv+d*3.230769)+texture(src,uv-d*3.230769));
  }`,
  present:`void main(){
   vec2 p=vec2(uv.x,1.-uv.y);
   vec3 c=texture(src,p).rgb;
   if(param.x>0.)c+=.43*texture(aux,p).rgb;
   if(param.y>0.){
    // Reinhard shoulder above middle grey, in linear light.
    vec3 h=max(c*c-.32,0.);
    c=sqrt(min(c*c,vec3(.32))+h/(1.+h/.68));
   }
   color=vec4(c,1.);
  }`
 };
 function create(){
  const output=document.createElement('canvas'),layer=document.createElement('canvas');
  const ctx=layer.getContext('2d'),world=document.createElement('canvas').getContext('2d');
  const gl=output.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:true});
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('WebGL2 HDR indisponível');
  const programs={},textures=[],targets=[],sprites=new Map(),materials=new Map();
  function shader(type,source){
   const s=gl.createShader(type);
   gl.shaderSource(s,source);gl.compileShader(s);
   return s;
  }
  const vs=shader(gl.VERTEX_SHADER,vertex);
  const pending=new Map();
  let checkFrame=true;
  // Submit all links before waiting for a compiler result.
  let prepared=null;
  function prepare(q){
   if(prepared&&features.every(k=>q[k]===prepared[k]))return;
   prepared=q;
   for(const name of passes(q)){
    if(programs[name]||pending.has(name))continue;
    const p=gl.createProgram(),fs=shader(gl.FRAGMENT_SHADER,header+shaders[name]);
    gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
    pending.set(name,{p,fs});
   }
  }
  function program(name){
   if(programs[name])return programs[name];
   const {p,fs}=pending.get(name);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||gl.getShaderInfoLog(fs)||gl.getShaderInfoLog(vs));
   pending.delete(name);gl.deleteShader(fs);checkFrame=true;
   gl.useProgram(p);
   const u={p};
   for(const key of ['param','extra','transform','water'])u[key]=gl.getUniformLocation(p,key);
   ['src','aux','sky'].forEach((k,i)=>gl.uniform1i(gl.getUniformLocation(p,k),i));
   if(name==='world')u.pools=gl.getUniformLocation(p,'pools[0]');
   if(name==='scatter')u.regions=gl.getUniformLocation(p,'regions[0]');
   return programs[name]=u;
  }
  function texture(repeat=false){
   const t=gl.createTexture();textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
   return t;
  }
  function bind(t,i=0){
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
  }
  function tile(data){
   const t=texture(true);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
   return t;
  }
  function target(){
   const t={tex:texture(),fbo:gl.createFramebuffer()};targets.push(t);return t;
  }
  function allocate(t,w,h){
   if(t.w===w&&t.h===h)return;
   checkFrame=true;t.w=w;t.h=h;bind(t.tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer HDR incompleto');
  }
  const scene=target(),a=target(),b=target(),source=texture(),layerTexture=texture();
  let atlas,stars;
  const full=[1,0,0,0,1,0,0,0,1],zero=[0,0,0,0];
  function quad(name,dest,src,param=zero,extra=zero,matrix=full,water=zero){
   gl.bindFramebuffer(gl.FRAMEBUFFER,dest?.fbo??null);
   gl.viewport(0,0,dest?.w??output.width,dest?.h??output.height);
   const u=program(name);
   gl.useProgram(u.p);bind(src);
   gl.uniformMatrix3fv(u.transform,false,matrix);
   gl.uniform4fv(u.param,param);gl.uniform4fv(u.extra,extra);gl.uniform4fv(u.water,water);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  const uploadSizes=new WeakMap();
  function upload(t,img){
   bind(t);
   const size=uploadSizes.get(t);
   if(size&&size.width===img.width&&size.height===img.height){
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,img);
    return;
   }
   checkFrame=true;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   uploadSizes.set(t,{width:img.width,height:img.height});
  }
  // Material maps are built once per original, never from the customized paint.
  function material(body,id){
   if(!materials.has(body)){
    const tmp=document.createElement('canvas');
    const w=tmp.width=512,h=tmp.height=Math.round(w*body.naturalHeight/body.naturalWidth);
    const context=tmp.getContext('2d',{willReadFrequently:true});
    context.drawImage(body,0,0,w,h);
    const bytes=root.GearLineMaterials.derive(w,h,context.getImageData(0,0,w,h).data,id);
    gl.activeTexture(gl.TEXTURE0);
    const tex=texture();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    materials.set(body,tex);
   }
   return materials.get(body);
  }
  const regions=new Float32Array(16*4),pools=new Float32Array(6*4);
  function draw(base,f){
   const {width,height}=f.world.canvas,{W,H,q,scroll,top,night,forest,street}=f;
   const w=width,h=height;
   prepare(q);
   if(output.width!==w||output.height!==h){output.width=w;output.height=h}
   allocate(scene,w,h);
   upload(source,f.world.canvas);
   const wet=night&&(q.refraction||q.caustics);
   if((q.noise||wet)&&!atlas){atlas=tile(root.GearLineNoise.atlas());stars=tile(root.GearLineNoise.sky())}
   bind(atlas||null,1);bind(stars||null,2);
   let pooled=0;
   if(wet)for(const p of f.puddles||[]){
    if(pooled===6)break;
    pools.set([p.x-f.origin,p.y,p.rx,p.ry],4*pooled++);
   }
   if(pooled){const u=program('world');gl.useProgram(u.p);gl.uniform4fv(u.pools,pools)}
   quad('world',scene,source,[W,H,scroll,top],[+q.noise,+night,+forest,pooled],full,[f.time,+q.refraction,+q.caustics,0]);
   function rect(x,y,rx,ry){return [2*rx/W,0,0,0,2*ry/H,0,(x-rx)/W,(y-ry)/H,1]}
   gl.enable(gl.BLEND);
   if(q.bloom&&f.lamps){
    gl.blendFunc(gl.ONE,gl.ONE);
    for(let x=271-f.lamp;x<W+24;x+=600){
     quad('cloud',scene,null,[1,.67,.32,1.75],zero,rect(x,77,15,6));
    }
   }
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   if(q.shadow)for(const car of f.cars){
    quad('shadow',scene,null,[-car.light*.22,0,0,0],zero,rect(car.x,car.y,car.size*.72,car.size*.078));
   }
   // Retain the original background for glass instead of copying the HDR framebuffer.
   const foreground=q.refraction?layerTexture:source;
   upload(foreground,layer);quad('front',scene,foreground);
   if(q.materials||q.refraction){
    bind(foreground,1);bind(source,2);
    for(const c of f.cars){
     const {body,m,bw,bh,light}=c;
     // Opponent ahead presents its rear lamps. A following car presents its headlights.
     let nearest=Infinity,lamp=zero;
     for(const other of f.cars){
      if(other===c)continue;
      const rear=other.x>c.x;
      const dx=(other.x+(rear?-.46:.46)*other.size-c.x)/c.size;
      const dy=(other.y-c.y)/c.size;
      const dist=Math.hypot(dx,dy);
      if(dist<nearest){
       nearest=dist;
       lamp=[dx,dy,rear?(other.braking ? .70 : .16):.60,+rear];
      }
     }
     quad('surface',scene,material(body,c.id),[+q.materials,+q.refraction,light,0],lamp,
      [m.a*bw/width,m.b*bw/height,0,m.c*bh/width,m.d*bh/height,0,m.e/width,m.f/height,1],[w,h,0,0]);
    }
   }
   gl.blendFunc(gl.ONE,gl.ONE);
   if(q.rim)for(const c of f.cars){
    const {body,m,bw,bh,light}=c;
    if(!sprites.has(body)){
     const t=texture();upload(t,body);sprites.set(body,t);
    }
    quad('rim',scene,sprites.get(body),[1.35/c.size,1.35*bw/(c.size*bh),light,street?1:0],zero,
     [m.a*bw/width,m.b*bw/height,0,m.c*bh/width,m.d*bh/height,0,m.e/width,m.f/height,1],[w,h,0,0]);
   }
   for(const [x,y,rx,ry,rgb,alpha,depth] of f.clouds){
    quad('cloud',scene,null,[...rgb,alpha],[depth,0,0,0],rect(x,y,rx,ry));
   }
   gl.disable(gl.BLEND);
   const composite=scene.tex;
   if(q.scatter){
    allocate(a,Math.ceil(w/2),Math.ceil(h/2));
    const u=program('scatter');
    gl.useProgram(u.p);
    let count=0;
    for(const {x,y,size} of f.cars){
     if(count===16)break;
     regions.set([(x-.472*size)/W,(y-.195*size)/H,.11*size/W,.163*size/H,
      (x+.45*size)/W,(y-.17*size)/H,.06*size/W,.082*size/H],count*4);
     count+=2;
    }
    gl.uniform4fv(u.regions,regions);
    // Reuse the half-resolution bloom target for the diffuse contribution.
    quad('scatter',a,scene.tex,[count,0,0,0]);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    quad('front',scene,a.tex);
    gl.disable(gl.BLEND);
   }
   if(q.bloom){
    const halfW=Math.ceil(w/2),halfH=Math.ceil(h/2);
    allocate(a,halfW,halfH);allocate(b,halfW,halfH);
    quad('threshold',a,composite);
    quad('blur',b,a.tex,[1.5/halfW,0,0,0]);
    quad('blur',a,b.tex,[0,1.5/halfH,0,0]);
   }
   bind(q.bloom?a.tex:null,1);
   quad('present',null,composite,[+q.bloom,+q.tone,0,0]);
   if(gl.isContextLost()||(checkFrame&&gl.getError()!==gl.NO_ERROR))throw Error('Falha na composição');
   checkFrame=false;
   if(f.scale<1)base.imageSmoothingQuality='low';
   base.drawImage(output,0,0,base.canvas.width,base.canvas.height);
  }
  function dispose(){
   for(const t of textures)gl.deleteTexture(t);
   for(const t of targets)gl.deleteFramebuffer(t.fbo);
   for(const u of Object.values(programs))gl.deleteProgram(u.p);
   for(const {p,fs} of pending.values()){gl.deleteProgram(p);gl.deleteShader(fs)}
   gl.deleteShader(vs);output.width=layer.width=world.canvas.width=1;
  }
  return {draw,ctx,world,dispose,prepare};
 }

 let renderer,blocked=false,last=0,slow=0,scale=1,stable=0;
 function release(){
  renderer?.dispose();renderer=null;last=slow=0;
 }
 root.addEventListener('gearline-graphics',()=>{
  blocked=false;last=slow=stable=0;scale=1;root.GearLineGraphics.status('');
  if(!quality(root.GearLineGraphics.current(),false,true))release();
 });
 function fail(reason){
  blocked=true;release();
  root.GearLineGraphics.status('Canvas 2D ativo. '+reason);
 }
 function begin(base,W,H,t,reduce,blur){
  if(blocked)return null;
  const flags=root.GearLineGraphics?.current();
  if(!flags||!features.some(k=>flags[k]))return null;
  const q=quality(flags,reduce,blur);
  if(!q)return null;
  ({slow,scale,stable}=adaptiveFrame({slow,scale,stable},last?t-last:Infinity));
  last=t;
  if(slow>=24){fail('Desempenho abaixo do necessário.');return null}
  try{
   renderer??=create();
   const {ctx}=renderer,world=scale<1?renderer.world:base;
   const width=Math.max(1,Math.round(base.canvas.width*scale));
   const height=Math.max(1,Math.round(base.canvas.height*scale));
   for(const layer of [ctx,world]){
    if(layer.canvas.width!==width||layer.canvas.height!==height){
     layer.canvas.width=width;layer.canvas.height=height;
    }
    if(layer===ctx){layer.resetTransform();layer.clearRect(0,0,width,height)}
    layer.setTransform(width/W,0,0,height/H,0,0);
    layer.imageSmoothingQuality=scale<1?'low':'high';
   }
   const f={ctx,world,W,H,q,scale,cars:[],clouds:[],base,time:reduce?0:t*.001};
   world.lampEmitters=false;
   ctx.gearFrame=f;
   return f;
  }catch(e){console.warn(e);fail('WebGL2 HDR indisponível.');return null}
 }
 function sprite(ctx,body,bw,bh,x,y,size,braking,id){
  const f=ctx.gearFrame;
  if(!f||(!f.q.rim&&!f.q.shadow&&!f.q.materials&&!f.q.refraction&&!f.q.scatter))return;
  // Light points towards the nearest street lamp. Cast its shadow away.
  const dx=f.street?Math.sin((271-f.lamp-x)*Math.PI/300):.65;
  f.cars.push({id,body,bw,bh,m:ctx.getTransform(),x,y,size,braking,light:dx});
 }
 function vapor(f,fx,origin,y,model,width,pipe,nitro,t){
  if(!f?.q.vapor)return;
  for(const p of fx?.smoke??[]){
   const age=p.age/1.28,r=10+p.r*Math.sqrt(age)*2.3;
   const x=origin+(.5-model.wheels[p.axle].axle/model.width)*(p.width??width)+p.x;
   f.clouds.push([x,(p.y??y)-6-p.age*p.lift,r,r*.8,[.78,.83,.88],.064*p.alpha*(1-age)**1.5,age+.2*(p.axle%2)]);
  }
  if(nitro)for(let i=0;i<12;i++){
   const a=(t/210+i/12)%1;
   f.clouds.push([pipe.x-47*a,pipe.y+Math.sin(i*7)*a*6,10+6*a,4+5*a,[.25,.61,1.],.57*(1-a),a]);
  }
 }
 function finish(f){
  if(!f)return;
  const {ctx,base}=f;
  f.lamps=f.world.lampEmitters;
  ctx.gearFrame=null;
  base.save();base.resetTransform();
  try{renderer.draw(base,f)}
  catch(e){
   const {width,height}=base.canvas;
   if(f.world!==base)base.drawImage(f.world.canvas,0,0,width,height);
   base.drawImage(ctx.canvas,0,0,width,height);console.warn(e);fail('Efeitos desativados por falha gráfica.');
  }finally{base.restore()}
 }
 function warmup(){
  const settings=root.GearLineGraphics;
  if(!settings||blocked||typeof GearLineSettings==='undefined')return;
  const q=quality(settings.current(),GearLineSettings.reduceMotion,GearLineSettings.blur);
  if(!q)return;
  try{
   renderer??=create();
   renderer.prepare(q);
   if((q.noise||q.refraction||q.caustics)&&root.requestIdleCallback){
    const current=renderer;
    root.requestIdleCallback(()=>{
     if(current!==renderer||blocked)return;
     root.GearLineNoise.atlas();
     if(q.noise)root.GearLineNoise.sky();
    });
   }
  }catch(e){console.warn(e);fail('WebGL2 HDR indisponível.')}
 }
 // The settings dialog and the initial menu are safe opportunities to queue compilation.
 root.document?.getElementById('gameSettings')?.addEventListener('close',warmup);
 root.addEventListener('load',warmup,{once:true});
 root.GearLineRender={begin,sprite,vapor,finish};
})(globalThis);
