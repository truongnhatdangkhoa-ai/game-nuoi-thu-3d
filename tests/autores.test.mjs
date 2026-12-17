import test from 'node:test';
import assert from 'node:assert/strict';
import { AutoRes, MIN } from '../src/autores.js';

const run = (a, dt, secs) => { const out = []; for (let t = 0; t < secs; t += dt) { const r = a.frame(dt); if (r) out.push(r); } return out; };

test('a slow game steps the sharpness down, not below MIN', () => {
  const a = new AutoRes(2);
  const steps = run(a, 1 / 30, 40);
  assert.ok(steps.length >= 2);
  assert.ok(steps.every((r, i) => i === 0 || r < steps[i - 1]));
  assert.equal(a.ratio, MIN);
});
test('a fast game keeps full sharpness, and comes back up after a slow spell', () => {
  const a = new AutoRes(1.5);
  assert.deepEqual(run(a, 1 / 60, 20), []);
  run(a, 1 / 25, 6); assert.ok(a.ratio < 1.5);
  run(a, 1 / 60, 60); assert.equal(a.ratio, 1.5);
});
test('a long pause (tab away) is not counted', () => {
  const a = new AutoRes(2); run(a, 1 / 60, 4);
  assert.equal(a.frame(5), null); assert.equal(a.ratio, 2);
});
