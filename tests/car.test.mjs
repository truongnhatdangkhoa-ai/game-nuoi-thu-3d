// The car on the home island: it waits on dry open ground, drives off, steers, stops at things in its way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CarMod, CAR_HOME } from '../src/car.js';
import { walkable, swimAt } from '../src/island.js';

// one car (it puts itself in the island's list of things in the way)
let one = null;
function rig() {
  if (one) return one;
  const stage = { walk: { move: new THREE.Vector2(), keys: new Set() }, yaw: 0, yawT: 0, spawned: 0, spawn() { this.spawned++; } };
  const car = new CarMod(stage, new THREE.Group()); car.rides();
  return (one = { stage, car, on: { t: 1, lerp: 0.8 } });
}

test('car parks on dry ground with room round it, and its door is a place to stand', () => {
  const { car } = rig();
  assert.ok(car.fits(CAR_HOME.x, CAR_HOME.z, CAR_HOME.h));
  const [x, z] = car.item.entry;
  assert.ok(walkable(x, z) && !swimAt(x, z));
  assert.ok(!car.hits(x, z, 0.3), 'the door side is free');
});

test('car drives forward, raises dust, turns with the stick and never leaves the island', () => {
  const { stage, car, on } = rig();
  // the camera looks along -z, so 'right' is east, the way the car points at the start
  stage.walk.keys.add('right');
  for (let i = 0; i < 60; i++) car.step(1 / 30, on);
  assert.ok(car.s.v > 3, 'up to speed: ' + car.s.v);
  assert.ok(stage.spawned > 10, 'dust behind it');
  const h0 = car.s.h; stage.walk.keys.add('up');
  for (let i = 0; i < 600; i++) { car.step(1 / 30, on); assert.ok(car.fits(car.s.x, car.s.z, car.s.h), 'always on clear ground'); }
  assert.ok(Math.abs(car.s.h - h0) > 0.5, 'it turned');
  stage.walk.keys.clear();
  for (let i = 0; i < 120; i++) car.step(1 / 30, on);
  assert.ok(Math.abs(car.s.v) < 0.05, 'stops when let go');
});
