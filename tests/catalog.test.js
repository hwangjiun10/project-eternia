import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, REGIONS, PARTNERS, PARTNER_RARITY, ADVANTAGE, getElementMultiplier, CARDS } from '../src/catalog.js';

test('ETERNIA defines exactly five elements and five matching regions', () => {
  assert.equal(ELEMENTS.length, 5);
  assert.equal(REGIONS.length, 5);
  for (const element of ELEMENTS) {
    assert.ok(REGIONS.some(region => region.element === element.id));
  }
});

test('all 15 partner species have five named and described evolution stages', () => {
  assert.equal(PARTNERS.length, 15);
  assert.equal(new Set(PARTNERS.map(partner => partner.id)).size, 15);
  for (const partner of PARTNERS) {
    assert.equal(partner.forms.length, 5, partner.id);
    assert.equal(partner.looks.length, 5, partner.id);
    assert.ok(partner.species && partner.role && partner.weapon);
    assert.ok(partner.passive && partner.skill && partner.ultimate && partner.lore);
    assert.ok(['일반', '고급', '희귀', '영웅', '전설'].includes(PARTNER_RARITY[partner.id]));
  }
});

test('element advantage follows the specified five-element cycle', () => {
  const cycle = ['fire', 'grass', 'earth', 'lightning', 'water'];
  for (let i = 0; i < cycle.length; i++) {
    const attacker = cycle[i];
    const defender = cycle[(i + 1) % cycle.length];
    assert.equal(ADVANTAGE[attacker], defender);
    assert.equal(getElementMultiplier(attacker, defender), 1.35);
    assert.equal(getElementMultiplier(defender, attacker), 0.75);
    assert.equal(getElementMultiplier(attacker, attacker), 1);
  }
});

test('all tactical cards have unique ids, valid costs, rarity and implemented effects', () => {
  assert.ok(CARDS.length >= 16);
  assert.equal(new Set(CARDS.map(card => card.id)).size, CARDS.length);
  const rarities = new Set(['일반', '고급', '희귀', '영웅', '전설']);
  const effects = new Set(['summon', 'damage', 'heal', 'shield', 'slowDamage', 'buff']);
  for (const card of CARDS) {
    assert.ok(Number.isInteger(card.cost) && card.cost > 0, card.id);
    assert.ok(rarities.has(card.rarity), card.id);
    assert.ok(effects.has(card.effect), card.id);
    assert.ok(ELEMENTS.some(element => element.id === card.element), card.id);
  }
  for (const rarity of rarities) assert.ok(CARDS.some(card => card.rarity === rarity), rarity);
});

test('starter tactical deck contains eight available cards', () => {
  const starter = ['summon', 'flare', 'tide', 'vine', 'storm', 'wall', 'shield', 'dash'];
  assert.equal(starter.length, 8);
  for (const id of starter) assert.ok(CARDS.some(card => card.id === id), id);
});
