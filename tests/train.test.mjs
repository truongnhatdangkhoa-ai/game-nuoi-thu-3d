// The shuttle train: a raised track round the home island with a station on every island.
// Each station's stair foot is on dry ground that can be reached from home, and the train stops at every station in turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkable, blocked, standY, onBridge, BRIDGES } from '../src/island.js';
import { STOPS, PILLARS, LINE, RAIL_Y, lineAt, buildTrainLine, TrainMod, TRAIN } from '../src/train.js';
import { SX } from '../src/snowisle.js';
import { FX } from '../src/fishisle.js';
import { makeNav } from '../src/nav.js';

const nav = makeNav({ minX: FX - 36, maxX: SX + 48, minZ: -48, maxZ: 48 }, (x, z) => !walkable(x, z) || blocked(x, z, 0.3));

test('every island has a station, and its stair can be reached on foot from home', () => {
  assert.deepEqual(STOPS.map(s => s.id), ['home', 'fish', 'park', 'snow']);
  for (const s of STOPS) {
    assert.ok(walkable(s.foot.x, s.foot.z) && !blocked(s.foot.x, s.foot.z, 0.3), s.id + ' stair foot not on open ground');
    assert.ok(nav.path(0, 5, s.foot.x, s.foot.z), 'no way to the ' + s.id + ' station');
  }
});
test('the track passes high over every bridge, with no pillar standing on one', () => {
  for (const p of PILLARS) assert.ok(!onBridge(p.x, p.z), 'pillar on a bridge');
  for (const b of BRIDGES) {
    let over = false; const a = {};
    for (let d = 0; d < LINE.len; d += 0.5) { lineAt(d, a); const o = onBridge(a.x, a.z); if (o && o.b === b) over = true; }
    assert.ok(over, 'track does not pass over the ' + b.id + ' bridge');
  }
  assert.ok(RAIL_Y - Math.max(...STOPS.map(s => standY(s.x, s.z))) > 5.5);
});
test('the train goes round and stops at each station in turn', () => {
  const st = { onSay() {} }, mod = new TrainMod(st, buildTrainLine({ low: true }));
  const seen = [];
  let last = mod.at;
  for (let t = 0; t < 400 && seen.length < 5; t += 1 / 30) {
    mod.update(1 / 30, null);
    if (mod.dwell > 0 && mod.at !== last) { last = mod.at; seen.push(STOPS[mod.at].id); }
  }
  assert.deepEqual(seen, ['fish', 'park', 'snow', 'home', 'fish']);
  // stopped with the riders' coach beside the platform
  const car = mod.cars[1].position, s = STOPS[mod.at];
  assert.ok(Math.hypot(car.x - s.x, car.z - s.z) < 1.0, 'coach not at the platform');
  assert.ok(TRAIN.vmax > 5);
});
