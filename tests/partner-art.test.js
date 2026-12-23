import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PARTNERS } from '../src/catalog.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

test('each partner has a dedicated illustrated SVG sprite with layered path artwork', () => {
  for (const partner of PARTNERS) {
    const file = resolve(root, 'assets', 'partners', partner.id + '.svg');
    assert.ok(existsSync(file), partner.id + ' sprite is missing');
    const source = readFileSync(file, 'utf8');
    assert.match(source, /^<svg\b/, partner.id);
    assert.match(source, /<linearGradient/, partner.id + ' gradient');
    assert.match(source, /<path\b/, partner.id + ' organic paths');
    assert.match(source, /feGaussianBlur/, partner.id + ' shading filter');
    assert.match(source, /viewBox="0 0 512 512"/, partner.id + ' canvas bounds');
  }
});
