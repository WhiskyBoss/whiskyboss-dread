'use strict';
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const m=html.match(/<script id="game-script">([\s\S]*?)<\/script>/);
if(!m){console.error('script not found');process.exit(1);}
const mod={exports:{}};
const fn=new Function('module','exports','window','localStorage','document',m[1]);
fn(mod,mod.exports,undefined,{getItem:()=>null,setItem:()=>{}},undefined);
const A=mod.exports;
let n=0,fails=0;
function ok(cond,msg){n++;if(!cond){fails++;console.error('FAIL:',msg);}}
function eq(a,b,msg){ok(a===b,msg+' ('+a+' !== '+b+')');}
function teleport(g,floor,x,y){g.player.floor=floor;g.player.x=x;g.player.y=y;g.player.hidden=false;g.player.inVent=false;}

/* --- seed / rng / daily --- */
eq(A.hashSeed('DREAD1'),A.hashSeed('DREAD1'),'seed hash deterministic');
ok(A.hashSeed('DREAD1')!==A.hashSeed('DREAD2'),'seed hash differs');
const r1=A.mulberry32(42),r2=A.mulberry32(42);
eq(r1(),r2(),'rng deterministic');
eq(A.dailySeedCode(new Date(2026,11,20)),'DAY20261220','daily seed format');

/* --- multi-floor solvability across seeds & difficulties --- */
let solvableCount=0,runs=0;
const questOrders=new Set();
for(const diff of ['story','nightmare','onelife']){
  for(let i=0;i<40;i++){
    const run=A.generateRun('SEED'+i+'-'+diff,diff);runs++;
    if(run.solvable)solvableCount++;
    eq(run.floors.length,4,'4 floors');
    ok(A.questDepsOk(run.questOrder),'quest graph topological order valid');
    questOrders.add(run.questOrder.join('>'));
    /* independent multi-floor reachability re-check (stairs only, doors open) */
    const savedDoors=run.doors;run.doors=[];
    const from={floor:1,x:Math.floor(run.playerStart.x),y:Math.floor(run.playerStart.y)};
    const distField=A.bfsMultiDistances(run,from,{knowsVent:true});
    const pts=[run.generator,run.keycardPos,run.pharmacy,run.safePos,run.bell,
      run.altar,run.exit,...run.items,...run.notes,...run.hideSpots];
    for(const p of pts){
      ok(distField[p.floor+','+Math.floor(p.x)+','+Math.floor(p.y)]!=null,
        'reachable floor '+p.floor+' '+diff+' '+i);
    }
    run.doors=savedDoors;
    eq(run.items.filter(x=>x.type==='fuse').length,3,'3 fuses');
    eq(run.items.filter(x=>x.type==='doll').length,3,'3 dolls');
    eq(run.items.filter(x=>x.type==='mapPiece').length,4,'4 map pieces');
    eq(run.cameras.length,8,'8 cameras');
    ok(run.vents.length>=16,'vents exist');
    ok(run.doors.some(d=>d.lockType==='keypad'),'keypad door');
    ok(run.doors.some(d=>d.lockType==='brass'),'brass door');
    ok(run.hideSpots.some(h=>h.kind==='bed'),'bed hiding spots');
    ok(run.hideSpots.some(h=>h.kind==='desk'),'desk hiding spots');
    eq(run.notes.filter(x=>x.lore).length,8,'8 lore notes');
    ok(!A.isWall(run.floors[1].map,run.playerStart.x,run.playerStart.y),'start not in wall');
  }
}
eq(solvableCount,runs,'every generated run solvable ('+runs+' runs)');
ok(questOrders.size>1,'quest order randomized across seeds ('+questOrders.size+' variants)');

/* same seed -> same layout */
const g1=A.createGame('HOSPITAL','nightmare'),g2=A.createGame('HOSPITAL','nightmare');
eq(JSON.stringify(g1.run.items),JSON.stringify(g2.run.items),'same seed same items');
eq(g1.run.codes.keypad,g2.run.codes.keypad,'same seed same keypad code');

