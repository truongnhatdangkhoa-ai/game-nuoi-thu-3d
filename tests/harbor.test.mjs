// The docks and ships round the islands, and the fish schools in the sea: each dock reaches open water clear of the
// train line, the bridges and the old jetty, one can walk out to its end, the speedboat stops at it, and the ships'
// rings stay out in the open sea, clear of every island, the train line and the bridges.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkable, standY, nearestU, onBridge, WATER_Y, HOME, ZONES } from '../src/island.js';
import { LINE } from '../src/train.js';
import { SEA_BLOCK } from '../src/boat.js';
import { DOCKS, onDock, MOORED, LANES, HEAD_W, HEAD_D, DOCK_W } from '../src/harbor.js';
import { SCHOOLS, FISH_KINDS, inShallowSea } from '../src/fish3d.js';

const railDist = (x, z) => { let d = 1e9; for (let i = 0; i < LINE.n; i++) d = Math.min(d, Math.hypot(LINE.px[i] - x, LINE.pz[i] - z)); return d; };

test('there are 7 new docks, more than one on the big islands, each well apart', () => {
  assert.equal(DOCKS.length, 7);
  for (const id of ['home', 'fish', 'farm']) assert.equal(DOCKS.filter(d => d.id.startsWith(id)).length, 1, id);
  for (const id of ['park', 'snow']) assert.equal(DOCKS.filter(d => d.id.startsWith(id)).length, 2, id);
  for (const a of DOCKS) for (const b of DOCKS) if (a !== b && a.isl === b.isl) assert.ok(Math.abs(Math.atan2(Math.sin(a.a - b.a), Math.cos(a.a - b.a))) >= 1.1, a.id + ' and ' + b.id + ' too close');
});

test('each dock ends out in open water, clear of the train line and the bridges', () => {
  for (const D of DOCKS) {
    const ex = D.x0 + D.dx * (D.len + HEAD_D), ez = D.z0 + D.dz * (D.len + HEAD_D);
    assert.ok(nearestU(ex, ez) > 1.4, D.id + ': end not in open water');
    for (let al = 0; al <= D.len + HEAD_D; al += 1) {
      for (const s of [-HEAD_W / 2, 0, HEAD_W / 2]) {
        const x = D.x0 + D.dx * al - D.dz * s, z = D.z0 + D.dz * al + D.dx * s;
        assert.ok(railDist(x, z) > 6, D.id + ': near the train line at ' + al);
        assert.ok(!onBridge(x, z), D.id + ': on a bridge at ' + al);
      }
    }
  }
});

test('one walks from the beach out to the end of each dock, above the water', () => {
  for (const D of DOCKS) {
    for (let al = -0.3; al <= D.len + HEAD_D - 0.4; al += 0.25) {
      const x = D.x0 + D.dx * al, z = D.z0 + D.dz * al;
      assert.ok(walkable(x, z), D.id + ': cannot walk at ' + al.toFixed(2));
      assert.ok(standY(x, z) > WATER_Y + 0.4, D.id + ': under water at ' + al.toFixed(2));
    }
    // the head is wide; beside the walk is the sea
    const hx = D.x0 + D.dx * (D.len + HEAD_D / 2), hz = D.z0 + D.dz * (D.len + HEAD_D / 2);
    assert.ok(onDock(hx - D.dz * (HEAD_W / 2 - 0.5), hz + D.dx * (HEAD_W / 2 - 0.5)), D.id + ': head too narrow');
    const sx = D.x0 + D.dx * D.len * 0.6 - D.dz * (DOCK_W + 1), sz = D.z0 + D.dz * D.len * 0.6 + D.dx * (DOCK_W + 1);
    assert.equal(onDock(sx, sz), null, D.id + ': the sea beside the walk counts as dock');
  }
});

test('the speedboat cannot drive through a dock or a boat tied there', () => {
  const hit = (x, z) => SEA_BLOCK.some(p => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + 0.15) ** 2);
  for (const D of DOCKS) for (let al = 3; al < D.len; al += 1) assert.ok(hit(D.x0 + D.dx * al, D.z0 + D.dz * al), D.id + ': open at ' + al);
  assert.equal(MOORED.length, DOCKS.length * 2);
  for (const m of MOORED) assert.ok(hit(m.x, m.z), 'tied boat at ' + m.x.toFixed(1) + ',' + m.z.toFixed(1) + ' not blocked');
});

test('the ships sail in the open sea, clear of the islands, the train line and the bridges', () => {
  const isles = [HOME, ...ZONES.map(z => z.isl)];
  assert.equal(LANES.flatMap(l => l.ships).length, 8);
  for (const L of LANES) {
    for (let k = 0; k < 96; k++) {
      const a = k / 96 * 2 * Math.PI, x = L.x + Math.cos(a) * L.r, z = L.z + Math.sin(a) * L.r;
      assert.ok(nearestU(x, z) > 1.5, 'lane at ' + L.x + ',' + L.z + ' too near an island');
      assert.ok(railDist(x, z) > 14, 'lane at ' + L.x + ',' + L.z + ' too near the train line');
      assert.ok(!onBridge(x, z), 'lane on a bridge');
      for (const i of isles) assert.ok(Math.hypot(x - i.x, z - i.z) > i.r * 1.5);
      for (const D of DOCKS) assert.ok(Math.hypot(x - D.x0, z - D.z0) > D.len + 20, 'lane near dock ' + D.id);
    }
  }
});

test('the fish schools swim in the shallow sea round every island, every kind among them', () => {
  assert.equal(SCHOOLS.length, 20);
  for (const s of SCHOOLS) assert.ok(inShallowSea(s.x, s.z), 'school at ' + s.x.toFixed(1) + ',' + s.z.toFixed(1) + ' not in the shallows');
  for (const k of FISH_KINDS) assert.ok(SCHOOLS.some(s => s.kind === k), k);
});
