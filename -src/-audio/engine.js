// Inline-four firing rate, separate block/intake/exhaust paths, and a turbo air layer.
const GearLineEngine = (() => {
 const tones={
  gol:{body:1,edge:.72,idle:15,tube:162},
  peugeot206:{body:.69,edge:.95,idle:7,tube:214},
  astra:{body:1.02,edge:.84,idle:8,tube:191},
  chevette:{body:1.13,edge:.67,idle:20,tube:142},
  lancer:{body:.91,edge:1.01,idle:6,tube:232},
  kadett:{body:1.05,edge:.78,idle:12,tube:174},
  civic:{body:.71,edge:1.13,idle:5,tube:247}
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

 // Kadett GSi 2.0 MPFI, heard from the cabin. The intake closes faster
 // than the exhaust decays on a lift or an upshift.
 function kadettCycle(context,voices,output,gain,filter){
  const period=480,count=192;
  const buffer=context.createBuffer(2,period*count,48000);
  const gas=buffer.getChannelData(0),flow=buffer.getChannelData(1);
  let seed=1994;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
  for(let n=0;n<count;n++){
   const offset=n*period+Math.round(8*rand());
   const pressure=[1,.86,1.06,.93][n%4]*(1+.12*rand());
   for(let j=0;j<period*2;j++){
    const t=j/period,i=(offset+j+gas.length)%gas.length;
    const puff=(1-Math.exp(-36*t))*Math.exp(-5.4*t);
    gas[i]+=pressure*(puff*(1-4.6*t)+.27*Math.sin(6.28*t)*Math.exp(-2.6*t));
    flow[i]+=pressure*(.09+puff)*rand();
   }
  }
  const source=context.createBufferSource(),split=context.createChannelSplitter(2);
  source.buffer=buffer;source.loop=true;source.connect(split);voices.push(source);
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

 function create(context,model,output,fxOutput){
  const tone=tones[model.id]??tones.gol;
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
  const kadett=model.id==='kadett';
  const cycleFactory=kadett?kadettCycle:model.id==='astra'?astraCycle:null;
  const cycle=cycleFactory?.(context,voices,cutoff,gain,filter);
  const exhaust=pulse(.28,.29),exhaustGain=gain(0);
  const pipe=filter('peaking',tone.tube,.82);
  pipe.gain.value=3.8;
  exhaust.connect(pipe).connect(exhaustGain).connect(cutoff);

  // One slower rotating layer gives the four-cylinder pulse weight at low RPM.
  const block=pulse(.72,.15),blockGain=gain(0);
  block.connect(blockGain).connect(cutoff);
  const intake=pulse(.16,.43),intakeGain=gain(0);
  intake.connect(filter('highpass',340,.78)).connect(intakeGain).connect(cutoff);

  const gritFilter=filter('bandpass',1480,.86);
  gritFilter.connect(cutoff);
  const grit=GearLineAudio.layer('air',gritFilter);

  const wobble=oscillator('sine'),wobbleGain=gain(0);
  wobble.frequency.value=model.id==='chevette'?4.7:6.2;
  wobble.connect(wobbleGain).connect(exhaust.frequency);
  wobbleGain.connect(block.frequency);
  let turbo=null;
  if(model.turboAvailable||model.factoryTurbo){
   const whistle=oscillator('sine'),whistleGain=gain(0);
   whistle.connect(whistleGain).connect(fxOutput);
   turbo={whistle,whistleGain,volume:model.factoryTurbo?.012:.025};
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
   const firing=Math.max(21,rpm/30);
   exhaust.frequency.setTargetAtTime(firing,now,attack);
   block.frequency.setTargetAtTime(firing*.50,now,attack);
   intake.frequency.setTargetAtTime(firing,now,attack);
   wobbleGain.gain.setTargetAtTime(tone.idle*idleStrength*.10,now,.11);
   cycle?.(now,firing,attack,load,rev,idleStrength,sport);
   exhaustGain.gain.setTargetAtTime(cycle ? .035 : (.21+.23*load+.12*rev+(sport?.09:0))*tone.body,now,.045);
   blockGain.gain.setTargetAtTime(.065+.07*idleStrength+.035*load,now,.05);
   intakeGain.gain.setTargetAtTime(cycle ? .009+.018*load : (.025+load*(.105+rev*.09))*tone.edge,now,.05);
   grit?.gain.gain.setTargetAtTime(.015+load*(.058+.05*rev),now,.055);
   cutoff.frequency.setTargetAtTime(660+rev*1350+load*1900+(sport?560:0),now,.083);
   pipe.gain.setTargetAtTime(sport?7:3.8,now,.13);
   if(turbo&&(boost!==previousBoost||previousGear===null)){
    turbo.whistle.frequency.setTargetAtTime(540+boost*580,now,.08);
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
 return {create};
})();