/* --- difficulty scaling --- */
const gs=A.createGame('X1','story'),gn=A.createGame('X1','nightmare'),go=A.createGame('X1','onelife');
ok(A.entitySpeed(gs)<A.entitySpeed(gn)&&A.entitySpeed(gn)<A.entitySpeed(go),'entity speed scales');
for(const g of [gs,gn,go]){const before=A.entitySpeed(g);g.stage=8;ok(A.entitySpeed(g)>before,'speed escalates by stage');}
ok(!A.DIFFICULTIES.onelife.checkpoints,'one life no checkpoints');

/* --- inventory & crafting --- */
let g=A.createGame('BAG','nightmare');
for(let i=0;i<A.BAG_SLOTS;i++)ok(A.addToBag(g,'type'+i,1),'bag slot '+i);
ok(!A.addToBag(g,'overflow',1),'bag full at '+A.BAG_SLOTS+' slots');
ok(A.addToBag(g,'type0',3),'stacking existing type works when full');
eq(A.invCount(g,'type0'),4,'stack count');
ok(A.removeFromBag(g,'type0',4),'remove stack');
eq(A.invCount(g,'type0'),0,'stack removed');
g=A.createGame('CRAFT','nightmare');
A.addToBag(g,'herb',1);A.addToBag(g,'chemical',1);
eq(A.craft(g,'sedative'),'no-recipe','sedative needs recipe first');
g.player.knowsRecipe=true;
eq(A.craft(g,'sedative'),'sedative','craft sedative with recipe');
eq(A.invCount(g,'sedative'),1,'sedative in bag');
ok(g.achievements.includes('crafter'),'crafter achievement');
A.addToBag(g,'cloth',1);A.addToBag(g,'chemical',1);
eq(A.craft(g,'flare'),'flare','craft flare');
A.addToBag(g,'fuse',1);A.addToBag(g,'wire',1);
eq(A.craft(g,'chargedFuse'),'chargedFuse','craft charged fuse');
A.addToBag(g,'cloth',2);
eq(A.craft(g,'bandage'),'bandage','craft bandage');
eq(A.craft(g,'flare'),null,'cannot craft without ingredients');

/* --- stamina / panting / injury / bandage --- */
g=A.createGame('STAM','nightmare');
const gy=Math.floor(g.player.y);
for(let x=0;x<g.run.floors[1].map.w;x++)g.run.floors[1].map.grid[gy][x]=0;
g.player.y=gy+0.5;g.player.running=true;
for(let i=0;i<200;i++)A.movePlayer(g,1,0,0.05);
ok(g.player.panting,'exhausted player pants');
const pantNoise=A.playerNoiseRadius(g);
g.player.panting=false;g.player.moving=false;
ok(A.playerNoiseRadius(g)<pantNoise,'panting is louder than standing still');
g.player.injured=true;g.player.x=5.5;g.player.running=false;g.player.stamina=100;
const ix0=g.player.x;
for(let i=0;i<20;i++)A.movePlayer(g,1,0,0.05);
const limpDist=g.player.x-ix0;
g.player.injured=false;g.player.x=5.5;
for(let i=0;i<20;i++)A.movePlayer(g,1,0,0.05);
ok(g.player.x-5.5>limpDist,'injured player limps slower');
A.addToBag(g,'bandage',1);g.player.injured=true;
eq(A.useItem(g,'bandage'),'bandage','use bandage');
ok(!g.player.injured,'bandage heals injury');

