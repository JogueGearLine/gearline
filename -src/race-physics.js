// Shared vehicle simulation. No DOM, clock or network dependencies.
const GearLineRacePhysics=(function buildPhysics(){
 // Deployment identifier only. Normalize Windows line endings for the Linux host.
 let fingerprint=2166136261;
 const source=buildPhysics.toString().replace(/\r\n?/g,'\n');
 for(let i=0;i<source.length;i++)fingerprint=Math.imul(fingerprint^source.charCodeAt(i),16777619);
 const physicsVersion='gl-'+(fingerprint>>>0).toString(16).padStart(8,'0');
 // Stock cars are calibrated against road tests: 0-100, 402 m and top speed.
 // grip: what the street tyre holds at launch, in g.
 const vehiclePhysics={
  gol:{grip:0.56,maxRpm:6800,speedCap:238,driveForce:17.4,torquePeak:4000,roadLoad:1.05,tuneGain:.85,turboAvailable:true,ratios:[0,3.55,1.97,1.32,1,.80]},
  peugeot206:{grip:0.55,maxRpm:7000,speedCap:207,driveForce:16.9,torquePeak:4650,roadLoad:.84,turboAvailable:true,tuneGain:1,ratios:[0,3.62,1.97,1.36,1.04,.80]},
  astra:{grip:0.55,maxRpm:6500,speedCap:224,driveForce:18.8,torquePeak:4250,roadLoad:.87,turboAvailable:true,tuneGain:1,ratios:[0,3.58,1.87,1.27,.96,.88]},
  chevette:{grip:0.56,maxRpm:6200,speedCap:178,driveForce:15.3,torquePeak:3400,roadLoad:1,turboAvailable:true,tuneGain:1.05,ratios:[0,3.76,2.16,1.40,1,.82]},
  lancer:{grip:.85,maxRpm:7500,speedCap:256,driveForce:32.8,torquePeak:3900,roadLoad:1.18,factoryTurbo:true,turboAvailable:true,tuneGain:.9,ratios:[0,2.86,1.95,1.44,1.10,.76]},
  kadett:{grip:0.57,maxRpm:6700,speedCap:216,driveForce:17.6,torquePeak:4200,roadLoad:.89,turboAvailable:true,tuneGain:1,ratios:[0,3.58,1.98,1.36,1.03,.80]},
  civic:{grip:0.6,maxRpm:7200,speedCap:229,driveForce:17.7,torquePeak:5000,roadLoad:.88,turboAvailable:true,tuneGain:.95,ratios:[0,3.27,2.13,1.52,1.15,.87]},
  opala:{grip:.58,maxRpm:5600,speedCap:226,driveForce:22.4,torquePeak:2900,roadLoad:.78,turboAvailable:true,tuneGain:.7,ratios:[0,3.05,1.98,1.42,1.03,.75]},
  omega:{grip:.6,maxRpm:5700,speedCap:242,driveForce:22.4,torquePeak:3100,roadLoad:.62,turboAvailable:true,tuneGain:.7,ratios:[0,3.05,1.95,1.38,1,.73]},
  maverick:{grip:.57,maxRpm:5400,speedCap:232,driveForce:22,torquePeak:2700,roadLoad:.84,turboAvailable:true,tuneGain:.7,ratios:[0,2.90,1.85,1.36,1.02,.78]}
 };

 // Which wheels push, the share of the weight resting on them at a standstill
 // (the rear share for the Lancer, whose four wheels push) and height of the
 // centre of gravity over wheelbase. Estimates for each body, not factory data.
 // street: room left in the factory tyre. The stock engine never reaches it, so
 // stock cars keep their road-test times, but a swap is felt off the line.
 const layouts={
  gol:{street:1.3,drive:'front',share:.61,transfer:.185},
  peugeot206:{street:1.3,drive:'front',share:.63,transfer:.185},
  astra:{street:1.3,drive:'front',share:.62,transfer:.18},
  kadett:{street:1.3,drive:'front',share:.62,transfer:.18},
  civic:{street:1.3,drive:'front',share:.60,transfer:.17},
  chevette:{street:1.15,drive:'rear',share:.47,transfer:.265},
  opala:{drive:'rear',share:.46,transfer:.21},
  omega:{street:1.15,drive:'rear',share:.47,transfer:.19},
  maverick:{street:1.15,drive:'rear',share:.45,transfer:.2},
  lancer:{drive:'all',share:.43,transfer:.20}
 };
 for(const [id,layout] of Object.entries(layouts))Object.assign(vehiclePhysics[id],layout);

 const ratios=[0,3.45,1.94,1.29,.97,.80];

 // Tuning ladders. Index 0 is the stock car, index 1 is the first paid level.
 // Level 1 keeps the legacy V6/V7 values so old purchases behave exactly as before.
 // The curves are built so every paid level of a ladder gives a similar slice of
 // performance: the marginal gain of level N is close to the marginal gain of level N-1,
 // so a ladder can be priced with similar value per real on every step.
 const tuning={
  driveGain:[0,.10,.26,.50],
  // Every ladder also lifts the top speed a little, otherwise the car saturates
  // at its stock cap and the later levels stop buying time.
  engineCap:[0,10,22,38],
  gearShort:[1,1.05,1.10,1.16,1.24],
  // A shorter box alone only trades top speed for acceleration, and on a car that
  // already pulls hard the later levels buy nothing. The prepared box therefore
  // also raises the torque at the wheels.
  transGain:[0,.05,.12,.21,.32],
  // A prepared gearbox also comes with a higher rev limiter, otherwise the
  // shortened gears only lower the top speed and the later levels buy nothing.
  revGain:[1,1.04,1.08,1.13,1.18],
  transCap:[0,5,12,22,34],
  shiftGain:[1,1.60,1.80,2.00,2.20],
  tireGrip:[0,.16,.36,.62],
  // Rubber of each tyre level, over the street tyre behind model.grip.
  tireTraction:[1,1.6,2.45,4.4],
  // Rubber that slides holds less than rubber that grips.
  spinLoss:.04,
  tireDrag:[1,.93,.85,.76],
  tireCap:[0,2,5,9],
  turboBoost:[0,.28,.62,1.05],
  turboCap:[0,14,32,52],
  turboSpool:[0,2250,2100,1950],
  turboPower:[0,42,64,86],
  // Gauge pressure of each kit at 100%, in kgf/cm2. Only the dash reads it.
  turboBar:[0,1,1.5,2],
  // Engine gain of each exhaust: sport, twin stainless, carbon and titanium.
  exhaustGain:[0,.06,.075,.09,.11],
  // Percent of the bottle per second: 4 s in the small one, 6 s in the large one.
  nitroPower:[0,2.00,2.50],
  nitroDrain:[0,25,100/6],
  // Suspension: lowering the car cuts aerodynamic drag and sharpens the launch.
  suspensionDrag:[0,.94],
  suspensionGrip:[0,.08]
 };

 // FuelTech settings. Percent of the kit's pressure and of the factory rev
 // limit, and the engine speed held for the launch (0 leaves it to the clutch).
 // Without the part, or with nothing saved, the car runs as it always did.
 const ecuRange={boost:[60,120],cut:[85,106],launch:[2000,6000]};
 const stockEcu=Object.freeze({boost:1,cut:1,launch:0});
 function ecuOf(upgrades){
  const saved=upgrades?.fueltech===true?upgrades.ecu:null;
  if(!saved||typeof saved!=='object')return stockEcu;
  const read=key=>Number.isFinite(saved[key])?Math.max(ecuRange[key][0],Math.min(ecuRange[key][1],saved[key])):0;
  return {boost:(read('boost')||100)/100,cut:(read('cut')||100)/100,launch:Number.isFinite(saved.launch)&&saved.launch>0?read('launch'):0};
 }

 // Prices indexed by target level. Higher stages carry a larger premium.
 const vehiclePrices={
  gol:{engine:[0,2625,3150,3700],transmission:[0,1125,1400,1700,2025],tires:[0,1050,1313,1600],nitro:[0,2175,2625],turbo:[0,2475,2975,3500]},
  peugeot206:{engine:[0,3225,3850,4500],transmission:[0,1500,1838,2200,2588],tires:[0,1275,1575,1900],nitro:[0,2250,2713],turbo:[0,3000,3588,4200]},
  astra:{engine:[0,3075,3675,4300],transmission:[0,1425,1750,2100,2475],tires:[0,1125,1400,1700],nitro:[0,2400,2888],turbo:[0,2625,3150,3700]},
  chevette:{engine:[0,3300,3938,4600],transmission:[0,1200,1488,1800,2138],tires:[0,1275,1575,1900],nitro:[0,2325,2800],turbo:[0,2625,3238,3800]},
  lancer:{engine:[0,2025,2450,2900],transmission:[0,825,1050,1300,1575],tires:[0,750,963,1200],nitro:[0,1650,2013],turbo:[0,0,2450,2900]},
  kadett:{engine:[0,2850,3413,4000],transmission:[0,1200,1488,1800,2138],tires:[0,1050,1313,1600],nitro:[0,2175,2625],turbo:[0,2550,3063,3600]},
  civic:{engine:[0,2775,3325,3900],transmission:[0,1350,1663,2000,2363],tires:[0,1125,1400,1700],nitro:[0,1875,2275],turbo:[0,2700,3238,3800]},
  opala:{engine:[0,2900,3475,4075],transmission:[0,1300,1600,1925,2275],tires:[0,1200,1475,1775],nitro:[0,2000,2425],turbo:[0,2800,3350,3950]},
  omega:{engine:[0,3000,3600,4225],transmission:[0,1350,1675,2025,2400],tires:[0,1250,1550,1875],nitro:[0,2050,2500],turbo:[0,2900,3475,4100]},
  maverick:{engine:[0,3100,3800,4450],transmission:[0,1400,1725,2075,2450],tires:[0,1250,1550,1875],nitro:[0,2100,2550],turbo:[0,3000,3600,4250]}
 };

 function stageLevel(upgrades,key,legacy,max){
  const value=upgrades?.[key];
  return Number.isInteger(value)?Math.max(0,Math.min(max,value)):upgrades?.[legacy]===true?1:0;
 }

 // The Lancer keeps its factory turbo as level 1 and can be pushed further with a kit.
 function turboLevelOf(upgrades,model){
  if(!model.turboAvailable&&!model.factoryTurbo)return 0;
  const owned=stageLevel(upgrades,'turboLevel','turbo',3);
  return model.factoryTurbo?Math.max(1,owned):owned;
 }

 function gearRatio(gear,upgrades,model){
  const list=model.ratios||ratios;
  const level=stageLevel(upgrades,'transmissionLevel','shortGearing',4);
  // Only the low gears are shortened: a short top gear would cap the car below
  // its own speed limit and cancel the gain. The top gear keeps the stock ratio,
  // and the gain comes from the extra rev limiter and the wheel torque instead.
  if(gear<=0)return list[gear];
  const factor=gear<=3?tuning.gearShort[level]:1;
  return list[gear]*factor;
 }

 // Where the engine cuts: its own limit, the prepared gearbox and the FuelTech.
 function revLimitOf(upgrades,model){
  return model.maxRpm*tuning.revGain[stageLevel(upgrades,'transmissionLevel','shortGearing',4)]*ecuOf(upgrades).cut;
 }

 function engineTorque(rpm,upgrades,model){
  const stock=Math.max(.35,1-Math.abs(rpm-model.torquePeak)/6500);
  const engine=stageLevel(upgrades,'engineLevel','tune',3);
  const tune=engine?.16*[0,1,2,3][engine]*(model.tuneGain??1)*Math.max(.32,1-Math.abs(rpm-3300)/4700):0;
  const exhaust=upgrades.exhaust?tuning.exhaustGain[stageLevel(upgrades,'exhaustLevel','exhaust',4)||1]*Math.max(0,Math.min(1,(rpm-3000)/2800)):0;
  return stock*(1+tune+exhaust);
 }
 /* Launch limit in g. Under acceleration the load moves to the rear axle by
    (height/wheelbase)*a, so for the driven axle:
      front  a = mu*(share - transfer*a)
      rear   a = mu*(share + transfer*a)
    Rear drive therefore gains from every better tyre, and front drive less and
    less. No car can pass the point where the front axle carries nothing. */
 function launchLimit(upgrades,model){
  const tires=stageLevel(upgrades,'tireLevel','tires',3),lowered=upgrades?.lowered===true;
  const factor=(tires?tuning.tireTraction[tires]:model.street??1)+(lowered?tuning.suspensionGrip[1]:0);
  const {grip,drive,share,transfer}=model;
  // A lower body also lowers the centre of gravity.
  const k=transfer*(lowered?.94:1);
  const rear=drive==='front'?1-share:share;
  const lift=rear/k;
  if(drive==='all')return {grip:Math.min(grip*factor,lift),lift};
  const sign=drive==='front'?1:-1;
  const mu=grip/(share-sign*grip*transfer)*factor;
  const room=1+sign*mu*k;
  return {grip:room>0?Math.min(mu*share/room,lift):lift,lift};
 }
 // How hard first gear could push at full torque, over what the tyres hold.
 // Above 1 the car has power to spare: it spins or lifts the nose.
 function launchPower(upgrades,model){
  const gearbox=stageLevel(upgrades,'transmissionLevel','shortGearing',4),turbo=turboLevelOf(upgrades,model);
  const force=model.driveForce*(1+tuning.driveGain[stageLevel(upgrades,'engineLevel','tune',3)])*(1+tuning.transGain[gearbox])
   *gearRatio(1,upgrades,model)/3.45*engineTorque(model.torquePeak,upgrades,model)*(1+tuning.turboBoost[turbo]*ecuOf(upgrades).boost)*1.11;
  const {grip,lift}=launchLimit(upgrades,model);
  return {push:force/35.3,grip,lift,excess:force/35.3/grip};
 }
 const raceDistance=402;
 const splitDistances=[100,200,400];

 function newRun(gear=0){
  return {speed:0,rpm:900,gear,nitro:100,dist:0,max:0,elapsed:0,shiftLock:0,boost:0,clutch:0,finishTime:null,reactionTime:null,split100:null,split200:null,split400:null};
 }
 // More pressure takes more revs to build, and less pressure comes sooner.
 function updateTurbo(boost,rpm,throttle,level,dt,pressure=1){
  if(!level)return Math.max(0,boost-dt*6);
  const target=throttle?Math.max(0,Math.min(1,(rpm-tuning.turboSpool[level]-(pressure-1)*2500)/1900)):0;
  const attack=target>boost?(level>1?3.2+(level-1)*.5:3.2):6;
  return boost+(target-boost)*Math.min(1,dt*attack);
 }

 // Launch clutch, optional. Held at a standstill in first, the engine revs free
 // and the car waits. Letting it go grades the engine speed: inside the window
 // the tyres bite at once and the car leaves a little quicker than with the
 // automatic clutch. Below it the engine bogs, above it the tyres spin.
 const launchClutch={window:.09,spread:.45,loss:.5,bonus:1.07,seconds:.9,rise:4200,fall:2800};
 // More grip and more revs to spare ask for a higher launch.
 function launchIdeal(upgrades,model){
  return Math.round(revLimitOf(upgrades,model)*(.52+.03*stageLevel(upgrades,'tireLevel','tires',3))/50)*50;
 }
 function dropClutch(driver,upgrades,model){
  const error=driver.rpm/launchIdeal(upgrades,model)-1,miss=Math.min(1,Math.max(0,Math.abs(error)-launchClutch.window)/launchClutch.spread);
  driver.launchMiss=miss?Math.sign(error)*miss:0;
  driver.clutch=.6*(1-miss);
  driver.grab=miss?1-launchClutch.loss*miss:launchClutch.bonus;
  driver.grabTime=launchClutch.seconds;
 }

 function advanceCountdown(driver,model,upgrades,throttle,dt,clutch=false){
  driver.clutchIn=clutch&&driver.gear===1;
  // The two-step holds the engine at the launch speed while the lights run.
  const {launch}=ecuOf(upgrades),limit=revLimitOf(upgrades,model);
  const revLimit=launch?Math.min(launch,limit):limit;
  const revving=(driver.gear===0||driver.clutchIn)&&throttle;
  updateEngineSpeed(driver,revLimit,revving?revLimit:900,0,revving,false,dt);
 }

 function updateEngineSpeed(driver,revLimit,target,coupled,accel,brake,dt){
  const inGear=driver.gear>0&&!driver.clutchIn;
  // Keep the limiter on the same fixed clock as torque, including in neutral.
  // In neutral the clock wraps to zero every 160 ms while the pedal is
  // still held. Keep hysteresis through that tick to avoid a false release.
  const held=driver.cutGear===driver.gear&&(driver.cutPhase>0||(!inGear&&driver.limiterActive));
  const atLimit=inGear?coupled>=revLimit*(held ? .985 : 1-1e-9):driver.rpm>=revLimit*(held ? .94 : .995);
  driver.limiterActive=!!(accel&&!brake&&(!inGear||driver.shiftLock<=0)&&atLimit);
  driver.cutGear=driver.gear;
  const phase=held?driver.cutPhase:0;
  driver.revCut=driver.limiterActive&&phase<.08;
  driver.cutPhase=driver.limiterActive?(phase+dt) % .16:0;
  if(driver.limiterActive){
   const dip=1-Math.abs(.08-phase)/.08;
   driver.rpm=revLimit-(inGear?180:320)*dip;
  // With the clutch in, the needle climbs slowly enough for a foot to hold it.
  }else{
   const gap=Math.min(revLimit,target)-driver.rpm;
   driver.rpm+=driver.clutchIn?Math.max(-launchClutch.fall*dt,Math.min(launchClutch.rise*dt,gap)):gap*Math.min(1,dt*9);
  }
 }

 function advanceCar(driver,model,upgrades,accel,brake,nitro,dt,{launchRpm=0,finishDistance=Infinity,clutch=false}={}){
  driver.nitroActive=false;
  driver.revCut=false;
  driver.limiterActive=false;
  const transmission=stageLevel(upgrades,'transmissionLevel','shortGearing',4);
  const turboLevel=turboLevelOf(upgrades,model);
  const nitroLevel=stageLevel(upgrades,'nitroLevel','nitro',2);
  const engine=stageLevel(upgrades,'engineLevel','tune',3);
  const tires=stageLevel(upgrades,'tireLevel','tires',3);
  // A lowered car really cuts the aerodynamic load and sharpens the launch.
  // The flag is read here so the player, the rivals and the online duels all
  // get the same effect from the same upgrade.
  const lowered=upgrades.lowered===true;
  // A prepared gearbox comes with a higher rev limiter, otherwise the shortened
  // gears only lower the achievable top speed and the later levels buy nothing.
  const revLimit=revLimitOf(upgrades,model),ecu=ecuOf(upgrades);
  if(driver.finishTime!==null){
   driver.cutPhase=0;
   const rolloutSpeed=Math.min(driver.finishSpeed,35);
   driver.speed=Math.max(rolloutSpeed,driver.speed-(4+driver.speed*.04)*dt);
   const meters=driver.speed/3.6*dt;
   driver.dist+=meters;
   const rpm=Math.max(900,driver.speed*gearRatio(driver.gear,upgrades,model)*30);
   driver.rpm+=(Math.min(revLimit,rpm)-driver.rpm)*Math.min(1,dt*9);
   return meters;
  }
  // One launch for each run: a bad one cannot be taken back.
  const clutchIn=clutch&&driver.gear===1&&driver.speed<2&&driver.launchMiss===undefined;
  if(driver.clutchIn&&!clutchIn&&driver.gear===1&&accel&&!brake)dropClutch(driver,upgrades,model);
  driver.clutchIn=clutchIn;
  const inGear=driver.gear>0&&!clutchIn;
  const ratio=gearRatio(driver.gear,upgrades,model);
  const coupled=driver.speed*ratio*30;
  const launching=driver.gear===1&&driver.speed<32&&!clutchIn;
  if(!launching)driver.clutch=inGear?1:0;
  else if(accel&&!brake)driver.clutch=Math.min(1,driver.clutch+dt/.30);
  else if(driver.speed<2)driver.clutch=0;
  const launchBlend=Math.max(0,Math.min(1,(32-driver.speed)/14));
  const takeoffRpm=ecu.launch||launchRpm||Math.min(3450,model.torquePeak*.76);
  const launchFloor=accel&&launching
   ?(takeoffRpm+(1-driver.clutch)*550)*launchBlend:0;
  const target=inGear?Math.max(900,coupled,launchFloor):accel?revLimit:900;
  const revs=clutchIn&&ecu.launch?Math.min(ecu.launch,revLimit):revLimit;
  updateEngineSpeed(driver,revs,target,coupled,accel,brake,dt);
  driver.boost=updateTurbo(driver.boost,driver.rpm,accel&&!brake,turboLevel,dt,ecu.boost);
  const torque=engineTorque(driver.rpm,upgrades,model)*(1+tuning.turboBoost[turboLevel]*ecu.boost*driver.boost);
  const pulling=inGear&&accel&&!brake&&driver.shiftLock<=0&&!driver.revCut&&coupled<revLimit;
  const baseCap=model.speedCap+tuning.turboCap[turboLevel]*ecu.boost+tuning.engineCap[engine]+tuning.transCap[transmission]+tuning.tireCap[tires];
  const nitroOvershoot=nitroLevel>1?12:0;
  const nitroSeconds=pulling&&nitro&&nitroLevel>0&&driver.speed<baseCap+nitroOvershoot
   ?Math.min(dt,driver.nitro/tuning.nitroDrain[nitroLevel]):0;
  const speedCap=baseCap+(nitroSeconds>0?nitroOvershoot:0);
  const tunedForce=(1+tuning.driveGain[engine])*(1+tuning.transGain[transmission]);
  const launchGrip=1+tuning.tireGrip[tires]*Math.max(0,1-driver.speed/100)+(lowered?tuning.suspensionGrip[1]:0)
   // Flywheel and clutch slip add a shove off the line.
   +.22*Math.max(0,1-driver.speed/45);
  const force=pulling?model.driveForce*tunedForce*ratio/3.45*torque*driver.clutch*launchGrip:0;
  // The tyre, not the engine, decides the launch: no car pushes harder than its
  // grip allows, and power beyond it only spins. 35.3 km/h per second is 1 g.
  const limit=launchLimit(upgrades,model),traction=limit.grip*35.3;
  driver.nitroActive=nitroSeconds>0;
  const roadLoad=(model.roadLoad??1)*tuning.tireDrag[tires]*(lowered?tuning.suspensionDrag[1]:1);
  const decel=brake?32:1+(driver.speed*.012+driver.speed*driver.speed*.000035)*roadLoad;
  // A single tick of boost must not propel a car through the current gear's limiter.
  // Coasting above the limit (e.g. after nitro) loses speed through road load.
  const ceiling=inGear?Math.min(speedCap,revLimit/(ratio*30)):speedCap;
  const coast=Math.max(0,driver.speed-decel*dt);
  const push=force*(dt+(tuning.nitroPower[nitroLevel]-1)*nitroSeconds);
  const spare=push/(traction*dt)-1;
  // At the lift point the tyre is not sliding: the car stands on it.
  const held=limit.grip<limit.lift?1-tuning.spinLoss*Math.max(0,Math.min(1,spare/1.5)):1;
  const grab=driver.grabTime>0?driver.grab:1;
  driver.grabTime=Math.max(0,(driver.grabTime||0)-dt);
  const gain=Math.min(traction*dt*held,push)*grab;
  driver.speed=Math.max(coast,Math.min(ceiling,driver.speed-decel*dt+gain));
  driver.nitro=Math.max(0,driver.nitro-nitroSeconds*tuning.nitroDrain[nitroLevel]);
  driver.shiftLock=Math.max(0,driver.shiftLock-dt*tuning.shiftGain[transmission]);
  const meters=driver.speed/3.6*dt;
  if(Number.isFinite(finishDistance)){
   // The race clock starts at green. Revving in neutral or against the brake is not a launch.
   if(driver.reactionTime===null&&pulling)driver.reactionTime=driver.elapsed;
   for(const distance of splitDistances){
    if(distance>=finishDistance||driver.dist>=distance||driver.dist+meters<distance)continue;
    const field='split'+distance;
    if(driver[field]==null)driver[field]=driver.elapsed+dt*(distance-driver.dist)/meters;
   }
  }
  if(driver.dist+meters>=finishDistance && meters>0){
   const remaining=finishDistance-driver.dist;
   driver.finishTime=driver.elapsed+dt*remaining/meters;
   driver.elapsed=driver.finishTime;
   driver.finishSpeed=driver.speed;
  }else{
   driver.elapsed+=dt;
  }
  driver.dist+=meters;
  driver.max=Math.max(driver.max,driver.speed);
  return meters;
 }

 function stepRival(rival,dt,finishDistance=raceDistance){
  const {model,upgrades}=rival;
  if(rival.elapsed<rival.reaction){
   const wait=Math.min(dt,rival.reaction-rival.elapsed);
   rival.elapsed+=wait;
   dt-=wait;
   if(dt<=0)return;
  }
  if(rival.finishTime===null && rival.gear<5 && rival.shiftLock<=0){
   const current=gearRatio(rival.gear,upgrades,model);
   const next=gearRatio(rival.gear+1,upgrades,model);
   const rpm=rival.speed*current*30;
   const nextRpm=rival.speed*next*30;
   const currentPull=current*engineTorque(rpm,upgrades,model);
   const nextPull=next*engineTorque(nextRpm,upgrades,model);
   const rivalRevLimit=revLimitOf(upgrades,model);
   if(rpm>=rivalRevLimit*rival.shiftLimit || (rpm>model.torquePeak&&nextPull>currentPull)){
    rival.gear++;
    rival.shiftLock=rival.shiftDelay;
   }
  }
  // Experienced drivers deploy nitro as soon as the clutch engages.
  const ready=rival.earlyNitro?rival.speed>=32:rival.gear>=2&&rival.speed>58;
  const nitro=stageLevel(upgrades,'nitroLevel','nitro',2)>0&&ready&&rival.shiftLock<=0&&finishDistance-rival.dist>15;
  return advanceCar(rival,model,upgrades,true,false,nitro,dt,{launchRpm:rival.launchRpm,finishDistance});
 }

 // A fisica do jogo anda em passos fixos, e o acumulador e o mesmo no
 // navegador e no servidor. Com o passo fixo, uma corrida depende dos
 // comandos e nao da maquina: o mesmo toque da o mesmo tempo em qualquer
 // aparelho.
 const PHYSICS_STEP=1/50;
 const MAX_PHYSICS_STEPS=8;
 function stepAccumulator(accumulator,dt,step=PHYSICS_STEP,maxSteps=MAX_PHYSICS_STEPS){
  let rest=accumulator+dt,steps=0;
  while(rest>=step&&steps<maxSteps){rest-=step;steps++;}
  // Um quadro muito longo nao vira uma rajada de passos: o tempo que sobrou
  // e descartado.
  if(steps>=maxSteps)rest=0;
  return {steps,rest};
 }

 return {launchIdeal,launchClutch,physicsVersion,raceDistance,vehiclePhysics,vehiclePrices,tuning,stageLevel,turboLevelOf,gearRatio,engineTorque,ecuRange,ecuOf,revLimitOf,launchLimit,launchPower,newRun,advanceCountdown,advanceCar,stepRival,PHYSICS_STEP,MAX_PHYSICS_STEPS,stepAccumulator};
})();
// Optional engine-swap capability. Keep the stock simulation's fingerprint
// independent so two legacy garages can still race on a stock-only host.
(function addMotorProfiles(physics){
 // Factory figures in cv: what each car and each engine really makes. Sources
 // and the year of each figure are in CHANGELOG (Beta 44). Top speed of a swap
 // follows the cube root of the power, as air drag does. torquePeak is the centre
 // of the simulated curve, a little below the brochure figure on 16V engines,
 // whose real torque stays flat for much longer.
 const carPower={gol:99,peugeot206:110,astra:121,chevette:73,lancer:295,kadett:121,civic:155,opala:171,omega:168,maverick:197};
 for(const [id,power] of Object.entries(carPower))physics.vehiclePhysics[id].power=power;
 const motorProfiles={
  ap:      {level:1,power:120,torquePeak:3600,maxRpm:6500},
  tu5:     {level:1,power:110,torquePeak:4300,maxRpm:6800},
  chevette:{level:1,power:73, torquePeak:3400,maxRpm:6200},
  c20ne:   {level:2,power:121,torquePeak:3900,maxRpm:6400},
  c20xe:   {level:2,power:150,torquePeak:4400,maxRpm:7000},
  k20:     {level:2,power:192,torquePeak:4900,maxRpm:8300},
  opala:   {level:2,power:171,torquePeak:2800,maxRpm:5600},
  omega:   {level:2,power:168,torquePeak:3100,maxRpm:5700},
  maverick:{level:2,power:197,torquePeak:2700,maxRpm:5400},
  '2jz':   {level:3,power:324,torquePeak:4000,maxRpm:7000,turbo:true},
  '4b11t': {level:3,power:295,torquePeak:3900,maxRpm:7500,turbo:true}
 };
 for(const profile of Object.values(motorProfiles))Object.freeze(profile);
 physics.motorProfiles=Object.freeze(motorProfiles);
 const {tuning,turboLevelOf,stageLevel,ecuOf}=physics;
 const boosted=turbo=>turbo?1+tuning.turboBoost[1]:1;
 // Best power the torque curve of advanceCar reaches, per unit of driveForce.
 function peak(model,turbo){
  let best=0;
  for(let rpm=2000;rpm<=model.maxRpm;rpm+=50)best=Math.max(best,rpm*Math.max(.35,1-Math.abs(rpm-model.torquePeak)/6500));
  return best*boosted(turbo);
 }
 const bases=new WeakMap();
 physics.withMotor=function withMotor(model,motor,level){
  const base=bases.get(model)??model;
  if(typeof motor!=='string'||!Object.hasOwn(motorProfiles,motor))return base;
  const profile=motorProfiles[motor];
  if(level!==undefined&&level!==profile.level)return base;
  const gain=profile.power/base.power,turbo=profile.turbo===true;
  // advanceCar still adds the old bonus of the engine level, and the first turbo
  // stage of a factory turbo. Take both out: the engine already counts them.
  const capOf=on=>on?tuning.turboCap[1]:0;
  const equipped={...base,motor,power:profile.power,torquePeak:profile.torquePeak,maxRpm:profile.maxRpm,tuneGain:0,
   factoryTurbo:turbo,turboAvailable:true,
   driveForce:base.driveForce*gain*peak(base,base.factoryTurbo)/peak(profile,turbo)/(1+tuning.driveGain[profile.level]),
   speedCap:(base.speedCap+capOf(base.factoryTurbo))*Math.cbrt(gain)-capOf(turbo)-tuning.engineCap[profile.level]};
  bases.set(equipped,base);
  return equipped;
 };
 // Power with everything fitted, in step with what the simulation pushes.
 physics.enginePower=function enginePower(model,upgrades={}){
  const level=model.motor?0:stageLevel(upgrades,'engineLevel','tune',3);
  return Math.round(model.power*(1+tuning.driveGain[level])*(1+tuning.turboBoost[turboLevelOf(upgrades,model)]*ecuOf(upgrades).boost)/boosted(model.factoryTurbo)
   *(upgrades.exhaust===true?1+tuning.exhaustGain[stageLevel(upgrades,'exhaustLevel','exhaust',4)||1]:1));
 };
 let fingerprint=2166136261;
 const source=addMotorProfiles.toString().replace(/\r\n?/g,'\n');
 for(let i=0;i<source.length;i++)fingerprint=Math.imul(fingerprint^source.charCodeAt(i),16777619);
 physics.motorVersion='motor-'+(fingerprint>>>0).toString(16).padStart(8,'0');
})(GearLineRacePhysics);
if(typeof module==='object'&&module.exports)module.exports=GearLineRacePhysics;
