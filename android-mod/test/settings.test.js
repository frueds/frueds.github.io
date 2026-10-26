import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, sanitize, features } from '../src/settings.js';

test('defaults leave the game unchanged', () => {
  assert.deepEqual(sanitize(null), defaults);
  assert.equal(defaults.speed, 1);
  assert.ok(Object.entries(defaults).every(([key, value]) => key === 'speed' || value === false));
});
test('rejects malformed and unknown settings', () => {
  assert.deepEqual(sanitize({ speed: 900, immortal: 'true', injected: true }), defaults);
  assert.equal(sanitize({ speed: 2, immortal: true }).speed, 2);
  assert.equal(sanitize({ speed: 2, immortal: true }).immortal, true);
});
test('every menu feature has a unique setting and one of three tabs', () => {
  assert.equal(new Set(features.map(f => f.key)).size, features.length);
  assert.ok(features.every(f => f.key in defaults && [0, 1, 2].includes(f.tab)));
});
