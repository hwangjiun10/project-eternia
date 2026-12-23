import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const rules = readFileSync(new URL('../src/battle-rules.js', import.meta.url), 'utf8');

test('battle UI has battlefield drop target, drag ghost, basic actions and evolution cinematic', () => {
  for (const id of ['arena-drop-target', 'battle-drag-ghost', 'evolution-cinematic-image']) assert.ok(html.includes(id), id);
  for (const id of ['basic-attack-button', 'basic-guard-button']) assert.ok(game.includes(id), id);
  assert.match(html, /data-action="settings"/);
});

test('cards are selected and dragged to the two team territories with independent cooldowns', () => {
  assert.match(game, /document\.addEventListener\('pointerdown'/);
  assert.match(game, /document\.addEventListener\('pointermove'/);
  assert.match(game, /document\.addEventListener\('pointerup'/);
  assert.match(game, /useCard\(id,\{x:/);
  assert.match(game, /isInsideTerritory\(aim,side\)/);
  assert.match(game, /p\.selectedCard=id/);
  assert.match(rules, /getCardCooldownSeconds/);
  assert.match(game, /p\.cardReadyAt\[id\]=p\.time\+getCardCooldownSeconds\(card\)/);
});

test('controlled partner and CPU partner move and fight with persistent units and projectiles', () => {
  assert.match(game, /hero:createBattleFighter/);
  assert.match(game, /enemyHero:createBattleFighter/);
  assert.match(game, /hero\.x\+=joy\.x/);
  assert.match(game, /hero\.y\+=joy\.y/);
  assert.match(game, /const all=\[\.\.\.p\.allyUnits,\.\.\.p\.enemyUnits\]/);
  assert.match(game, /applyBasicHit\(target,bolt\.damage,bolt\.element\)/);
  assert.match(game, /enemyTargetX/);
  assert.match(game, /launchBattleProjectile/);
  assert.match(game, /drawEvolutionSilhouette/);
});

test('7-second basic attack and two-second guard are wired to the controls', () => {
  assert.match(game, /basicAction\('attack'\)/);
  assert.match(game, /basicAction\('guard'\)/);
  assert.match(game, /function applyBasicHit/);
  assert.match(rules, /BASIC_ACTION_COOLDOWN = 7/);
  assert.match(rules, /BASIC_GUARD_SECONDS = 2/);
  assert.match(rules, /BASIC_ATTACK_DAMAGE = 5/);
});

test('admin room is a temporary 75-form test lab and labels local-only presence', () => {
  assert.match(game, /const ADMIN_ACCESS_CODE='0126'/);
  assert.match(game, /adminPartnerFormsHtml/);
  assert.match(game, /partner\.forms\.map/);
  assert.match(game, /startPractice\('admin'/);
  assert.match(game, /adminMode\?'ADMIN TEST RESULT'/);
  assert.match(game, /같은 브라우저에서 열린 ETERNIA 탭/);
});

test('evolution animation and sound setting have real UI controls', () => {
  assert.match(game, /playEvolutionCinematic/);
  assert.match(game, /id="master-volume"/);
  assert.match(game, /setMasterVolume/);
  assert.match(game, /image\.dataset\.stage=String\(stage\)/);
  assert.match(css, /evo-image-reveal/);
  assert.match(css, /admin-stage-preview/);
});
