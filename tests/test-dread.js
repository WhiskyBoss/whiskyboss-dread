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

/* --- seed / rng determinism --- */
eq(A.hashSeed('DREAD1'),A.hashSeed('DREAD1'),'seed hash deterministic');
ok(A.hashSeed('DREAD1')!==A.hashSeed('DREAD2'),'seed hash differs');
const r1=A.mulberry32(42),r2=A.mulberry32(42);
eq(r1(),r2(),'rng deterministic');

/* --- solvability across seeds & difficulties --- */
let solvableCount=0,runs=0;
for(const diff of ['story','nightmare','onelife']){
  for(let i=0;i<60;i++){
    const run=A.generateRun('SEED'+i+'-'+diff,diff);runs++;
    if(run.solvable)solvableCount++;
    /* independent reachability re-check */
    const dist=A.bfsDistances(run.map,Math.floor(run.playerStart.x),Math.floor(run.playerStart.y));
    const pts=[run.generator,run.keyPos,run.altar,run.exit,...run.items];
    for(const p of pts)ok(dist[Math.floor(p.y)][Math.floor(p.x)]>=0,'reachable '+diff+' '+i);
    eq(run.items.filter(x=>x.type==='fuse').length,3,'3 fuses');
    eq(run.items.filter(x=>x.type==='doll').length,3,'3 dolls');
    eq(run.items.filter(x=>x.type==='battery').length,A.DIFFICULTIES[diff].batteries,'batteries by difficulty');
    eq(run.lockers.length,7,'7 lockers');
    ok(!A.isWall(run.map,run.playerStart.x,run.playerStart.y),'start not in wall');
    ok(!A.isWall(run.map,run.entitySpawn.x,run.entitySpawn.y),'entity spawn not in wall');
  }
}
eq(solvableCount,runs,'every generated run solvable ('+runs+' runs)');

/* same seed -> same layout */
const g1=A.createGame('HOSPITAL','nightmare'),g2=A.createGame('HOSPITAL','nightmare');
eq(JSON.stringify(g1.run.items),JSON.stringify(g2.run.items),'same seed same items');
eq(g1.run.exit.x,g2.run.exit.x,'same seed same exit');

/* --- pathfinding --- */
const path1=A.bfsPath(g1.run.map,Math.floor(g1.player.x),Math.floor(g1.player.y),
  Math.floor(g1.run.exit.x),Math.floor(g1.run.exit.y));
ok(path1&&path1.length>3,'path to exit exists');
eq(A.bfsPath(g1.run.map,0,0,0,0).length,1,'trivial path');

/* --- difficulty scaling --- */
const gs=A.createGame('X1','story'),gn=A.createGame('X1','nightmare'),go=A.createGame('X1','onelife');
ok(A.entitySpeed(gs)<A.entitySpeed(gn)&&A.entitySpeed(gn)<A.entitySpeed(go),'entity speed scales with difficulty');
for(const g of [gs,gn,go]){const before=A.entitySpeed(g);g.stage=5;ok(A.entitySpeed(g)>before,'speed escalates by stage');}
ok(!A.DIFFICULTIES.onelife.checkpoints&&A.DIFFICULTIES.nightmare.checkpoints,'one life has no checkpoints');

/* --- detection: light/noise/crouch/hidden --- */
function setupDetect(){
  const g=A.createGame('DETECT','nightmare');
  g.entity.x=g.player.x+4;g.entity.y=g.player.y;
  /* clear a corridor row for LOS */
  const gy=Math.floor(g.player.y);
  for(let x=0;x<g.run.map.w;x++)g.run.map.grid[gy][x]=0;
  g.player.y=gy+0.5;g.entity.y=gy+0.5;
  return g;
}
let g=setupDetect();
g.player.lightOn=true;const litScore=A.detectionScore(g);
g.player.lightOn=false;const darkScore=A.detectionScore(g);
ok(litScore>darkScore,'flashlight increases detection');
g.player.lightOn=true;g.player.crouch=true;
ok(A.detectionScore(g)<litScore,'crouching reduces detection');
g.player.crouch=false;g.player.hidden=true;
ok(A.detectionScore(g)<darkScore,'hiding reduces detection most');
g=setupDetect();g.player.moving=true;g.player.running=true;
const runNoise=A.playerNoiseRadius(g);
g.player.running=false;g.player.crouch=true;
ok(A.playerNoiseRadius(g)<runNoise,'crouch quieter than running');

