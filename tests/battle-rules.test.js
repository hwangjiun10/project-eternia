import test from 'node:test';
import assert from 'node:assert/strict';
import { DUEL_COOLDOWNS, DUEL_BAR_SECONDS, getDuelMoves, duelDamage, getCooldownRemaining } from '../src/duel-rules.js';
import { PARTNERS } from '../src/catalog.js';

test('1v1 basic, signature, active, ultimate and guard actions all have cooldowns',()=>{
 assert.deepEqual(Object.keys(DUEL_COOLDOWNS),['basic','skill','active','ultimate','guard']);
 assert.deepEqual(Object.values(DUEL_COOLDOWNS),[7,5,7,10,7]);
 assert.equal(DUEL_BAR_SECONDS,10);
});

test('every partner has one basic move, two special moves, one ultimate and guard',()=>{
 for(const partner of PARTNERS){
  const moves=getDuelMoves(partner);
  assert.equal(moves.length,5);
  assert.deepEqual(moves.map(m=>m.id),['basic','skill','active','ultimate','guard']);
  assert.ok(moves.every(move=>move.cooldown>=5&&move.cooldown<=10));
 }
});

test('damage applies elemental advantage, armor and the two-second defense stance',()=>{
 assert.equal(duelDamage(100,1,0,false),100);
 assert.ok(duelDamage(100,1.35,0,false)>100);
 assert.ok(duelDamage(100,1,60,false)<100);
 assert.equal(duelDamage(100,1,0,true),35);
});

test('each move has an independent cooldown countdown',()=>{
 const timers={skill:5,active:7,ultimate:10};
 assert.equal(getCooldownRemaining(timers.skill,2),3);
 assert.equal(getCooldownRemaining(timers.active,2),5);
 assert.equal(getCooldownRemaining(timers.ultimate,2),8);
 assert.equal(getCooldownRemaining(undefined,2),0);
});
