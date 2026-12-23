import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PARTNERS } from '../src/catalog.js';
import { sheetRect } from '../src/reference-sheet.js';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const sheet=readFileSync(resolve(root,'assets','partners','reference-sheet.png'));

test('uploaded reference sheet is the expected native four-element image',()=>{
 assert.equal(sheet.toString('hex',0,8),'89504e470d0a1a0a');
 assert.equal(sheet.readUInt32BE(16),1536);
 assert.equal(sheet.readUInt32BE(20),838);
 assert.equal(PARTNERS.length,12);
});

test('all 60 active partner stages map to unique bounded source cells',()=>{
 const crops=new Set();
 for(const p of PARTNERS)for(let stage=1;stage<=5;stage++){
  const r=sheetRect(p.id,stage,1536,838);
  assert.ok(r,p.id+' '+stage);
  assert.ok(r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=1536&&r.y+r.h<=838);
  const key=JSON.stringify(r);assert.ok(!crops.has(key));crops.add(key);
 }
 assert.equal(crops.size,60);
 assert.equal(sheetRect('thunderwolf',1),null);
});

test('runtime loads the reference sheet before enabling the intro start button',()=>{
 const game=readFileSync(resolve(root,'src','game.js'),'utf8');
 assert.match(game,/preloadReferenceSheet\(\)/);
 assert.match(game,/partnerSheetReady/);
 assert.match(game,/partnerSheetFailed/);
 assert.match(game,/imageSmoothingQuality='high'/);
});
