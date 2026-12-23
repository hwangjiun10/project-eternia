import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTNERS } from '../src/catalog.js';
import { sheetRect } from '../src/reference-sheet.js';

test('all active partners have five distinct in-bounds reference crops',()=>{
 assert.equal(PARTNERS.length,12);
 const crops=new Set();
 for(const p of PARTNERS)for(let stage=1;stage<=5;stage++){
  const r=sheetRect(p.id,stage,1536,768);
  assert.ok(r,p.id+' '+stage);
  assert.ok(r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=1536&&r.y+r.h<=768);
  const key=JSON.stringify(r);assert.ok(!crops.has(key));crops.add(key);
 }
 assert.equal(crops.size,60);
 assert.equal(sheetRect('thunderwolf',1),null);
});
