// The roads, the other children's cars and the motorboat: the ring roads stay on dry ground, the cars keep to the
// right and wait for whoever is ahead of them, and the boat sets off from its jetty and passes under the train's
// high bridges over the sea.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { walkable, swimAt, standY, WATER_Y, BRIDGES } from '../src/island.js';
import { RING_PATHS, pathAt, ROAD_W } from '../src/roads.js';
import { AICars, AI_CARS, AI_LOW, LANE } from '../src/aicars.js';
import { BoatMod, BOAT_HOME } from '../src/boat.js';
import { SPANS, LINE, lineAt } from '../src/train.js';

test('every island has a ring road on dry ground, wide enough for two cars', () => {
  assert.deepEqual(RING_PATHS.map(r => r.id).sort(), ['farm', 'fish', 'home', 'park', 'snow']);
  assert.ok(ROAD_W >= 4.4);
  assert.equal(BRIDGES.length, 4);
  const a = {};
  for (const R of RING_PATHS) for (let s = 0; s < R.path.len; s += 1) {
    pathAt(R.path, s, a);
    for (const side of [-LANE, LANE]) {
      const x = a.x - Math.cos(a.h) * side, z = a.z + Math.sin(a.h) * side;
      assert.ok(walkable(x, z) && !swimAt(x, z) && standY(x, z) > WATER_Y + 0.2, `${R.id} road in the water at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
});

test('the children\'s cars drive round their roads and wait for someone in front of them', () => {
  const player = new THREE.Object3D(); player.position.set(1e5, 0, 1e5);
  const st = { player };
  const ai = new AICars(st, false);
  assert.equal(ai.cars.length, AI_CARS.length);
  assert.equal(new AICars(st, true).cars.length, AI_LOW);
  const s0 = ai.cars.map(c => c.s);
  for (let i = 0; i < 90; i++) ai.update(1 / 30);
  ai.cars.forEach((c, i) => assert.ok(c.v > 3 && c.s !== s0[i], 'car ' + i + ' not moving'));
  // the girl steps onto the road just ahead of the first car: it stops short of her
  const c = ai.cars[0], fx = Math.sin(c.h), fz = Math.cos(c.h), p = c.root.position;
  player.position.set(p.x + fx * 6, 0, p.z + fz * 6);
  for (let i = 0; i < 60; i++) ai.update(1 / 30);
  assert.ok(c.v < 0.1, 'car did not stop: ' + c.v);
  assert.ok(Math.hypot(player.position.x - c.root.position.x, player.position.z - c.root.position.z) > 2.5, 'car ran into her');
  player.position.set(1e5, 0, 1e5);
  for (let i = 0; i < 60; i++) ai.update(1 / 30);
  assert.ok(c.v > 1, 'car did not go on');
});

test('the boat waits at its jetty, and the sea under the train\'s bridges is open water', () => {
  const st = { walk: { move: new THREE.Vector2(), keys: new Set() }, yaw: 0, yawT: 0, spawn() {} };
  const b = new BoatMod(st, new THREE.Group());
  assert.ok(b.fits(BOAT_HOME.x, BOAT_HOME.z, BOAT_HOME.h), 'no room at the jetty');
  // a spot under the middle of each high bridge, a little to the side of the piers' line between two piers
  for (const sp of SPANS) {
    const n = (sp.i1 - sp.i0 + LINE.n) % LINE.n, mid = (sp.i0 + n / 2) % LINE.n, a = lineAt(mid * LINE.ds);
    let ok = false;
    for (let k = -6; k <= 6 && !ok; k += 1) { const d = mid * LINE.ds + k, q = lineAt(d); if (b.fits(q.x, q.z, Math.atan2(-q.tz, q.tx))) ok = true; }
    assert.ok(ok, 'no way under the bridge near ' + a.x.toFixed(0) + ',' + a.z.toFixed(0));
  }
});
