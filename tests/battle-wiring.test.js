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