/* --- entity AI state machine --- */
g=setupDetect();
g.player.lightOn=true;g.player.moving=true;g.player.running=true;
const rng=A.mulberry32(7);
for(let i=0;i<30;i++)A.updateEntity(g,0.1,rng);
ok(g.entity.state==='hunt','entity hunts when it detects you');
ok(g.entity.target&&Math.abs(g.entity.target.x-g.player.x)<0.01,'hunt targets player');
/* catch */
g=setupDetect();g.entity.x=g.player.x+0.4;g.entity.y=g.player.y;g.entity.state='hunt';
A.updateEntity(g,0.05,rng);
ok(g.over&&!g.won,'entity catches player at close range');
/* locker learning */
g=A.createGame('LOCKER','nightmare');
const locker=g.run.lockers[0];
g.player.x=locker.x;g.player.y=locker.y;
eq(A.doInteract(g,0),'hide','can hide in locker');
ok(g.player.hidden,'hidden after locker');
eq(g.entity.learned[locker.id],1,'entity learns hiding spot');
eq(A.doInteract(g,0),'unhide','can leave locker');
/* dragged out if learned + hunting */
g.player.x=locker.x;g.player.y=locker.y;A.doInteract(g,0);
g.entity.x=locker.x+0.5;g.entity.y=locker.y;g.entity.state='hunt';
g.player.lightOn=true;
A.updateEntity(g,0.05,rng);
ok(g.over,'dragged from locker when hunted at close range');

/* --- objective chain --- */
g=A.createGame('CHAIN','nightmare');
function teleport(x,y){g.player.x=x;g.player.y=y;g.player.hidden=false;}
for(const it of g.run.items.filter(i=>i.type==='fuse')){teleport(it.x,it.y);A.doInteract(g,0);}
eq(g.stage,1,'3 fuses -> generator stage');
teleport(g.run.generator.x,g.run.generator.y);eq(A.doInteract(g,0),'generator','generator on');
eq(g.stage,2,'generator -> key stage');ok(g.player.power,'power on');
teleport(g.run.keyPos.x,g.run.keyPos.y);eq(A.doInteract(g,0),'key','key taken');
eq(g.stage,3,'key -> dolls stage');
for(const it of g.run.items.filter(i=>i.type==='doll')){teleport(it.x,it.y);A.doInteract(g,0);}
eq(g.stage,4,'3 dolls -> ritual stage');
teleport(g.run.altar.x,g.run.altar.y);
A.doInteract(g,5);eq(g.stage,4,'ritual not done at 5s');
A.doInteract(g,5);eq(g.stage,5,'ritual done at 10s -> escape');
teleport(g.run.exit.x,g.run.exit.y);
eq(A.doInteract(g,0),'escape','escape at exit');
ok(g.over&&g.won,'won after escape');
/* out-of-order items are inert */
g=A.createGame('ORDER','nightmare');
const doll=g.run.items.find(i=>i.type==='doll');
teleport(doll.x,doll.y);
const near=A.nearestInteractable(g);
ok(!near||near.kind!=='item'||near.extra!==doll,'dolls inert before their stage');

/* --- checkpoint / respawn --- */
g=A.createGame('CKPT','nightmare');
for(const it of g.run.items.filter(i=>i.type==='fuse')){teleport(it.x,it.y);A.doInteract(g,0);}
ok(g.checkpoint&&g.checkpoint.stage===1,'checkpoint saved at stage advance');
g.over=true;g.player.sanity=0;
A.respawnAtCheckpoint(g);
ok(!g.over&&g.deaths===1&&g.stage===1,'respawn at checkpoint');
ok(g.player.sanity>0,'sanity restored on respawn');

/* --- sanity --- */
g=A.createGame('SANITY','nightmare');
g.player.lightOn=false;g.entity.x=g.player.x+20;g.entity.y=g.player.y;
const s0=g.player.sanity;
for(let i=0;i<100;i++)A.updateSanity(g,0.1);
ok(g.player.sanity<s0,'darkness drains sanity');
g.player.sanity=1;g.player.lightOn=false;
for(let i=0;i<50&&!g.over;i++)A.updateSanity(g,0.1);
ok(g.over&&/mind/i.test(g.cause),'zero sanity = death');

/* --- movement collision --- */
g=A.createGame('MOVE','nightmare');
const gy=Math.floor(g.player.y);
for(let x=0;x<g.run.map.w;x++)g.run.map.grid[gy][x]=0;
g.run.map.grid[gy][Math.floor(g.player.x)+2]=1;
g.player.y=gy+0.5;
const startX=g.player.x;
for(let i=0;i<100;i++)A.movePlayer(g,1,0,0.05);
ok(g.player.x>startX,'player moves');
ok(g.player.x<Math.floor(startX)+2,'wall blocks player');

/* --- full simulated chase: entity eventually reaches a stationary lit player --- */
g=setupDetect();
g.player.lightOn=true;
let caught=false;
for(let i=0;i<600&&!g.over;i++)A.updateEntity(g,0.1,rng);
caught=g.over;
ok(caught,'entity eventually catches stationary lit player');

/* --- boot smoke: fingerprint + warnings present in page --- */
ok(html.includes('WHISKYBOSS-DREAD-1008-3C5C22A6D812402C'),'fingerprint present');
ok(/Photosensitivity/i.test(html),'photosensitivity warning');
ok(/Headphones/i.test(html),'headphones warning');
ok(html.includes('Copyright © 2026 WhiskyBoss'),'copyright notice');

console.log('\n'+n+' assertions, '+fails+' failures');
process.exit(fails?1:0);