/* --- detection: light/noise/crouch/hidden/peek/floor --- */
function setupDetect(){
  const gg=A.createGame('DETECT','nightmare');
  gg.entity.floor=1;gg.entity.x=gg.player.x+3;gg.entity.y=gg.player.y;
  const row=Math.floor(gg.player.y);
  for(let x=0;x<gg.run.floors[1].map.w;x++)gg.run.floors[1].map.grid[row][x]=0;
  gg.player.y=row+0.5;gg.entity.y=row+0.5;
  return gg;
}
g=setupDetect();
g.player.lightOn=true;const litScore=A.detectionScore(g);
g.player.lightOn=false;const darkScore=A.detectionScore(g);
ok(litScore>darkScore,'flashlight increases detection');
g.player.lightOn=true;g.player.crouch=true;
ok(A.detectionScore(g)<litScore,'crouching reduces detection');
g.player.crouch=false;g.player.hidden=true;
const hiddenScore=A.detectionScore(g);
ok(hiddenScore<darkScore,'hiding reduces detection most');
g.player.peeking=true;
ok(A.detectionScore(g)>hiddenScore,'peeking while hidden is riskier');
g.entity.floor=3;
eq(A.detectionScore(g),0,'different floor = undetected');
g=setupDetect();g.player.moving=true;g.player.running=true;
const runNoise=A.playerNoiseRadius(g);
g.player.running=false;g.player.crouch=true;
ok(A.playerNoiseRadius(g)<runNoise,'crouch quieter than running');
const gShoes=A.createGame('SHOES','nightmare',{}, {shoes:true});
gShoes.player.moving=true;gShoes.player.running=true;
ok(A.playerNoiseRadius(gShoes)<runNoise,'quiet shoes reduce noise');

/* --- entity AI: hunt, catch, learning, tricks, flicker, enrage --- */
const rng=A.mulberry32(7);
g=setupDetect();
g.player.lightOn=true;g.player.moving=true;g.player.running=true;
for(let i=0;i<30;i++)A.updateEntity(g,0.1,rng);
ok(g.entity.state==='hunt','entity hunts when it detects you');
g=setupDetect();g.entity.x=g.player.x+0.4;g.entity.y=g.player.y;g.entity.state='hunt';
A.updateEntity(g,0.05,rng);
ok(g.over&&!g.won,'entity catches at close range');
/* hiding spot learning (locker/bed/desk) */
g=A.createGame('HIDE','nightmare');
const spot=g.run.hideSpots[0];
teleport(g,spot.floor,spot.x,spot.y);
ok(String(A.doInteract(g,0)).startsWith('hide:'),'can hide');
ok(g.player.hidden,'hidden');
eq(g.entity.learned[spot.id],1,'entity learns hiding spot');
ok(g.achievements.includes('first-hide'),'first-hide achievement');
eq(A.doInteract(g,0),'unhide','can leave hiding');
teleport(g,spot.floor,spot.x,spot.y);A.doInteract(g,0);
g.entity.floor=spot.floor;g.entity.x=spot.x+0.5;g.entity.y=spot.y;g.entity.state='hunt';
g.player.lightOn=true;
A.updateEntity(g,0.05,rng);
ok(g.over,'dragged out when hunted at close range');
/* route heat learning */
g=A.createGame('ROUTE','nightmare');
for(let i=0;i<10;i++)A.movePlayer(g,0.01,0,0.05);
ok(A.hottestRouteTile(g)!==null,'entity learns player routes');
/* item habits -> patrols favored item */
g=A.createGame('HABIT','nightmare');
const batt=g.run.items.find(i=>i.type==='battery');
teleport(g,batt.floor,batt.x,batt.y);A.doInteract(g,0);
eq(g.entity.itemHabits.battery,1,'item habit recorded');
const patrol=A.objectivePatrolTarget(g);
ok(patrol!==null,'entity patrols objectives/items');
/* flashlight flicker reaction */
g=A.createGame('FLICKER','nightmare');
g.time=100;A.noteLightToggle(g);g.time=101;A.noteLightToggle(g);g.time=102;A.noteLightToggle(g);
ok(g.entity.state==='stalk','repeated light toggling draws it');
/* tricks */
g=A.createGame('TRICKS','nightmare');
g.player.power=true;
const trickNames=new Set();
for(let i=0;i<60;i++)trickNames.add(A.entityTrick(g,A.mulberry32(i*13+1)));
ok(trickNames.size>=4,'multiple trick types: '+[...trickNames].join(','));
ok(g.traps.length>0||trickNames.has('set-trap'),'entity sets traps');
/* trap trigger */
g=A.createGame('TRAP','nightmare');
g.traps.push({floor:1,x:g.player.x,y:g.player.y,armed:true});
A.updateSystems(g,0.1);
ok(g.entity.state==='hunt','noise trap alerts entity');
/* enrage speed */
g=A.createGame('ENRAGE','nightmare');
const calmSpeed=A.entitySpeed(g);
g.entity.enrageT=10;
ok(A.entitySpeed(g)>calmSpeed,'enraged entity faster');

