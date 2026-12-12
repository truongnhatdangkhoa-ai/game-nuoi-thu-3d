// Offline check of the south rides: from home the pet walks to the roller coaster, the water slide
// and the pool, rides each and gets off. Pictures at a few moments of each ride.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/south-ride-check.mjs [outPrefix] [w] [h]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
const [pre = '/tmp/sride', w = 1280, h = 720] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet('fire', { stage: 1 }); st.resize(+w, +h);
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
const f = v => v.toFixed(1);
run(30);
let fails = 0;
const shots = { coaster: [150, 330, 480, 620], slide: [60, 150, 190, 230], pool: [90] };
for (const id of ['coaster', 'slide', 'pool']) {
  st.walkHome(); run(3000, () => st.isHome() && !st.walk.target);
  let ok = false, bad = false;
  st.goRide(id, () => { ok = true; }, () => { bad = true; });
  const n = run(4000, () => ok || bad);
  const p = st.pen.position;
  console.log(`walk to ${id}: arrived ${ok} failed ${bad} after ${f(n / 30)} s at ${f(p.x)},${f(p.z)}`);
  if (!ok) { fails++; continue; }
  let done = false, t = 0, maxY = 0; st.startRide(id, () => { done = true; });
  if (id === 'pool') {
    // free swimming: swim to a far corner, steer with a key, then tap outside to get out and walk on
    run(60, () => st.swimming); console.log(`  pool swimming ${st.swimming}`);
    st.swimToPoint(10.2, 53.6); run(200, () => !st.rideState.target);
    let q = st.pen.position; console.log(`  pool swam to ${f(q.x)},${q.y.toFixed(2)},${f(q.z)}`); shot('pool-free');
    st.setKey('right', true); run(40); st.setKey('right', false);
    q = st.pen.position; console.log(`  pool after key ${f(q.x)},${f(q.z)} still swimming ${st.swimming}`);
    const r = st.swimToPoint(9, 44); console.log(`  tap outside -> ${r}`);
    t = run(600, () => done); q = st.pen.position;
    run(600, () => !st.walk.target); q = st.pen.position;
    console.log(`  pool done ${done}, then walked to ${f(q.x)},${q.y.toFixed(2)},${f(q.z)}`);
    if (!done || Math.hypot(q.x - 9, q.z - 44) > 0.6) fails++;
    continue;
  }
  for (const at of shots[id]) {
    t += run(at - t, () => done);
    const q = st.pen.position; console.log(`  ${id} at ${f(t / 30)} s: ${st.rideState ? st.rideState.phase : 'off'} pet ${f(q.x)},${q.y.toFixed(2)},${f(q.z)}`);
    if (!done) shot(`${id}-${at}`);
  }
  while (!done && t < 3000) { t += run(1, () => done); maxY = Math.max(maxY, st.pen.position.y); }
  const q = st.pen.position;
  console.log(`  ${id} done ${done} after ${f(t / 30)} s, back at ${f(q.x)},${q.y.toFixed(2)},${f(q.z)}, quat ${st.pen.quaternion.toArray().map(x => x.toFixed(2))}`);
  if (!done || !Number.isFinite(q.x)) fails++;
}
console.log(fails ? `FAILED ${fails}` : 'OK');
R.dispose();
