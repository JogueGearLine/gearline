// Optional scene compositor. All coordinate inputs use the game's top-left origin.
(function(root){
 'use strict';
 const features=['tone','bloom','noise','rim','shadow','vapor'];
 function quality(flags,reduce,blur){
  const q={};
  for(const name of features)q[name]=flags?.[name]===true;
  if(reduce)q.vapor=false;
  if(reduce||!blur)q.bloom=false;
  return features.some(k=>q[k])?q:null;
 }
 function slowFrames(previous,ms){
  if(!Number.isFinite(ms)||ms<=0||ms>3000)return 0;
  return ms>40?previous+1:Math.max(0,previous-2);
 }
 if(typeof module!=='undefined'){module.exports={quality,slowFrames};return}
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
 uniform vec4 param,extra;
 `;
 const shaders={
  world:`void main(){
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
   color=vec4(max(c,vec3(0.)),1.);
  }`,
  front:`void main(){color=texture(src,uv);}`,
  shadow:`void main(){
   vec2 p=2.*uv-1.;
   float a=exp(-dot(p*p,vec2(4.,24.)));
   vec2 d=(p-vec2(param.x,.18))*vec2(1.9,2.4);
   color=vec4(.015,.019,.024,.77*a+.22*exp(-dot(d,d)));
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
  const ctx=layer.getContext('2d');
  const gl=output.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:true});
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('WebGL2 HDR indisponível');
  const programs={},textures=[],targets=[],sprites=new Map();
  function shader(type,source){
   const s=gl.createShader(type);
   gl.shaderSource(s,source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   return s;
  }
  const vs=shader(gl.VERTEX_SHADER,vertex);
  function program(name){
   if(programs[name])return programs[name];
   const p=gl.createProgram(),fs=shader(gl.FRAGMENT_SHADER,header+shaders[name]);
   gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(fs);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   gl.useProgram(p);
   const u={p};
   for(const key of ['param','extra','transform'])u[key]=gl.getUniformLocation(p,key);
   ['src','aux','sky'].forEach((k,i)=>gl.uniform1i(gl.getUniformLocation(p,k),i));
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
   t.w=w;t.h=h;bind(t.tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer HDR incompleto');
  }
  const scene=target(),a=target(),b=target(),source=texture();
  let atlas,stars;
  const full=[1,0,0,0,1,0,0,0,1],zero=[0,0,0,0];
  function quad(name,dest,src,param=zero,extra=zero,matrix=full){
   gl.bindFramebuffer(gl.FRAMEBUFFER,dest?.fbo??null);
   gl.viewport(0,0,dest?.w??output.width,dest?.h??output.height);
   const u=program(name);
   gl.useProgram(u.p);bind(src);
   gl.uniformMatrix3fv(u.transform,false,matrix);
   gl.uniform4fv(u.param,param);gl.uniform4fv(u.extra,extra);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  let sourceW=0,sourceH=0;
  function upload(t,img){
   bind(t);
   if(t===source&&sourceW===img.width&&sourceH===img.height){
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,img);
    return;
   }
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   if(t===source){sourceW=img.width;sourceH=img.height}
  }
  function draw(base,f){
   const {width:w,height:h}=base.canvas,{W,H,q,scroll,top,night,forest,street}=f;
   if(output.width!==w||output.height!==h){output.width=w;output.height=h}
   allocate(scene,w,h);
   upload(source,base.canvas);
   if(q.noise&&!atlas){atlas=tile(root.GearLineNoise.atlas());stars=tile(root.GearLineNoise.sky())}
   bind(atlas||null,1);bind(stars||null,2);
   quad('world',scene,source,[W,H,scroll,top],[+q.noise,+night,+forest,0]);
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
   upload(source,layer);quad('front',scene,source);
   gl.blendFunc(gl.ONE,gl.ONE);
   if(q.rim)for(const c of f.cars){
    const {body,m,bw,bh,light}=c;
    if(!sprites.has(body)){
     const t=texture();upload(t,body);sprites.set(body,t);
    }
    quad('rim',scene,sprites.get(body),[1.35/c.size,1.35*bw/(c.size*bh),light,street?1:0],zero,
     [m.a*bw/w,m.b*bw/h,0,m.c*bh/w,m.d*bh/h,0,m.e/w,m.f/h,1]);
   }
   for(const [x,y,rx,ry,rgb,alpha,depth] of f.clouds){
    quad('cloud',scene,null,[...rgb,alpha],[depth,0,0,0],rect(x,y,rx,ry));
   }
   gl.disable(gl.BLEND);
   if(q.bloom){
    const halfW=Math.ceil(w/2),halfH=Math.ceil(h/2);
    allocate(a,halfW,halfH);allocate(b,halfW,halfH);
    quad('threshold',a,scene.tex);
    quad('blur',b,a.tex,[1.5/halfW,0,0,0]);
    quad('blur',a,b.tex,[0,1.5/halfH,0,0]);
   }
   bind(q.bloom?a.tex:null,1);
   quad('present',null,scene.tex,[+q.bloom,+q.tone,0,0]);
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Falha na composição');
   base.drawImage(output,0,0);
  }
  function dispose(){
   for(const t of textures)gl.deleteTexture(t);
   for(const t of targets)gl.deleteFramebuffer(t.fbo);
   for(const u of Object.values(programs))gl.deleteProgram(u.p);
   gl.deleteShader(vs);output.width=layer.width=1;
  }
  return {draw,ctx,dispose};
 }

 let renderer,blocked=false,last=0,slow=0;
 function release(){
  renderer?.dispose();renderer=null;last=slow=0;
 }
 root.addEventListener('gearline-graphics',()=>{
  blocked=false;last=slow=0;root.GearLineGraphics.status('');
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
  slow=slowFrames(slow,t-last);last=t;
  if(slow>=24){fail('Desempenho abaixo do necessário.');return null}
  try{
   renderer??=create();
   const {ctx}=renderer,{width,height}=base.canvas;
   if(ctx.canvas.width!==width||ctx.canvas.height!==height){
    ctx.canvas.width=width;ctx.canvas.height=height;
   }
   ctx.resetTransform();ctx.clearRect(0,0,width,height);
   ctx.setTransform(base.getTransform());ctx.imageSmoothingQuality='high';
   const f={ctx,W,H,q,cars:[],clouds:[],base};
   base.lampEmitters=false;
   ctx.gearFrame=f;
   return f;
  }catch(e){console.warn(e);fail('WebGL2 HDR indisponível.');return null}
 }
 function sprite(ctx,body,bw,bh,x,y,size){
  const f=ctx.gearFrame;
  if(!f||(!f.q.rim&&!f.q.shadow))return;
  // Light points towards the nearest street lamp. Cast its shadow away.
  const dx=f.street?Math.sin((271-f.lamp-x)*Math.PI/300):.65;
  f.cars.push({body,bw,bh,m:ctx.getTransform(),x,y,size,light:dx});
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
  f.lamps=base.lampEmitters;
  ctx.gearFrame=null;
  base.save();base.resetTransform();
  try{renderer.draw(base,f)}
  catch(e){
   base.drawImage(ctx.canvas,0,0);console.warn(e);fail('Efeitos desativados por falha gráfica.');
  }finally{base.restore()}
 }
 root.GearLineRender={begin,sprite,vapor,finish};
})(globalThis);