/* --- thrown bottle distraction --- */
g=A.createGame('THROW','nightmare');
A.addToBag(g,'bottle',1);
g.entity.floor=1;g.entity.x=g.player.x+8;g.entity.y=g.player.y;g.entity.state='lurk';
g.player.angle=0;
const throwResult=A.throwBottle(g);
ok(throwResult==='distracted'||throwResult==='thrown','bottle thrown: '+throwResult);
if(throwResult==='distracted'){
  ok(g.entity.state==='search','entity investigates bottle crash');
  ok(g.achievements.includes('distractor'),'distractor achievement');
}
eq(A.throwBottle(g),null,'no bottle = no throw');

/* --- barricade + entity breaking --- */
g=A.createGame('BARR','nightmare');
const door=g.run.doors.find(d=>!d.lockType);
teleport(g,door.floor,door.x+0.8,door.y);
A.addToBag(g,'plank',2);
eq(A.barricadeDoor(g),'barricaded','barricade door with plank');
ok(door.barricade===1&&!door.open,'door barricaded shut');
ok(g.achievements.includes('barricader'),'barricader achievement');
ok(A.tileBlocked(g.run,door.floor,door.x,door.y,false),'barricade blocks player');
ok(!A.tileBlocked(g.run,door.floor,door.x,door.y,true),'entity paths to barricade');
teleport(g,door.floor===1?3:1,2.5,2.5);
g.entity.floor=door.floor;g.entity.x=door.x+1.2;g.entity.y=door.y;
g.entity.state='hunt';g.entity.target={floor:door.floor,x:door.x,y:door.y};
g.entity.path=[{floor:door.floor,x:Math.floor(door.x),y:Math.floor(door.y)}];
g.entity.pathT=99;
for(let i=0;i<80&&door.barricade>0;i++)A.updateEntity(g,0.1,rng);
eq(door.barricade,0,'entity breaks through barricade over time');

/* --- vents --- */
g=A.createGame('VENT','nightmare');
const vent=g.run.vents[0];
teleport(g,vent.floor,vent.x,vent.y);
eq(A.doInteract(g,0),'vent','enter vent');
ok(g.player.inVent,'in vent');
ok(g.achievements.includes('vent-rat'),'vent achievement');
eq(A.doInteract(g,0),'vent-exit','exit vent');
/* entity saw you enter -> knows vents */
g=A.createGame('VENT2','nightmare');
const vent2=g.run.vents.find(v=>v.floor===1);
teleport(g,1,vent2.x,vent2.y);
g.entity.floor=1;g.entity.x=vent2.x+2;g.entity.y=vent2.y;
const vrow=Math.floor(vent2.y);
for(let x=0;x<30;x++)g.run.floors[1].map.grid[vrow][x]=0;
g.player.y=vrow+0.5;g.entity.y=vrow+0.5;
A.useVent(g,vent2);
ok(g.entity.knowsVent,'entity learns vents if it sees you enter');

/* --- elevator: power, breakdown, entity rides --- */
g=A.createGame('ELEV','nightmare');
eq(A.useElevator(g,3,rng),'no-power','elevator needs power');
g.player.power=true;
eq(A.useElevator(g,3,()=>0.99),'arrived','elevator arrives with power');
eq(g.player.floor,3,'elevator changed floor');
g.player.power=true;g.run.elevatorBroken=false;
eq(A.useElevator(g,1,()=>0),'breakdown','elevator can break down');
ok(g.run.elevatorBroken&&g.player.elevatorStuckT>0,'breakdown traps player briefly');
g=A.createGame('ELEV2','nightmare');
g.player.power=true;g.entity.floor=1;g.entity.state='hunt';
eq(A.useElevator(g,2,()=>0.99),'arrived','escape by elevator');
ok(g.entity.elevatorT>0,'entity rides elevator after hunted player');
for(let i=0;i<60;i++)A.updateEntity(g,0.1,rng);
eq(g.entity.floor,2,'entity arrived on player floor via elevator');

