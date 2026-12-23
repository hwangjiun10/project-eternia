import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTNERS, getElementMultiplier } from '../src/catalog.js';
import { DUEL_COOLDOWNS, DUEL_BAR_SECONDS, getDuelMoves, duelDamage, chooseCpuDuelMove, getCooldownRemaining } from '../src/duel-rules.js';

test('every partner gets a five-action 1v1 move set based on its own identity',()=>{
 for(const partner of PARTNERS){
  const moves=getDuelMoves(partner);
  assert.deepEqual(moves.map(move=>move.id),['basic','skill','active','ultimate','guard']);
  assert.ok(moves[1].label&&moves[2].label&&moves[3].label,partner.id);
 }
});

test('all move cooldowns respect the five-second minimum and ten-second UI scale',()=>{
 assert.equal(DUEL_BAR_SECONDS,10);
 for(const [id,seconds] of Object.entries(DUEL_COOLDOWNS)){
  assert.ok(seconds>=5&&seconds<=10,id);
 }
});

test('element advantage and defense are applied to a single duel hit',()=>{
 const neutral=duelDamage(100,1,0,false);
 const strong=duelDamage(100,1.35,0,false);
 const armored=duelDamage(100,1,60,false);
 const guarded=duelDamage(100,1,0,true);
 assert.equal(neutral,100);
 assert.ok(strong>neutral);
 assert.ok(armored<neutral);
 assert.equal(guarded,35);
 assert.equal(getElementMultiplier('fire','grass'),1.35);
});

test('CPU selects a reasonable move based on available actions and health',()=>{
 assert.equal(chooseCpuDuelMove(['basic','skill','active','ultimate'],1,1),'skill');
 assert.equal(chooseCpuDuelMove(['basic','active','ultimate'],.4,1),'ultimate');
 assert.equal(chooseCpuDuelMove(['basic','active'],.9,1),'active');
 assert.equal(chooseCpuDuelMove(['basic','guard'],.2,1),'guard');
});

test('cooldown remaining is calculated independently for each move',()=>{
 const readyAt={skill:5,active:7,ultimate:10};
 assert.equal(getCooldownRemaining(readyAt.skill,2),3);
 assert.equal(getCooldownRemaining(readyAt.active,2),5);
 assert.equal(getCooldownRemaining(readyAt.ultimate,2),8);
 assert.equal(getCooldownRemaining(undefined,2),0);
});
