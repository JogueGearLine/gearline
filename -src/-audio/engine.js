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
   exhaustGain.gain.setTargetAtTime((.21+.23*load+.12*rev+(sport?.09:0))*tone.body,now,.045);
   blockGain.gain.setTargetAtTime(.065+.07*idleStrength+.035*load,now,.05);
   intakeGain.gain.setTargetAtTime((.025+load*(.105+rev*.09))*tone.edge,now,.05);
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
