// The airport and the three aircraft: the models keep their moving parts, the airport deck is one floor one can walk
// on from the home beach, each craft parks on the deck clear of the buildings, the runway is long enough to take off,
// and the speedboat keeps off the airport.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AIRPORT, toWorld, toLocal, onAirport, nearAirport, airportFloor, onRunway, BUILDINGS, WALK_END } from '../src/airport.js';
import { CRAFTS } from '../src/aircraft.js';
import { WATER_Y } from '../src/island.js';

const glbNodes = (f) => {
  const b = readFileSync(new URL('../assets/models/' + f, import.meta.url));
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8')).nodes.map(n => n.name);
};

test('each model keeps the parts that move', () => {
  assert.deepEqual(['body', 'glass'].filter(p => !glbNodes('jet.glb').includes(p)), []);
  assert.deepEqual(['body', 'prop', 'wheelL', 'wheelR'].filter(p => !glbNodes('plane.glb').includes(p)), []);
  assert.deepEqual(['body', 'rotor', 'glass'].filter(p => !glbNodes('heli.glb').includes(p)), []);
});

test('the models are small enough for a phone', () => {
  for (const f of ['jet.glb', 'plane.glb', 'heli.glb']) assert.ok(readFileSync(new URL('../assets/models/' + f, import.meta.url)).length < 200000, f);
});

test('local and world coordinates round-trip', () => {
  for (const [u, v] of [[0, 0], [40, -6], [-20, 30], [2, 60]]) {
    const [x, z] = toWorld(u, v); const [u2, v2] = toLocal(x, z);
    assert.ok(Math.abs(u - u2) < 1e-6 && Math.abs(v - v2) < 1e-6);
  }
});

test('the runway, apron and walkway are one deck above the sea', () => {
  for (let u = -AIRPORT.runway.u + 1; u < AIRPORT.runway.u; u += 3) for (const v of [-5, 0, 5]) {
    const [x, z] = toWorld(u, v);
    assert.ok(onAirport(x, z) && onRunway(x, z), 'runway ' + u + ',' + v);
    assert.equal(airportFloor(x, z), AIRPORT.y);
  }
  // the walkway slopes down to the home beach and its end meets the land
  let last = AIRPORT.y;
  for (let v = 40; v < 66; v += 1) { const [x, z] = toWorld(0, v); const y = airportFloor(x, z); assert.ok(y !== null && y <= last + 1e-9, 'walk ' + v); last = y; }
  assert.ok(last > WATER_Y && last < 0.1);
  assert.ok(WALK_END.u < 1, 'walkway does not reach the beach');
  // open sea beside the deck
  const [sx, sz] = toWorld(0, -20); assert.equal(airportFloor(sx, sz), null);
});

test('the runway is long enough for the slowest take-off', () => {
  const plane = CRAFTS.find(c => c.id === 'plane'), jet = CRAFTS.find(c => c.id === 'jet');
  for (const c of [plane, jet]) {
    const run = c.lift * c.lift / (2 * c.acc);
    assert.ok(run < AIRPORT.runway.u * 2 - 10, c.id + ' needs ' + run.toFixed(0) + ' m');
  }
});

test('each craft parks on the deck, apart, clear of the buildings', () => {
  const spots = CRAFTS.map(c => c.park ? toWorld(c.park[0], c.park[1]) : toWorld(AIRPORT.pad.u, AIRPORT.pad.v));
  for (const [i, [x, z]] of spots.entries()) {
    assert.ok(onAirport(x, z, 2), CRAFTS[i].id + ' not on the deck');
    assert.ok(!onRunway(x, z, 2), CRAFTS[i].id + ' parked on the runway');
    const [u, v] = toLocal(x, z);
    for (const b of Object.values(BUILDINGS)) {
      const d = b.r ? Math.hypot(u - b.u, v - b.v) - b.r : Math.hypot(Math.max(0, Math.abs(u - b.u) - b.hu), Math.max(0, Math.abs(v - b.v) - b.hv));
      assert.ok(d > 3, CRAFTS[i].id + ' too near a building (' + d.toFixed(1) + ' m)');
    }
  }
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) assert.ok(Math.hypot(spots[i][0] - spots[j][0], spots[i][1] - spots[j][1]) > 6);
});

test('the speedboat keeps clear of the airport', () => {
  for (let u = -50; u <= 50; u += 10) { const [x, z] = toWorld(u, 0); assert.ok(nearAirport(x, z, 1.2)); }
  const [x, z] = toWorld(0, -40); assert.ok(!nearAirport(x, z, 1.2));
});
