import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_RULES, elementalMultiplier, calculateDamage, canRespawn,
  spendEnergy, restoreHealth, nextHand
} from '../src/arena-rules.js';

test('arena uses the agreed three-minute match and seven-second respawn', () => {
  assert.equal(ARENA_RULES.matchSeconds, 180);
  assert.equal(ARENA_RULES.partnerRespawnSeconds, 7);
  assert.equal(ARENA_RULES.partnerRespawnCost, 5);
});

test('four-element counter cycle is consistent', () => {
  assert.equal(elementalMultiplier('fire', 'grass'), 1.15);
  assert.equal(elementalMultiplier('water', 'fire'), 1.15);
  assert.equal(elementalMultiplier('earth', 'water'), 1.15);
  assert.equal(elementalMultiplier('grass', 'earth'), 1.15);
  assert.equal(elementalMultiplier('fire', 'water'), 0.85);
  assert.equal(elementalMultiplier('unknown', 'water'), 1);
});

test('shield reduces damage after elemental matchup', () => {
  assert.equal(calculateDamage(200, 'fire', 'grass'), 230);
  assert.equal(calculateDamage(200, 'fire', 'grass', true), 150);
});

test('partner can return only after seven seconds and with enough energy', () => {
  assert.equal(canRespawn({alive:false,respawnAt:17,now:16.99,energy:10}), false);
  assert.equal(canRespawn({alive:false,respawnAt:17,now:17,energy:4.99}), false);
  assert.equal(canRespawn({alive:false,respawnAt:17,now:17,energy:5}), true);
  assert.equal(canRespawn({alive:true,respawnAt:0,now:20,energy:10}), false);
});

test('energy cannot go below zero when a card is too expensive', () => {
  assert.deepEqual(spendEnergy(2, 3), {ok:false,energy:2});
  assert.deepEqual(spendEnergy(5, 3), {ok:true,energy:2});
});

test('healing is capped at the partner maximum health', () => {
  assert.equal(restoreHealth(1700, 300, 1850), 1850);
  assert.equal(restoreHealth(700, 300, 1850), 1000);
});

test('used cards leave the hand and the next deck card cycles in', () => {
  const result = nextHand(['a','b','c','d','e','f','g','h'], ['a','b','c','d'], 4);
  assert.deepEqual(result.hand, ['b','c','d','e']);
  assert.equal(result.nextIndex, 5);
});
