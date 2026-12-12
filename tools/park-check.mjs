// Offline check of the amusement park: the pet walks from home to each ride, rides it and gets off.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/park-check.mjs [outPrefix] [w] [h]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { Stage } from '../src/scene3d.js';
const [pre = '/tmp/park', w = 1280, h = 720] = process.argv.slice(2);
const R = makeRenderer(THREE, +w, +h, 1);
const st = new Stage(R.r, {});
st.setPet('fire', { stage: 1 }); st.resize(+w, +h);
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { R.r.setSize(+w, +h, false); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
run(30);
let fails = 0;
for (const id of ['carousel', 'wheel', 'trampoline']) {
  let ok = false, bad = false;
  st.goRide(id, () => { ok = true; }, () => { bad = true; });
  const n = run(2500, () => ok || bad);
  const p = st.pen.position;
  console.log(`walk to ${id}: arrived ${ok} failed ${bad} steps ${n} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
  if (!ok) { fails++; continue; }
  let done = false; st.startRide(id, () => { done = true; });
  const mid = id === 'wheel' ? 180 : id === 'trampoline' ? 50 : 110;
  run(mid); const q = st.pen.position;
  console.log(`  on ${id}: riding ${st.riding} pet at ${q.x.toFixed(1)},${q.y.toFixed(2)},${q.z.toFixed(1)}`);
  shot(id);
  const m = run(900, () => done);
  console.log(`  ${id} done ${done} after ${((mid + m) / 30).toFixed(1)} s, back at ${st.pen.position.x.toFixed(1)},${st.pen.position.y.toFixed(2)},${st.pen.position.z.toFixed(1)}`);
  if (!done) fails++;
}
// a wide look over the park from the gate
st.zoom(2.2); st.tilt(0.25); st.yawTarget = Math.PI; run(90); shot('wide');
st.toggleOverview(); run(120); shot('overview');
console.log(fails ? `FAILED ${fails}` : 'OK');
R.dispose();
