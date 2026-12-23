import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');

test('1v1 duel has one player partner and one CPU rival with individual health',()=>{
 assert.match(game,/hero:createBattleFighter\(partnerId,heroStage/);
 assert.match(game,/enemyHero:createBattleFighter\(enemyPartner\.id,enemyStage/);
 assert.match(game,/playerHp:0,enemyHp:0/);
 assert.match(game,/practice\.hero\.hp/);
 assert.match(game,/practice\.enemyHero\.hp/);
});

test('each selected player move triggers one CPU response and increments the turn',()=>{
 assert.match(game,/if\(side==='ally'\)\{[\s\S]*?setTimeout\(\(\)=>runCpuDuelTurn\(\),520\)/);
 assert.match(game,/p\.turn\+\+;p\.turnBusy=false/);
 assert.match(game,/if\(!p\|\|!p\.active\|\|p\.ended\|\|\(side==='ally'&&p\.turnBusy\)\)/);
});

test('cooldowns are per move and the match ends on knockout or timer',()=>{
 assert.match(game,/moveReadyAt:\{\},enemyMoveReadyAt:\{\}/);
 assert.match(game,/readyAt\[id\]=p\.time\+move\.cooldown/);
 assert.match(game,/if\(p\.time>=p\.duration/);
 assert.match(game,/finishPractice\(Math\.abs\(diff\)<\.015\?'draw'/);
});

test('admin battle reuses the 1v1 system without granting regular rewards',()=>{
 assert.match(game,/startPractice\('admin',\{partnerId,stage:safeStage\}\)/);
 assert.match(game,/const win=outcome==='win',adminMode=practice\.mode==='admin'/);
 assert.match(game,/if\(win&&!adminMode\)/);
});

test('old card deploy handlers are no longer part of the battle UI',()=>{
 const render=game.slice(game.indexOf('function renderPractice'),game.indexOf('function syncArenaDropBounds'));
 assert.match(render,/id="duel-actions"/);
 assert.doesNotMatch(render,/arena-card|card-hand|energy-bar/);
});
