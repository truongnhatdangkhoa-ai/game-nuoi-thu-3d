// Leaving a map in the middle of a ride: each ride ends at once and the pet goes home.
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
globalThis.self ??= globalThis;
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, 320, 200, 1); const oe = console.error; console.error = () => {};
const st = new Stage(R.r, { crowd: false }); console.error = oe; st.setPet('hamster', { stage: 1 }); st.resize(320, 200);
const run = n => { for (let i = 0; i < n; i++) st.update(1 / 30); };
for (const [z, id] of [['arena', 'bumper'], ['archery', 'archery'], ['snow', 'board']]) {
  st.setZone(z); run(10); let done = null;
  if (id === 'archery') st.archLane = 2;
  let ok = false; st.goRide(id, () => { ok = true; }, () => {}); for (let i = 0; i < 900 && !ok; i++) st.update(1 / 30);
  st.startRide(id, s => { done = s || {}; }); run(60);
  const riding = !!st.rideState;
  if (id === 'bumper') st.endBumper(); else if (id === 'archery') st.quitArchery(); else st.endBoard();
  run(1);
  console.log(z, 'arrived', ok, 'riding', riding, 'after end riding', !!st.rideState, 'done', JSON.stringify(done), 'go home', st.setZone('home'), st.pen.position.toArray().map(v => v.toFixed(2)).join(','), 'scale', st.pen.scale.x.toFixed(2));
}