/* --- stairs --- */
g=A.createGame('STAIRS','nightmare');
const stair=g.run.stairs.find(s=>s.floor===1&&s.dir==='up');
teleport(g,1,stair.x,stair.y);
eq(A.doInteract(g,0),'stairs:2','stairs go up');
eq(g.player.floor,2,'on second floor');

/* --- cameras --- */
g=A.createGame('CAM','nightmare');
teleport(g,2,g.run.security.x,g.run.security.y);
eq(A.doInteract(g,0),'cameras-no-power','cameras need power');
g.player.power=true;
eq(A.doInteract(g,0),'cameras','watch cameras with power');
ok(g.achievements.includes('watcher'),'watcher achievement');
g.entity.floor=0;g.entity.x=g.run.cameras[0].x;g.entity.y=g.run.cameras[0].y;
const feeds=A.viewCameras(g);
ok(feeds[0].seesEntity,'camera sees entity');
g.run.cameras[0].knockedOut=true;
ok(A.viewCameras(g)[0].knockedOut,'knocked-out camera reported');

/* --- map pieces --- */
g=A.createGame('MAP','nightmare');
const piece=g.run.items.find(i=>i.type==='mapPiece'&&i.floor===1);
teleport(g,1,piece.x,piece.y);
eq(A.doInteract(g,0),'map-piece','collect map piece');
ok(g.player.mapFloors[1],'floor map revealed');

/* --- puzzles --- */
g=A.createGame('PUZZLE','nightmare');
ok(!A.solveWiring(g,['RED','RED','RED','RED']),'wrong wiring rejected');
ok(g.player.sanity<100,'wrong wiring shocks');
ok(A.solveWiring(g,g.run.codes.wiring),'correct wiring accepted');
ok(g.player.wired,'wired flag');
ok(!A.enterKeypad(g,'0000'),'wrong keypad rejected');
ok(A.enterKeypad(g,g.run.codes.keypad),'correct keypad accepted');
ok(g.run.doors.find(d=>d.lockType==='keypad').open,'keypad door opens');
ok(!A.openSafe(g,[0,0,0])||g.run.codes.safe.join()=='0,0,0','wrong safe rejected');
/* generator chain */
g=A.createGame('GEN','nightmare');
teleport(g,0,g.run.generator.x,g.run.generator.y);
eq(A.doInteract(g,0),'wiring-menu','generator needs wiring first');
A.solveWiring(g,g.run.codes.wiring);
eq(A.doInteract(g,0),'needs-fuel','generator needs fuel');
A.addToBag(g,'fuel',1);
eq(A.doInteract(g,0),'needs-fuses','generator needs fuses');
A.addToBag(g,'fuse',3);
A.completeQuest(g,'fuses');A.completeQuest(g,'fuel');
eq(A.doInteract(g,0),'generator-on','generator starts');
ok(g.player.power&&g.questDone.generator,'power on + quest done');
/* fuel drains */
g.player.fuelLevel=0.1;A.updateSystems(g,1);
ok(!g.player.power,'fuel empty cuts power');
/* bell puzzle */
g=A.createGame('BELL','nightmare');
ok(!A.ringBell(g,['☾','☾','☾','☾']),'wrong bell order rejected');
ok(g.entity.enrageT>0,'wrong bell enrages it');
A.completeQuest(g,'fuses');A.completeQuest(g,'fuel');A.completeQuest(g,'generator');
A.completeQuest(g,'keycard');
ok(A.ringBell(g,g.run.codes.symbols),'correct bell order accepted');
ok(g.bellRung&&g.questDone.bell,'bell quest done');

