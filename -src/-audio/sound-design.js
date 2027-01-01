// Synthesized fallbacks and processed effects from the project library. See AUDIO.md.
const GearLineSoundDesign = (() => {
 const rate=24000, tau=2*Math.PI;
 // Optional paths relative to index.html. Leave a key absent to use synthesis.
 const effectFiles={
  blowoff:'-Sounds/-GearLine/turbo-flutter-original.wav',
  pop:['-Sounds/-GearLine/afterfire-1.wav','-Sounds/-GearLine/afterfire-2.wav'],
  burble:['-Sounds/-GearLine/afterfire-3.wav','-Sounds/-GearLine/afterfire-4.wav','-Sounds/-GearLine/afterfire-5.wav']
 };
 const musicFiles={menu:'-Sounds/-GearLine/studiokolomna-632665-menu.mp3'};
 const sine=cycles=>Math.sin(tau*cycles);
 const envelope=(t,d,attack,decay)=>Math.max(0,Math.min(1,t/attack,(d-t)/.012))*Math.exp(-t/decay);
 function noise(seed){
  return ()=>{
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   return seed/2147483648-1;
  };
 }
 function voice(duration,seed,shape){
  const data=new Float32Array(Math.round(rate*duration));
  const random=noise(seed);
  let low=0,body=0;
  for(let i=0;i<data.length;i++){
   const raw=random();
   low+=.035*(raw-low);
   body+=.24*(raw-body);
   data[i]=shape(i/rate,raw,low,body);
  }
  return data;
 }
 function crack(seed){
  // A short pressure front, then the exhaust resonance and a reflected crack.
  // Keep some of the impact above 400 Hz for small phone speakers.
  const tube=96+seed*3,reflection=.032+seed*.0011;
  return voice(.32,seed,(t,n,l,b)=>{
   const snap=(n*.56+(b-l)*1.65)*envelope(t,.32,.0005,.021);
   const phase=t*tube+1.8*(1-Math.exp(-t*56));
   const punch=(sine(phase)*.71+sine(phase*3.15)*.29+l)*envelope(t,.32,.0018,.054);
   const echo=((b-l)*1.05+(n-b)*.16)*envelope(t-reflection,.32-reflection,.002,.031);
   const tail=(b-l)*.50*envelope(t,.32,.014,.098);
   return .94*Math.tanh((snap+punch+echo+tail)*1.85);
  });
 }
 function hiss(seed){
  return voice(.41,seed,(t,n,l,b)=>{
   const flutter=.67+.33*sine(14*t+10*t*t);
   return (b-l+(n-b)*.19)*flutter*envelope(t,.41,.013,.092)*1.9
    +sine(1000*t-890*t*t)*envelope(t,.41,.008,.05)*.13;
  });
 }
 function shift(seed){
  return voice(.17,seed,(t,n,l,b)=>{
   const slide=(n-b)*envelope(t,.17,.003,.027)*.23;
   const hit=(sine(t*184)+.33*sine(t*481))*envelope(t,.17,.002,.022)*.31;
   const lock=sine((t-.044)*681)*envelope(t-.044,.126,.001,.015)*.20;
   return slide+hit+lock;
  });
 }
 // Clutch dropped: driveline knock, then the first bark of the tyres.
 function clutch(seed){
  return voice(.46,seed,(t,n,l,b)=>{
   const knock=(sine(58*t+.9*(1-Math.exp(-t*40)))*.8+sine(131*t)*.3+b*.7)*envelope(t,.46,.002,.052);
   const rattle=(b-l)*.5*envelope(t-.045,.415,.003,.05)*(.5+.5*sine(27*t));
   const f=1040-620*t,bark=Math.tanh(2.1*(sine(f*t+.05*sine(61*t))+.45*sine(2.01*f*t)+(n-b)*.5))*envelope(t-.03,.43,.012,.13);
   return .92*Math.tanh(knock*1.25+rattle+bark*.34);
  });
 }
 /* Rubber sliding on tarmac. Noise rings through three wandering resonances,
    so the screech is rough and breathy and never turns into a whistle. Scrub
    and hiss around it carry the weight of the car. */
 function squeal(seed){
  const ring=[[690,26,1],[1015,30,.8],[1630,24,.34]].map(([f,q,g])=>({f,q,g,a:0,b:0,drift:0}));
  let push=0;
  return loopNoise(2.9,seed,(t,n,l,b)=>{
   push+=.0011*(n-push);
   let tone=0;
   ring.forEach((r,i)=>{
    r.drift+=.0009*((i%2?-n:n)-r.drift);
    const f=r.f*(1+.045*Math.sin(2.3*t+i)+2.1*r.drift),w=tau*f/rate,d=Math.exp(-w/(2*r.q));
    const y=n*(1-d)*3+2*d*Math.cos(w)*r.a-d*d*r.b;
    r.b=r.a;r.a=y;tone+=r.g*y;
   });
   const scrub=(b-l)*.55+l*.9,air=(n-b)*.15;
   return Math.tanh((tone*(.85+6*push)+scrub*.55+air)*1.15)*.66;
  });
 }
 // Front wheels landing after a wheelie: tyres, springs, then a loose rattle.
 function landing(seed){
  return voice(.42,seed,(t,n,l,b)=>{
   const thud=(sine(49*t+1.1*(1-Math.exp(-t*34)))+l*1.6)*envelope(t,.42,.003,.07);
   const chirp=((b-l)+(n-b)*.3)*envelope(t,.42,.002,.03)*.8;
   const rattle=(b-l)*envelope(t-.07,.35,.004,.055)*(.5+.5*sine(33*t))*.45;
   return .9*Math.tanh((thud+chirp+rattle)*1.3);
  });
 }
 // [start, midi note, duration, amplitude]. Short pitched cues share the same synth.
 const cues={
  amber:[[0,81,.14,.28]],
  go:[[0,81,.15,.28],[.07,88,.31,.35]],
  foul:[[0,48,.17,.29],[.085,43,.25,.31]],
  finish:[[0,79,.16,.24],[.09,86,.24,.27]],
  win:[[0,67,.19,.22],[.085,70,.21,.24],[.17,74,.31,.27],[.26,79,.40,.26]],
  loss:[[0,62,.24,.19],[.12,58,.32,.21],[.26,55,.41,.20]],
  click:[[0,89,.053,.15]],
  buy:[[0,76,.09,.22],[.067,83,.19,.26]],
  install:[[0,49,.115,.25],[.055,70,.105,.21],[.13,77,.17,.25]],
  error:[[0,59,.106,.20],[.068,53,.20,.24]],
  confirm:[[0,73,.12,.19],[.075,80,.20,.24]]
 };
 const hz=midi=>440*2**((midi-69)/12);
 const pluck=(t,f,d,decay)=>envelope(t,d,.005,decay)*
  (sine(f*t)*.72+sine(2*f*t)*.19+sine(3.01*f*t)*.09);
 function cue(notes){
  const length=Math.max(...notes.map(([start,,duration])=>start+duration));
  const data=new Float32Array(Math.ceil(length*rate));
  for(const [start,note,duration,volume] of notes){
   const offset=Math.round(start*rate),f=hz(note);
   for(let i=0;i<duration*rate&&offset+i<data.length;i++){
    data[offset+i]+=volume*pluck(i/rate,f,duration,duration/3);
   }
  }
  return data;
 }
 function effects(){
  const bank={
   pop:[crack(7),crack(11),crack(16),crack(20)],
   blowoff:[hiss(17),hiss(28),hiss(45)],
   shift:[shift(11),shift(19),shift(33)],
   clutch:[clutch(23),clutch(41)],
   landing:[landing(13),landing(37)],
   squeal:[squeal(57)],
   air:[loopNoise(1.17,143,(t,n,l,b)=>(b-l)*.65+(n-b)*.11)],
   tire:[loopNoise(.91,153,(t,n,l,b)=>(b-l)*.7+(n-b)*.21+sine(1462*t+.12*sine(31*t))*.05)],
   city:[loopNoise(7.2,89,(t,n,l,b)=>{
    const wash=l*.46*(.7+.3*sine(t/7.2-0.24));
    const pass=(b-l)*.14*Math.pow(.5+.5*sine(t/7.2),6);
    return wash+pass;
   })]
  };
  for(const [key,notes] of Object.entries(cues))bank[key]=[cue(notes)];
  return bank;
 }
 function loopNoise(duration,seed,shape){
  const full=voice(duration,seed,shape), overlap=Math.round(rate*.040);
  const loop=full.slice(0,-overlap);
  for(let i=0;i<overlap;i++){
   const mix=.5-.5*Math.cos(Math.PI*i/overlap);
   loop[i]=full[loop.length+i]*(1-mix)+full[i]*mix;
  }
  const edge=Math.round(rate*.0008);
  for(let i=0;i<edge;i++){
   const gain=.5-.5*Math.cos(Math.PI*i/edge);
   loop[i]*=gain;
   loop[loop.length-1-i]*=gain;
  }
  return loop;
 }

 // One original synthpop loop for the menus, with four-bar harmony and two lead phrases.
 const bpm=156,bars=16;
 const chords=[
  [38,53,57,62], // D minor
  [34,53,57,62], // B-flat major seventh
  [43,55,58,62], // G minor
  [45,52,57,61]  // A major
 ];
 const phrases=[
  [[0,74,2.6],[3,77,1.5],[6,81,3.3],[11,79,1.8],[14,77,1.6]],
  [[2,77,2.4],[5,74,2.2],[9,72,1.7],[12,69,3.2]],
  [[0,74,2.6],[4,79,2.4],[7,82,2.5],[11,81,1.9],[14,79,1.7]],
  [[1,76,2.8],[5,73,2.3],[8,76,2.2],[12,69,3.3]]
 ];
 function pitched(duration,shape){
  const data=new Float32Array(Math.round(rate*duration));
  for(let i=0;i<data.length;i++)data[i]=shape(i/rate);
  return data;
 }
 const kick=()=>voice(.24,73,(t,n,l,b)=>
  (sine(58*t+2.9*(1-Math.exp(-48*t)))*.88+(b-l)*.22)*envelope(t,.24,.002,.078));
 const snare=()=>voice(.23,37,(t,n,l,b)=>{
  const body=.22*sine(181*t)+.09*sine(327*t);
  const air=(b-l)*1.1+(n-b)*.43;
  const gate=Math.max(0,Math.min(1,(.185-t)/.021));
  return (body+air)*envelope(t,.23,.002,.085)*gate;
 });
 const hat=()=>voice(.12,87,(t,n,l,b)=>(n-b)*envelope(t,.12,.002,.03)*.55);
 function analog(cycles){
  return .62*sine(cycles)+.19*sine(cycles*2)+.13*sine(cycles*3)
   +.08*sine(cycles*4)+.055*sine(cycles*5);
 }

 function music(){
  const step=60/bpm/4;
  const length=Math.round(rate*step*16*bars);
  const left=new Float32Array(length),right=new Float32Array(length);
  function add(data,position,gain,pan=0){
   let index=Math.round(position*step*rate)%length;
   const l=gain*Math.sqrt((1-pan)/2),r=gain*Math.sqrt((1+pan)/2);
   for(const sample of data){
    left[index]+=sample*l;
    right[index]+=sample*r;
    if(++index===length)index=0;
   }
  }
  const [drum,backbeat,cymbal]=[kick(),snare(),hat()];
  for(let bar=0;bar<bars;bar++){
   const base=bar*16,section=bar%4;
   const [root,...chord]=chords[section];
   for(const beat of [0,4,8,12])add(drum,base+beat,.62);
   for(const beat of [4,12])add(backbeat,base+beat,.44,.06);
   if(section===3)add(backbeat,base+15,.16,-.16);
   for(const beat of [2,6,10,14])add(cymbal,base+beat+.045,.32,.32);
   for(const beat of [3,7,11,15])add(cymbal,base+beat,.13,-.29);
   for(let beat=0;beat<16;beat+=2){
    const note=root+(beat===14&&section%2===0?12:0);
    const f=hz(note),duration=step*1.75;
    const bass=pitched(duration,t=>(
     analog(f*t)*.77+sine(f*t/2)*.23
    )*envelope(t,duration,.008,.100));
    add(bass,base+beat+.08,beat%4===0?.40:.34);
   }

   const padDuration=step*17.2;
   for(const [index,note] of chord.entries()){
    const f=hz(note),side=(index-1)*.57;
    const pad=pitched(padDuration,t=>{
     const chorus=analog(f*t*1.002)*.52+analog(f*t*.998)*.48;
     return chorus*envelope(t,padDuration,.12,1.3)
      *(.74-.26*Math.cos(tau*t/(4*step)));
    });
    add(pad,base,.15,side);
   }
   for(let beat=1;beat<16;beat+=2){
    const note=chord[Math.floor(beat/2)%chord.length]+12;
    const f=hz(note),duration=step*1.7;
    const arp=pitched(duration,t=>pluck(t,f,duration,.065));
    const pan=beat%4===1?-.50:.49;
    add(arp,base+beat,bar>=8?.12:.075,pan);
    add(arp,base+beat+3,.041,-pan);
   }

   if(bar<4)continue;
   for(const [beat,note,steps] of phrases[section]){
    const f=hz(note),duration=step*steps;
    const lead=pitched(duration,t=>{
     const vibrato=.052*sine(5.1*t)*Math.min(1,t/.09);
     return (analog(f*t+vibrato)*.61+analog(f*t*1.004)*.24+sine(f*t/2)*.15)
      *envelope(t,duration,.013,duration*.76);
    });
    add(lead,base+beat,.29,-.14);
    add(lead,base+beat+3,.086,.59);
    add(lead,base+beat+6,.034,-.49);
   }
  }
  for(const channel of [left,right]){
   for(let i=0;i<length;i++)channel[i]=Math.tanh(channel[i]*1.32);
  }
  return [left,right];
 }
 return {rate,effects,music,effectFiles,musicFiles};
})();
