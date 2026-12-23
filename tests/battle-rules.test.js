import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../src/catalog.js';
import {
 BASIC_ACTION_COOLDOWN,BASIC_GUARD_SECONDS,BASIC_ATTACK_DAMAGE,
 CARD_COOLDOWN_SECONDS,getCardCooldownSeconds,cardCooldownRemaining,isCooldownReady,
 isInsideTerritory,clampToTerritory,guardDamage,reduceByArmor,armorMultiplier
} from '../src/battle-rules.js';

test('basic abilities use a seven-second cooldown, two-second guard and five damage',()=>{
 assert.equal(BASIC_ACTION_COOLDOWN,7);
 assert.equal(BASIC_GUARD_SECONDS,2);
 assert.equal(BASIC_ATTACK_DAMAGE,5);
});

test('every tactical card has an explicit positive independent cooldown',()=>{
 const ids=CARDS.map(card=>card.id);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(Object.keys(CARD_COOLDOWN_SECONDS).sort(),ids.slice().sort());
 for(const card of CARDS){
  assert.ok(Number.isFinite(getCardCooldownSeconds(card))&&getCardCooldownSeconds(card)>=5&&getCardCooldownSeconds(card)<=10,card.id);
 }
});

test('stronger and more theatrical skills have longer cooldowns',()=>{
 assert.ok(getCardCooldownSeconds('earthquake')>getCardCooldownSeconds('flare'));
 assert.ok(getCardCooldownSeconds('lavafield')>getCardCooldownSeconds('vine'));
 assert.ok(getCardCooldownSeconds('storm')>getCardCooldownSeconds('shield'));
 assert.ok(getCardCooldownSeconds('summon_water')>getCardCooldownSeconds('vine'));
});

test('each card timer counts down independently and becomes ready at zero',()=>{
 const readyAt={flare:9,earthquake:19,vine:8};
 assert.equal(cardCooldownRemaining(readyAt.flare,4),5);
 assert.equal(cardCooldownRemaining(readyAt.earthquake,4),15);
 assert.equal(cardCooldownRemaining(readyAt.vine,4),4);
 assert.equal(isCooldownReady(readyAt.flare,8.99),false);
 assert.equal(isCooldownReady(readyAt.flare,9),true);
 assert.equal(isCooldownReady(readyAt.earthquake,9),false);
 assert.equal(isCooldownReady(undefined,0),true);
});

test('all card deployment points stay inside the correct team half',()=>{
 assert.equal(isInsideTerritory({x:.4,y:.7},'ally'),true);
 assert.equal(isInsideTerritory({x:.4,y:.3},'ally'),false);
 assert.equal(isInsideTerritory({x:.4,y:.3},'enemy'),true);
 assert.equal(isInsideTerritory({x:.4,y:.7},'enemy'),false);
 assert.deepEqual(clampToTerritory({x:2,y:.1},'ally'),{x:.96,y:.53});
 assert.deepEqual(clampToTerritory({x:0,y:.99},'ally'),{x:.04,y:.96});
 assert.deepEqual(clampToTerritory({x:-1,y:.9},'enemy'),{x:.04,y:.47});
});

test('two-second defense reduces incoming damage by 75 percent',()=>{
 assert.equal(guardDamage(100,true),25);
 assert.equal(guardDamage(100,false),100);
});

test('armor reduces skill damage while higher armor provides stronger mitigation',()=>{
 assert.equal(reduceByArmor(100,0),100);
 assert.equal(reduceByArmor(100,50),83);
 assert.ok(reduceByArmor(100,100)<reduceByArmor(100,50));
});

test('continuous per-frame damage keeps fractional armor scaling',()=>{
 const hit=.6*armorMultiplier(50);
 assert.ok(hit>0&&hit<.6&&hit<1);
 assert.equal(armorMultiplier(0),1);
});

test('skill cooldowns use a ten-second bar and a five-second minimum',async()=>{
 const {SKILL_COOLDOWN_BAR_SECONDS}=await import('../src/battle-rules.js');
 assert.equal(SKILL_COOLDOWN_BAR_SECONDS,10);
 for(const card of CARDS)assert.ok(getCardCooldownSeconds(card)>=5&&getCardCooldownSeconds(card)<=10,card.id);
});