/* --- full quest chain end-to-end (escape ending) --- */
function playChain(seed){
  const gg=A.createGame(seed,'nightmare');
  for(const it of gg.run.items.filter(i=>i.type==='fuse')){
    teleport(gg,it.floor,it.x,it.y);A.doInteract(gg,0);}
  ok(gg.questDone.fuses,'chain: fuses done');
  const fuel=gg.run.items.find(i=>i.type==='fuel');
  teleport(gg,fuel.floor,fuel.x,fuel.y);A.doInteract(gg,0);
  ok(gg.questDone.fuel,'chain: fuel done');
  A.solveWiring(gg,gg.run.codes.wiring);
  teleport(gg,0,gg.run.generator.x,gg.run.generator.y);
  eq(A.doInteract(gg,0),'generator-on','chain: generator on');
  A.enterKeypad(gg,gg.run.codes.keypad);
  teleport(gg,2,gg.run.keycardPos.x,gg.run.keycardPos.y);
  eq(A.doInteract(gg,0),'keycard','chain: keycard');
  teleport(gg,1,gg.run.pharmacy.x,gg.run.pharmacy.y);
  eq(A.doInteract(gg,0),'recipe','chain: recipe learned');
  A.addToBag(gg,'herb',1);A.addToBag(gg,'chemical',1);
  eq(A.craft(gg,'sedative'),'sedative','chain: craft sedative');
  ok(gg.questDone.pharmacy,'chain: pharmacy done');
  teleport(gg,1,gg.run.safePos.x,gg.run.safePos.y);
  eq(A.doInteract(gg,0),'safe-menu','chain: safe menu');
  ok(A.openSafe(gg,gg.run.codes.safe),'chain: safe opened');
  ok(gg.player.hasBrassKey&&gg.questDone.safe,'chain: brass key');
  for(const it of gg.run.items.filter(i=>i.type==='doll')){
    teleport(gg,it.floor,it.x,it.y);A.doInteract(gg,0);}
  ok(gg.questDone.dolls,'chain: dolls done');
  ok(A.ringBell(gg,gg.run.codes.symbols),'chain: bell rung');
  teleport(gg,3,gg.run.altar.x,gg.run.altar.y);
  A.doInteract(gg,5);ok(!gg.ritualDone,'chain: ritual not done at 5s');
  eq(A.doInteract(gg,5),'ritual-done','chain: ritual done at 10s');
  return gg;
}
g=playChain('CHAIN');
teleport(g,1,g.run.exit.x,g.run.exit.y);
eq(A.doInteract(g,0),'escape','chain: escape at exit');
ok(g.over&&g.won&&g.ending==='escape','escape ending');
ok(g.achievements.includes('escape'),'escape achievement');
ok(g.achievements.includes('flawless'),'flawless achievement (no deaths)');
/* banish ending: ritual then bell again */
g=playChain('BANISH');
teleport(g,3,g.run.bell.x,g.run.bell.y);
eq(A.doInteract(g,0),'banish','banish at bell after ritual');
ok(g.ending==='banish'&&g.won,'banish ending');
ok(g.achievements.includes('banisher'),'banisher achievement');
/* become ending: wear mask after ritual */
g=playChain('BECOME');
A.addToBag(g,'mask',1);
eq(A.useItem(g,'mask'),'become','wear mask after ritual');
ok(g.ending==='become'&&!g.won,'become ending');
/* mask too early */
g=A.createGame('MASK','nightmare');
A.addToBag(g,'mask',1);
eq(A.useItem(g,'mask'),'mask-too-early','mask inert before ritual');
/* secret ending: all lore + child doll given + escape */
g=playChain('SECRET');
for(const note of g.run.notes.filter(x=>x.lore)){
  teleport(g,note.floor,note.x,note.y);A.doInteract(g,0);}
eq(g.player.loreRead,8,'all lore read');
ok(g.achievements.includes('lorekeeper'),'lorekeeper achievement');
g.child.active=true;g.child.floor=1;g.child.x=g.player.x+0.5;g.child.y=g.player.y;
A.addToBag(g,'childDoll',1);
teleport(g,1,g.child.x,g.child.y);
eq(A.doInteract(g,0),'child-doll-given','give doll to Child');
ok(g.child.givenDoll,'child doll given');
teleport(g,1,g.run.exit.x,g.run.exit.y);
A.doInteract(g,0);
eq(g.ending,'secret','secret ending');
ok(g.achievements.includes('secret'),'secret achievement');
/* exit sealed before ritual */
g=A.createGame('SEALED','nightmare');
teleport(g,1,g.run.exit.x,g.run.exit.y);
eq(A.doInteract(g,0),'exit-sealed','exit sealed before ritual');

