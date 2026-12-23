import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');

test('battle interface is a direct one-on-one duel with two partner status panels',()=>{
 assert.match(game,/1 VS 1 · CPU 배틀/);
 assert.match(game,/id="duel-player-hp"/);
 assert.match(game,/id="duel-enemy-hp"/);
 assert.match(game,/id="duel-actions"/);
 assert.match(game,/function drawBattleScene/);
 assert.doesNotMatch(game,/id="card-hand"/);
 assert.doesNotMatch(game,/battle-card-hand/);
 assert.match(css,/\.duel-action-grid/);
});

test('battle screen no longer exposes lanes, field deployment or a movement joystick',()=>{
 assert.match(css,/#arena-drop-target,#battle-drag-ghost,#battle-screen #touch-zone\{display:none/);
 assert.match(game,/function startPractice/);
 assert.doesNotMatch(game,/전투에는 유효한 카드 8장이 필요합니다/);
 assert.doesNotMatch(html,/카드 스킬 배치 전장/);
});

test('player chooses a move and the CPU answers with one duel move',()=>{
 assert.match(game,/data-action="duel-move"/);
 assert.match(game,/function useDuelMove/);
 assert.match(game,/setTimeout\(\(\)=>runCpuDuelTurn\(\),520\)/);
 assert.match(game,/function runCpuDuelTurn/);
 assert.match(game,/chooseCpuDuelMove/);
});

test('battle actions update health, elemental advantage, status effects and result',()=>{
 assert.match(game,/duelDamage\(power,multiplier,target\.defense/);
 assert.match(game,/target\.hp=Math\.max\(0,target\.hp-damage\)/);
 assert.match(game,/fighter\.element==='fire'/);
 assert.match(game,/fighter\.element==='water'/);
 assert.match(game,/fighter\.element==='grass'/);
 assert.match(game,/fighter\.element==='earth'/);
 assert.match(game,/function finishPractice/);
});
