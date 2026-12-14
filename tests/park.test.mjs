// The amusement island: reachable over the bridge, solid where the rides stand, the tracks closed and inside the island.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PARK, walkable, blocked, standY, islandU } from '../src/island.js';
import { COASTER, SLIDE, PK, PX, PZ, inPool, LOUNGERS } from '../src/park.js';
import { makeNav } from '../src/nav.js';

test('the coaster is a closed loop that stays over the island', () => {
  assert.ok(COASTER.closed && COASTER.len > 150);
  const a = COASTER.P[0], b = COASTER.P.at(-1);
  assert.ok(a.distanceTo(b) < 0.6);
  for (const p of COASTER.P) assert.ok(islandU(PARK, p.x, p.z) < 0.95, 'track over the sea');
});
test('the slide ends in the pool', () => {
  const e = SLIDE.P.at(-1);
  assert.ok(inPool(e.x, e.z));
  assert.ok(SLIDE.P[0].y > 8);
});
test('there is a way from home to every ride', () => {
  const nav = makeNav({ minX: -40, maxX: 40, minZ: -40, maxZ: PZ + 36 }, (x, z) => !walkable(x, z) || blocked(x, z, 0.3));
  const spots = { plaza: [PX + PK.plaza.x, PZ + PK.plaza.z], station: [PX + PK.station.x, PZ + PK.station.z1 - 1.2], ferris: [PX + PK.ferris.x - 3.2, PZ + PK.ferris.z], arena: [PX + PK.arena.gate, PZ + PK.arena.z - PK.arena.hd - 1], tower: [PX + PK.tower.x + 2.3, PZ + PK.tower.z], lounger: [LOUNGERS[0].x, LOUNGERS[0].z + 1.1] };
  for (const [k, [x, z]] of Object.entries(spots)) assert.ok(nav.path(0, 5, x, z), 'no way to ' + k);
});
test('the pool deck and the water have their own heights', () => {
  const p = PK.pool;
  assert.ok(Math.abs(standY(PX + p.x - p.hw - 1, PZ + p.z) - p.deck) < 0.01);
  assert.ok(standY(PX + p.x, PZ + p.z) < p.water);
});