/* --- Child entity --- */
g=A.createGame('CHILD','nightmare');
ok(!g.child.active,'child inactive early');
['fuses','fuel','generator','keycard','pharmacy'].forEach(q=>A.completeQuest(g,q));
ok(g.child.active,'child wakes at stage 5');
g.child.floor=1;g.child.x=g.player.x+2;g.child.y=g.player.y;
g.entity.state='lurk';
A.updateChild(g,0.1,rng);
ok(g.entity.state==='hunt','child alerts main entity');
ok(g.events.includes('child-alert')||g.entity.target,'child alert event/target');

/* --- checkpoint / respawn / permadeath --- */
g=A.createGame('CKPT','nightmare');
A.completeQuest(g,'fuses');
ok(g.checkpoint&&g.checkpoint.stage===1,'checkpoint saved');
g.over=true;g.player.sanity=0;
A.respawnAtCheckpoint(g);
ok(!g.over&&g.deaths===1&&g.stage===1,'respawn at checkpoint');
ok(g.player.sanity>0,'sanity restored');
const gPerma=A.createGame('PERMA','nightmare',{permadeath:true});
A.completeQuest(gPerma,'fuses');
ok(!gPerma.checkpoint,'permadeath = no checkpoints');
/* candle mode + knows-floor modifiers */
const gCandle=A.createGame('CANDLE','nightmare',{candle:true});
ok(gCandle.player.candle&&!gCandle.player.lightOn,'candle mode: no flashlight');
ok(A.playerLightLevel(gCandle)<A.playerLightLevel(gn),'candle dimmer than flashlight');
const gKnow=A.createGame('KNOW','nightmare',{knowsFloor:true});
gKnow.entity.floor=3;gKnow.entity.state='lurk';
A.updateEntity(gKnow,0.1,rng);
ok(gKnow.entity.state==='stalk','knows-floor modifier: it comes to your floor');

/* --- sanity / flare repel --- */
g=A.createGame('SANITY','nightmare');
g.player.lightOn=false;g.entity.floor=3;
const s0=g.player.sanity;
for(let i=0;i<100;i++)A.updateSanity(g,0.1);
ok(g.player.sanity<s0,'darkness drains sanity');
g.player.sanity=1;
for(let i=0;i<50&&!g.over;i++)A.updateSanity(g,0.1);
ok(g.over&&/mind/i.test(g.cause),'zero sanity = death');
g=setupDetect();A.addToBag(g,'flare',1);g.entity.state='hunt';
eq(A.useItem(g,'flare'),'flare-repel','flare repels entity');
ok(g.entity.stunT>0,'entity stunned by flare');

/* --- movement collision incl locked door --- */
g=A.createGame('MOVE','nightmare');
const mrow=Math.floor(g.player.y);
for(let x=0;x<30;x++)g.run.floors[1].map.grid[mrow][x]=0;
g.run.floors[1].map.grid[mrow][Math.floor(g.player.x)+2]=1;
g.player.y=mrow+0.5;
const startX=g.player.x;
for(let i=0;i<100;i++)A.movePlayer(g,1,0,0.05);
ok(g.player.x>startX,'player moves');
ok(g.player.x<Math.floor(startX)+2,'wall blocks player');

/* --- meta: tools unlock, best by seed --- */
eq(A.unlockedTools({escapes:0}).uv,false,'UV locked at 0 escapes');
eq(A.unlockedTools({escapes:1}).uv,true,'UV unlocks at 1 escape');
eq(A.unlockedTools({escapes:3}).sensor,true,'sensor unlocks at 3');
eq(A.unlockedTools({escapes:5}).shoes,true,'shoes unlock at 5');
const fakeStats={bestBySeed:{}};
eq(A.updateBestBySeed(fakeStats,'ABC',300),300,'best by seed recorded');
eq(A.updateBestBySeed(fakeStats,'ABC',400),300,'best by seed keeps faster');
eq(A.updateBestBySeed(fakeStats,'ABC',200),200,'best by seed improves');

/* --- full simulated chase across floors --- */
g=setupDetect();
g.player.lightOn=true;
let caught=false;
for(let i=0;i<900&&!g.over;i++)A.updateEntity(g,0.1,rng);
caught=g.over;
ok(caught,'entity eventually catches stationary lit player');

