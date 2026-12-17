// The fishing island (west) and the snow island (east): reachable over their bridges, piers you can stand on,
// a lake you swim in (not stand in), a ski run that goes downhill all the way, and a lift that climbs to the top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkable, blocked, standY, swimAt, WATER_Y } from '../src/island.js';
import { FX, FZ, FK, PIERS, FISH_SPOTS_AT, BOAT_HOME, boatFree, inLake } from '../src/fishisle.js';
import { SX, SZ, RUN, runZ, snowY, LIFT, liftAt, LIFT_BOARD, LIFT_EXIT, TOP, GATES, SK } from '../src/snowisle.js';
import { makeNav } from '../src/nav.js';

const nav = makeNav({ minX: FX - 36, maxX: SX + 48, minZ: -48, maxZ: 48 }, (x, z) => !walkable(x, z) || blocked(x, z, 0.3));

test('there is a way from home to both new islands and to their rides', () => {
  const spots = {
    fishGate: [FX + FK.gate.x, FZ + FK.gate.z],
    pier: [FISH_SPOTS_AT[0].x, FISH_SPOTS_AT[0].z],
    snowGate: [SX + SK.gate.x, SZ + SK.gate.z],
    liftBoard: [LIFT_BOARD.x, LIFT_BOARD.z],
  };
  for (const [k, [x, z]] of Object.entries(spots)) assert.ok(nav.path(0, 5, x, z), 'no way to ' + k);
});
test('the piers stand over the lake and in the open water she swims', () => {
  for (const p of PIERS) { const x = FX + p.x, z = FZ + p.z; assert.ok(walkable(x, z), 'pier not walkable'); assert.ok(standY(x, z) > 0.1, 'pier too low'); }
  const L = FK.lake;
  assert.ok(inLake(FX + L.x + 2, FZ + L.z + 5));
  const ox = FX + L.x + 2, oz = FZ + L.z + 5;
  assert.ok(walkable(ox, oz) && swimAt(ox, oz), 'open water not for swimming');
  assert.ok(standY(ox, oz) < L.y && standY(ox, oz) > L.y - 0.5, 'swimming too deep or too high');
  for (const p of PIERS) assert.ok(!swimAt(FX + p.x, FZ + p.z), 'swimming on a pier');
  for (const b of BOAT_HOME) assert.ok(boatFree(b.x, b.z), 'boat moored somewhere it cannot move');
});
test('off the beaches she swims out a little way into the sea, then no further', () => {
  // straight out from the home island's north beach: first sand, then water she can swim in, then no further
  let z = -20; while (z > -90 && !swimAt(14, z)) z -= 0.5;
  assert.ok(z > -60 && walkable(14, z) && swimAt(14, z), 'no swimming off the home island');
  assert.ok(standY(14, z - 1) < WATER_Y, 'swimming above the water');
  assert.ok(!walkable(14, z - 30), 'swimming out to the open sea');
});
test('the ski run goes downhill from the top to the finish', () => {
  let last = Infinity;
  for (let lx = RUN.x0; lx >= RUN.x1; lx -= 1) {
    const y = snowY(SX + lx, SZ + runZ(lx));
    assert.ok(y < last + 0.35, 'run climbs at ' + lx);
    last = Math.min(last, y);
  }
  assert.ok(snowY(SX + RUN.x0, SZ + runZ(RUN.x0)) - snowY(SX + RUN.x1, SZ + runZ(RUN.x1)) > 8);
  for (const g of GATES) assert.ok(Math.abs(g.z - runZ(g.x)) < 2, 'gate off the run');
});
test('the lift climbs from the bottom station to the top', () => {
  const a = {}, b = {};
  liftAt(0, a); liftAt(LIFT.L, b);
  assert.ok(b.y - a.y > 8);
  assert.ok(Math.hypot(SX + b.x - LIFT_EXIT.x, SZ + b.z - LIFT_EXIT.z) < 6);
  assert.ok(Math.hypot(SX + TOP.x - LIFT_EXIT.x, SZ + TOP.z - LIFT_EXIT.z) < TOP.r + 2);
});

test('the farm island: one walks from home over its bridge to every plot, tree and the seed stall', async () => {
  const F = await import('../src/farmisle.js');
  const fnav = makeNav({ minX: -60, maxX: 60, minZ: F.FMZ - 60, maxZ: 10 }, (x, z) => !walkable(x, z) || blocked(x, z, 0.3));
  const spots = [...F.PLOTS.map(p => ['plot ' + p.i, p.entry]), ...F.TREES.map(t => ['tree ' + t.i, t.entry]), ['stall', F.STAND_ENTRY]];
  for (const [k, [x, z]] of spots) {
    assert.ok(walkable(x, z) && !blocked(x, z, 0.3) && !swimAt(x, z), k + ': cannot stand there');
    assert.ok(fnav.path(0, 5, x, z), 'no way to ' + k);
  }
  for (const p of F.PLOTS) assert.ok(blocked(p.x, p.z, 0.2), 'one walks over plot ' + p.i);
  assert.equal(F.plotStage({ status: 'ready' }), 4); assert.equal(F.plotStage({ status: 'growing', progress: 0.05 }), 0);
  assert.equal(F.plotStage({ status: 'growing', progress: 0.8 }), 3); assert.equal(F.plotStage({ status: 'locked' }), -1);
});
