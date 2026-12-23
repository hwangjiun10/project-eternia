import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBattleDeck, MATCH_COUNTDOWN, remainingMatchSeconds } from '../src/game-rules.js';

const valid = ['summon','flare','tide','vine','storm','wall','shield','dash','bloom'];

test('damaged or outdated saves are repaired to a valid eight-card deck', () => {
  assert.deepEqual(
    normalizeBattleDeck(['summon','old-card','flare'], valid, ['summon','flare','tide','vine','storm','wall','shield','dash']),
    ['summon','flare','tide','vine','storm','wall','shield','dash']
  );
});

test('deck repair removes duplicates, unknown cards and never exceeds eight cards', () => {
  const deck = normalizeBattleDeck(['summon','summon','flare','unknown','tide','vine','storm','wall','shield','dash','bloom'], valid, []);
  assert.equal(deck.length, 8);
  assert.equal(new Set(deck).size, 8);
  assert.ok(deck.every(id => valid.includes(id)));
});

test('match countdown order and three-minute timer are stable', () => {
  assert.deepEqual(MATCH_COUNTDOWN, ['3','2','1','START']);
  assert.equal(remainingMatchSeconds(0), 180);
  assert.equal(remainingMatchSeconds(1), 179);
  assert.equal(remainingMatchSeconds(179.5), 1);
  assert.equal(remainingMatchSeconds(180), 0);
});
