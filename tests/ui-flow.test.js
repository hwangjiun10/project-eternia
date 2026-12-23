import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const gameJs = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

test('app entry loads versioned CSS and the current game module', () => {
  assert.match(indexHtml, /styles\.css\?v=/);
  assert.match(indexHtml, /src\/game\.js\?v=/);
});

test('first-run intro waits for four-element reference art before enabling START', () => {
  for (const partnerId of ['ashcat','coralserpent','mossdeer','rockboar']) {
    assert.match(indexHtml, new RegExp('data-partner="' + partnerId + '"'));
  }
  assert.match(gameJs, /const began=Date\.now\(\),duration=5000/);
  assert.match(gameJs, /partnerSheetReady/);
  assert.match(gameJs, /partnerSheetFailed/);
  assert.match(indexHtml, /id="intro-progress-fill"/);
});

test('battle entry repairs the deck before hiding the lobby and shows the match countdown', () => {
  const start = gameJs.indexOf('function enterWorld');
  const end = gameJs.indexOf('function chooseStarter', start);
  const block = gameJs.slice(start, end);
  assert.ok(block.indexOf('normalizeBattleDeck') < block.indexOf("classList.add('hidden')"));
  assert.match(gameJs, /const sequence=MATCH_COUNTDOWN/);
  assert.match(gameJs, /id="match-countdown"/);
  assert.match(styles, /#battle-screen #match-countdown/);
});

test('runtime errors display a recoverable message instead of silently leaving a blank screen', () => {
  assert.match(indexHtml, /id="runtime-error"/);
  assert.match(gameJs, /window\.addEventListener\('error'/);
  assert.match(gameJs, /reload-game/);
});

test('intro start remains visible while artwork loads and supports retry',()=>{
 assert.match(styles,/#intro-screen \.intro-start\{opacity:1/);
 assert.match(indexHtml,/id="intro-start"[^>]*>로딩 중/);
 assert.match(gameJs,/partnerSheetFailed\?\x27다시 불러오기/);
 assert.match(gameJs,/if\(partnerSheetFailed\)\{location\.reload\(\);return;\}/);
});
