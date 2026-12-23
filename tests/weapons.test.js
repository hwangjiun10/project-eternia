import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPON_POOL, getWeaponGachaPool, WEAPON_RARITY_WEIGHTS } from '../src/weapons.js';

test('weapon pool covers all four elements and all five summon rarities',()=>{
 assert.ok(WEAPON_POOL.length>=16);
 assert.equal(new Set(WEAPON_POOL.map(w=>w.id)).size,WEAPON_POOL.length);
 for(const rarity of ['일반','고급','희귀','영웅','전설'])assert.ok(getWeaponGachaPool(rarity).some(w=>w.rarity===rarity),rarity);
 for(const element of ['불','물','풀','땅'])assert.ok(WEAPON_POOL.some(w=>w.type.includes(element)),element);
});

test('every weapon has a defined combat bonus and readable equipment effect',()=>{
 for(const weapon of WEAPON_POOL){
  assert.ok(weapon.name&&weapon.effect&&weapon.icon,weapon.id);
  assert.ok(weapon.bonus,weapon.id);
  for(const value of Object.values(weapon.bonus))assert.ok(Number.isFinite(value)&&value>=0,weapon.id);
 }
});

test('weapon summon uses the displayed rarity distribution and has safe fallback',()=>{
 assert.equal(WEAPON_RARITY_WEIGHTS.reduce((sum,item)=>sum+item.weight,0),100);
 assert.equal(getWeaponGachaPool('not-a-rarity').length,WEAPON_POOL.length);
});
