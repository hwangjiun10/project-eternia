import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PARTNERS } from '../src/catalog.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const artPath = (id, stage) => resolve(root, 'assets', 'partners', 'evolutions', id + '-stage-' + stage + '.svg');

test('all 12 partners have five separate evolution illustrations (60 files)', () => {
  assert.equal(PARTNERS.length, 12);
  let count = 0;
  for (const partner of PARTNERS) {
    for (let stage = 1; stage <= 5; stage++) {
      const file = artPath(partner.id, stage);
      assert.ok(existsSync(file), partner.id + ' stage ' + stage + ' illustration missing');
      const source = readFileSync(file, 'utf8');
      assert.match(source, /^<svg\b/, partner.id);
      assert.match(source, /viewBox="0 0 512 512"/, partner.id);
      assert.match(source, new RegExp('data-partner="' + partner.id + '"'));
      assert.match(source, new RegExp('data-stage="' + stage + '"'));
      assert.match(source, /<linearGradient/, partner.id + ' gradient');
      assert.match(source, /<path\b/, partner.id + ' organic silhouette');
      assert.match(source, /stroke-width=/, partner.id + ' linework');
      assert.ok(statSync(file).size > 2800, partner.id + ' stage ' + stage + ' art is unexpectedly small');
      count++;
    }
  }
  assert.equal(count, 60);
});

test('each partner keeps a recognizable identity while every stage changes the actual artwork', () => {
  for (const partner of PARTNERS) {
    const stages = [1,2,3,4,5].map(stage => readFileSync(artPath(partner.id, stage), 'utf8'));
    assert.equal(new Set(stages).size, 5, partner.id + ' evolution stages must be distinct assets');
    for (const stage of stages) {
      assert.match(stage, new RegExp('data-partner="' + partner.id + '"'));
      assert.ok(stage.includes(partner.species), partner.id + ' species identity missing');
    }
    assert.notEqual(stages[0].length, stages[4].length, partner.id + ' first and final forms should change silhouette detail');
  }
});

test('the legacy partner artwork remains available as a safe fallback', () => {
  for (const partner of PARTNERS) {
    const legacy = resolve(root, 'assets', 'partners', partner.id + '.svg');
    assert.ok(existsSync(legacy), partner.id + ' legacy sprite missing');
    assert.match(readFileSync(legacy, 'utf8'), /<svg\b/);
  }
});


test('3D battle selects the requested evolution stage and preserves sprite aspect ratio during movement', () => {
  assert.ok(existsSync(resolve(root, 'codex-sheet.png')), 'uploaded transparent codex art missing from repository root');
  const arena = readFileSync(resolve(root, 'src', 'arena-v2.js'), 'utf8');
  const battle = readFileSync(resolve(root, 'battle-v2.html'), 'utf8');
  assert.match(battle, /partnerStageSelect/);
  assert.match(arena, /function createUnit\(config,team,z,stage=1\)/);
  assert.match(arena, /extractPartner\(partnerSheetImage,unit\.config\.art,stage\)/);
  assert.match(arena, /baseSpriteWidth/);
  assert.match(arena, /codex-sheet\.avif/);
});


test('Ashcat uses a procedural 3D rig with articulated limbs, tail and stage-specific mane', () => {
  const arena = readFileSync(resolve(root, 'src', 'arena-v2.js'), 'utf8');
  assert.match(arena, /function createAshcat3D\(unit\)/);
  assert.match(arena, /new THREE\.SphereGeometry/);
  assert.match(arena, /function animateAshcat3D\(/);
  assert.match(arena, /unit\.model=createAshcat3D\(unit\)/);
  assert.match(arena, /leg\.pivot\.rotation\.x/);
  assert.match(arena, /model\.tail\.rotation\.x/);
  assert.match(arena, /const maneCount=stage===1\?7:8\+stage\*2/);
  assert.match(arena, /if\(unit\.procedural3D\)/);
});
