// Four-stroke engines with separate block, intake, exhaust and turbo paths.
const GearLineEngine = (() => {
 const tones={
  gol:{body:1,edge:.72,idle:15,tube:162},
  peugeot206:{body:.69,edge:.95,idle:7,tube:214},
  astra:{body:1.02,edge:.84,idle:8,tube:191},
  chevette:{body:1.13,edge:.67,idle:20,tube:142},
  lancer:{body:.91,edge:1.01,idle:6,tube:232},
  kadett:{body:1.05,edge:.78,idle:12,tube:174},
  civic:{body:.71,edge:1.13,idle:5,tube:247},
  // Straight six: three firings per turn, long pipe and a lumpy, deep idle.
  opala:{body:1.16,edge:.6,idle:11,tube:118,cylinders:6,decay:.34,notch:.42,air:960},
  omega:{body:1.02,edge:.66,idle:6,tube:136,cylinders:6,decay:.32,notch:.3,air:1120},
  // Cross-plane V8: four firings per turn, uneven between the two banks.
  maverick:{body:1.24,edge:.64,idle:13,tube:98,cylinders:8,decay:.38,notch:.46,air:880}
 };

 // Astra 2.0 8V. Model a repeating four-stroke cycle at 3000 rpm.
 // Keep turbulence and individual cylinder pressure separate from RPM.
 function astraCycle(context,voices,output,gain,filter){
  const rate=48000,period=480,count=128;
  const samples=context.createBuffer(3,period*count,rate);
  const tail=samples.getChannelData(0),air=samples.getChannelData(1);
  const runners=samples.getChannelData(2);
  let seed=2011;
  function noise(){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return seed/2147483648-1;
  }
  const pressure=[1,.94,1.035,.97]; // firing order 1, 3, 4, 2
  for(let n=0;n<count;n++){
   const amp=pressure[n%4]*(1+.095*noise());
   const start=n*period+Math.round(9*noise());
   for(let j=0;j<period*2;j++){
    const i=(start+j+tail.length)%tail.length,t=j/period;
    const puff=(1-Math.exp(-65*t))*Math.exp(-7*t);
    tail[i]+=amp*(puff*(1-5*t)+.19*Math.sin(11*t)*Math.exp(-3*t)+.25*puff*noise());
    air[i]+=amp*(.13+.95*puff)*noise();
   }
  }
  // Unequal runner lengths change pulse shape without detuning the crank.
  // Generate after the baseline layers to preserve the original idle.
  for(let n=0;n<count;n++){
   const start=n*period+[0,23,-8,13][n%4]+Math.round(6*noise());
   const strength=[1,-.72,.54,-.88][n%4]+.44*noise();
   for(let j=0;j<period;j++){
    const t=j/period;
    runners[(start+j+tail.length)%tail.length]=strength*Math.sin(10*t)*Math.exp(-5*t);
   }
  }
  const source=context.createBufferSource(),split=context.createChannelSplitter(3);
  source.buffer=samples;source.loop=true;source.connect(split);voices.push(source);
  const body=gain(0),breath=gain(0),intake=filter('bandpass',530,1.1);
  const growl=gain(0),manifold=filter('bandpass',390,.95);
  split.connect(manifold,2);
  manifold.connect(growl).connect(output);
  const pipe=filter('peaking',158,1.15);
  pipe.gain.value=4;
  split.connect(pipe,0);
  // A fixed intake resonance lets successive harmonics pass through it
  // as the engine climbs. Only open this band under load.
  const throat=filter('peaking',685,1.35);
  throat.gain.value=0;
  pipe.connect(filter('lowpass',850,.45)).connect(throat).connect(body).connect(output);
  // Diffuse reflection from the silencer, delayed independently of crank speed.
  const reflection=context.createDelay(.02),returnLevel=gain(0);
  reflection.delayTime.value=.00465;
  split.connect(reflection,0);
  reflection.connect(filter('lowpass',1250,.6)).connect(returnLevel).connect(output);
  split.connect(intake,1);
  const rasp=filter('bandpass',1780,.82);
  split.connect(rasp,1);
  rasp.connect(gain(.21)).connect(breath);
  intake.connect(breath).connect(output);
  return (now,firing,attack,load,rev,idle,sport)=>{
   const x=Math.max(0,Math.min(1,(firing*30-3700)/1700));
   const high=x*x*(3-2*x);
   growl.gain.setTargetAtTime(high*(.075+.245*load),now,.036);
   source.playbackRate.setTargetAtTime(firing/100,now,attack);
   throat.gain.setTargetAtTime(high*(1.3+2.1*load),now,.052);
   returnLevel.gain.setTargetAtTime(high*(.054+.062*load),now,.058);
   body.gain.setTargetAtTime((.26+.12*idle+.36*load+.06*rev+(sport?.16:0))*(1-.23*high),now,.032);
   intake.frequency.setTargetAtTime(430+355*rev+115*load,now,.047);
   breath.gain.setTargetAtTime((.23+.32*rev+load*(.94+1.1*rev))*(1-.3*high),now,.027);
  };
 }

 // Synchronized exhaust and air tracks, one combustion per 480 samples at 3000 rpm.
 function pressureTracks(context,voices,peugeot){
  const period=480,count=192;
  const buffer=context.createBuffer(2,period*count,48000);
  const gas=buffer.getChannelData(0),flow=buffer.getChannelData(1);
  let seed=peugeot?2005:1994;
  const strengths=peugeot?[1,.97,1.04,.94]:[1,.86,1.06,.93];
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
  for(let n=0;n<count;n++){
   const offset=n*period+Math.round((peugeot?5:8)*rand());
   const pressure=strengths[n%4]*(1+(peugeot ? .075 : .12)*rand());
   for(let j=0;j<period*2;j++){
    const t=j/period,i=(offset+j+gas.length)%gas.length;
    const puff=(1-Math.exp(-36*t))*Math.exp(-5.4*t);
    gas[i]+=pressure*(peugeot
     ? puff*(1-5*t)+.26*Math.sin(7.7*t)*Math.exp(-2.9*t)
     : puff*(1-4.6*t)+.27*Math.sin(6.28*t)*Math.exp(-2.6*t));
    flow[i]+=pressure*(.09+puff)*rand();
   }
  }
  const source=context.createBufferSource(),split=context.createChannelSplitter(2);
  source.buffer=buffer;source.loop=true;source.connect(split);voices.push(source);
  return {source,split};
 }

 // 206 1.6 16V. The upper intake band opens gradually under load.
 function peugeotCycle(context,voices,output,gain,filter){
  const {source,split}=pressureTracks(context,voices,true);
  const exhaust=gain(0),intake=gain(0),air=gain(0);
  const pipe=filter('peaking',185,1.05),box=filter('bandpass',550,1.42);
  pipe.gain.value=3;
  split.connect(pipe,0);
  pipe.connect(filter('lowpass',710,.58)).connect(exhaust).connect(output);
  split.connect(box,0);
  box.connect(intake).connect(output);
  const rush=filter('bandpass',890,.85);
  split.connect(rush,1);
  rush.connect(filter('lowpass',1650,.52)).connect(air).connect(output);
  return (now,firing,attack,load,rev,idle,sport)=>{
   const x=Math.min(1,Math.max(0,(firing*30-3250)/2350));
   const high=x*x*(3-2*x);
   source.playbackRate.setTargetAtTime(firing/100,now,attack);
   exhaust.gain.setTargetAtTime(.2+.09*idle+(.24+.05*high)*load+.04*rev+(sport ? .12 : 0),now,.044);
   box.frequency.setTargetAtTime(455+170*high+52*load,now,.055);
   intake.gain.setTargetAtTime(.04+load*(.14+.24*high),now,.025);
   air.gain.setTargetAtTime(.13+.13*rev+load*(.38+.89*rev),now,.032);
  };
 }

 // Kadett GSi 2.0 MPFI, heard from the cabin.
 function kadettCycle(context,voices,output,gain,filter){
  const {source,split}=pressureTracks(context,voices,false);
  const exhaust=gain(0),intake=gain(0),air=gain(0);
  const cabin=filter('peaking',132,1.23),inlet=filter('bandpass',405,1.36);
  cabin.gain.value=4.2;
  split.connect(cabin,0);
  cabin.connect(filter('lowpass',635,.52)).connect(exhaust).connect(output);
  split.connect(inlet,0);
  inlet.connect(intake).connect(output);
  const rush=filter('bandpass',535,.76);
  split.connect(rush,1);
  rush.connect(filter('lowpass',1330,.45)).connect(air).connect(output);
  return (now,firing,attack,load,rev,idle,sport)=>{
   source.playbackRate.setTargetAtTime(firing/100,now,attack);
   exhaust.gain.setTargetAtTime(.23+.15*idle+.32*load+.085*rev+(sport ? .13 : 0),now,load ? .034 : .068);
   inlet.frequency.setTargetAtTime(320+165*rev+57*load,now,.065);
   intake.gain.setTargetAtTime(.05+load*(.16+.49*rev),now,.023);
   air.gain.setTargetAtTime(.16+.16*rev+load*(.67+1.03*rev),now,.035);
  };
 }

 // Gol AP 1.8. A pressure pulse followed by a weaker rarefaction drives
 // fixed exhaust resonances. Only the firing interval scales with rpm.
 function golCycle(context,voices,output,gain,filter){
  const period=480,count=160;
  const buffer=context.createBuffer(2,period*count,48000);
  const pulses=buffer.getChannelData(0),air=buffer.getChannelData(1);
  let seed=1987,drift=0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
  for(let n=0;n<count;n++){
   drift=.72*drift+.12*random();
   const pressure=[1,.84,1.1,.96][n%4]*(1+drift+.15*random());
   const start=n*period+Math.round(10*random());
   for(let j=0;j<period;j++){
    const t=j/period,i=(start+j+pulses.length)%pulses.length;
    const wave=(1-Math.exp(-75*t))*Math.exp(-8.5*t);
    pulses[i]+=pressure*(wave-.25*Math.exp(-72*(t-.26)**2)*Math.min(1,30*t));
    air[i]+=pressure*(.06+wave)*random();
   }
  }
  const source=context.createBufferSource(),split=context.createChannelSplitter(2);
  source.buffer=buffer;source.loop=true;source.connect(split);voices.push(source);
  const bass=filter('peaking',76,1.05),pipe=filter('peaking',117,1.45);
  bass.gain.value=2.6;pipe.gain.value=2.1;
  const tail=gain(0),throat=gain(0),breath=gain(0);
  const low=filter('lowpass',420,.62),inlet=filter('bandpass',450,1.2);
  split.connect(bass,0);
  bass.connect(pipe).connect(filter('highpass',48,.6)).connect(low).connect(tail).connect(output);
  split.connect(inlet,0);
  inlet.connect(throat).connect(output);
  const turbulence=filter('bandpass',740,.8);
  split.connect(turbulence,1);
  turbulence.connect(filter('lowpass',1510,.55)).connect(breath).connect(output);
  return (now,firing,attack,load,rev,idle,sport)=>{
   source.playbackRate.setTargetAtTime(firing/100,now,attack);
   low.frequency.setTargetAtTime(290+160*rev+125*load+(sport?260:0),now,.042);
   const rise=Math.min(1,Math.max(0,(firing-115)/78));
   tail.gain.setTargetAtTime(.25+.07*idle+.19*load+.10*rev+rise*(.13+.21*load)+(sport ? .13 : 0),now,.04);
   inlet.frequency.setTargetAtTime(370+245*rev,now,.045);
   throat.gain.setTargetAtTime(.045+load*(.09+.17*rev),now,.021);
   breath.gain.setTargetAtTime(.19+.21*rev+load*(.74+1.2*rev),now,.033);
  };
 }

 // One voice per engine, from its own firing pulses. fire: strength of each
 // cylinder in firing order. uneven: how much one cycle differs from the next.
 // low and high: exhaust resonances in Hz and their gain in dB. thin: what the
 // pipe takes from the bottom. dark: where the silencer closes. box: intake
 // resonance at idle and its climb. bite: intake under load. hiss: turbo air.
 const voicesOf={
  // Big eight-valve four: hoarse and short of breath at the top.
  ap:{fire:[1,.7,1.2,.84],uneven:.24,low:[96,9],high:[345,11],thin:40,dark:520,box:[340,120],bite:.14,air:.5,hiss:0,tail:7,level:.72},
  // Small carburettor engine: thin, rattling, never even.
  chevette:{fire:[1,.5,1.3,.62],uneven:.34,low:[190,8],high:[720,13],thin:130,dark:900,box:[560,90],bite:.1,air:.3,hiss:0,tail:11,level:.9},
  // Sixteen valves: metallic, opens up as it climbs.
  c20xe:{fire:[1,.93,1.05,.96],uneven:.1,low:[260,5],high:[1080,14],thin:170,dark:1700,box:[700,700],bite:.42,air:.75,hiss:0,tail:7,level:.75},
  // The road Civic: quiet, smooth, a little nasal.
  civic:{fire:[1,.98,1.02,.99],uneven:.05,low:[205,9],high:[560,10],thin:110,dark:760,box:[520,420],bite:.25,air:.35,hiss:0,tail:5,level:.5},
  // High-revving: clean, hard and shrill.
  k20:{fire:[1,.98,1.02,.99],uneven:.04,low:[420,7],high:[1750,15],thin:260,dark:2900,box:[980,1500],bite:.55,air:.8,hiss:0,tail:6,level:.8},
  // Straight six, 4.1 litres: deep, lumpy, slow pulses.
  opala:{fire:[1,.74,1.14,.8,1.2,.76],uneven:.24,low:[68,10],high:[205,8],thin:28,dark:300,box:[230,90],bite:.1,air:.3,hiss:0,tail:4,level:.58},
  // The same six with fuel injection and a quiet executive pipe: even and round.
  omega:{fire:[1,.9,1.07,.93,1.08,.91],uneven:.1,low:[84,10],high:[260,8],thin:34,dark:410,box:[270,160],bite:.13,air:.28,hiss:0,tail:4.2,level:.54},
  // American V8: a low gallop at idle that fills up into a roar.
  maverick:{fire:[1,.62,1.12,1.3,.68,1.18,.56,1.06],uneven:.2,low:[62,11],high:[190,10],thin:24,dark:360,box:[205,110],bite:.16,air:.34,hiss:0,tail:3.6,level:.6},
  // Smooth turbo six.
  '2jz':{fire:[1,.98,1.02,.97,1.01,.99],uneven:.05,low:[165,10],high:[640,9],thin:70,dark:820,box:[430,360],bite:.2,air:.3,hiss:1.5,tail:4.4,level:.48},
  // Turbo four behind a big pipe: muffled thump below, turbine air above.
  '4b11t':{fire:[1,.52,1.24,.66],uneven:.12,low:[74,13],high:[230,5],thin:30,dark:270,box:[210,90],bite:.07,air:.16,hiss:2.3,tail:5,level:.62}
 };
 function voiceCycle(spec){
  const cylinders=spec.fire.length;
  return (context,voices,output,gain,filter)=>{
   const period=480,count=cylinders*32,buffer=context.createBuffer(2,period*count,48000);
   const gas=buffer.getChannelData(0),flow=buffer.getChannelData(1);
   let seed=spec.low[0]*7919;
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
   for(let n=0;n<count;n++){
    const start=n*period+Math.round(18*spec.uneven*rand()),amp=spec.fire[n%cylinders]*(1+spec.uneven*rand());
    for(let j=0;j<period*2;j++){
     const t=j/period,i=(start+j+gas.length)%gas.length,puff=(1-Math.exp(-50*t))*Math.exp(-spec.tail*t);
     gas[i]+=amp*(puff*(1-4.8*t)+.2*Math.sin(8*t)*Math.exp(-3*t));
     flow[i]+=amp*(.08+puff)*rand();
    }
   }
   const source=context.createBufferSource(),split=context.createChannelSplitter(2);
   source.buffer=buffer;source.loop=true;source.connect(split);voices.push(source);
   const low=filter('peaking',spec.low[0],1.3),high=filter('peaking',spec.high[0],1.5),dark=filter('lowpass',spec.dark,.6);
   const thin=filter('highpass',spec.thin,.7),mix=gain(spec.level);
   low.gain.value=spec.low[1];high.gain.value=spec.high[1];
   const exhaust=gain(0),intake=gain(0),breath=gain(0),turbine=gain(0);
   split.connect(thin,0);thin.connect(low).connect(high).connect(dark).connect(exhaust).connect(mix).connect(output);
   const box=filter('bandpass',spec.box[0],1.5),rush=filter('bandpass',spec.box[0]*1.8,.8),hiss=filter('bandpass',2600,.9);
   split.connect(box,0);box.connect(intake).connect(mix);
   split.connect(rush,1);rush.connect(breath).connect(mix);
   split.connect(hiss,1);hiss.connect(turbine).connect(mix);
   return (now,firing,attack,load,rev,idle,sport,boost=0)=>{
    source.playbackRate.setTargetAtTime(firing/100,now,attack);
    dark.frequency.setTargetAtTime(spec.dark*(.8+.45*rev+.35*load+(sport?.3:0)),now,.045);
    exhaust.gain.setTargetAtTime(.27+.13*idle+.3*load+.07*rev+(sport?.12:0),now,.038);
    box.frequency.setTargetAtTime(spec.box[0]+spec.box[1]*rev,now,.05);
    rush.frequency.setTargetAtTime(1.8*(spec.box[0]+spec.box[1]*rev),now,.05);
    intake.gain.setTargetAtTime(.04+load*spec.bite*(.5+rev),now,.024);
    breath.gain.setTargetAtTime(spec.air*(.12+.15*rev+load*(.4+.9*rev)),now,.03);
    turbine.gain.setTargetAtTime(spec.hiss*boost*(.5+.8*rev),now,.07);
   };
  };
 }
 const cycles={gol:golCycle,peugeot206:peugeotCycle,kadett:kadettCycle,astra:astraCycle,
  chevette:voiceCycle(voicesOf.chevette),opala:voiceCycle(voicesOf.opala),omega:voiceCycle(voicesOf.omega),maverick:voiceCycle(voicesOf.maverick),lancer:voiceCycle(voicesOf['4b11t']),civic:voiceCycle(voicesOf.civic)};
 // Swaps follow the installed engine, whatever car it sits in.
 const swaps={
  ap:{body:1,edge:.72,idle:15,tube:162,cycle:voiceCycle(voicesOf.ap)},
  tu5:{...tones.peugeot206,cycle:peugeotCycle},
  c20ne:{...tones.kadett,cycle:kadettCycle},
  chevette:{body:1.13,edge:.58,idle:24,tube:128,decay:.46,notch:.59,air:890,wobble:4.7,cycle:cycles.chevette},
  c20xe:{body:.92,edge:1.13,idle:11,tube:198,decay:.22,notch:.58,air:1820,cycle:voiceCycle(voicesOf.c20xe)},
  k20:{body:.75,edge:.89,idle:6,tube:269,decay:.19,notch:.09,air:2350,cycle:voiceCycle(voicesOf.k20)},
  opala:{...tones.opala,cycle:cycles.opala},
  omega:{...tones.omega,cycle:cycles.omega},
  maverick:{...tones.maverick,cycle:cycles.maverick},
  '2jz':{body:.95,edge:.63,idle:4,tube:165,decay:.40,notch:.14,air:1120,cylinders:6,spool:470,cycle:voiceCycle(voicesOf['2jz'])},
  '4b11t':{body:.78,edge:1.03,idle:8,tube:229,decay:.31,notch:.74,air:1640,spool:695,cycle:cycles.lancer}
 };
 // Turbo air is heard only at high speed: silent up to 100 km/h, whole at 140.
 const turboAir=speed=>Math.min(1,Math.max(0,(speed-100)/40));
 function create(context,model,output,fxOutput){
  const swap=Object.hasOwn(swaps,model.motor)?swaps[model.motor]:null;
  const tone=swap??tones[model.id]??tones.gol;
  const voices=[];
  function gain(value){
   const node=context.createGain();
   node.gain.value=value;
   return node;
  }
  function filter(type,frequency,q){
   const node=context.createBiquadFilter();
   node.type=type;
   node.frequency.value=frequency;
   node.Q.value=q;
   return node;
  }
  function oscillator(type){
   const node=context.createOscillator();
   node.type=type;
   voices.push(node);
   return node;
  }
  function pulse(decay,notch){
   const osc=oscillator('sine');
   const real=new Float32Array(23),imag=new Float32Array(23);
   for(let h=1;h<real.length;h++){
    const amplitude=Math.exp(-(h-1)*decay)*(1+notch*Math.cos(h*1.72));
    real[h]=amplitude*Math.cos(h*.55);
    imag[h]=amplitude*Math.sin(h*.55);
   }
   osc.setPeriodicWave(context.createPeriodicWave(real,imag));
   return osc;
  }

  const master=gain(0),cutoff=filter('lowpass',1300,.57);
  cutoff.connect(master).connect(output);
  const cycleFactory=swap?swap.cycle:Object.hasOwn(cycles,model.id)?cycles[model.id]:null;
  const cycle=cycleFactory?.(context,voices,cutoff,gain,filter);
  const exhaust=pulse(tone.decay??.28,tone.notch??.29),exhaustGain=gain(0);
  const pipe=filter('peaking',tone.tube,.82);
  pipe.gain.value=3.8;
  exhaust.connect(pipe).connect(exhaustGain).connect(cutoff);

  // Block runs at crankshaft frequency regardless of cylinder count.
  const block=pulse(.72,.15),blockGain=gain(0);
  block.connect(blockGain).connect(cutoff);
  const intake=pulse(.16,.43),intakeGain=gain(0);
  intake.connect(filter('highpass',340,.78)).connect(intakeGain).connect(cutoff);

  const gritFilter=filter('bandpass',tone.air??1480,.86);
  gritFilter.connect(cutoff);
  const grit=GearLineAudio.layer('air',gritFilter);

  const wobble=oscillator('sine'),wobbleGain=gain(0);
  wobble.frequency.value=swap?(swap.wobble??6.2):model.id==='chevette'?4.7:6.2;
  wobble.connect(wobbleGain).connect(exhaust.frequency);
  wobbleGain.connect(block.frequency);
  let turbo=null;
  if(model.turboAvailable||model.factoryTurbo){
   const whistle=oscillator('sine'),whistleGain=gain(0);
   whistle.connect(whistleGain).connect(fxOutput);
   turbo={whistle,whistleGain,volume:.025};
  }
  for(const voice of voices)voice.start();
  let previousGear=null,previousBoost=0,shiftUntil=0,limitStart=null;

  function update({rpm,gear,shiftLock=0,speed=0,limiterActive,revCut},throttle,active,boost,sport,revLimit=model.maxRpm){
   const now=context.currentTime;
   if(!active){
    master.gain.setTargetAtTime(0,now,.057);
    turbo?.whistleGain.gain.setTargetAtTime(0,now,.04);
    previousGear=null;
    limitStart=null;
    shiftUntil=0;
    return;
   }
   boost*=turboAir(speed);
   if(previousGear>0&&gear>0&&gear!==previousGear)shiftUntil=now+.14;
   const shifting=shiftLock>0||now<shiftUntil;
   // Older online snapshots have RPM only. Hysteresis keeps one cycle running
   // through the slight dip in RPM until the next ignition pulse.
   const limiting=throttle&&!shifting&&(limiterActive??(rpm>=revLimit*(limitStart===null?.995:.96)));
   limitStart=limiting?(limitStart??now):null;
   const cut=limiting&&(revCut??((now-limitStart)%.16<.08));
   const load=throttle&&!shifting&&!cut?(gear===0?.65:1):0;
   const attack=limiting?.009:shifting?.029:.052;
   const rev=Math.min(1,Math.max(0,(rpm-900)/6500));
   const idleStrength=Math.max(0,1-(rpm-900)/1020);
   const crank=Math.max(10.5,rpm/60);
   const firing=crank*(tone.cylinders??4)/2;
   // Open the high-lift intake progressively as the K20 crosses 5,500 rpm.
   const lift=swap===swaps.k20?load*Math.min(1,Math.max(0,(rpm-5400)/450)):0;
   exhaust.frequency.setTargetAtTime(firing,now,attack);
   block.frequency.setTargetAtTime(crank,now,attack);
   intake.frequency.setTargetAtTime(firing,now,attack);
   wobbleGain.gain.setTargetAtTime(tone.idle*idleStrength*.10,now,.11);
   cycle?.(now,firing,attack,load,rev,idleStrength,sport,boost);
   exhaustGain.gain.setTargetAtTime(cycle ? .035 : (.21+.23*load+.12*rev+(sport?.09:0))*tone.body,now,.045);
   const growl=swap===swaps['4b11t']?load*(.12+.075*rev):0;
   blockGain.gain.setTargetAtTime(.065+.07*idleStrength+.035*load+growl,now,.05);
   intakeGain.gain.setTargetAtTime(cycle ? .009+.018*load+.16*lift : (.025+load*(.105+rev*.09))*tone.edge,now,.05);
   grit?.gain.gain.setTargetAtTime(.015+load*(.058+.05*rev),now,.055);
   cutoff.frequency.setTargetAtTime(660+rev*1350+load*1900+(sport?560:0)+1800*lift,now,.083);
   pipe.gain.setTargetAtTime(sport?7:3.8,now,.13);
   if(turbo&&(boost!==previousBoost||previousGear===null)){
    turbo.whistle.frequency.setTargetAtTime((tone.spool??540)+boost*580,now,.08);
    turbo.whistleGain.gain.setTargetAtTime(boost*turbo.volume,now,.09);
   }
   const rolloff=!throttle&&gear>0&&speed>10?.76:1;
   master.gain.setTargetAtTime((cut?.18:shifting?.70:1)*rolloff,now,limiting?.005:.043);
   previousGear=gear;
   previousBoost=boost;
  }
  function stop(){
   const end=context.currentTime+.13;
   update({},false,false,0,false);
   master.gain.setTargetAtTime(0,context.currentTime,.017);
   for(const voice of voices)voice.stop(end);
   grit?.source.stop(end);
   // Oscillators release the graph once their short tail has played.
   voices[0].onended=()=>{
    master.disconnect();
    turbo?.whistleGain.disconnect();
   };
  }
  return {update,stop};
 }
 return {create,turboAir};
})();
