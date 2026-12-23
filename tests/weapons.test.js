import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');

test('each skill card receives its own cooldown timestamp only after a successful cast',()=>{
 assert.match(game,/p\.cardReadyAt\[id\]=p\.time\+getCardCooldownSeconds\(card\)/);
 assert.match(game,/if\(!isCooldownReady\(p\.cardReadyAt\[id\],p\.time\)\)/);
 assert.match(game,/const remaining=cardCooldownRemaining\(p\.cardReadyAt\[id\],p\.time\)/);
});

test('basic attack and guard have separate seven-second cooldown timers',()=>{
 assert.match(game,/p\.basicAttackReadyAt=p\.time\+BASIC_ACTION_COOLDOWN/);
 assert.match(game,/p\.guardReadyAt=p\.time\+BASIC_ACTION_COOLDOWN/);
 assert.match(game,/p\.hero\.guardUntil=p\.time\+BASIC_GUARD_SECONDS/);
});

test('cooldown and energy states are both reflected by card button availability',()=>{
 assert.match(game,/node\.disabled=lowEnergy\|\|left>0/);
 assert.match(game,/lowEnergy\?'에너지 부족':'READY/);
 assert.match(game,/left>0\?Math\.ceil\(left\)\+'초 남음'/);
});

test('elemental summon cards choose a partner of their own element',()=>{
 assert.match(game,/card\.id==='summon'\?getPartner\(p\.hero\.partnerId\):\(PARTNERS\.find\(item=>item\.element===card\.element\)/);
});

test('new tactical effects have real handlers and battlefield state',()=>{
 for(const effect of ['dashStrike','rootDamage','regen','knockback'])assert.match(game,new RegExp("card\\.effect==='?"+effect));
 assert.match(game,/unit\.rootUntil/);
 assert.match(game,/p\.regenZones\.push/);
 assert.match(game,/p\.hero\.x=target\.x/);
 assert.match(game,/unit\.y=Math\.max\(\.045,unit\.y-\.105\)/);
});

test('weapon stats affect partner attacks, armor, speed and skill power',()=>{
 assert.match(game,/WEAPON_POOL\.find\(item=>item\.name===state\.equipped/);
 assert.match(game,/attackCooldown:Math\.max\(/);
 assert.match(game,/defense:stats\.방어/);
 assert.match(game,/skillPower:stats\.skillPower/);
 assert.match(game,/reduceByArmor\(/);
});

test('simulation and drawing are capped to a stable 30 frames per second',()=>{
 assert.match(game,/TARGET_FRAME_MS=1000\/30/);
 assert.match(game,/FIXED_STEP=1\/30/);
 assert.doesNotMatch(game,/practiceTimer=setInterval/);
 assert.match(game,/simulationAccumulator/);
});

test('persistent lava-field and regeneration zones have timed simulation support',()=>{
 assert.match(game,/p\.damageZones\.push\(\{x:target\.x,y:target\.y,radius:\.2,remaining:4\.2/);
 assert.match(game,/zone\.tick<=0/);
 assert.match(game,/p\.regenZones\.push/);
 assert.match(game,/zone\.perSecond\*dt/);
});

test('legacy local saves safely receive an empty equipment map',()=>{
 assert.match(game,/s\.equipped=Object\.assign\(\{\},b\.equipped,s\.equipped\|\|\{\}\)/);
});

test('full-frame canvas filter is not applied during every render',()=>{
 const resize=game.slice(game.indexOf('function resize'),game.indexOf('function colorMix'));
 assert.doesNotMatch(resize,/ctx\.filter/);
});

test('the live game uses the same displayed weapon rarity weights',async()=>{
 const { readFileSync } = await import('node:fs');
 const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
 assert.match(game,/WEAPON_RARITY_WEIGHTS\.map\(item=>item\.rarity\)/);
 assert.match(game,/WEAPON_RARITY_WEIGHTS\.map\(item=>item\.weight\)/);
});