/* --- graphics / control helpers --- */
eq(A.detectQuality({cores:8,memory:8,dpr:3,mobile:false}),'ultra','flagship -> ultra');
eq(A.detectQuality({cores:6,memory:4,dpr:2,mobile:true}),'high','mid phone -> high');
eq(A.detectQuality({cores:4,memory:2,dpr:1,mobile:true}),'low','weak phone -> low');
for(const q of ['ultra','high','medium','low']){
  ok(A.QUALITY_PRESETS[q].pixelRatio>=1,'preset '+q+' pixel ratio');
  ok(A.QUALITY_PRESETS[q].particles>0,'preset '+q+' particles');
}
ok(A.QUALITY_PRESETS.ultra.shadow>A.QUALITY_PRESETS.medium.shadow,'ultra shadows bigger');
eq(A.QUALITY_PRESETS.low.shadow,0,'low disables shadows for fps');
eq(A.analogSpeedScale(0.05),0,'joystick deadzone');
ok(A.analogSpeedScale(0.5)>0.35&&A.analogSpeedScale(0.5)<1,'analog partial speed');
eq(A.analogSpeedScale(1),1,'full deflection full speed');
let look=A.lookStep(0,2,0.016);
ok(look.angle>0&&look.velocity<2,'look inertia moves + decays');
for(let i=0;i<120;i++)look=A.lookStep(look.angle,look.velocity,0.016);
ok(Math.abs(look.velocity)<0.01,'look inertia settles');
/* analog movement: half stick = slower than full stick */
g=A.createGame('ANALOG','nightmare');
const arow=Math.floor(g.player.y);
for(let x=0;x<30;x++)g.run.floors[1].map.grid[arow][x]=0;
g.player.y=arow+0.5;g.player.x=5.5;
for(let i=0;i<20;i++)A.movePlayer(g,0.5,0,0.05);
const halfDist=g.player.x-5.5;
g.player.x=5.5;
for(let i=0;i<20;i++)A.movePlayer(g,1,0,0.05);
ok(g.player.x-5.5>halfDist&&halfDist>0,'analog stick speed scaling');

/* --- boot smoke: fingerprint, warnings, new UI markers --- */
ok(html.includes('WHISKYBOSS-DREAD-1008-3C5C22A6D812402C'),'fingerprint present');
ok(/Photosensitivity/i.test(html),'photosensitivity warning');
ok(/Headphones/i.test(html),'headphones warning');
ok(html.includes('Copyright © 2026 WhiskyBoss'),'copyright notice');
for(const marker of ['Daily Seed','NEW GAME+','Achievements','SECURITY MONITORS',
  'GENERATOR WIRING','CHAPEL BELL','Noise you make','Light on you','Bag','Map','Peek','Throw',
  'Graphics','Look sensitivity','Field of view','Haptics','Gyro look','Left-handed',
  'Auto-run','QUICK USE','three.min.js','SpotLight','FogExp2'])
  ok(html.includes(marker),'UI marker: '+marker);

/* --- regression: spawn facing + ultrawide FOV (wall-spiking bug) --- */
for(let s=0;s<60;s++){
  const gg=A.createGame('SPAWN'+s,'nightmare');
  const map=gg.run.floors[1].map;
  const view=A.bestViewAngle(map,gg.player.x,gg.player.y);
  ok(view.dist>=2.5,'spawn clear view seed '+s+': '+view.dist.toFixed(2)+'m');
  ok(Math.abs(gg.player.angle-view.angle)<0.001,'spawn faces longest view seed '+s);
}
const hFov=(v,a)=>2*Math.atan(Math.tan(v*Math.PI/360)*a)*180/Math.PI;
ok(hFov(A.clampFov(78,21/9),21/9)<=102.5,'ultrawide hFOV clamped: '+hFov(A.clampFov(78,21/9),21/9).toFixed(1));
ok(A.clampFov(78,16/9)<78,'16:9 slightly clamped');
eq(A.clampFov(78,9/16),78,'portrait phone FOV untouched');
ok(A.clampFov(100,32/9)>=42,'super-ultrawide floor respected');

console.log('\n'+n+' assertions, '+fails+' failures');
process.exit(fails?1:0);
