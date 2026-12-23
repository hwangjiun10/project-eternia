import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTNERS } from '../src/catalog.js';
import { getEvolutionRequirement, evolvePartner, stageStatMultiplier } from '../src/evolution.js';

test('all 15 species expose five named and described evolution forms (75 total)', () => {
  assert.equal(PARTNERS.length, 15);
  assert.equal(PARTNERS.reduce((sum, partner) => sum + partner.forms.length, 0), 75);
  for (const partner of PARTNERS) {
    assert.equal(partner.forms.length, 5, partner.id);
    assert.equal(partner.looks.length, 5, partner.id);
    assert.ok(partner.forms.every(Boolean), partner.id);
    assert.ok(partner.looks.every(Boolean), partner.id);
  }
});

test('evolution requirements correctly map every transition from stage 1 to 5', () => {
  const expected = [
    [2, 5, 1],
    [3, 12, 2],
    [4, 22, 3],
    [5, 35, 5]
  ];
  expected.forEach(([nextStage, level, stones], index) => {
    const req = getEvolutionRequirement(index + 1, 'fire');
    assert.deepEqual([req.nextStage, req.requiredLevel, req.stoneCount, req.stoneKey],
      [nextStage, level, stones, 'firestone']);
  });
  assert.equal(getEvolutionRequirement(5, 'fire'), null);
});

test('partner evolves exactly one stage and consumes the correct elemental stones', () => {
  let progress = { stage: 1, level: 50, xp: 0, bond: 0 };
  let items = { firestone: 20 };
  for (let expectedStage = 2; expectedStage <= 5; expectedStage++) {
    const result = evolvePartner(progress, items, 'fire');
    assert.equal(result.ok, true);
    assert.equal(result.progress.stage, expectedStage);
    assert.equal(result.items.firestone, items.firestone - [1, 2, 3, 5][expectedStage - 2]);
    progress = result.progress;
    items = result.items;
  }
  assert.equal(evolvePartner(progress, items, 'fire').reason, 'max-stage');
});

test('evolution cannot bypass level or material requirements and leaves input unchanged', () => {
  const progress = { stage: 1, level: 4, xp: 0 };
  const items = { firestone: 1 };
  const tooLow = evolvePartner(progress, items, 'fire');
  assert.equal(tooLow.ok, false);
  assert.equal(tooLow.reason, 'level');
  assert.equal(progress.stage, 1);
  assert.equal(items.firestone, 1);
  const missingStone = evolvePartner({ ...progress, level: 5 }, { firestone: 0 }, 'fire');
  assert.equal(missingStone.ok, false);
  assert.equal(missingStone.reason, 'stones');
});

test('evolution stat multiplier grows across all five stages', () => {
  assert.deepEqual([1,2,3,4,5].map(stageStatMultiplier), [1,1.24,1.48,1.72,1.96]);
});
