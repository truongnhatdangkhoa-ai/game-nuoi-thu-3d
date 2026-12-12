// Offline check of the pool lounger, the bumper cars and the two swimming styles, with pictures.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/pool-fun-check.mjs [outPrefix] [pet] [--props]
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS, PET_MODELS } from '../src/models.js';
import { bake } from './rig-bake.mjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const [pre = '/tmp/pfun', pet = 'hamster'] = args, w = 960, h = 540;
const props = process.argv.includes('--props');
const dir = new URL('../assets/models/', import.meta.url).pathname;
if (props) for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, w, h, 1);
const orig = console.error; console.error = () => {};
const st = new Stage(R.r, {}); if (props) await st.propsReady;
console.error = orig;
const raw = process.env.RAWDIR || '/tmp/props';
for (const k in st.propModels || {}) { const f = raw + '/' + k + '.rgba'; if (!fs.existsSync(f)) continue; const n = Math.sqrt(fs.statSync(f).size / 4); const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(f)), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; st.propModels[k].traverse(o => { if (o.isMesh) { o.material.map = t; o.material.needsUpdate = true; } }); }
st.setPet(pet, { stage: 1 }); st.resize(w, h);
if (PET_MODELS[pet] && fs.existsSync(dir + pet + '.glb')) {
  const oe = console.error; console.error = () => {};
  await st.loadModel(pet, new Uint8Array(fs.readFileSync(dir + pet + '.glb')), PET_MODELS[pet].rig); console.error = oe;
  const tr = process.env.TEX || '/tmp/_tex_raw.rgba';
  if (st.rig && fs.existsSync(tr)) { const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(tr)), 1024, 1024); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; st.rig.mesh.material.map = t; st.rig.mesh.material.needsUpdate = true; }
}
const run = (n, c) => { let i = 0; for (; i < n && !(c && c()); i++) st.update(1 / 30); return i; };
const shot = name => { if (st.rig) bake(THREE, st.rig); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, st.camera)); };
const cam2 = new THREE.PerspectiveCamera(40, w / h, 0.05, 200);
const close = (name, pos, look) => { if (st.rig) bake(THREE, st.rig); cam2.position.set(...pos); cam2.lookAt(...look); fs.writeFileSync(`${pre}-${name}.png`, R.png(st.scene, cam2)); };
const f = v => v.toFixed(2);
run(30);
let fails = 0;
const go = id => { let ok = false, bad = false; st.goRide(id, () => { ok = true; }, () => { bad = true; }); run(5000, () => ok || bad); const p = st.pen.position; console.log(`walk to ${id}: ${ok ? 'arrived' : 'FAILED'} at ${f(p.x)},${f(p.z)}`); if (!ok) fails++; return ok; };
// lounger
st.loungerPick = 1;
if (go('lounger')) {
  let done = false; st.startRide('lounger', () => { done = true; });
  run(60); const p = st.pen.position; console.log(`  lying: phase ${st.rideState.phase} at ${f(p.x)},${f(p.y)},${f(p.z)} tilt ${f(st.lean)}`); shot('lounger'); { const q = st.pen.position; close('lounger-side', [q.x + 2.2, 1.3, q.z - 0.3], [q.x, 0.5, q.z - 0.2]); }
  run(600, () => done); console.log(`  lounger done ${done}`); if (!done) fails++;
}
// bumper cars
if (go('bumper')) {
  let done = false; st.startRide('bumper', () => { done = true; });
  run(40, () => st.driving); console.log(`  driving ${st.driving}`);
  st.driveToPoint(5.6, 53.8); run(90); shot('bumper1'); { const q = st.pen.position; close('bumper-close', [q.x - 1.2, 2.0, q.z - 2.4], [q.x, 0.4, q.z]); }
  st.setKey('up', true); run(60); st.setKey('up', false); st.setKey('left', true); run(40); st.setKey('left', false);
  const cars = st.rideState.cars.map(c => `${f(c.x)},${f(c.z)}`).join(' ');
  console.log(`  cars ${cars}`);
  st.driveToPoint(2.6, 50); run(40); shot('bumper2');
  const r = st.driveToPoint(-6, 46.4); console.log(`  tap outside -> ${r}`);
  run(900, () => done); run(600, () => !st.walk.target); const q = st.pen.position;
  console.log(`  bumper done ${done}, walked to ${f(q.x)},${f(q.z)}`); if (!done || Math.hypot(q.x + 6, q.z - 46.4) > 0.8) fails++;
  const bad = st.rideState ? [] : (st.spots.bumper || []).filter(s => Math.abs(s.x - 4) > 2.2 || Math.abs(s.z - 51.5) > 3); if (bad.length) { console.log('  car outside the floor'); fails++; }
}
// pool: crawl while moving, float when still
if (go('pool')) {
  let done = false; st.startRide('pool', () => { done = true; });
  run(60, () => st.swimming); st.swimToPoint(10.5, 50); run(25); console.log(`  moving style ${st.swimStyle} tilt ${f(st.lean)}`); shot('crawl'); { const q = st.pen.position; close('crawl-close', [q.x + 1.6, 1.4, q.z + 1.2], [q.x, 0.2, q.z]); }
  run(200, () => !st.rideState.target); run(70); console.log(`  still style ${st.swimStyle} tilt ${f(st.lean)}`); shot('float'); { const q = st.pen.position; close('float-close', [q.x + 1.6, 1.6, q.z + 1.2], [q.x, 0.2, q.z]); }
  if (st.swimStyle !== 'float') fails++;
  st.swimToPoint(9, 44); run(900, () => done); console.log(`  pool done ${done} tilt ${f(st.lean)}`);
}
console.log(fails ? `FAIL ${fails}` : 'OK');
R.dispose();
